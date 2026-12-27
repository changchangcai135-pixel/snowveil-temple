"""Re-encode the snow-temple scene GLB for the web at a slimmer profile, then Meshopt-compress.
Source: web/assets/crimson_sanctuary_snow_v4.glb (original). Output: output_v4/mobile_slim.glb
Profile is chosen for phone GPUs at typical viewing distance:
  detail/normal maps 640px JPEG(q80) · colour/detail 640px JPEG(q78) · roughness 384px grayscale(q72)
  alpha foliage 448px PNG (optimised)
"""
from pathlib import Path
from PIL import Image
import struct, json, io, subprocess, shutil

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'web/assets/crimson_sanctuary_snow_v4.glb'
TMP = ROOT / 'output_v4/mobile_slim_src.glb'
DST = ROOT / 'output_v4/mobile_slim.glb'


def main():
    raw = SRC.read_bytes()
    jn = struct.unpack('<I', raw[12:16])[0]
    doc = json.loads(raw[20:20 + jn])
    bin_hdr = 20 + jn
    bn = struct.unpack('<I', raw[bin_hdr:bin_hdr + 4])[0]
    bin_data = raw[bin_hdr + 8: bin_hdr + 8 + bn]
    bvs = doc['bufferViews']; images = doc.get('images', [])
    old_off = {bi: bv.get('byteOffset', 0) for bi, bv in enumerate(bvs)}

    def opt(name, data):
        img = Image.open(io.BytesIO(data)); l = (name or '').lower()
        if img.mode in ('RGBA', 'LA') or 'A' in img.getbands():
            img = img.convert('RGBA'); img.thumbnail((448, 448), Image.Resampling.LANCZOS)
            out = io.BytesIO(); img.save(out, format='PNG', optimize=True); return out.getvalue(), 'image/png'
        if 'rough' in l:
            img = img.convert('L'); img.thumbnail((384, 384), Image.Resampling.LANCZOS)
            out = io.BytesIO(); img.save(out, format='JPEG', quality=72, optimize=True); return out.getvalue(), 'image/jpeg'
        if 'nor' in l or l.endswith('_n'):
            img = img.convert('RGB'); img.thumbnail((640, 640), Image.Resampling.LANCZOS)
            out = io.BytesIO(); img.save(out, format='JPEG', quality=80, optimize=True); return out.getvalue(), 'image/jpeg'
        img = img.convert('RGB'); img.thumbnail((640, 640), Image.Resampling.LANCZOS)
        out = io.BytesIO(); img.save(out, format='JPEG', quality=78, optimize=True); return out.getvalue(), 'image/jpeg'

    new_imgs = {}
    for im in images:
        bi = im['bufferView']; bv = bvs[bi]; o = old_off[bi]; ln = bv['byteLength']
        d, mime = opt(im.get('name', ''), bin_data[o:o + ln])
        new_imgs[bi] = (d, mime); im['mimeType'] = mime

    out_buf = bytearray()
    for bi, bv in enumerate(bvs):
        while len(out_buf) % 4: out_buf.append(0)
        bv['byteOffset'] = len(out_buf)
        if bi in new_imgs:
            d, _ = new_imgs[bi]; bv['byteLength'] = len(d); out_buf += d
        else:
            bl = bv['byteLength']; out_buf += bin_data[old_off[bi]:old_off[bi] + bl]
    while len(out_buf) % 4: out_buf.append(0)
    doc['buffers'][0]['byteLength'] = len(out_buf)
    js = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    while len(js) % 4: js += b' '
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(out_buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out_buf), b'BIN\x00') + bytes(out_buf)
    TMP.write_bytes(out)
    print('re-encoded textures GLB:', round(len(out) / 1048576, 2), 'MB')
    node = shutil.which('node') or 'node'
    gltfpack = ROOT / 'tools/gltfpack/node_modules/gltfpack/cli.js'
    subprocess.run([node, str(gltfpack), '-i', str(TMP), '-o', str(DST), '-cc', '-vt', '16', '-kn', '-km', '-ke'], check=True)
    print('final slim mobile GLB:', round(DST.stat().st_size / 1048576, 2), 'MB (was 7.17 MB)')
    TMP.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
