"""Prepare CC0 snow / winter textures for the Snowveil Sanctuary scene.

Sources:
- Poly Haven snow scans (snow_floor, snow_02, snow_04, winter_leaves), CC0, fetched via api.polyhaven.com
- Previously graded autumn materials in assets_v2/textures (Poly Haven / floraZia CC0)
"""
from pathlib import Path
from PIL import Image, ImageEnhance
import shutil
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
V2 = ROOT / 'assets_v2' / 'textures'
SRC = ROOT / 'assets_v3' / 'textures'
SRC.mkdir(parents=True, exist_ok=True)


def save_tint(src, dst, sat=1.0, bright=1.0, tint=(1, 1, 1), contrast=1.0, quality=91):
    im = Image.open(src).convert('RGB')
    if sat != 1.0:
        im = ImageEnhance.Color(im).enhance(sat)
    if bright != 1.0:
        im = ImageEnhance.Brightness(im).enhance(bright)
    if contrast != 1.0:
        im = ImageEnhance.Contrast(im).enhance(contrast)
    a = np.asarray(im, dtype=np.float32) * np.array(tint, dtype=np.float32)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(dst, quality=quality, subsampling=1, optimize=True)


def snow_set(prefix, name, sat, bright, tint, contrast=1.0):
    save_tint(SRC / f'{prefix}_Diffuse.jpg', SRC / f'{name}_diff.jpg', sat, bright, tint, contrast)
    for kind in ('nor_gl', 'rough', 'ao'):
        src = SRC / f'{prefix}_{kind}.jpg'
        if src.exists():
            Image.open(src).convert('RGB').save(SRC / f'{name}_{kind}.jpg', quality=90, optimize=True) if kind != 'rough' else Image.open(src).convert('L').save(SRC / f'{name}_{kind}.jpg', quality=90, optimize=True)


# Untouched snow crystals, softer wind-packed roof snow, trodden path snow, wet leaf litter.
snow_set('snow_floor', 'snow_ground', sat=0.35, bright=1.18, tint=(0.955, 0.985, 1.03), contrast=1.03)
snow_set('snow_02', 'snow_roof', sat=0.30, bright=1.14, tint=(0.95, 0.98, 1.045), contrast=1.02)
snow_set('snow_04', 'snow_patch', sat=0.72, bright=1.03, tint=(0.96, 0.975, 1.0), contrast=1.02)
snow_set('winter_leaves', 'winter_leaves', sat=0.85, bright=0.60, tint=(0.88, 0.72, 0.58), contrast=1.04)

# Aged vermilion-ochre temple wall, deriving from the CC0 mossy plaster scan.
save_tint(V2 / 'plaster_old_diff.jpg', SRC / 'wall_red_diff.jpg', sat=0.78, bright=0.92, tint=(0.76, 0.30, 0.21), contrast=1.04)
for kind in ('nor_gl', 'rough'):
    s = V2 / f'plaster_old_{kind}.jpg'
    if s.exists():
        shutil.copyfile(s, SRC / f'wall_red_{kind}.jpg')

print('Snow textures ready:', sorted(p.name for p in SRC.glob('*_diff.jpg')))
