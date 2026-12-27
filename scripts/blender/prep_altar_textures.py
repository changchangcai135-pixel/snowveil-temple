# -*- coding: utf-8 -*-
"""Prepare CC0 scan derivatives + original painted decals for the v6 altar assets.
CC0 scans: Poly Haven bamboo_veneer, floral_jacquard (CC0 1.0), Poly Haven black_walnut_veneer_01.
All tints, brocade recolor, bronze patina, scripture page and medallion art are original works."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'output_v6/tex'
OUT = ROOT / 'output_v6/tex_out'
OUT.mkdir(parents=True, exist_ok=True)
FONT_SONG = 'C:/Windows/Fonts/simsun.ttc'
FONT_KAI = 'C:/Windows/Fonts/simkai.ttf' if Path('C:/Windows/Fonts/simkai.ttf').exists() else FONT_SONG


def load(fn):
    return Image.open(SRC / fn).convert('RGB')


def save(im, fn, q=84, mode='RGB'):
    if mode == 'RGBA': im.save(OUT / fn, optimize=True)
    else: im.convert('RGB').save(OUT / fn, quality=q, optimize=True)
    print(fn, im.size, (OUT / fn).stat().st_size // 1024, 'KB')


def tint(im, rgb, gain=1.0, contrast=1.0):
    a = np.asarray(im, dtype=np.float32) / 255.0
    a = (a - 0.5) * contrast + 0.5
    a = np.clip(a, 0, 1) * np.array(rgb, dtype=np.float32) * gain
    return Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + 0.5))


def fbm(size, seed, octaves=5, base=4):
    r = np.random.default_rng(seed)
    out = np.zeros((size, size), dtype=np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        n = base * (2 ** o)
        g = r.random((n, n)).astype(np.float32)
        g = np.tile(g, (2, 2))
        im = Image.fromarray(np.uint8(g * 255)).resize((size, size), Image.BICUBIC)
        out += np.asarray(im, dtype=np.float32) / 255.0 * amp; tot += amp; amp *= 0.52
    return out / tot

# ---------- bamboo (rotate so grain runs along UV.v = vertical) ----------
bam_diff = load('bamboo_veneer_Diffuse.jpg').rotate(90, expand=True).resize((768, 768), Image.LANCZOS)
bam_nor = load('bamboo_veneer_nor_gl.jpg').rotate(90, expand=True).resize((512, 512), Image.LANCZOS)
bam_rough = load('bamboo_veneer_Rough.jpg').rotate(90, expand=True).resize((512, 512), Image.LANCZOS)
tube = np.asarray(tint(bam_diff, (0.74, 0.48, 0.25), 0.86, 1.30), dtype=np.float32) / 255.0
stain = fbm(768, 71, 5, 4)
# vertical bamboo fibres: column-wise stretched noise + mottled age spots
fib = np.asarray(Image.fromarray(np.uint8(np.random.default_rng(5).random((768, 26)) * 255)).resize((768, 768), Image.BICUBIC), dtype=np.float32) / 255.0
fib2 = np.asarray(Image.fromarray(np.uint8(np.random.default_rng(9).random((768, 70)) * 255)).resize((768, 768), Image.BICUBIC), dtype=np.float32) / 255.0
tube *= (0.58 + 0.55 * fib * (0.75 + 0.35 * fib2) + 0.18 * stain)[..., None]
tube = np.clip(tube * 1.12, 0, 1)
save(Image.fromarray(np.uint8(tube * 255 + 0.5)), 'bamboo_tube_diff.jpg')
save(tint(bam_diff, (0.98, 0.85, 0.64), 0.98, 1.04), 'bamboo_stick_diff.jpg')
save(bam_nor, 'bamboo_nor.jpg', 82)
save(bam_rough, 'bamboo_rough.jpg', 80)

# ---------- brocade tablecloth: dark damask → deep crimson with gold-thread sheen ----------
jac = np.asarray(load('floral_jacquard_Diffuse.jpg').resize((640, 640), Image.LANCZOS), dtype=np.float32) / 255.0
lum = jac[..., 0] * 0.3 + jac[..., 1] * 0.59 + jac[..., 2] * 0.11
lum = np.clip((lum - lum.min()) / (lum.max() - lum.min() + 1e-5), 0, 1)
# subtle deterministic weave noise
rng = np.random.default_rng(7)
weave = rng.normal(0, 0.035, lum.shape).astype(np.float32)
h = np.clip(lum * 1.15 + weave, 0, 1)
base = np.array([0.235, 0.022, 0.026], dtype=np.float32)     # deep cinnabar silk ground
pat = np.array([0.50, 0.075, 0.058], dtype=np.float32)        # lifted damask motif
gold = np.array([0.80, 0.56, 0.26], dtype=np.float32)          # gold-thread highlights
t = np.clip((h - 0.42) / 0.34, 0, 1)[..., None]
g = np.clip((h - 0.72) / 0.24, 0, 1)[..., None] ** 1.5
col = base * (1 - t) + pat * t
col = col * (1 - g * 0.5) + gold * (g * 0.5)
save(Image.fromarray(np.uint8(np.clip(col, 0, 1) * 255 + 0.5)), 'cloth_brocade_diff.jpg', 86)
save(load('floral_jacquard_nor_gl.jpg').resize((512, 512), Image.LANCZOS), 'cloth_brocade_nor.jpg', 82)
save(load('floral_jacquard_Rough.jpg').resize((512, 512), Image.LANCZOS), 'cloth_brocade_rough.jpg', 80)

# ---------- black walnut table wood ----------
wal = np.asarray(load('black_walnut_veneer_01_diff_1k.jpg').resize((768, 768), Image.LANCZOS), dtype=np.float32) / 255.0
wal = (wal - 0.5) * 1.45 + 0.5
wal = np.clip(wal, 0, 1) ** 1.12 * np.array([0.40, 0.255, 0.19], dtype=np.float32) * 1.12
wal_s = fbm(768, 91, 4, 3)
wal *= (0.82 + 0.30 * wal_s)[..., None]
save(Image.fromarray(np.uint8(np.clip(wal, 0, 1) * 255 + 0.5)), 'walnut_diff.jpg', 88)
save(load('black_walnut_veneer_01_nor_gl_1k.jpg').resize((512, 512), Image.LANCZOS), 'walnut_nor.jpg', 82)
save(load('black_walnut_veneer_01_rough_1k.jpg').resize((512, 512), Image.LANCZOS), 'walnut_rough.jpg', 80)
save(load('dark_wood_diff_1k.jpg').resize((512, 512), Image.LANCZOS), 'darkwood_diff.jpg', 84)
save(load('dark_wood_nor_gl_1k.jpg').resize((512, 512), Image.LANCZOS), 'darkwood_nor.jpg', 82)

# ---------- aged bronze / brass patina (original procedural) ----------
S = 512
n1 = fbm(S, 31, 5, 3); n2 = fbm(S, 47, 4, 8); n3 = fbm(S, 59, 5, 6)
bronze_dark = np.array([0.105, 0.082, 0.050], dtype=np.float32)
bronze_mid = np.array([0.36, 0.27, 0.145], dtype=np.float32)
bronze_hi = np.array([0.62, 0.46, 0.22], dtype=np.float32)
verdigris = np.array([0.16, 0.34, 0.29], dtype=np.float32)
a = np.clip((n1 - 0.38) / 0.32, 0, 1)[..., None]
col = bronze_dark * (1 - a) + bronze_mid * a
hi = np.clip((n2 - 0.52) / 0.30, 0, 1)[..., None]
col = col * (1 - hi * 0.65) + bronze_hi * (hi * 0.65)
vg = (np.clip((n3 - 0.60) / 0.22, 0, 1) * np.clip((n1 - 0.4) / 0.3, 0, 1))[..., None] * 0.55
col = col * (1 - vg) + verdigris * vg
save(Image.fromarray(np.uint8(np.clip(col, 0, 1) * 255 + 0.5)), 'bronze_diff.jpg', 86)
rough = np.clip(0.30 + 0.45 * (1 - hi[..., 0]) + 0.3 * vg[..., 0], 0.12, 0.95)
save(Image.fromarray(np.uint8(rough * 255)), 'bronze_rough.jpg', 82)

# ---------- scripture open-book spread (original painted pages) ----------
W, H = 1024, 620
book = Image.new('RGB', (W, H), (236, 226, 204))
d = ImageDraw.Draw(book)
# paper fibre + edge aging
fib = fbm(1024, 13, 4, 5)[:H, :W]
arr = np.asarray(book, dtype=np.float32) / 255.0
arr *= (0.94 + 0.10 * fib[..., None])
# gutter shadow + page edge tone
xs = np.linspace(0, 1, W)[None, :]
gutter = np.exp(-((xs - 0.5) / 0.028) ** 2)
edge = 1 - 0.16 * np.abs(xs - 0.5) * 2
arr = arr * edge[..., None] * (1 - 0.42 * gutter[..., None] * np.ones((H, 1))[..., None])
book = Image.fromarray(np.uint8(np.clip(arr, 0, 1) * 255))
d = ImageDraw.Draw(book)
red = (150, 38, 28); ink = (38, 30, 24); faded = (88, 70, 52)
# frame & column rules (朱丝栏)
for cx0, cx1 in ((34, 476), (548, 990)):
    d.rectangle([cx0, 30, cx1, H - 34], outline=red, width=3)
    cols = 7
    for i in range(1, cols):
        x = cx0 + (cx1 - cx0) * i / cols
        d.line([(x, 36), (x, H - 40)], fill=(168, 58, 42), width=1)
# column text (vertical, SimSun brush-ish)
f_title = ImageFont.truetype(FONT_SONG, 34)
f_body = ImageFont.truetype(FONT_SONG, 35)
f_small = ImageFont.truetype(FONT_SONG, 19)
left_cols = ['雪隐古寺', '丁未开年签', '第一签', '雪霁听钟', '雪尽千峰初见日', '钟声一洗旧年尘']
right_cols = ['心绪', '久积郁结随雪化', '因缘', '惦记之人有回音', '前程', '云开见路宜定事']
for ci, txt in enumerate(left_cols):
    x = 476 - (ci + 0.5) * (442 / 7)
    y = 46
    for ch in txt[:11]:
        d.text((x - 18, y), ch, fill=ink if ci >= 3 else (40, 22, 16), font=f_body)
        y += 45
for ci, txt in enumerate(right_cols):
    x = 548 + 442 - (ci + 0.5) * (442 / 7)
    y = 46
    for ch in txt[:11]:
        d.text((x - 18, y), ch, fill=faded if ci % 2 else ink, font=f_body)
        y += 45
# red seal on left page
d.rectangle([408, H - 132, 452, H - 88], fill=(158, 34, 24))
d.text((415, H - 130), '雪', fill=(244, 224, 196), font=f_small); d.text((433, H - 114), '隐', fill=(244, 224, 196), font=f_small)
save(book, 'book_pages_diff.jpg', 86)

# ---------- tube paper label (vertical strip) ----------
LW, LH = 256, 512
lab = Image.new('RGB', (LW, LH), (238, 226, 202))
ld = ImageDraw.Draw(lab)
ld.rectangle([10, 10, LW - 11, LH - 11], outline=(146, 32, 24), width=7)
ld.rectangle([26, 26, LW - 27, LH - 27], outline=(176, 120, 70), width=2)
f_lab = ImageFont.truetype(FONT_SONG, 76)
for i, ch in enumerate('雪隐灵签'):
    ld.text((LW / 2 - 40, 40 + i * 86), ch, fill=(42, 26, 18), font=f_lab)
ld.rectangle([LW - 86, LH - 100, LW - 32, LH - 46], fill=(160, 34, 24))
f_seal = ImageFont.truetype(FONT_SONG, 24)
ld.text((LW - 78, LH - 98), '丁', fill=(246, 228, 202), font=f_seal)
ld.text((LW - 60, LH - 72), '未', fill=(246, 228, 202), font=f_seal)
fib2 = fbm(512, 23, 3, 6)[:LH, :LW]
a2 = np.asarray(lab, dtype=np.float32) / 255.0 * (0.92 + 0.12 * fib2[..., None])
save(Image.fromarray(np.uint8(np.clip(a2, 0, 1) * 255)), 'tube_label_diff.jpg', 88)

# ---------- gold embroidered medallion decal (RGBA) ----------
M = 512
med = Image.new('RGBA', (M, M), (0, 0, 0, 0))
md = ImageDraw.Draw(med)
cx = cy = M // 2
gold = (212, 168, 92, 255); gold_d = (150, 110, 52, 235); gold_l = (244, 212, 148, 255)
md.ellipse([cx - 196, cy - 196, cx + 196, cy + 196], outline=gold_d, width=10)
md.ellipse([cx - 178, cy - 178, cx + 178, cy + 178], outline=gold, width=5)
# lotus petals ring
import math
for k in range(16):
    a = k * math.pi * 2 / 16
    px, py = cx + math.cos(a) * 150, cy + math.sin(a) * 150
    md.ellipse([px - 30, py - 30, px + 30, py + 30], outline=gold_d, width=4)
    md.arc([px - 22, py - 26, px + 22, py + 10], 200, 340, fill=gold_l, width=3)
for k in range(8):
    a = k * math.pi * 2 / 8
    px, py = cx + math.cos(a) * 96, cy + math.sin(a) * 96
    md.ellipse([px - 36, py - 22, px + 36, py + 22], outline=gold, width=5)
    md.arc([px - 26, py - 12, px + 26, py + 12], 190, 350, fill=gold_l, width=3)
md.ellipse([cx - 44, cy - 44, cx + 44, cy + 44], outline=gold, width=6)
f_c = ImageFont.truetype(FONT_SONG, 54)
md.text((cx - 27, cy - 37), '签', fill=gold_l, font=f_c)
# swirl cloud curls at corners
def cloud(md, x, y, s=1.0, flip=1):
    def bx(cx, cy, rx, ry): return [cx - rx, cy - ry, cx + rx, cy + ry]
    md.arc(bx(x - 8 * s, y - 6 * s, 28 * s, 28 * s), 150, 420, fill=gold, width=6)
    md.arc(bx(x + 20 * s * flip, y + 10 * s, 22 * s, 18 * s), 190, 480, fill=gold_d, width=5)
    md.arc(bx(x + 24 * s * flip, y + 30 * s, 34 * s, 15 * s), 200, 360, fill=gold, width=4)
for (x, y, s, fl) in [(96, 112, 1.0, 1), (416, 112, 1.0, -1), (96, 400, 0.9, 1), (416, 400, 0.9, -1)]:
    cloud(md, x, y, s, fl)
med = med.filter(ImageFilter.GaussianBlur(0.4))
save(med, 'cloth_medallion.png', mode='RGBA')

# ---------- small embroidered border band (RGBA) ----------
BW, BH = 512, 96
band = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
bd = ImageDraw.Draw(band)
bd.rectangle([0, 4, BW, 16], fill=(186, 142, 72, 255))
bd.rectangle([0, BH - 16, BW, BH - 4], fill=(186, 142, 72, 255))
for k in range(8):
    x = k * 64 + 32
    bd.arc([x - 24, 26, x + 24, 76], 20, 300, fill=(226, 186, 112, 255), width=5)
    bd.arc([x - 10, 38, x + 12, 64], 100, 430, fill=(146, 34, 24, 255), width=4)
    bd.ellipse([x - 4, 45, x + 4, 53], fill=(240, 210, 146, 255))
save(band, 'cloth_band.png', mode='RGBA')

# ---------- fruit/cake decoration? simple persimmon calyx & peach blush not needed ----------
print('TEX_PREP_DONE')
