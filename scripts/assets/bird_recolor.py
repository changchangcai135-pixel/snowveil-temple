"""Recolour mint.gg CC0 songbird base maps into three East-Asian bamboo-grove songbirds:
   hwamei  (画眉 / Garrulax canorus)   <- house sparrow base  : warm rufous-brown, buff belly
   uguisu  (日本树莺 / Horornis diphone) <- robin base         : olive-brown above, warm buff below
   mejiro  (暗绿绣眼 / Zosterops japonicus) <- robin base      : olive-green above, yellow throat
All source models are CC0 (mint.gg); recolouring, decimation and re-export are original to this project."""
import io, json, struct, sys, os
import numpy as np
from PIL import Image

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def hsv_from_rgb(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-5
    rm = m & (mx == r); gm = m & (mx == g) & ~rm; bm = m & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = (b[gm] - r[gm]) / d[gm] + 2
    h[bm] = (r[bm] - g[bm]) / d[bm] + 4
    h = h / 6.0
    s = np.where(mx > 1e-5, d / np.maximum(mx, 1e-5), 0)
    return h, s, mx

def rgb_from_hsv(h, s, v):
    h6 = (h % 1.0) * 6.0
    i = np.floor(h6).astype(int) % 6
    f = h6 - np.floor(h6)
    p = v * (1 - s); q = v * (1 - f * s); t = v * (1 - (1 - f) * s)
    out = np.zeros(h.shape + (3,), dtype=np.float32)
    for k, (r, g, b) in enumerate([(v,t,p),(q,v,p),(p,v,t),(p,q,v),(t,p,v),(v,p,q)]):
        m = i == k; out[..., 0][m] = r[m]; out[..., 1][m] = g[m]; out[..., 2][m] = b[m]
    return out

def blend_hsv(h, s, v, mask, h_t=None, s_t=None, v_fn=None, s_fn=None, v_t=None):
    """Masked replacement of hue/sat/val toward targets (keeps soft edges via mask weight)."""
    h2 = h.copy(); s2 = s.copy(); v2 = v.copy()
    if h_t is not None: h2 = h + ((h_t - h + 0.5) % 1.0 - 0.5) * mask
    if s_t is not None: s2 = s + (s_t - s) * mask
    elif s_fn is not None: s2 = s + (np.clip(s * s_fn, 0, 1) - s) * mask
    if v_t is not None: v2 = v + (v_t - v) * mask
    elif v_fn is not None: v2 = v + (np.clip(v * v_fn, 0, 1) - v) * mask
    return h2, s2, v2

def recolor(img: Image.Image, species: str) -> Image.Image:
    rgb = np.asarray(img.convert('RGB'), dtype=np.float32) / 255.0
    h, s, v = hsv_from_rgb(rgb)
    if species == 'uguisu':            # robin -> Japanese bush warbler
        # orange face/breast -> warm buff cream
        m1 = smooth(0.35, 0.62, s) * smooth(0.5, 0.72, v) * (1 - smooth(0.16, 0.24, np.abs(h - 0.055)))
        h, s, v = blend_hsv(h, s, v, m1, h_t=0.105, s_t=0.30, v_fn=1.0)
        # olive-grey/brown back -> deeper olive brown
        m2 = (1 - m1) * smooth(0.10, 0.22, s) * (1 - smooth(0.55, 0.72, s)) * smooth(0.25, 0.42, v) * (1 - smooth(0.70, 0.85, v))
        h, s, v = blend_hsv(h, s, v, m2 * 0.85, h_t=0.128, s_fn=1.22, v_fn=0.82)
        # whites -> warm cream
        m3 = (1 - smooth(0.08, 0.2, s)) * smooth(0.55, 0.8, v)
        h, s, v = blend_hsv(h, s, v, m3 * 0.9, h_t=0.10, s_t=0.10, v_t=0.94)
        # legs: robin pinkish-brown -> keep (fine)
    elif species == 'mejiro':          # robin -> Japanese white-eye
        # orange -> olive-yellow
        m1 = smooth(0.35, 0.62, s) * smooth(0.5, 0.72, v) * (1 - smooth(0.16, 0.24, np.abs(h - 0.055)))
        h, s, v = blend_hsv(h, s, v, m1, h_t=0.192, s_t=0.52, v_fn=0.90)
        # grey-brown back -> olive green
        m2 = (1 - m1) * smooth(0.08, 0.2, s) * (1 - smooth(0.55, 0.72, s)) * smooth(0.22, 0.4, v) * (1 - smooth(0.70, 0.85, v))
        h, s, v = blend_hsv(h, s, v, m2 * 0.9, h_t=0.215, s_fn=1.25, v_fn=0.68)
        # belly whites -> pale yellow-green cream
        m3 = (1 - smooth(0.08, 0.2, s)) * smooth(0.55, 0.8, v)
        h, s, v = blend_hsv(h, s, v, m3 * 0.9, h_t=0.16, s_t=0.16, v_t=0.93)
    elif species == 'hwamei':          # house sparrow -> Chinese hwamei (laughingthrush): warm rufous-brown, buff belly
        not_dark = smooth(0.07, 0.17, v)                       # leave eye / bill near-black
        # black bib -> mid warm brown (the hwamei has no bib)
        m_bib = smooth(0.10, 0.2, v) * (1 - smooth(0.28, 0.42, v)) * (1 - smooth(0.22, 0.45, s))
        h, s, v = blend_hsv(h, s, v, m_bib * 0.95, h_t=0.062, s_t=0.52, v_t=0.36)
        # grey crown & pale cheek -> buff / warm brown
        m_grey = (1 - smooth(0.16, 0.30, s)) * smooth(0.30, 0.45, v)
        h, s, v = blend_hsv(h, s, v, m_grey * not_dark, h_t=0.075, s_t=0.40, v_fn=0.90)
        m_white = (1 - smooth(0.10, 0.22, s)) * smooth(0.62, 0.82, v)
        h, s, v = blend_hsv(h, s, v, m_white * not_dark, h_t=0.088, s_t=0.36, v_t=0.80)
        # chestnut / brown wing & back -> rufous brown
        m_r = smooth(0.22, 0.42, s) * smooth(0.18, 0.36, v)
        h, s, v = blend_hsv(h, s, v, m_r * not_dark, h_t=0.055, s_t=0.58, v_fn=0.84)
        # legs pink -> horn brown
        m_leg = smooth(0.30, 0.5, s) * smooth(0.42, 0.58, v) * (1 - smooth(0.07, 0.14, np.abs(h - 0.03)))
        h, s, v = blend_hsv(h, s, v, m_leg * 0.75, h_t=0.06, s_t=0.42, v_fn=0.78)
    out = rgb_from_hsv(h, s, v)
    out = np.clip(out, 0, 1)
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGB')

def read_glb(path):
    b = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<4sII', b[:12])
    assert magic == b'glTF'
    off = 12; chunks = []
    while off < len(b):
        clen, ctype = struct.unpack('<I4s', b[off:off + 8]); chunks.append((ctype, b[off + 8:off + 8 + clen])); off += 8 + clen
    j = json.loads(chunks[0][1]); binb = chunks[1][1]; return j, binb

def write_glb(path, j, binb):
    js = json.dumps(j, separators=(',', ':')).encode('utf-8'); js += b' ' * ((4 - len(js) % 4) % 4)
    binb = bytes(binb) + b'\x00' * ((4 - len(binb) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binb)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total)); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
        f.write(struct.pack('<I4s', len(binb), b'BIN\x00')); f.write(binb)

def transform_glb(src, dst, species, color_size=640, orm_size=256, normal_size=384):
    j, binb = read_glb(src)
    # make every bufferView point into one owned bytearray so we can rebuild the buffer
    chunks = []
    def get(bv):
        return binb[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    # rebuild new BIN: copy all bufferViews with fresh offsets; replace images
    img_by_bv = {im['bufferView']: im for im in j.get('images', [])}
    new_bin = bytearray(); new_views = []
    for idx, bv in enumerate(j['bufferViews']):
        data = get(bv)
        if idx in img_by_bv:
            im = img_by_bv[idx]
            name = (im.get('name') or '').lower()
            img = Image.open(io.BytesIO(data))
            if 'color' in name or ('orm' not in name and 'normal' not in name):
                img2 = recolor(img, species).resize((color_size, color_size), Image.LANCZOS)
                im['mimeType'] = 'image/jpeg'; name2 = 'color.jpg'
            elif 'normal' in name:
                img2 = img.convert('RGB').resize((normal_size, normal_size), Image.LANCZOS); im['mimeType'] = 'image/jpeg'; name2 = 'normal.jpg'
            else:
                img2 = img.convert('RGB').resize((orm_size, orm_size), Image.LANCZOS); im['mimeType'] = 'image/jpeg'; name2 = 'orm.jpg'
            buf = io.BytesIO(); img2.save(buf, 'JPEG', quality=82 if 'color' in name2 else 76, optimize=True); data = buf.getvalue()
            im['name'] = name2
        nv = dict(bv); nv['byteOffset'] = len(new_bin); nv['byteLength'] = len(data); new_bin += data
        while len(new_bin) % 4: new_bin += b'\x00'
        new_views.append(nv)
    j['bufferViews'] = new_views; j['buffers'] = [{'byteLength': len(new_bin)}]
    write_glb(dst, j, bytes(new_bin))

if __name__ == '__main__':
    out = 'output_v11/birds_mid'; os.makedirs(out, exist_ok=True)
    jobs = [('output_v11/birds_raw/robin.glb', f'{out}/uguisu_src.glb', 'uguisu', 768, 256, 384),
            ('output_v11/birds_raw/robin.glb', f'{out}/mejiro_src.glb', 'mejiro', 640, 256, 384),
            ('output_v11/birds_raw/house-sparrow.glb', f'{out}/hwamei_src.glb', 'hwamei', 768, 256, 384)]
    for src, dst, sp, cs, osz, nsz in jobs:
        transform_glb(src, dst, sp, cs, osz, nsz)
        print('built', dst, round(os.path.getsize(dst) / 1024), 'KB')
