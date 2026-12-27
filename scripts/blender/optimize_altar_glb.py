"""Re-encode altar GLB textures for the web (roughness PNG -> small grayscale JPEG) + Meshopt compress."""
from pathlib import Path
import struct, json, io, subprocess, shutil
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'output_v6/altar.glb'
TMP = ROOT / 'output_v6/_altar_tex.glb'
DST = ROOT / 'web/assets/altar/altar.glb'
DST.parent.mkdir(parents=True, exist_ok=True)
raw = SRC.read_bytes()
jn = struct.unpack('<I', raw[12:16])[0]
doc = json.loads(raw[20:20 + jn])
bo = 20 + jn + 8
bin_data = raw[bo:bo + struct.unpack('<I', raw[bo - 8:bo - 4])[0]]
bvs = doc['bufferViews']
old_off = {bi: v.get('byteOffset', 0) for bi, v in enumerate(bvs)}
images = doc.get('images', [])

def enc(name, data):
    n = (name or '').lower(); im = Image.open(io.BytesIO(data))
    if 'rough' in n or n.endswith('_rough'):
        im = im.convert('L'); im.thumbnail((256, 256), Image.Resampling.LANCZOS)
        out = io.BytesIO(); im.save(out, format='JPEG', quality=72, optimize=True); return out.getvalue(), 'image/jpeg'
    if im.mode in ('RGBA', 'LA'):
        im.thumbnail((384, 384), Image.Resampling.LANCZOS)
        out = io.BytesIO(); im.save(out, format='PNG', optimize=True); return out.getvalue(), 'image/png'
    im = im.convert('RGB')
    im.thumbnail((640, 640), Image.Resampling.LANCZOS)
    out = io.BytesIO(); im.save(out, format='JPEG', quality=80, optimize=True); return out.getvalue(), 'image/jpeg'

new_imgs = {}
for im in images:
    bi = im['bufferView']; bv = bvs[bi]
    d, mime = enc(im.get('name'), bin_data[old_off[bi]:old_off[bi] + bv['byteLength']])
    new_imgs[bi] = (d, mime); im['mimeType'] = mime
buf = bytearray()
for bi, bv in enumerate(bvs):
    while len(buf) % 4: buf.append(0)
    bv['byteOffset'] = len(buf)
    if bi in new_imgs:
        d, _ = new_imgs[bi]; bv['byteLength'] = len(d); buf += d
    else:
        d = bin_data[old_off[bi]:old_off[bi] + bv['byteLength']]; bv['byteLength'] = len(d); buf += d
while len(buf) % 4: buf.append(0)
doc['buffers'][0]['byteLength'] = len(buf)
js = json.dumps(doc, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\x00') + bytes(buf)
TMP.write_bytes(out)
node = shutil.which('node') or 'node'
gltfpack = ROOT / 'tools/gltfpack/node_modules/gltfpack/cli.js'
subprocess.run([node, str(gltfpack), '-i', str(TMP), '-o', str(DST), '-cc', '-vt', '16', '-kn', '-km', '-ke'], check=True)
print('altar web GLB:', round(DST.stat().st_size / 1048576, 2), 'MB (from', round(len(raw) / 1048576, 2), ')')
TMP.unlink(missing_ok=True)
