"""Build the protected standalone mobile site: encrypted GLB pack + obfuscated JS bundle.
The client-side protection raises the bar for casual asset scraping/reverse engineering;
it is deterrence, not unbreakable DRM."""
from pathlib import Path
import json, shutil, subprocess, sys, os

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'mobile_site'
ASSETS = SITE / 'assets'
ASSETS.mkdir(parents=True, exist_ok=True)
(ASSETS / 'music').mkdir(parents=True, exist_ok=True)

KEY = [0x53, 0xA9, 0x27, 0x9B, 0xE3, 0x3D, 0xC6, 0x6B]
SEED = 0x5EEDC0DE

mobile_glb = ROOT / 'web/assets/crimson_sanctuary_snow_v4.glb'
if not mobile_glb.exists():
    raise SystemExit('Missing web/assets/crimson_sanctuary_snow_v4.glb (the slimmed ~6 MB scene GLB).')
koi_glb = ROOT / 'web/assets/koi/koi_anim_cc0.glb'
altar_glb = ROOT / 'web/assets/altar/altar.glb'
for _p in (koi_glb, altar_glb):
    if not _p.exists():
        raise SystemExit(f'Missing {_p.relative_to(ROOT)} — rebuild it with the scripts under scripts/')
for _p in (ROOT / 'web/assets/birds/hwamei.glb', ROOT / 'web/assets/birds/calls/call_hwamei_a.mp3'):
    if not _p.exists():
        raise SystemExit(f'Missing {_p.relative_to(ROOT)} — rebuild it with the scripts under scripts/assets/')
glb = mobile_glb.read_bytes()
koi = koi_glb.read_bytes()
altar = altar_glb.read_bytes()
import struct, hashlib
def xor_stream(data):
    buf = bytearray(data); state = SEED & 0xFFFFFFFF
    for i in range(len(buf)):
        state = (1664525 * state + 1013904223 + KEY[i & (len(KEY) - 1)]) & 0xFFFFFFFF
        buf[i] ^= (state >> 24) & 0xFF
    return buf
# Pack v4 (progressive): scene pack = "SNV7" | u32 sceneLen | u32 altarLen | scene GLB | altar GLB
# koi pack = the rigged koi GLB alone. Both use the same XOR/LCG stream from SEED.
plain = b'SNV7' + struct.pack('<II', len(glb), len(altar)) + glb + altar
buf = xor_stream(plain)
pack = ASSETS / 'scene_pack.dat'
pack.write_bytes(buf)
kbuf = xor_stream(koi)
koi_pack = ASSETS / 'koi_pack.dat'
koi_pack.write_bytes(kbuf)
for old in [ASSETS / 'crimson_sanctuary_snow_v4.glb', ASSETS / 'altar' / 'altar.glb', ASSETS / 'koi' / 'koi_anim_cc0.glb']:
    if old.exists():
        old.unlink()
if (ASSETS / 'altar').exists():
    shutil.rmtree(ASSETS / 'altar', ignore_errors=True)
if (ASSETS / 'birds').exists():
    shutil.rmtree(ASSETS / 'birds', ignore_errors=True)
print('encrypted scene + altar pack:', round(len(buf) / 1048576, 2), 'MB   koi pack:', round(len(kbuf) / 1048576, 2), 'MB')

# Songbird pack ("SNVB"): 3 rigged CC0 songbird GLBs (hwamei / uguisu / mejiro) + 4 call clips cut
# from the same CC0 bamboo-grove recording the score was made from. Same XOR/LCG stream.
bird_dir = ROOT / 'web' / 'assets' / 'birds'
bird_entries = []
for key in ('hwamei', 'uguisu', 'mejiro'):
    bird_entries.append(('glb:' + key, (bird_dir / (key + '.glb')).read_bytes()))
for key in ('call_hwamei_a', 'call_hwamei_b', 'call_whistle', 'call_chatter'):
    bird_entries.append(('call:' + key, (bird_dir / 'calls' / (key + '.mp3')).read_bytes()))
plain_b = bytearray(b'SNVB' + struct.pack('<I', len(bird_entries)))
for name, data in bird_entries:
    nb = name.encode('utf-8')
    plain_b += struct.pack('<H', len(nb)) + nb + struct.pack('<I', len(data)) + data
bird_pack = ASSETS / 'bird_pack.dat'
bird_pack.write_bytes(xor_stream(bytes(plain_b)))
print('encrypted bird pack:', round(bird_pack.stat().st_size / 1048576, 2), 'MB', len(bird_entries), 'entries')

# Rigged koi colour-variant atlases (CC0) ride as plain immutable textures.
(ASSETS / 'koi').mkdir(parents=True, exist_ok=True)
for variant in ('kohaku', 'hi', 'ogon'):
    shutil.copy2(ROOT / 'web/assets/koi' / f'koi_{variant}.jpg', ASSETS / 'koi' / f'koi_{variant}.jpg')

for src, dst in [
        ('web/assets/sky_winter_dusk.jpg', ASSETS / 'sky_winter_dusk.jpg'),
        ('web/assets/music/snow_temple_theme.mp3', ASSETS / 'music/snow_temple_theme.mp3')]:
    shutil.copy2(ROOT / src, dst)

node = shutil.which('node') or 'node'
esbuild = str(ROOT / 'web/node_modules/esbuild/bin/esbuild')
if not os.path.exists(esbuild):
    raise SystemExit('Run `npm install` inside web/ first (esbuild + javascript-obfuscator).')
# Vendor three.js: bundled + minified but left un-obfuscated (MIT library, not the protected IP).
subprocess.run([node, esbuild, str(ROOT / 'web/vendor_entry.js'), '--bundle', '--minify', '--format=esm',
                f'--outfile={SITE / "vendor_three.js"}'], check=True)
print('vendor three:', round((SITE / 'vendor_three.js').stat().st_size / 1024), 'KB')
# App bundle imports the vendor module externally so only OUR code passes through the obfuscator.
# (Obfuscating three.js hot loops with the string array cost 3x frame rate; this keeps 60 fps+.)
define = '__SNOW_PACK__=' + json.dumps({'sceneUrl': './assets/scene_pack.dat', 'koiUrl': './assets/koi_pack.dat', 'birdUrl': './assets/bird_pack.dat', 'key': KEY, 'seed': SEED}, separators=(',', ':'))
tmp_js = SITE / '_bundle_plain.js'
subprocess.run([node, esbuild, str(ROOT / 'web/app_snow.js'), '--bundle', '--minify', '--format=esm',
                '--external:./vendor_three.js', f'--define:{define}', f'--outfile={tmp_js}'], check=True)
plain_size = tmp_js.stat().st_size
print('plain app bundle:', round(plain_size / 1024), 'KB')

obf_bin = ROOT / 'web/node_modules/javascript-obfuscator/bin/javascript-obfuscator'
out_js = SITE / 'app_snow.bundle.js'
cmd = [node, str(obf_bin), str(tmp_js), '--output', str(out_js),
       '--compact', 'true',
       '--control-flow-flattening', 'true', '--control-flow-flattening-threshold', '0.26',
       '--dead-code-injection', 'true', '--dead-code-injection-threshold', '0.12',
       '--string-array', 'true', '--string-array-encoding', 'base64', '--string-array-threshold', '0.72',
       '--string-array-rotate', 'true', '--string-array-shuffle', 'true',
       '--string-array-wrappers-count', '2', '--string-array-wrappers-chained-calls', 'true',
       '--split-strings', 'true', '--split-strings-chunk-length', '8',
       '--identifier-names-generator', 'hexadecimal',
       '--rename-globals', 'false',
       '--self-defending', 'true',
       '--disable-console-output', 'true',
       '--target', 'browser', '--seed', '20261227']
subprocess.run(cmd, check=True)
tmp_js.unlink(missing_ok=True)
print('obfuscated bundle:', round(out_js.stat().st_size / 1024), 'KB')

html = (ROOT / 'web/snow.html').read_text(encoding='utf-8')
# the release page is a standalone mobile site: no link back to the desktop-only extras
html = html.replace('<a class="text-btn" href="./index.html" title="返回秋日红枫版">红枫版 ↗</a>', '')
bundle_hash = hashlib.sha1(out_js.read_bytes()).hexdigest()[:10]
html = html.replace('src="./app_snow.bundle.js"', f'src="./app_snow.bundle.js?v={bundle_hash}"')
sw_reg = ('<script>addEventListener("load",function(){setTimeout(function(){'
          'if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1"))'
          'navigator.serviceWorker.register("./sw.js").catch(function(){});},2600);});</script>\n</body>')
if 'serviceWorker.register' not in html:
    html = html.replace('</body>', sw_reg, 1)
(SITE / 'index.html').write_text(html, encoding='utf-8')
# Service worker: runtime cache (first visit fills it while already loaded; revisits are instant).
# Content-hash cache name -> a new build invalidates the old cache on activate.
ver = bundle_hash + hashlib.sha1((SITE / 'vendor_three.js').read_bytes()).hexdigest()[:6] + hashlib.sha1(koi_pack.read_bytes()).hexdigest()[:6] + hashlib.sha1(bird_pack.read_bytes()).hexdigest()[:6]
(SITE / 'sw.js').write_text("const CACHE = 'snowveil-" + ver + "';\n" + '''self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.indexOf('snowveil-') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // network-first for the shell so a redeploy is picked up; fall back to the cached page offline
    e.respondWith(fetch(req).then(res => {
      if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); }
      return res;
    }).catch(() => caches.match('./index.html', { ignoreSearch: true })));
    return;
  }
  // cache-first for static assets & packs (ignore ?v= cache busting); fill the cache on first use
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res && res.status === 200) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  })));
});
''', encoding='utf-8')
print('service worker: sw.js  cache snowveil-' + ver)

(SITE / 'robots.txt').write_text('''User-agent: *
Disallow: /

User-agent: GPTBot
Disallow: /
User-agent: ChatGPT-User
Disallow: /
User-agent: OAI-SearchBot
Disallow: /
User-agent: Google-Extended
Disallow: /
User-agent: ClaudeBot
Disallow: /
User-agent: anthropic-ai
Disallow: /
User-agent: CCBot
Disallow: /
User-agent: PerplexityBot
Disallow: /
User-agent: Bytespider
Disallow: /
User-agent: Applebot-Extended
Disallow: /
User-agent: Amazonbot
Disallow: /
User-agent: ImagesiftBot
Disallow: /
''', encoding='utf-8')
(SITE / '_headers').write_text('''/
  Cache-Control: public, max-age=0, must-revalidate
/sw.js
  Cache-Control: public, max-age=0, must-revalidate
/*
  X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noai, noimageai
  X-Content-Type-Options: nosniff
  Referrer-Policy: same-origin
  Cache-Control: public, max-age=3600
/assets/scene_pack.dat
  Content-Type: application/octet-stream
  Cache-Control: public, max-age=86400
''', encoding='utf-8')
(SITE / 'RIGHTS.txt').write_text('''雪隐古寺 / Snowveil Sanctuary — 版权与使用限制
Copyright © 2026. All visual models, custom shaders, scene code and layout in this build are protected.
本页面仅授权通过分享链接在线观看与互动；禁止抓取、反编译、拆包提取模型/贴图、批量下载、镜像搬运，或用于任何 AI 模型训练与蒸馏。
素材许可（Poly Haven CC0 / floraZia CC0 / mint.gg CC0 骨骼锦鲤 / CC BY 4.0 配乐采样）见项目 output/素材来源与许可.txt；CC0 第三方素材本身不受上述额外限制。
''', encoding='utf-8')
print('PACK_MOBILE_DONE')
