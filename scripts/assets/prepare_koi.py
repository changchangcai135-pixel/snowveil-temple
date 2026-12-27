"""Prepare the CC0 rigged koi (mint.gg, 18,828 tris, 6 bones, 8 clips) for the web scene:
1) re-encode the 2K PBR textures down to web sizes and write koi_anim_cc0.glb
2) paint colour variants (kohaku / hi-vermilion / ogon-gold) from the scan's diffuse atlas
Assets are CC0 1.0 (mint.gg "Koi Fish", animated rig variant)."""
from pathlib import Path
import struct, json, io, shutil
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / 'output_v5/asset_probe/koi_animated_cc0.glb'
OUT_GLB = ROOT / 'web/assets/koi/koi_anim_cc0.glb'
OUT_TEX = ROOT / 'web/assets/koi'
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)

raw = SRC.read_bytes()
jn = struct.unpack('<I', raw[12:16])[0]
doc = json.loads(raw[20:20 + jn])
bo = 20 + jn + 8
bvs = doc['bufferViews']
images = doc.get('images', [])


def enc(name, data):
    img = Image.open(io.BytesIO(data))
    n = (name or '').lower()
    if 'normal' in n:
        img = img.convert('RGB'); img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        out = io.BytesIO(); img.save(out, format='JPEG', quality=82, optimize=True)
    elif 'orm' in n:
        img = img.convert('RGB'); img.thumbnail((512, 512), Image.Resampling.LANCZOS)
        out = io.BytesIO(); img.save(out, format='JPEG', quality=80, optimize=True)
    else:
        img = img.convert('RGB'); img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        out = io.BytesIO(); img.save(out, format='JPEG', quality=84, optimize=True)
    return out.getvalue(), img


new_imgs = {}
diffuse_img = None
for im in images:
    bi = im['bufferView']; bv = bvs[bi]
    o = bv.get('byteOffset', 0); ln = bv['byteLength']
    data, img = enc(im.get('name'), raw[bo + o: bo + o + ln])
    new_imgs[bi] = (data, 'image/jpeg')
    im['mimeType'] = 'image/jpeg'
    if 'color' in (im.get('name') or '').lower():
        diffuse_img = img

buf = bytearray()
old_off = {bi: v.get('byteOffset', 0) for bi, v in enumerate(bvs)}
old_len = {bi: v['byteLength'] for bi, v in enumerate(bvs)}
for bi, bv in enumerate(bvs):
    while len(buf) % 4: buf.append(0)
    bv['byteOffset'] = len(buf)
    if bi in new_imgs:
        d, _ = new_imgs[bi]; bv['byteLength'] = len(d); buf += d
    else:
        buf += raw[bo + old_off[bi]: bo + old_off[bi] + old_len[bi]]
while len(buf) % 4: buf.append(0)
doc['buffers'][0]['byteLength'] = len(buf)
js = json.dumps(doc, separators=(',', ':')).encode('utf-8')
while len(js) % 4: js += b' '
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\x00') + bytes(buf)
OUT_GLB.write_bytes(glb)
print('koi web GLB:', round(len(glb) / 1024), 'KB  (from', round(len(raw) / 1024), 'KB)')

# ---------------- colour variants ----------------
base = np.asarray(diffuse_img.convert('RGB'), dtype=np.float32) / 255.0


def rgb2hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0)
    gc = np.where(m, (mx - g) / np.where(m, d, 1), 0)
    bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(mx == r, bc - gc, np.where(mx == g, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0)
    return np.stack([h, s, mx], -1)


def hsv2rgb(a):
    h, s, v = a[..., 0] % 1.0, np.clip(a[..., 1], 0, 1), np.clip(a[..., 2], 0, 1)
    i = np.floor(h * 6).astype(np.int32) % 6
    f = h * 6 - np.floor(h * 6)
    p = v * (1 - s); q = v * (1 - f * s); t = v * (1 - (1 - f) * s)
    r = np.choose(i, [v, q, p, p, t, v]); g = np.choose(i, [t, v, v, q, p, p]); b = np.choose(i, [p, p, t, v, v, q])
    return np.stack([r, g, b], -1)


hsv = rgb2hsv(base)


def variant(name, hue_shift_deg, sat_mul, val_mul, warm_only=True):
    out = hsv.copy()
    h, s, v = out[..., 0], out[..., 1], out[..., 2]
    # painted pigment regions are the saturated red/orange/black areas; leave pearly body & fins alone
    mask = (s > 0.10) & ((h * 360 < 62) | (h * 360 > 330)) if warm_only else np.ones_like(s, bool)
    # feather the pigment mask so the repaint blends into the scan instead of banding
    from PIL import ImageFilter
    mf = Image.fromarray(np.uint8(np.clip(mask, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(2.2))
    w = np.asarray(mf, dtype=np.float32) / 255.0
    out[..., 0] = (h + w * hue_shift_deg / 360.0) % 1.0
    out[..., 1] = np.clip(s * (1 + w * (sat_mul - 1)), 0, 1)
    out[..., 2] = np.clip(v * (1 + w * (val_mul - 1)), 0, 1)
    rgb = np.uint8(np.clip(hsv2rgb(out), 0, 1) * 255 + 0.5)
    img = Image.fromarray(rgb, 'RGB')
    p = OUT_TEX / f'koi_{name}.jpg'
    img.save(p, format='JPEG', quality=84, optimize=True)
    print('variant', p.name, p.stat().st_size // 1024, 'KB')


variant('kohaku', 0.0, 1.22, 1.0)
variant('hi', -11.0, 1.42, 0.93)
variant('ogon', 22.0, 1.30, 1.04)
shutil.copy2(OUT_TEX / 'koi_kohaku.jpg', OUT_TEX / 'koi_base_preview.jpg')
print('KOI_PREP_DONE')
