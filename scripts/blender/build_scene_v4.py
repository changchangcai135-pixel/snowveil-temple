"""Snowveil Sanctuary v4 — Snow-laden temple with a central stone arch bridge, rushing stream,
koi pool, snow shoals and a physically lit winter-dusk cloud sky.
Geometry and tree generator are original code informed by Sakura Fantasy's layering/LOD ideas.
Real maple sprays: floraZia / ffish.asia CC0 (via billpwchan/sakura-fantasy).
PBR materials: Poly Haven CC0 (snow / pebble scans via api.polyhaven.com; autumn scans via zuujis-cc0).
Sky HDRI: Poly Haven "Winter Lake 01" (CC0).
"""
import bpy
import math
import random
import os
import sys
import time
from mathutils import Vector, Matrix
from math import sin, cos, pi, sqrt, atan2, exp

ROOT = r"C:\Users\www14\WorkBuddy\2026-12-26-21-06-49"
TEX = os.path.join(ROOT, 'assets_v4', 'textures')
TEX_V3 = os.path.join(ROOT, 'assets_v3', 'textures')
TEX_V2 = os.path.join(ROOT, 'assets_v2', 'textures')
OUT = os.path.join(ROOT, 'output_v4')
os.makedirs(OUT, exist_ok=True)
QUICK = 'quick' in sys.argv
R = random.Random(20261226)

# -----------------------------------------------------------------------------
# Scene and material setup
# -----------------------------------------------------------------------------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100 if not QUICK else 55
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.fps = 30
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

# Cycles / OptiX
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.get_devices()
for d in prefs.devices:
    d.use = (d.type == 'OPTIX')
scene.cycles.device = 'GPU'
scene.cycles.samples = 48 if QUICK else 192
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.03 if QUICK else 0.015
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPTIX'
scene.cycles.max_bounces = 10
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 6
scene.cycles.transparent_max_bounces = 12
scene.cycles.volume_bounces = 2
scene.cycles.volume_step_rate = 0.65

COLLECTIONS = {}
for key, title in [
    ('01', '01 • Snow Ground & Cleared Path'), ('02', '02 • Timber Sanctuary'),
    ('03', '03 • Ancient Maples & Winter Pines'), ('04', '04 • Lanterns, Lions & Bronze'),
    ('05', '05 • Snowy Forest Floor & Rocks'), ('06', '06 • Atmosphere & Cameras'),
    ('08', '08 • Outer Court, Walls, Pagoda & Rear Hall'), ('09', '09 • Snow Cover & Winter Trees'),
    ('10', '10 • Snow Bridge, Stream & Koi')]:
    c = bpy.data.collections.new(title)
    scene.collection.children.link(c)
    COLLECTIONS[key] = c


def tex_image(filename, noncolor=False):
    path = os.path.join(TEX, filename)
    if not os.path.exists(path):
        path = os.path.join(TEX_V3, filename)
    if not os.path.exists(path):
        path = os.path.join(TEX_V2, filename)
    img = bpy.data.images.load(path, check_existing=True)
    if noncolor:
        img.colorspace_settings.name = 'Non-Color'
    img.pack()
    return img


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    out = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    out.location = (500, 0)
    p = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    p.location = (180, 0)
    m.node_tree.links.new(p.outputs['BSDF'], out.inputs['Surface'])
    return m, p, m.node_tree


def pbr(key, base, normal=None, rough=None, color=(1, 1, 1), roughness=0.72, metallic=0.0,
        normal_strength=0.65, alpha=False, alpha_cut=None, emission=None, strength=0.0,
        subsurface=0.0, coat=0.0, specular=0.5):
    m, p, nt = new_mat(key)
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = tex_image(base)
    img.location = (-520, 160)
    if color != (1, 1, 1):
        mix = nt.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Fac'].default_value = 1.0
        mix.inputs['Color2'].default_value = (*color, 1)
        mix.location = (-160, 160)
        nt.links.new(img.outputs['Color'], mix.inputs['Color1'])
        nt.links.new(mix.outputs['Color'], p.inputs['Base Color'])
    else:
        nt.links.new(img.outputs['Color'], p.inputs['Base Color'])
    if alpha:
        nt.links.new(img.outputs['Alpha'], p.inputs['Alpha'])
    if normal:
        nimg = nt.nodes.new('ShaderNodeTexImage')
        nimg.image = tex_image(normal, True)
        nimg.location = (-520, -160)
        nmap = nt.nodes.new('ShaderNodeNormalMap')
        nmap.location = (-160, -160)
        nmap.inputs['Strength'].default_value = normal_strength
        nt.links.new(nimg.outputs['Color'], nmap.inputs['Color'])
        nt.links.new(nmap.outputs['Normal'], p.inputs['Normal'])
    if rough:
        rimg = nt.nodes.new('ShaderNodeTexImage')
        rimg.image = tex_image(rough, True)
        rimg.location = (-520, -470)
        nt.links.new(rimg.outputs['Color'], p.inputs['Roughness'])
    else:
        p.inputs['Roughness'].default_value = roughness
    p.inputs['Metallic'].default_value = metallic
    if emission:
        p.inputs['Emission Color'].default_value = (*emission, 1)
        p.inputs['Emission Strength'].default_value = strength
    if subsurface:
        p.inputs['Subsurface Weight'].default_value = subsurface
        p.inputs['Subsurface Radius'].default_value = (0.08, 0.035, 0.015)
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.12
    p.inputs['Specular IOR Level'].default_value = specular
    if alpha:
        try:
            m.surface_render_method = 'DITHERED'
            m.use_transparent_shadow = True
        except Exception:
            pass
    m['gltf_source'] = base
    return m


MATS = {}
MATS['wood_lacquer'] = pbr('wood_lacquer', 'wood_lacquer_diff.jpg', 'wood_lacquer_nor_gl.jpg', 'wood_lacquer_rough.jpg', roughness=.66, normal_strength=.72)
MATS['wood_cedar'] = pbr('wood_cedar', 'wood_cedar_diff.jpg', 'wood_cedar_nor_gl.jpg', 'wood_cedar_rough.jpg', roughness=.76, normal_strength=.72)
MATS['wood_dark'] = pbr('wood_dark', 'wood_dark_diff.jpg', 'wood_dark_nor_gl.jpg', 'wood_dark_rough.jpg', roughness=.82, normal_strength=.76)
MATS['plaster_old'] = pbr('plaster_old', 'plaster_old_diff.jpg', 'plaster_old_nor_gl.jpg', 'plaster_old_rough.jpg', roughness=.9, normal_strength=.5)
MATS['roof_charcoal'] = pbr('roof_charcoal', 'roof_charcoal_diff.jpg', 'roof_charcoal_nor_gl.jpg', 'roof_charcoal_rough.jpg', roughness=.66, normal_strength=.82)
MATS['stone_court'] = pbr('stone_court', 'stone_court_diff.jpg', 'stone_court_nor_gl.jpg', 'stone_court_rough.jpg', roughness=.6, normal_strength=.65, coat=.14)
MATS['stone_dark'] = pbr('stone_dark', 'stone_dark_diff.jpg', 'stone_dark_nor_gl.jpg', 'stone_dark_rough.jpg', roughness=.68, normal_strength=.72)
MATS['stone_light'] = pbr('stone_light', 'stone_light_diff.jpg', 'stone_light_nor_gl.jpg', 'stone_light_rough.jpg', roughness=.68, normal_strength=.55)
MATS['ground_wet'] = pbr('ground_wet', 'ground_wet_diff.jpg', 'ground_wet_nor_gl.jpg', 'ground_wet_rough.jpg', roughness=.58, normal_strength=.7)
MATS['moss_velvet'] = pbr('moss_velvet', 'moss_velvet_diff.jpg', 'moss_velvet_nor_gl.jpg', 'moss_velvet_rough.jpg', roughness=.96, normal_strength=.6)
MATS['bark'] = pbr('bark_maple', 'maple_bark_c.jpg', 'maple_bark_n.jpg', None, roughness=.86, normal_strength=.9)
MATS['leaf_red'] = pbr('MapleSpray • crimson', 'maple_leaf_red.png', alpha=True, roughness=.66, subsurface=.06)
MATS['leaf_amber'] = pbr('MapleSpray • amber', 'maple_leaf_amber.png', alpha=True, roughness=.65, subsurface=.08)
MATS['leaf_deep'] = pbr('MapleSpray • wine', 'maple_leaf_deep.png', alpha=True, roughness=.68, subsurface=.03)
MATS['leaf_fresh'] = pbr('MapleSpray • forest green', 'maple_leaf_fresh.png', alpha=True, roughness=.72, subsurface=.04)
for k in ('leaf_red', 'leaf_amber', 'leaf_deep', 'leaf_fresh'):
    try:
        MATS[k].surface_render_method = 'DITHERED'
        MATS[k].use_transparent_shadow = True
    except Exception:
        pass

def flat(key, color, rough=.6, metal=0.0, emission=None, strength=0.0, alpha=1.0, coat=0.0):
    m, p, nt = new_mat(key)
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emission:
        p.inputs['Emission Color'].default_value = (*emission, 1)
        p.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.08
    return m


MATS['roof_trim'] = flat('roof_trim', (0.065, 0.074, 0.078), .5, .12)
MATS['bronze'] = flat('aged_bronze', (0.16, 0.10, 0.045), .44, .72)
MATS['window_dark'] = flat('Window • dark recess', (0.009, 0.008, 0.007), .52)
MATS['paper'] = flat('Shoji • warm paper', (0.42, 0.26, 0.12), .86, emission=(1.0, 0.40, 0.13), strength=.11)
MATS['ember'] = flat('Lantern • ember glass', (0.8, 0.26, 0.055), .35, emission=(1.0, 0.26, 0.055), strength=1.40)
MATS['candle'] = flat('Sanctuary • candle glow', (0.42, 0.17, 0.05), .8, emission=(1.0, 0.38, 0.10), strength=.52)
MATS['water'] = flat('RainWater', (0.036, 0.049, 0.047), .035, .34, alpha=.86, coat=.9)
MATS['body_dark'] = flat('Carved lacquer • black', (0.026, 0.020, 0.017), .38, coat=.25)
MATS['gold_patina'] = flat('Gilded bronze • worn', (0.39, 0.25, 0.085), .42, .58)

# --- Snowveil winter material set (Poly Haven CC0 snow scans) ---
MATS['snow'] = pbr('Snow • fresh roof', 'snow_roof_diff.jpg', 'snow_roof_nor_gl.jpg', 'snow_roof_rough.jpg', roughness=.88, normal_strength=.55, subsurface=.10)
MATS['snow_ground'] = pbr('Snow • courtyard field', 'snow_ground_diff.jpg', 'snow_ground_nor_gl.jpg', 'snow_ground_rough.jpg', roughness=.90, normal_strength=.85, subsurface=.08)
MATS['snow_patch'] = pbr('Snow • trodden path', 'snow_patch_diff.jpg', 'snow_patch_nor_gl.jpg', 'snow_patch_rough.jpg', roughness=.82, normal_strength=.7)
MATS['winter_leaves'] = pbr('Winter leaves • wet litter', 'winter_leaves_diff.jpg', 'winter_leaves_nor_gl.jpg', 'winter_leaves_rough.jpg', roughness=.72, normal_strength=.6)
MATS['wall_red'] = pbr('Plaster • aged vermilion', 'wall_red_diff.jpg', 'wall_red_nor_gl.jpg', 'wall_red_rough.jpg', roughness=.9, normal_strength=.5)
MATS['pine'] = flat('Pine • deep needles', (0.020, 0.046, 0.028), .86)
MATS['ice'] = flat('Frozen path • dark ice', (0.070, 0.098, 0.125), .05, .25, coat=.85)
MATS['icicle'] = flat('Icicles • clear ice', (0.56, 0.72, 0.85), .06, .0, coat=.65)
MATS['snow_ember'] = flat('Lantern • snow-filtered glass', (0.8, .27, .06), .38, emission=(1.0, .30, .07), strength=2.2)

# --- v4 bridge / stream material set ---
MATS['pebble'] = pbr('RiverBed • winter pebbles', 'river_small_rocks_Diffuse.jpg', 'river_small_rocks_nor_gl.jpg',
                     'river_small_rocks_Rough.jpg', color=(0.40, 0.43, 0.45), roughness=.46, normal_strength=.9, coat=.28)
MATS['reed'] = flat('Reed • dry winter stalks', (0.34, 0.245, 0.13), .86)
MATS['reed_head'] = flat('Reed • feathery seed heads', (0.25, 0.175, 0.10), .92)


def water_mat():
    m, p, nt = new_mat('RiverWater • jade snowmelt')
    p.inputs['Base Color'].default_value = (0.354, 0.560, 0.520, 1)
    p.inputs['Roughness'].default_value = .024
    p.inputs['IOR'].default_value = 1.333
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['Metallic'].default_value = 0.0
    p.inputs['Specular IOR Level'].default_value = .5
    p.inputs['Coat Weight'].default_value = .0
    p.inputs['Alpha'].default_value = 1.0
    nimg = nt.nodes.new('ShaderNodeTexImage')
    nimg.image = tex_image('water_ripples_nor_gl.jpg', True)
    nimg.location = (-520, -160)
    nmap = nt.nodes.new('ShaderNodeNormalMap')
    nmap.location = (-160, -160)
    nmap.inputs['Strength'].default_value = .50
    nt.links.new(nimg.outputs['Color'], nmap.inputs['Color'])
    nt.links.new(nmap.outputs['Normal'], p.inputs['Normal'])
    rimg = nt.nodes.new('ShaderNodeTexImage')
    rimg.image = tex_image('water_ripples_rough.jpg', True)
    rimg.location = (-520, -470)
    nt.links.new(rimg.outputs['Color'], p.inputs['Roughness'])
    m['gltf_source'] = 'water_ripples_nor_gl.jpg'
    return m


MATS['riverwater'] = water_mat()
for k, nm, col, coat in [
    ('koi_vermilion', 'Koi • vermilion', (0.86, 0.105, 0.022), .38),
    ('koi_white', 'Koi • pearl white', (0.92, 0.885, 0.82), .34),
    ('koi_gold', 'Koi • yamabuki gold', (0.90, 0.46, 0.055), .42),
    ('koi_ink', 'Koi • sumi charcoal', (0.022, 0.024, 0.030), .38),
    ('koi_kohaku', 'Koi • kohaku red-white', (0.90, 0.27, 0.095), .36),
    ('koi_orange', 'Koi • hi-orange', (0.89, 0.255, 0.045), .36),
]:
    MATS[k] = flat(nm, col, .30 if k != 'koi_white' else .36, coat=coat)

# -----------------------------------------------------------------------------
# Lightweight merged-geometry builders with UVs
# -----------------------------------------------------------------------------
class Geo:
    def __init__(self, name, material):
        self.name = name
        self.mat = material
        self.v = []
        self.f = []
        self.uv = []
        self.sm = []

    def quad(self, pts, uvs, smooth=False):
        b = len(self.v)
        self.v.extend(tuple(p) for p in pts)
        self.f.append((b, b + 1, b + 2, b + 3))
        self.uv.append(tuple(uvs))
        self.sm.append(smooth)

    def tri(self, pts, uvs, smooth=False):
        b = len(self.v)
        self.v.extend(tuple(p) for p in pts)
        self.f.append((b, b + 1, b + 2))
        self.uv.append(tuple(uvs))
        self.sm.append(smooth)

    def build(self, collection):
        if not self.v:
            return None
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.v, [], self.f)
        me.update()
        uv = me.uv_layers.new(name='UVMap')
        flat_uv = [c for face in self.uv for p in face for c in p]
        uv.data.foreach_set('uv', flat_uv)
        for p, s in zip(me.polygons, self.sm):
            p.use_smooth = s
        me.materials.append(self.mat)
        me.validate(verbose=False)
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        collection.objects.link(ob)
        return ob


BUILDERS = {}
COLL_FOR = {}
SNOW_KEYS = ('snow', 'snow_ground', 'snow_patch', 'winter_leaves', 'wall_red', 'pine', 'ice', 'icicle')


def G(key, coll):
    ck = (coll, key)
    if ck not in BUILDERS:
        BUILDERS[ck] = Geo(MATS[key].name + ' • ' + coll, MATS[key])
        COLL_FOR[ck] = coll
    return BUILDERS[ck]


SNOW = G('snow', '09')


def uv_axes(p, axis, tile, normal=None):
    x, y, z = p
    nx, ny, nz = normal or (0, 0, 1)
    if axis == 'z':
        if abs(nz) > .5:
            return (x / tile, y / tile)
        return (z / tile, (x + y * .31) / tile)
    if axis == 'x':
        if abs(nx) > .5:
            return (y / tile, z / tile)
        return (x / tile, (z + y * .17) / tile)
    if abs(ny) > .5:
        return (x / tile, z / tile)
    return (y / tile, (z + x * .17) / tile)


def add_box(geo, center, size, grain='z', tile=1.4, rot=0.0, rot_x=0.0, rot_y=0.0):
    cx, cy, cz = center
    x, y, z = [s * .5 for s in size]
    rz = Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(rot_y, 4, 'Y') @ Matrix.Rotation(rot_x, 4, 'X')
    faces_def = [
        ((x, -y, -z), (x, y, -z), (x, y, z), (x, -y, z)),
        ((-x, y, -z), (-x, -y, -z), (-x, -y, z), (-x, y, z)),
        ((x, y, -z), (-x, y, -z), (-x, y, z), (x, y, z)),
        ((-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)),
        ((-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)),
        ((-x, y, -z), (x, y, -z), (x, -y, -z), (-x, -y, -z)),
    ]
    for f in faces_def:
        pts = []
        for v in f:
            w = rz @ Vector(v)
            pts.append((cx + w.x, cy + w.y, cz + w.z))
        p0, p1, p2 = Vector(pts[0]), Vector(pts[1]), Vector(pts[2])
        n = (p1 - p0).cross(p2 - p0)
        if n.length > 1e-10:
            n.normalize()
        uvs = [uv_axes(p, grain, tile, n) for p in pts]
        geo.quad(pts, uvs)


def add_tube(geo, pts, radii, sides=8, tile=1.0, smooth=True, uv_v=0.0):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    if isinstance(radii, (int, float)):
        radii = [radii] * n
    verts = []
    u0 = None
    prev_t = Vector((0, 0, 1))
    cumulative = 0.0
    lengths = [0.0]
    for i in range(1, n):
        cumulative += (pts[i] - pts[i - 1]).length
        lengths.append(cumulative)
    for i, p in enumerate(pts):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if i == 0:
            ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            u = t.cross(ref).normalized()
        else:
            u = (u0 - t * u0.dot(t))
            if u.length < 1e-5:
                u = t.cross(Vector((1, 0, 0)))
            u.normalize()
        v = t.cross(u).normalized()
        u0 = u
        for j in range(sides):
            a = 2 * pi * j / sides
            verts.append(p + radii[i] * (u * cos(a) + v * sin(a)))
    radius_avg = max(0.02, sum(radii) / n)
    wraps = max(0.5, round(2 * pi * radius_avg / tile, 1))
    base = len(geo.v)
    for i in range(n - 1):
        for j in range(sides):
            a = i * sides + j
            b = i * sides + (j + 1) % sides
            c = (i + 1) * sides + (j + 1) % sides
            d = (i + 1) * sides + j
            geo.f.append((base + a, base + b, base + c, base + d))
            ua = wraps * j / sides
            ub = wraps * (j + 1) / sides
            va = lengths[i] / tile + uv_v
            vb = lengths[i + 1] / tile + uv_v
            geo.uv.append(((ua, va), (ub, va), (ub, vb), (ua, vb)))
            geo.sm.append(smooth)
    # Solid end caps: limbs that disappear into foliage or ground never read as hollow cut pipes.
    c0 = n * sides
    c1 = c0 + 1
    verts.append(pts[0].copy())
    verts.append(pts[-1].copy())
    for j in range(sides):
        jn = (j + 1) % sides
        geo.f.append((base + c0, base + jn, base + j))
        geo.uv.append(((wraps * .5, lengths[0] / tile + uv_v), (wraps * jn / sides, lengths[0] / tile + uv_v), (wraps * j / sides, lengths[0] / tile + uv_v)))
        geo.sm.append(smooth)
        geo.f.append((base + c1, base + (n - 1) * sides + j, base + (n - 1) * sides + jn))
        geo.uv.append(((wraps * .5, lengths[-1] / tile + uv_v), (wraps * j / sides, lengths[-1] / tile + uv_v), (wraps * jn / sides, lengths[-1] / tile + uv_v)))
        geo.sm.append(smooth)
    geo.v.extend(tuple(p) for p in verts)


_ICO_CACHE = {}


def add_ico(geo, center, scale, deform=0.18, seed=1, subdiv=2, rot=0.0, flatten=0.0, uv_tile=1.8, smooth=True):
    if subdiv not in _ICO_CACHE:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1)
        o = bpy.context.object
        _ICO_CACHE[subdiv] = ([v.co.copy() for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])
        bpy.data.objects.remove(o, do_unlink=True)
    base_v, base_f = _ICO_CACHE[subdiv]
    rr = random.Random(seed)
    phase = [rr.uniform(0, 6), rr.uniform(0, 6), rr.uniform(0, 6)]
    rz = Matrix.Rotation(rot, 3, 'Z')
    vs = []
    for v in base_v:
        x, y, z = v.x, v.y, v.z
        noise = 1 + deform * (0.5 * sin(3.4 * x + phase[0]) * cos(2.8 * y + phase[1]) +
                              0.3 * sin(5.8 * z + phase[2]) + 0.2 * cos(7.2 * x + 5.1 * y + phase[0]))
        p = Vector((x * noise * scale[0], y * noise * scale[1], z * noise * scale[2]))
        p = rz @ p
        p.z += center[2]
        if flatten and p.z < center[2] - scale[2] * flatten:
            p.z = center[2] - scale[2] * flatten
        vs.append(p)
    offset = len(geo.v)
    for p in vs:
        geo.v.append((p.x + center[0], p.y + center[1], p.z))
    sx, sy, sz = scale
    for face in base_f:
        pts = []
        uvs = []
        for idx in face:
            p = vs[idx]
            u = (atan2(p.y - center[1], p.x - center[0]) / (2 * pi) + .5) * (2 * pi * max(sx, sy) / uv_tile)
            v = p.z / uv_tile
            pts.append((p.x + center[0], p.y + center[1], p.z))
            uvs.append((u, v))
        geo.f.append(tuple(offset + i for i in face))
        geo.uv.append(tuple(uvs))
        geo.sm.append(smooth)
    geo.v = geo.v[:len(geo.v)]


def add_leaf_card(geo, p, T, B, h, ub=.05, vb=.5, flip=False):
    T = T.normalized()
    B = B.normalized()
    if flip:
        B = -B
    c = p - T * ((2 * ub - 1) * h) - B * ((2 * vb - 1) * h)
    pts = [c - T * h - B * h, c + T * h - B * h, c + T * h + B * h, c - T * h + B * h]
    geo.quad(pts, [(0, 0), (1, 0), (1, 1), (0, 1)])


# -----------------------------------------------------------------------------
# Curved East Asian roofs
# -----------------------------------------------------------------------------
def add_roof(roof_geo, trim_geo, wood_geo, name, center, hx, hy, base_z, height,
             angle=0.0, tile=2.4, ribs=True, rib_spacing=.42, corner=.52, ridge_fraction=.40,
             detail=12, rib_geo=None, finial=True, cap_mat=None,
             snow_geo=None, snow_thick=0.0, icicle_geo=None):
    cx, cy = center
    ridge_half = hx * ridge_fraction

    def P(t, side, u, dz=0.0):
        rx = hx * (1 - t) + ridge_half * t
        ry = hy * (1 - t) + 0.085 * t
        if side == 0:
            x, y = u * rx, -ry
        elif side == 1:
            x, y = rx, u * ry
        elif side == 2:
            x, y = -u * rx, ry
        else:
            x, y = -rx, -u * ry
        corner_w = abs(u) ** 7 * (1 - t) ** 4
        zz = base_z + height * (t ** 0.72) + corner * corner_w + .14 * (1 - t) ** 5 + dz
        xx = cx + x * cos(angle) - y * sin(angle)
        yy = cy + x * sin(angle) + y * cos(angle)
        return Vector((xx, yy, zz))

    ns = 14
    grid = {}
    for r in range(detail):
        t = r / (detail - 1)
        for side in range(4):
            for j in range(ns):
                u = -1 + 2 * j / (ns - 1)
                grid[(r, side, j)] = P(t, side, u)
    base_tile = tile
    for r in range(detail - 1):
        t0, t1 = r / (detail - 1), (r + 1) / (detail - 1)
        for side in range(4):
            for j in range(ns - 1):
                a = grid[(r, side, j)]
                b = grid[(r, side, j + 1)]
                c = grid[(r + 1, side, j + 1)]
                d = grid[(r + 1, side, j)]
                uvs = [(p.x / base_tile, p.y / base_tile) for p in (a, b, c, d)]
                roof_geo.quad([a, b, c, d], uvs, smooth=True)
                aa = a + Vector((0, 0, -.17))
                bb = b + Vector((0, 0, -.17))
                cc = c + Vector((0, 0, -.17))
                dd = d + Vector((0, 0, -.17))
                wood_geo.quad([dd, cc, bb, aa], [(p.x / 1.3, p.y / 1.3) for p in (dd, cc, bb, aa)], smooth=True)

    # --- Wind-bell silhouettes at the four upturned corners (青铜檐铃) ---
    if rib_geo is not False:
        for side, u in ((0, 1), (0, -1), (2, 1), (2, -1)):
            tip = P(0.0, side, u, -.02)
            add_tube(trim_geo, [tip + Vector((0, 0, -.10)), tip + Vector((0, 0, -.33))], [.026, .060], sides=6, tile=.5)
            add_tube(trim_geo, [tip + Vector((0, 0, -.35)), tip + Vector((0, 0, -.50))], [.019, .004], sides=5, tile=.4)

    outline = [P(0, s, -1 + 2 * k / (ns - 1), -.065) for s in range(4) for k in range(ns)]
    outline.append(outline[0])
    add_tube(trim_geo, outline, .105, sides=8, tile=1.2)
    inner_outline = [P(.13, s, -1 + 2 * k / (ns - 1), -.18) for s in range(4) for k in range(ns)]
    inner_outline.append(inner_outline[0])
    add_tube(trim_geo, inner_outline, .07, sides=6, tile=1.2)

    rib_target = rib_geo or trim_geo
    if ribs:
        for side in (0, 2):
            nr = max(5, int(hx * 2 / rib_spacing))
            for k in range(nr + 1):
                u = -0.94 + 1.88 * k / nr
                pts = [P(t, side, u, .035) for t in [.015, .12, .25, .4, .55, .7, .84, .965]]
                add_tube(rib_target, pts, [.042, .046, .046, .045, .043, .040, .036, .032], sides=6, tile=1.4)
                if cap_mat is not None:
                    cap = P(0, side, u, .025)
                    add_ico(rib_target, tuple(cap), (.077, .055, .077), deform=.02, seed=k + 5, subdiv=1, uv_tile=1.0)
        for side in (1, 3):
            nr = max(3, int(hy * 2 / rib_spacing))
            for k in range(nr + 1):
                u = -0.90 + 1.80 * k / nr
                pts = [P(t, side, u, .035) for t in [.02, .18, .4, .65, .9]]
                add_tube(rib_target, pts, [.04, .044, .042, .038, .032], sides=6, tile=1.4)

    if ridge_fraction and finial is not False:
        corner_paths = [(0, 1), (0, -1), (2, 1), (2, -1)]
        for side, u in corner_paths:
            pts = [P(t, side, u, .085) for t in [1.0, .93, .84, .72, .58, .44, .30, .17, .05, 0.0]]
            pts[0].z += .08
            add_tube(trim_geo, pts, [.095, .11, .115, .115, .12, .125, .13, .135, .14, .15], sides=8, tile=1.2)
        ridge = [Vector((cx + (-ridge_half + 2 * ridge_half * k / 16) * cos(angle),
                         cy + (-ridge_half + 2 * ridge_half * k / 16) * sin(angle),
                         base_z + height + .16 + .09 * (abs(-1 + 2 * k / 16) ** 8))) for k in range(17)]
        add_tube(trim_geo, ridge, [.16] + [.135] * 15 + [.16], sides=10, tile=1.2)
        if finial:
            for sign in (-1, 1):
                pts = []
                radii = []
                for k in range(9):
                    f = k / 8
                    lx = sign * (ridge_half + .62 * f)
                    ly = sign * .12 * f * f
                    lz = base_z + height + .18 + .95 * (f ** 1.7)
                    wx = cx + lx * cos(angle) - ly * sin(angle)
                    wy = cy + lx * sin(angle) + ly * cos(angle)
                    pts.append(Vector((wx, wy, lz)))
                    radii.append(max(.015, .17 * (1 - f) ** 1.2 + .015))
                add_tube(trim_geo, pts, radii, sides=8, tile=1.2)
                add_ico(trim_geo, tuple(pts[2]), (.11, .11, .11), deform=.03, seed=3, subdiv=1, uv_tile=1)
            # Ridge beasts perched along both ridges (脊兽).
            for sign in (-1, 1):
                for bk in range(4):
                    f = .56 + bk * .115
                    bx0 = cx + sign * ridge_half * f * cos(angle)
                    by0 = cy + sign * ridge_half * f * sin(angle)
                    bz0 = base_z + height + .285
                    sz = .10 + .022 * bk
                    add_ico(trim_geo, (bx0, by0, bz0 + sz * .45), (sz * .72, sz * .95, sz * 1.08), deform=.14,
                            seed=int(bk * 7 + sign * 3 + 11), subdiv=1, uv_tile=.6)

    # --- Snow blanket that follows the curved roof, with a visible thick rim ---
    if snow_geo is not None and snow_thick > 0:
        sn = 13
        srows = max(10, detail)
        t_start = 0.085
        sg = {}
        for r in range(srows):
            f = r / (srows - 1)
            t = t_start + (1 - t_start) * f
            for side in range(4):
                for j in range(sn):
                    u = -0.945 + 1.89 * j / (sn - 1)
                    edge = min(1.0, min(j, sn - 1 - j) / 1.5 + .30)
                    eave = min(1.0, f * (srows - 1) / 1.35 + .22)
                    wave = .022 * sin(u * 6.3 + side * 1.31) * cos(t * 4.2 + side) + .012 * sin(u * 12.7 + t * 6.1)
                    th = snow_thick * edge * eave * (.84 + .16 * sin(u * 5.1 + side * 2.2 + 1.3)) + wave * min(1.0, snow_thick / .16)
                    sg[(r, side, j)] = P(t, side, u, max(.035, th))
        for r in range(srows - 1):
            for side in range(4):
                for j in range(sn - 1):
                    a = sg[(r, side, j)]; b = sg[(r, side, j + 1)]
                    c = sg[(r + 1, side, j + 1)]; d = sg[(r + 1, side, j)]
                    snow_geo.quad([a, b, c, d], [(p.x / 2.6, p.y / 2.6) for p in (a, b, c, d)], smooth=True)
        # Rounded snow lip at the eave and along both side edges of each roof face.
        for side in range(4):
            for j in range(sn - 1):
                ua = -0.945 + 1.89 * j / (sn - 1)
                ub = -0.945 + 1.89 * (j + 1) / (sn - 1)
                ta, tb = sg[(0, side, j)], sg[(0, side, j + 1)]
                ba, bb = P(t_start, side, ua, .012), P(t_start, side, ub, .012)
                snow_geo.quad([ba, bb, tb, ta], [(p.x / 2.6, p.z / 2.6) for p in (ba, bb, tb, ta)], smooth=True)
            for j in (0, sn - 1):
                u = -0.945 + 1.89 * j / (sn - 1)
                for r in range(srows - 1):
                    ta_, tb_ = (t_start + (1 - t_start) * r / (srows - 1)), (t_start + (1 - t_start) * (r + 1) / (srows - 1))
                    topa, topb = sg[(r, side, j)], sg[(r + 1, side, j)]
                    bta, btb = P(ta_, side, u, .012), P(tb_, side, u, .012)
                    snow_geo.quad([bta, topa, topb, btb] if j == 0 else [btb, topb, topa, bta],
                                  [(p.x / 2.6, p.z / 2.6) for p in (bta, btb, topb, topa)], smooth=True)
        # Snow piled along main ridge and hip ridges.
        if ridge_fraction and finial is not False:
            for k in range(10):
                f = -0.88 + 1.76 * k / 9
                rx0 = cx + ridge_half * f * cos(angle)
                ry0 = cy + ridge_half * f * sin(angle)
                add_ico(snow_geo, (rx0, ry0, base_z + height + .34), (ridge_half * .14 + .10, .17, snow_thick * .52 + .03),
                        deform=.22, seed=700 + k, subdiv=1, rot=angle, uv_tile=1.2)
            for side, u in corner_paths:
                for t in (.88, .74, .60, .46, .32):
                    cp = P(t, side, u, .115)
                    add_ico(snow_geo, tuple(cp), (.15, .15, snow_thick * .36 + .025), deform=.2, seed=int(t * 100) + side, subdiv=1, uv_tile=1.2)

    # --- Icicles dripping from the eave edge ---
    if icicle_geo is not None:
        rngi = random.Random(int(abs(cx * 100 + cy * 37)) + 7919)
        for side in range(4):
            half = hx if side in (0, 2) else hy
            count = max(6, int(half * 2 / .50))
            for k in range(count):
                if rngi.random() < .38:
                    continue
                u = -0.965 + 1.93 * (k + rngi.uniform(.1, .9)) / count
                base = P(0.0, side, u, -.092)
                ln = rngi.uniform(.18, .56) * (0.85 + height * .10)
                r0 = rngi.uniform(.026, .050)
                add_tube(icicle_geo, [base, base + Vector((0, 0, -ln * .36)), base + Vector((0, 0, -ln))],
                         [r0, r0 * .58, .004], sides=5, tile=.4)
    return P


def add_gable_dormer(roof_geo, trim_geo, wood_geo, plaster_geo, center_x, y_front, y_back, z_eave, z_ridge, half_w,
                     trim_key='roof_trim', snow_geo=None, snow_thick=.14):
    """Front-facing curved gable over the central bay: an asymmetric silhouette break."""
    trim = trim_geo
    ny = 8

    def gable_z(f, fy):
        corner_lift = .30 * (abs(2 * fy - 1) ** 6)
        return z_ridge - (z_ridge - z_eave) * (f ** 0.72) + corner_lift * f ** 3 + .10 * (1 - f) ** 4

    for sign in (-1, 1):
        grid = {}
        for ix in range(7):
            f = ix / 6
            for iy in range(ny + 1):
                fy = iy / ny
                y = y_front + (y_back - y_front) * fy
                x = center_x + sign * half_w * f
                grid[(ix, iy)] = Vector((x, y, gable_z(f, fy)))
        for ix in range(6):
            for iy in range(ny):
                a = grid[(ix, iy)]; b = grid[(ix, iy + 1)]; c = grid[(ix + 1, iy + 1)]; d = grid[(ix + 1, iy)]
                pts = [a, b, c, d] if sign < 0 else [b, a, d, c]
                roof_geo.quad(pts, [(p.x / 2.2, p.y / 2.2) for p in pts], smooth=True)
                pts2 = [Vector((p.x, p.y, p.z - .13)) for p in reversed(pts)]
                wood_geo.quad(pts2, [(p.x / 1.3, p.y / 1.3) for p in pts2], smooth=True)
        for iy in range(ny + 1):
            pts2 = [grid[(ix, iy)] + Vector((0, 0, .035)) for ix in range(7)]
            add_tube(trim, pts2, .038, sides=6, tile=1.3)
        edge = [grid[(ix, 0)] + Vector((0, -.08, -.07)) for ix in range(7)]
        add_tube(trim, edge, .105, sides=8, tile=1.2)
        if snow_geo is not None:
            ss = {}
            for ix in range(1, 7):
                f = (ix / 6) * .93 + .035
                for iy in range(ny + 1):
                    fy = iy / ny
                    y = y_front + (y_back - y_front) * fy
                    x = center_x + sign * half_w * f
                    edge_w = min(1.0, min(iy, ny - iy) / 1.2 + .28) * min(1.0, (1 - (ix / 6)) / .16 + .12)
                    wz = .018 * sin(x * 5.2 + y * 3.7)
                    ss[(ix, iy)] = Vector((x, y, gable_z(ix / 6, fy) + snow_thick * edge_w + wz + .03))
            for ix in range(1, 6):
                for iy in range(ny):
                    a = ss[(ix, iy)]; b = ss[(ix, iy + 1)]; c = ss[(ix + 1, iy + 1)]; d = ss[(ix + 1, iy)]
                    pts = [a, b, c, d] if sign < 0 else [b, a, d, c]
                    snow_geo.quad(pts, [(p.x / 2.0, p.y / 2.0) for p in pts], smooth=True)
    add_tube(trim, [Vector((center_x, y_front - .06, z_ridge + .07)), Vector((center_x, y_back + .04, z_ridge + .09))], [.13, .10], sides=8, tile=1.2)
    yg = y_front + .10
    tri_pts = [Vector((center_x - half_w + .12, yg, z_eave - .04)), Vector((center_x + half_w - .12, yg, z_eave - .04)), Vector((center_x, yg, z_ridge - .04))]
    plaster_geo.tri(tri_pts, [(0, 0), (2.0, 0), (1.0, 1.5)])
    for sign in (-1, 1):
        pts = [Vector((center_x + sign * (half_w - .06), yg - .04, z_eave - .17)),
               Vector((center_x + sign * half_w * .55, yg - .04, z_eave + (z_ridge - z_eave) * .45)),
               Vector((center_x, yg - .04, z_ridge - .08))]
        add_tube(wood_geo, pts, [.105, .10, .11], sides=6, tile=1.0)
    add_tube(wood_geo, [Vector((center_x, yg - .07, z_eave - .05)), Vector((center_x, yg - .07, z_ridge - .1))], .065, sides=6, tile=1.0)
    add_ico(wood_geo, (center_x, yg - .12, z_eave + (z_ridge - z_eave) * .40), (.19, .055, .19), deform=.02, seed=5, subdiv=2, uv_tile=1)


# -----------------------------------------------------------------------------
# Courtyard ground
# -----------------------------------------------------------------------------
# -----------------------------------------------------------------------------
# Stream geometry helpers (the stream runs east-west in front of the temple)
# -----------------------------------------------------------------------------
STREAM_Y = -9.305
BRIDGE_Y0 = -9.30
BRIDGE_HALF = 4.05
BRIDGE_HALF_W = 1.92


def stream_center(x):
    base = STREAM_Y + 1.10 * sin(.11 * x + .4) + .45 * sin(.27 * x - .8)
    # Two southward meanders open into koi pools in front of the temple, one on either side of
    # the bridge landing, so the water and fish read clearly from the approach and the air.
    bend = 4.0 * exp(-(((x - 7.2) / 4.0) ** 2)) + 2.8 * exp(-(((x + 7.2) / 3.9) ** 2))
    return base - bend


def stream_half(x):
    w = 2.18 + .46 * sin(.17 * x + 2.2) + .18 * sin(.41 * x + .3)
    w -= max(0.0, abs(x) - 30.0) * .045
    return max(1.55, w)


def in_stream(x, y, margin=0.0):
    return abs(y - stream_center(x)) < stream_half(x) + margin


def base_snow_z(x, y):
    out_x = max(0.0, abs(x) - 13.4) / 9.0
    out_f = max(0.0, -15.2 - y) / 9.0
    out_b = max(0.0, y - 37.0) / 10.0
    k = min(1.0, max(out_x, out_f, out_b))
    k = k * k * (3 - 2 * k)
    bump = .5 * sin(x * .19 + 1.2) * cos(y * .16) + .3 * sin(x * .43 + y * .29) + .18 * cos(x * .83 - y * .35)
    return .035 + k * (.62 + .50 * bump) + .03 * sin(x * .9) * cos(y * .7) * (0.25 + k)


def ground_z(x, y):
    z = base_snow_z(x, y)
    d = abs(y - stream_center(x))
    w = stream_half(x)
    edge = 1.35
    if d < w:
        return -.84
    if d < w + edge:
        u = (d - w) / edge
        sm = u * u * (3 - 2 * u)
        z = -.66 * (1 - sm) + z * sm + .13 * sin(pi * u) * (sin(x * .27 + 1.1) ** 2)
        return z
    return z


def build_ground():
    col = '01'
    g = random.Random(501)
    ground = G('snow_ground', col)
    snow = G('snow', col)
    patch = G('snow_patch', col)

    # Rolling snow field, carved by the stream and flattened inside the courtyard.
    nx, ny = 136, 128
    x0, x1, y0, y1 = -46.0, 46.0, -32.0, 50.0
    def snow_h(x, y):
        return ground_z(x, y)
    grid = {}
    for iy in range(ny):
        y = y0 + (y1 - y0) * iy / (ny - 1)
        for ix in range(nx):
            x = x0 + (x1 - x0) * ix / (nx - 1)
            grid[(ix, iy)] = (x, y, snow_h(x, y))
    for iy in range(ny - 1):
        for ix in range(nx - 1):
            a = grid[(ix, iy)]; b = grid[(ix + 1, iy)]; c = grid[(ix + 1, iy + 1)]; d = grid[(ix, iy + 1)]
            ground.quad([a, b, c, d], [(p[0] / 3.2, p[1] / 3.2) for p in (a, b, c, d)], smooth=True)

    # Cleared stone approach: snow swept aside to low berms, wet slabs showing through.
    stone_c = G('stone_court', col)
    stone_d = G('stone_dark', col)
    stone_l = G('stone_light', col)
    add_box(stone_d, (0, 3.08, .095), (11.8, 1.55, .13), grain='z', tile=2.4)
    y = -17.0
    row = 0
    while y < 2.6:
        depth = g.uniform(.88, 1.24)
        # Leave a clean gap where the stone bridge spans the stream.
        if -13.42 < y + depth * .5 < -5.16:
            y += depth
            row += 1
            continue
        x = -2.28 + g.uniform(-.12, .14)
        while x < 2.28:
            w = g.uniform(.82, 1.46)
            if 2.28 - x < .32:
                break
            w = min(w, 2.28 - x)
            top = .138 + g.uniform(-.012, .012)
            add_box(stone_c if (row + int(abs(x) * 3)) % 4 else stone_d,
                    (x + w / 2, y + depth / 2, top - .075), (w - .045, depth - .045, .15),
                    grain='z', tile=g.uniform(2.2, 3.0), rot=g.uniform(-.02, .02))
            x += w
        y += depth
        row += 1

    # Snow berms pushed to both edges of the path, broken at the bridge landings.
    seed_i = 0
    for side in (-1, 1):
        yy = -17.2
        while yy < 3.62:
            if -13.62 < yy < -5.02:
                yy += .34
                seed_i += 1
                continue
            bx = side * (2.62 + g.uniform(-.14, .30))
            add_ico(snow, (bx, yy, .09 + g.uniform(0, .04)),
                    (g.uniform(.52, .90), g.uniform(.45, .78), g.uniform(.12, .22)),
                    deform=.32, seed=4100 + seed_i, subdiv=2, rot=g.uniform(0, 6), flatten=.35, uv_tile=1.8)
            if g.random() < .24:
                add_ico(snow, (side * g.uniform(1.6, 2.1), yy + g.uniform(-.2, .2), .142),
                        (g.uniform(.26, .50), g.uniform(.22, .42), g.uniform(.032, .062)),
                        deform=.34, seed=5200 + seed_i, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.3)
            yy += g.uniform(.26, .40)
            seed_i += 1
    # Trampled, grey path snow creeping in from the berms.
    for i in range(52):
        side = g.choice((-1, 1))
        px = side * g.uniform(1.35, 2.25)
        py = g.uniform(-16.6, 3.2)
        if -13.6 < py < -5.0:
            continue
        add_ico(patch, (px, py, .148), (g.uniform(.28, .58), g.uniform(.24, .5), g.uniform(.028, .05)),
                deform=.34, seed=610 + i, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.1)
    # Snow drifting across the apron and cheek edges near the stair foot.
    for i in range(18):
        px = g.choice((-1, 1)) * g.uniform(2.6, 5.85)
        py = g.uniform(2.25, 4.25)
        add_ico(snow, (px, py, .15), (g.uniform(.45, 1.0), g.uniform(.36, .72), g.uniform(.10, .22)),
                deform=.30, seed=880 + i, subdiv=2, rot=g.uniform(0, 6), uv_tile=1.7)

    # Thin dark sheets of ice in the swept slabs' hollows (outside bridge & stream).
    ice = G('ice', col)
    for i, (cx, cy, rx, ry, ph) in enumerate([
            (.55, -2.35, .78, .46, .4), (-1.05, -3.75, .56, .36, 1.7), (.9, .85, .52, .33, 2.2),
            (-.35, 1.65, .50, .30, .9), (1.25, -14.55, .55, .34, 2.8), (-.8, -15.75, .46, .30, 3.1)]):
        vv = []
        seg = 24
        for k in range(seg):
            a = 2 * pi * k / seg
            rr = 1 + .16 * sin(3 * a + ph) + .09 * cos(5 * a + ph * 2)
            vv.append(Vector((cx + rx * rr * cos(a), cy + ry * rr * sin(a), .150)))
        cv = Vector((cx, cy, .151))
        for k in range(seg):
            kn = (k + 1) % seg
            ice.tri([cv, vv[k], vv[kn]], [((cx + 5) / 3, (cy + 8) / 3), ((vv[k].x + 5) / 3, (vv[k].y + 8) / 3),
                                          ((vv[kn].x + 5) / 3, (vv[kn].y + 8) / 3)], smooth=True)


build_ground()


# -----------------------------------------------------------------------------
# Timber sanctuary, stairs, brackets and flanking structures
# -----------------------------------------------------------------------------
def add_point(name, loc, color, energy, radius):
    d = bpy.data.lights.new(name, 'POINT')
    d.energy = energy
    d.color = color
    d.shadow_soft_size = radius
    o = bpy.data.objects.new(name, d)
    COLLECTIONS['02'].objects.link(o)
    o.location = loc
    return o


def build_temple():
    c = '02'
    stone_d = G('stone_dark', c)
    stone_l = G('stone_light', c)
    stone_c = G('stone_court', c)
    plaster = G('plaster_old', c)
    lacquer = G('wood_lacquer', c)
    cedar = G('wood_cedar', c)
    dark = G('wood_dark', c)
    roof = G('roof_charcoal', c)
    trim = G('roof_trim', c)
    bronze = G('bronze', c)
    window = G('window_dark', c)
    paper = G('paper', c)
    candle = G('candle', c)
    gold = G('gold_patina', c)
    snow = G('snow', '09')
    icicle = G('icicle', '09')

    # Podium, moulded cap, wooden veranda.
    add_box(stone_d, (0, 15.35, 1.17), (22.7, 12.7, 2.34), grain='z', tile=2.9)
    add_box(stone_c, (0, 15.35, 2.445), (23.25, 13.15, .24), grain='z', tile=2.45)
    add_box(stone_l, (0, 9.12, 2.42), (23.25, .42, .34), grain='z', tile=2.1)
    # Snow resting on the podium lip either side of the swept veranda.
    add_box(snow, (0, 8.70, 2.585), (23.0, .30, .085), grain='x', tile=1.7)
    add_box(cedar, (0, 10.42, 2.62), (21.4, 3.25, .16), grain='x', tile=1.2)
    add_box(dark, (0, 8.84, 2.50), (21.7, .22, .25), grain='x', tile=1.0)
    for x in [-10.4, -6.2, -2.0, 2.0, 6.2, 10.4]:
        add_box(dark, (x, 9.26, 2.43), (.20, .72, .22), grain='y', tile=.8)

    # Wide stone stair, each tread a solid slab.
    steps = 14
    for i in range(steps):
        top = .185 + i * .172
        y = 3.82 + i * .372
        add_box(stone_c if i % 3 else stone_d, (0, y, top - .105), (7.35 - i * .026, .49, .21), grain='z', tile=2.1)
        add_box(stone_l, (0, y - .205, top - .022), (7.35 - i * .026, .075, .055), grain='z', tile=1.6)
        # Wind-drifted snow hugging both ends of every swept tread.
        for side in (-1, 1):
            add_ico(snow, (side * (3.38 - i * .012), y + .02, top + .015), (.42, .235, .075 + .022 * sin(i * 1.7 + side)),
                    deform=.30, seed=9100 + i * 2 + side, subdiv=1, rot=.16 * side, flatten=.3, uv_tile=1.25)
    # Stair cheek walls and carved balustrades.
    for side in (-1, 1):
        xi = side * 3.83
        add_box(stone_d, (xi, 6.26, 1.11), (.38, 6.35, .65), grain='y', tile=2.3, rot_x=-.33)
        prev_top = None
        for i in range(9):
            yy = 3.65 + i * .72
            step_i = max(0, min(steps - 1, int((yy - 3.63) / .372)))
            zz = .185 + step_i * .172
            if i == 0:
                add_box(stone_l, (xi, yy, zz + .56), (.42, .42, 1.12), grain='z', tile=1.15)
                add_ico(stone_l, (xi, yy, zz + 1.25), (.29, .29, .26), deform=.06, seed=8, subdiv=2, uv_tile=1.1)
                add_ico(stone_l, (xi, yy, zz + 1.48), (.15, .15, .2), deform=.04, seed=9, subdiv=1, uv_tile=1)
            else:
                add_box(stone_l, (xi, yy, zz + .48), (.29, .29, .96), grain='z', tile=1.15)
                add_ico(stone_l, (xi, yy, zz + 1.01), (.2, .2, .18), deform=.06, seed=10 + i, subdiv=1, uv_tile=1.1)
            if prev_top is not None:
                add_tube(stone_l, [(xi, yy - .72, prev_top), (xi, yy, zz + .78)], [.085, .085], sides=8, tile=1.2)
                add_tube(stone_l, [(xi, yy - .72, prev_top - .42), (xi, yy, zz + .78 - .42)], [.055, .055], sides=6, tile=1.2)
                add_box(stone_d, (xi, yy - .36, (prev_top + zz + .78) / 2 - .21), (.10, .52, .28), grain='y', tile=1.2)
            prev_top = zz + .78
    # Snow lines riding the sloping stone balustrades.
    for side in (-1, 1):
        xi = side * 3.83
        add_tube(snow, [(xi, 3.62, 1.50), (xi, 5.1, 2.16), (xi, 6.6, 2.88), (xi, 8.1, 3.58), (xi, 9.08, 3.98)],
                 [.06, .075, .085, .09, .07], sides=6, tile=1.1)

    # Front veranda columns with bronze collars and layered bracket sets.
    cols = [-10.12, -8.25, -6.15, -4.06, -2.06, 2.06, 4.06, 6.15, 8.25, 10.12]
    for x in cols:
        add_ico(stone_l, (x, 9.04, 2.79), (.33, .33, .18), deform=.05, seed=int(abs(x) * 10), subdiv=2, uv_tile=1)
        add_tube(lacquer, [(x, 9.04, 2.88), (x + .025, 9.04, 6.4), (x, 9.04, 7.78)], [.235, .205, .18], sides=14, tile=.82)
        for zz, rr in [(4.48, .232), (5.93, .222), (7.52, .25)]:
            add_tube(bronze, [(x, 9.04, zz - .055), (x, 9.04, zz + .055)], [rr, rr], sides=14, tile=.5)
        add_box(lacquer, (x, 9.04, 7.78), (.62, .68, .20), grain='x', tile=.7)
        add_box(dark, (x, 9.02, 7.94), (.92, 1.05, .15), grain='y', tile=.8)
        add_box(lacquer, (x - .36, 8.98, 8.07), (.30, .88, .13), grain='y', tile=.7)
        add_box(lacquer, (x + .36, 8.98, 8.07), (.30, .88, .13), grain='y', tile=.7)
        add_box(dark, (x, 8.98, 8.18), (1.38, .36, .14), grain='x', tile=.8)
        for dx in [-.62, -.32, 0, .32, .62]:
            add_box(cedar, (x + dx, 8.18, 8.22), (.15, .56, .11), grain='y', tile=.7)
            add_box(cedar, (x + dx, 8.27, 8.06), (.12, .15, .23), grain='z', tile=.7)
        # Snow caught on the bracket sets of each column.
        add_ico(snow, (x, 9.16, 8.26), (.40, .36, .095), deform=.26, seed=int(2400 + abs(x) * 37), subdiv=1, rot=.4, uv_tile=1.2)
    for yy, zz, thick in [(9.04, 7.68, .36), (10.15, 7.72, .32), (9.04, 7.30, .24)]:
        add_box(lacquer, (0, yy, zz), (21.1, thick, thick * .92), grain='x', tile=1.35)
    add_box(dark, (0, 9.04, 7.86), (21.8, .24, .16), grain='x', tile=1.25)
    add_box(snow, (0, 9.04, 7.955), (21.0, .31, .125), grain='x', tile=1.7)
    add_box(snow, (0, 10.15, 7.925), (20.3, .25, .105), grain='x', tile=1.7)

    # Enclosed volume, open candlelit portal and screen.
    # Rear and side enclosure leaves a real interior volume behind the open portal.
    add_box(dark, (0, 21.0, 5.33), (21.6, .42, 5.35), grain='z', tile=1.35)
    add_box(dark, (-10.82, 15.8, 5.33), (.38, 10.5, 5.35), grain='z', tile=1.35)
    add_box(dark, (10.82, 15.8, 5.33), (.38, 10.5, 5.35), grain='z', tile=1.35)
    add_box(cedar, (0, 15.5, 2.68), (21.2, 10.8, .14), grain='y', tile=1.35)
    add_box(dark, (0, 20.76, 5.35), (20.6, .12, 4.95), grain='z', tile=1.8)
    wall_y = 10.52
    add_box(window, (0, 13.48, 5.12), (3.55, .06, 4.3), grain='z', tile=2.0)
    add_box(candle, (0, 13.22, 5.12), (3.02, .06, 3.72), grain='z', tile=1.4)
    for xx in [-.86, -.32, .32, .86]:
        add_box(dark, (xx, 12.96, 5.14), (.11, .26, 3.94), grain='z', tile=.7)
    add_box(dark, (0, 12.96, 6.04), (3.25, .26, .10), grain='x', tile=.8)
    add_box(window, (0, 12.75, 4.15), (1.10, .16, 2.7), grain='z', tile=1.2)
    for side in (-1, 1):
        add_box(lacquer, (side * 1.86, 10.18, 5.05), (.88, .12, 4.22), grain='z', tile=1.05, rot=side * .34)
        for zz in [3.35, 3.76, 6.40, 6.76]:
            add_box(dark, (side * 1.86, 10.08, zz), (.80, .07, .10), grain='x', tile=.65, rot=side * .34)
        add_box(gold, (side * 1.91, 10.04, 4.96), (.12, .05, .12), grain='z', tile=.4, rot=side * .34)
    for x in [-1.98, 1.98]:
        add_box(lacquer, (x, 10.24, 5.15), (.40, .62, 5.0), grain='z', tile=1.15)
        add_box(dark, (x, 9.89, 3.26), (.52, .25, .5), grain='z', tile=.8)
    add_box(lacquer, (0, 10.22, 7.75), (4.55, .64, .48), grain='x', tile=1.25)
    add_box(dark, (0, 9.93, 7.30), (4.26, .3, .18), grain='x', tile=1.0)
    for k in range(15):
        xx = -1.72 + k * .245
        add_box(cedar, (xx, 10.05, 7.27), (.055, .11, .38), grain='z', tile=.7)
    for k in range(4):
        xx = -1.14 + k * .76
        add_box(lacquer, (xx, 10.07, 7.05), (.075, .15, .72), grain='z', tile=.7)

    # Side bays: timber wainscot, old plaster, deep lattice windows.
    bays = []
    for i in range(len(cols) - 1):
        a, b = cols[i], cols[i + 1]
        if a < 0 < b:
            continue
        bays.append((a, b))
    for bi, (a, b) in enumerate(bays):
        cxm = (a + b) / 2
        w = b - a
        add_box(plaster, (cxm, wall_y, 5.26), (w - .43, .30, 5.02), grain='z', tile=2.2)
        add_box(dark, (cxm, wall_y - .21, 3.27), (w - .48, .14, 1.08), grain='x', tile=1.1)
        for zz in [3.78, 6.40, 7.24]:
            add_box(lacquer if zz in (3.78, 6.40) else dark, (cxm, wall_y - .25, zz), (w - .35, .23, .16), grain='x', tile=1.1)
        bay_win = w - .76
        win_z = 5.10
        win_h = 1.85
        add_box(paper if bi in (0, 5) else window, (cxm, wall_y - .165, win_z), (bay_win, .05, win_h), grain='z', tile=1.6)
        for xx in [cxm - bay_win / 2, cxm + bay_win / 2]:
            add_box(dark, (xx, wall_y - .235, win_z), (.095, .12, win_h + .23), grain='z', tile=.9)
        for zz in [win_z - win_h / 2, win_z + win_h / 2]:
            add_box(dark, (cxm, wall_y - .235, zz), (bay_win + .1, .13, .10), grain='x', tile=.9)
        nm = max(4, int(bay_win / .22))
        for k in range(1, nm):
            xx = cxm - bay_win / 2 + bay_win * k / nm
            add_box(dark, (xx, wall_y - .22, win_z), (.036, .075, win_h), grain='z', tile=.7)
        for k in range(1, 5):
            zz = win_z - win_h / 2 + win_h * k / 5
            add_box(cedar, (cxm, wall_y - .225, zz), (bay_win, .09, .052), grain='x', tile=.8)
        for xx in (a + (b - a) * .12, b - (b - a) * .12):
            add_box(dark, (xx, wall_y - .22, 5.25), (.085, .12, 4.35), grain='z', tile=.8)
    add_box(dark, (0, 10.17, 7.85), (21.1, .46, .38), grain='x', tile=1.4)
    add_box(lacquer, (0, 10.14, 7.52), (20.7, .34, .22), grain='x', tile=1.35)
    add_box(snow, (0, 10.17, 8.075), (20.9, .42, .13), grain='x', tile=1.8)
    add_box(snow, (0, 10.22, 8.075), (4.65, .62, .15), grain='x', tile=1.5)

    # Sweeping lower roof.
    add_roof(roof, trim, dark, 'Lower roof', (0, 13.65), 11.42, 5.68, 8.14, 2.25,
             angle=0, tile=2.35, ribs=True, rib_spacing=.43, corner=.60, ridge_fraction=.40,
             detail=13, rib_geo=trim, finial=True, cap_mat=MATS['stone_light'],
             snow_geo=snow, snow_thick=.205, icicle_geo=icicle)
    # Upper storey, balcony and lattice clerestory.
    add_box(dark, (0, 14.2, 10.24), (12.9, 4.6, 2.02), grain='z', tile=1.35)
    add_box(cedar, (0, 11.62, 9.38), (13.3, 1.92, .16), grain='x', tile=1.15)
    add_box(lacquer, (0, 10.68, 9.48), (13.4, .20, .20), grain='x', tile=1.1)
    for k in range(33):
        xx = -6.3 + k * .39375
        add_box(dark, (xx, 10.68, 9.70), (.065, .065, .52), grain='z', tile=.7)
    add_box(lacquer, (0, 10.68, 9.98), (13.2, .12, .11), grain='x', tile=1.0)
    add_box(snow, (0, 10.68, 10.06), (13.05, .17, .075), grain='x', tile=1.4)
    upper_cols = [-6.0, -4.4, -2.8, -1.2, 1.2, 2.8, 4.4, 6.0]
    for x in upper_cols:
        add_tube(lacquer, [(x, 12.05, 9.24), (x, 12.05, 11.22)], [.16, .135], sides=10, tile=.75)
    for i in range(len(upper_cols) - 1):
        a, b = upper_cols[i], upper_cols[i + 1]
        xm = (a + b) / 2
        w = b - a - .28
        add_box(paper if i == 3 else window, (xm, 12.32, 10.16), (w, .055, 1.16), grain='z', tile=1.4)
        for zz in [9.55, 10.76]:
            add_box(dark, (xm, 12.23, zz), (w + .12, .13, .11), grain='x', tile=.8)
        for k in range(1, 5):
            xx = a + .14 + w * k / 5
            add_box(dark, (xx, 12.21, 10.16), (.048, .11, 1.18), grain='z', tile=.7)
        if i not in (2, 4):
            for k in range(1, 4):
                add_box(cedar, (xm, 12.2, 9.55 + 1.21 * k / 4), (w, .10, .045), grain='x', tile=.75)
    add_box(lacquer, (0, 12.12, 11.22), (13.0, .42, .30), grain='x', tile=1.2)
    add_box(dark, (0, 12.08, 11.39), (13.4, .36, .22), grain='x', tile=1.1)
    add_box(snow, (0, 12.08, 11.535), (13.2, .38, .10), grain='x', tile=1.6)
    for x in upper_cols:
        add_box(lacquer, (x, 12.04, 11.38), (.42, .50, .17), grain='x', tile=.7)
        add_box(dark, (x, 11.98, 11.55), (.72, .90, .14), grain='y', tile=.75)
        add_box(cedar, (x, 11.78, 11.68), (.92, .32, .12), grain='x', tile=.75)
        add_ico(snow, (x, 11.78, 11.755), (.48, .19, .075), deform=.26, seed=int(3300 + abs(x) * 31), subdiv=1, uv_tile=1.2)

    # Upper roof + central gable break.
    add_roof(roof, trim, dark, 'Upper roof', (0, 14.12), 9.35, 4.44, 11.27, 2.60,
             angle=0, tile=2.2, ribs=True, rib_spacing=.41, corner=.66, ridge_fraction=.46,
             detail=13, rib_geo=trim, finial=True, cap_mat=MATS['stone_light'],
             snow_geo=snow, snow_thick=.225, icicle_geo=icicle)
    add_gable_dormer(roof, trim, dark, plaster, 0, 9.26, 13.1, 11.65, 13.05, 3.30,
                     snow_geo=snow, snow_thick=.15)

    # West side hall: lower and long, closes the courtyard asymmetrically.
    add_box(stone_d, (-13.15, 10.45, .70), (5.0, 13.1, 1.4), grain='z', tile=2.4)
    add_box(stone_c, (-13.15, 10.45, 1.48), (5.25, 13.35, .22), grain='z', tile=2.0)
    add_box(plaster, (-13.15, 10.45, 3.86), (4.05, 11.5, 4.55), grain='z', tile=2.15)
    add_box(dark, (-11.02, 10.45, 3.68), (4.25, 11.85, .24), grain='y', tile=1.2)
    for y in [4.85, 7.2, 9.55, 11.9, 14.25, 16.05]:
        add_box(lacquer, (-10.86, y, 3.92), (.23, .25, 4.55), grain='z', tile=.85)
        add_box(cedar, (-10.86, y, 1.74), (.32, .32, .62), grain='z', tile=1.0)
    for a, b in [(4.85, 7.2), (7.2, 9.55), (9.55, 11.9), (11.9, 14.25)]:
        ym = (a + b) / 2
        add_box(window, (-10.87, ym, 3.96), (.07, b - a - .56, 1.62), grain='z', tile=1.5)
        for k in range(1, 7):
            yy = a + .28 + (b - a - .56) * k / 7
            add_box(dark, (-10.78, yy, 3.96), (.11, .055, 1.7), grain='z', tile=.7)
        add_box(dark, (-10.77, ym, 3.96), (.10, b - a - .5, .055), grain='y', tile=.7)
        add_box(lacquer, (-10.74, ym, 3.0), (.20, b - a - .25, .16), grain='y', tile=1.1)
        add_box(lacquer, (-10.74, ym, 4.88), (.20, b - a - .25, .16), grain='y', tile=1.1)
    add_box(dark, (-10.76, 10.45, 5.62), (4.35, 12.5, .29), grain='y', tile=1.35)
    add_roof(roof, trim, dark, 'West hall roof', (-13.1, 10.45), 9.25, 3.16, 5.82, 1.58,
             angle=pi / 2, tile=2.25, ribs=True, rib_spacing=.44, corner=.48, ridge_fraction=.32,
             detail=11, rib_geo=trim, finial=False, cap_mat=MATS['stone_light'],
             snow_geo=snow, snow_thick=.17, icicle_geo=icicle)

    # East bell tower, two diminishing roofs and bronze finial.
    bx, by = 11.72, 8.62
    add_box(stone_d, (bx, by, .52), (4.4, 4.4, 1.04), grain='z', tile=2.2)
    add_box(stone_c, (bx, by, 1.08), (4.68, 4.68, .18), grain='z', tile=1.9)
    add_box(plaster, (bx, by, 3.08), (2.65, 2.65, 3.78), grain='z', tile=2.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_tube(lacquer, [(bx + sx * 1.42, by + sy * 1.42, 1.16), (bx + sx * 1.42, by + sy * 1.42, 5.05)],
                     [.19, .16], sides=12, tile=.8)
            add_ico(stone_l, (bx + sx * 1.42, by + sy * 1.42, 1.23), (.26, .26, .14), deform=.04, seed=33 + sx + sy, subdiv=1, uv_tile=1)
    for sy in (-1, 1):
        add_box(window, (bx, by + sy * 1.34, 3.35), (1.35, .06, 1.72), grain='z', tile=1.3)
        for k in range(-3, 4):
            add_box(dark, (bx + k * .17, by + sy * 1.40, 3.35), (.055, .10, 1.84), grain='z', tile=.7)
        add_box(dark, (bx, by + sy * 1.40, 3.35), (1.55, .10, .06), grain='x', tile=.7)
        add_box(lacquer, (bx, by + sy * 1.38, 4.78), (3.45, .30, .26), grain='x', tile=1.05)
    for sx in (-1, 1):
        add_box(window, (bx + sx * 1.34, by, 3.35), (.06, 1.35, 1.72), grain='z', tile=1.3)
        for k in range(-3, 4):
            add_box(dark, (bx + sx * 1.40, by + k * .17, 3.35), (.10, .055, 1.84), grain='z', tile=.7)
    add_roof(roof, trim, dark, 'Bell tower lower roof', (bx, by), 2.72, 2.72, 5.02, 1.17,
             angle=0, tile=1.8, ribs=True, rib_spacing=.29, corner=.42, ridge_fraction=.30,
             detail=9, rib_geo=trim, finial=False, cap_mat=MATS['stone_light'],
             snow_geo=snow, snow_thick=.115, icicle_geo=icicle)
    add_box(plaster, (bx, by, 6.92), (1.95, 1.95, 1.76), grain='z', tile=1.7)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_tube(lacquer, [(bx + sx * .92, by + sy * .92, 6.32), (bx + sx * .92, by + sy * .92, 7.86)], [.115, .10], sides=10, tile=.72)
        add_box(window, (bx + sx * .99, by, 7.15), (.055, .72, .90), grain='z', tile=1.2)
        add_box(window, (bx, by + sx * .99, 7.15), (.72, .055, .90), grain='z', tile=1.2)
    add_roof(roof, trim, dark, 'Bell tower upper roof', (bx, by), 2.18, 2.18, 7.80, 1.72,
             angle=0, tile=1.7, ribs=True, rib_spacing=.27, corner=.48, ridge_fraction=.18,
             detail=9, rib_geo=trim, finial=True, cap_mat=MATS['stone_light'],
             snow_geo=snow, snow_thick=.145, icicle_geo=icicle)
    add_tube(bronze, [(bx, by, 9.55), (bx, by, 10.15), (bx, by, 10.75), (bx, by, 11.15)],
             [.15, .20, .105, .014], sides=10, tile=.6)
    for zz, rr in [(9.82, .23), (10.02, .17), (10.26, .13)]:
        add_ico(bronze, (bx, by, zz), (rr, rr, .07), deform=.02, seed=int(zz * 10), subdiv=1, uv_tile=.6)

    # Paper lanterns under the veranda.
    for x in [-7.2, -3.05, 3.05, 7.2]:
        add_tube(dark, [(x, 8.72, 7.25), (x, 8.72, 6.68)], .022, sides=5, tile=.4)
        add_tube(paper, [(x, 8.72, 6.38), (x, 8.72, 6.08), (x, 8.72, 5.68)], [.16, .25, .17], sides=12, tile=.6)
        add_tube(dark, [(x, 8.72, 6.56), (x, 8.72, 6.62)], .19, sides=12, tile=.5)
        add_tube(dark, [(x, 8.72, 5.56), (x, 8.72, 5.46)], .17, sides=12, tile=.5)
        add_ico(snow, (x, 8.72, 6.60), (.19, .19, .055), deform=.2, seed=int(3700 + abs(x) * 53), subdiv=1, uv_tile=1.0)

    add_point('Sanctuary lamp', (0, 12.35, 5.0), (1.0, .43, .18), 180, .65)
    add_point('Veranda lamp west', (-3.05, 8.72, 6.1), (1.0, .46, .2), 28, .35)
    add_point('Veranda lamp east', (3.05, 8.72, 6.1), (1.0, .46, .2), 28, .35)


build_temple()


# -----------------------------------------------------------------------------
# Ancient maples: layered boughs with thousands of real-scan leaf sprays
# -----------------------------------------------------------------------------
def rand_unit(rng):
    u = rng.uniform(-1, 1)
    a = rng.uniform(0, 2 * pi)
    s = sqrt(max(0.0, 1 - u * u))
    return Vector((cos(a) * s, sin(a) * s, u))


def bough(rng, p0, dirv, length, steps, sag, wander):
    pts = [Vector(p0)]
    d = Vector(dirv).normalized()
    p = Vector(p0)
    turn = Vector((0, 0, 0))
    for i in range(steps):
        turn = turn * .55 + rand_unit(rng) * wander
        d = (d + turn + Vector((0, 0, -sag * 2 * (i + 1) / (steps * steps)))).normalized()
        p = p + d * (length / steps)
        pts.append(p.copy())
    return pts, d.normalized()


def add_spray(rng, p, d, out, h, key=None, ub=.05, vb=.5, guard=True):
    T = Vector(d).normalized()
    N = Vector(out) + rand_unit(rng) * .72
    N = N - T * N.dot(T)
    if N.length < 1e-4:
        N = rand_unit(rng)
        N = N - T * N.dot(T)
    N.normalize()
    B = N.cross(T).normalized()
    flip = rng.random() < .5
    if flip:
        B = -B
    c = Vector(p) - T * ((2 * ub - 1) * h) - B * ((2 * vb - 1) * h)
    if guard and abs(c.x) < 3.15 and c.z < 11.15:
        return
    if c.z < .12:
        return
    if key is None:
        r = rng.random()
        if c.z < 7.8 and r < .42:
            key = 'leaf_deep'
        elif r < .20:
            key = 'leaf_amber'
        elif r < .62:
            key = 'leaf_deep'
        elif r < .95:
            key = 'leaf_red'
        else:
            key = 'leaf_fresh'
    # Winter canopy: thinner, with clumps of snow settled on the upper sprays.
    if rng.random() < .26:
        return
    add_leaf_card(G(key, '03'), Vector(p), T, B, h, ub, vb, flip=False)
    if rng.random() < .16:
        sp = Vector(p) + Vector((0, 0, h * .13)) + B * (h * .04)
        add_ico(SNOW, (sp.x, sp.y, sp.z), (h * .25, h * .22, h * .065), deform=.36, seed=rng.randint(1, 999999),
                subdiv=1, rot=rng.uniform(0, 6), uv_tile=1.3)


def build_maple(name, bx, by, seed, inw, size=1.0, snow_on=True):
    rng = random.Random(seed)
    col = '03'
    bark = G('bark', col)
    leanx = -inw * rng.uniform(.16, .32)
    trunk_specs = [(-.15, 0.0), (.45, -.10), (1.25, -.24), (2.18, -.28), (3.05, -.14),
                   (3.88, .08), (4.68, .24), (5.38, .34)]
    trunk = [Vector((bx + leanx * max(0, t) + dx, by + .13 * sin(t * .9 + seed), z))
             for t, (z, dx) in zip([0, .14, .32, .50, .67, .82, .94, 1.0], trunk_specs)]
    trunk_r = [1.08, .82, .68, .61, .56, .51, .44, .32]
    add_tube(bark, trunk, trunk_r, sides=18, tile=1.05)
    for k in range(11):
        a = 2 * pi * k / 11 + rng.uniform(-.18, .18)
        dx, dy = cos(a), sin(a)
        reach = rng.uniform(2.25, 3.35)
        pts = [Vector((bx + dx * .44, by + dy * .44, .68)),
               Vector((bx + dx * .95, by + dy * .95, rng.uniform(.28, .42))),
               Vector((bx + dx * reach * .63 + dy * .16, by + dy * reach * .63 - dx * .16, rng.uniform(.12, .32))),
               Vector((bx + dx * reach, by + dy * reach, -.09))]
        add_tube(bark, pts, [.36, .29, .17, .026], sides=9, tile=.82)
        if snow_on:
            add_ico(SNOW, (pts[1].x, pts[1].y, pts[1].z + .10), (rng.uniform(.42, .62), rng.uniform(.38, .56), rng.uniform(.11, .19)),
                    deform=.30, seed=rng.randint(1, 999999), subdiv=1, rot=rng.uniform(0, 6), uv_tile=1.4)
    for k in range(4):
        dx0 = rng.uniform(-.5, .5)
        pts = [Vector((bx + dx0, by - .40, .95)), Vector((bx + dx0 + rng.uniform(-.6, .6), by - 1.35, .28)),
               Vector((bx + dx0 + rng.uniform(-.9, .9), by - 2.45, .02)), Vector((bx + dx0 + rng.uniform(-.8, .8), by - 3.0, -.08))]
        add_tube(bark, pts, [.25, .16, .08, .018], sides=8, tile=.76)

    def grow(p, dirv, length, radius, depth, lobe, hero_continue=False, steps_override=None):
        steps = steps_override or [10, 8, 6, 5][depth - 1]
        sag = [.17, .20, .16, .11][depth - 1]
        wander = [.052, .075, .09, .105][depth - 1]
        pts, end_dir = bough(rng, p, dirv, length, steps, sag, wander)
        for pi, pp in enumerate(pts):
            if abs(pp.x) < 2.25 and pp.z < 9.7:
                pp.z += (3.0 - pp.z) * .34
                pts[pi] = pp
        n = len(pts) - 1
        radii = [max(.008, radius * (1 - .73 * i / n)) for i in range(n + 1)]
        sides = [13, 10, 7, 5][depth - 1]
        add_tube(bark, pts, radii, sides=sides, tile=.88 if depth < 3 else .66)
        if snow_on:
            # Snow lying along the upper face of every substantial bough.
            step = 1 if depth <= 2 else (2 if depth == 3 else 3)
            for i in range(1, n + 1):
                if i % step:
                    continue
                r_i = radii[i]
                if r_i < .024:
                    continue
                add_ico(SNOW, (pts[i].x, pts[i].y, pts[i].z + r_i * .78),
                        (r_i * 1.50, r_i * 1.34, max(.028, r_i * .50)), deform=.26,
                        seed=rng.randint(1, 999999), subdiv=1, rot=rng.uniform(-.2, .2), uv_tile=1.2)
        if depth < 4:
            nchild = 3 if depth <= 2 else 2
            for k in range(nchild):
                if k == 0:
                    sp = pts[-1]
                    nd = end_dir + rand_unit(rng) * .26
                    if depth == 1 and hero_continue:
                        nd = end_dir + Vector((inw * .30, rng.uniform(-.05, .12), .27)) + rand_unit(rng) * .16
                    elif depth == 1:
                        nd = end_dir + Vector((0, 0, .12)) + rand_unit(rng) * .24
                    nd.z = max(.08, nd.z)
                    nd.normalize()
                    clen = length * (.66 if depth < 3 else .64)
                    cr = radii[-1] * .94 + .004
                else:
                    i = rng.randint(max(1, int(n * .30)), max(2, int(n * .84)))
                    sp = pts[i]
                    side = rand_unit(rng)
                    side = side - end_dir * side.dot(end_dir)
                    if side.length < .01:
                        side = Vector((0, 0, 1))
                    nd = (end_dir * .36 + side.normalized() * rng.uniform(.6, 1.0) + Vector((0, 0, .18))).normalized()
                    clen = length * rng.uniform(.48, .66)
                    cr = max(.009, radii[i] * .64)
                grow(sp, nd, clen, cr, depth + 1, lobe, False)
        if depth >= 2:
            per = 3 if depth == 2 else 2
            for i in range(1, n + 1):
                tangent = (pts[i] - pts[i - 1]).normalized()
                for k in range(per):
                    sd = tangent + rand_unit(rng) * (.82 if depth > 2 else .9)
                    sd.z = rng.uniform(-.13, .12)
                    if sd.length < .01:
                        continue
                    sd.normalize()
                    outv = Vector((sd.x * .82, sd.y * .82, .52 + rng.uniform(-.08, .10))).normalized()
                    h = rng.uniform(.48, .67) * (1.08 if depth == 2 else .93) * (1 + .05 * (size - 1))
                    add_spray(rng, pts[i], sd, outv, h)
            if depth >= 3:
                tip = pts[-1]
                n_tip = 9 if depth == 3 else 12
                for k in range(n_tip):
                    off = rand_unit(rng) * rng.uniform(.10, .56)
                    sd = rand_unit(rng)
                    sd.z = rng.uniform(-.26, .20)
                    if sd.length < .01:
                        sd = Vector((1, 0, .1))
                    sd.normalize()
                    outv = Vector((sd.x * .8, sd.y * .8, .55 + rng.uniform(-.15, .18))).normalized()
                    add_spray(rng, tip + off, sd, outv, rng.uniform(.45, .64))

    if snow_on:
        for k in range(7):
            aa = rng.uniform(0, 2 * pi)
            rr = rng.uniform(.55, 1.45)
            add_ico(SNOW, (bx + cos(aa) * rr, by + sin(aa) * rr, .08 + rng.uniform(0, .04)),
                    (rng.uniform(.5, .95), rng.uniform(.45, .85), rng.uniform(.13, .24)), deform=.3,
                    seed=rng.randint(1, 999999), subdiv=2, rot=rng.uniform(0, 6), uv_tile=1.6)
    hero_start = trunk[-2] + Vector((0, 0, .05))
    hero_dir = Vector((inw * .64, .09, .72)).normalized()
    grow(hero_start, hero_dir, 6.35, .34 * size, 1, 0, True, steps_override=12)
    specs = [
        (Vector((inw * .12, -.63, .78)), 4.75, .30, 3),
        (Vector((inw * .20, .58, .79)), 4.65, .29, 4),
        (Vector((-inw * .58, -.26, .76)), 5.05, .32, 4),
        (Vector((-inw * .62, .36, .70)), 4.75, .30, 5),
        (Vector((-inw * .36, -.12, .94)), 4.85, .29, 5),
        (Vector((-inw * .34, -.58, .72)), 4.35, .28, 4),
        (Vector((inw * .10, .22, .98)), 4.65, .28, 6),
    ]
    for k, (dv, ln, rr, ti) in enumerate(specs):
        grow(trunk[ti], dv.normalized(), ln * size, rr * size, 1, k + 1)
    for k in range(13):
        ap = trunk[rng.randint(4, 7)] + Vector((rng.uniform(-1.5, 1.5), rng.uniform(-1.2, 1.2), rng.uniform(-1, 0)))
        ln = rng.uniform(1.0, 2.9)
        pts = [ap, ap + Vector((rng.uniform(-.15, .15), .04, -ln * .52)),
               ap + Vector((rng.uniform(-.22, .22), .09, -ln))]
        add_tube(bark, pts, [.018, .011, .003], sides=5, tile=.45)


def build_forest_floor():
    rng = random.Random(8871)
    col = '05'
    stone = G('stone_dark', col)
    snow = G('snow', '09')
    patch = G('snow_patch', col)
    litter = G('winter_leaves', col)
    fallen_keys = ['leaf_red', 'leaf_deep', 'leaf_amber', 'leaf_deep', 'leaf_red']

    # Surviving red sprays scattered on the snow near both maples and the shoulders.
    for i in range(540):
        if i < 320:
            bx, by = (-8.75, -.65) if i % 2 == 0 else (8.55, 1.12)
            x = bx + rng.gauss(0, 2.0); y = by + rng.gauss(0, 2.3)
        else:
            side = rng.choice((-1, 1))
            x = side * rng.uniform(2.6, 9.8)
            y = rng.uniform(-13.0, 7.8)
        if abs(x) < 2.4 and y < 3.6:
            continue
        if abs(x) > 10.2:
            continue
        if in_stream(x, y, .55) or (abs(x) < 2.3 and -13.5 < y < -5.0):
            continue
        a = rng.uniform(0, 2 * pi)
        h = rng.uniform(.13, .23)
        T = Vector((cos(a), sin(a), rng.uniform(-.04, .04))).normalized()
        B = Vector((-sin(a), cos(a), rng.uniform(-.05, .05))).normalized()
        p = Vector((x, y, .065 + rng.uniform(0, .025)))
        k = rng.choice(fallen_keys)
        add_leaf_card(G(k, col), p, T, B, h, .05, .5, flip=rng.random() < .5)

    # Wet leaf litter showing through snow near roots and along the clearing.
    for i in range(76):
        side = rng.choice((-1, 1))
        if i < 50:
            bx, by = (-8.75, -.65) if i % 2 == 0 else (8.55, 1.12)
            x = bx + rng.gauss(0, 1.35); y = by + rng.gauss(0, 1.5)
        else:
            x = side * rng.uniform(4.4, 9.6); y = rng.uniform(-12.5, 6.5)
        if abs(x) < 2.5 or abs(x) > 10.0:
            continue
        if in_stream(x, y, .5):
            continue
        add_ico(litter, (x, y, .055), (rng.uniform(.35, .85), rng.uniform(.3, .75), rng.uniform(.025, .045)),
                deform=.34, seed=1100 + i, subdiv=1, rot=rng.uniform(0, 6), uv_tile=1.3)

    # Snow-mounded rocks along the courtyard flanks, plus far drifts beyond the walls.
    rock_specs = []
    for side in (-1, 1):
        rock_specs += [
            ((side * rng.uniform(6.5, 7.3), rng.uniform(-8.8, -7.3), .42), (rng.uniform(1.7, 2.2), rng.uniform(1.3, 1.7), rng.uniform(1.0, 1.3)), 3),
            ((side * rng.uniform(6.5, 7.2), rng.uniform(-4.2, -2.0), .28), (rng.uniform(.8, 1.25), rng.uniform(.65, 1.05), rng.uniform(.5, .76)), 2),
            ((side * rng.uniform(6.4, 7.1), rng.uniform(.4, 2.2), .24), (rng.uniform(.55, .95), rng.uniform(.5, .85), rng.uniform(.42, .66)), 2),
        ]
        for i in range(8):
            x = side * rng.uniform(6.7, 9.7)
            y = rng.uniform(-15.8, 3.4)
            if in_stream(x, y, 1.15) or (abs(x) < 2.6 and -13.8 < y < -4.8):
                continue
            sc = (rng.uniform(.32, .92), rng.uniform(.32, .86), rng.uniform(.26, .68))
            rock_specs.append(((x, y, sc[2] * .30), sc, rng.choice((1, 2))))
        for i in range(9):
            x = side * rng.uniform(15.5, 28.0)
            y = rng.uniform(-18, 25)
            if in_stream(x, y, 1.6):
                continue
            sc = (rng.uniform(.9, 2.2), rng.uniform(.85, 1.9), rng.uniform(.75, 1.7))
            rock_specs.append(((x, y, sc[2] * .28), sc, 2))
    for i, (center, scale, sub) in enumerate(rock_specs):
        add_ico(stone, center, scale, deform=.23, seed=1000 + i, subdiv=sub, rot=rng.uniform(0, 6), flatten=.32, uv_tile=1.8)
        cz = center[2] + scale[2] * .40
        add_ico(snow, (center[0], center[1], cz - scale[2] * .05), (scale[0] * 1.0, scale[1] * .98, scale[2] * .30 + .06),
                deform=.30, seed=2000 + i, subdiv=sub, rot=rng.uniform(0, 6), flatten=.35, uv_tile=1.7)
    # Low wind-blown drifts along the clearing shoulders and courtyard flanks.
    for i in range(42):
        side = rng.choice((-1, 1))
        if i < 22:
            x = side * rng.uniform(2.95, 3.6); y = rng.uniform(-17.0, 3.2)
        else:
            x = side * rng.uniform(4.6, 9.7); y = rng.uniform(-13.0, 6.6)
        if in_stream(x, y, .45) or (abs(x) < 2.9 and -13.7 < y < -4.9):
            continue
        add_ico(snow, (x, y, .065), (rng.uniform(.45, 1.1), rng.uniform(.36, .8), rng.uniform(.09, .21)),
                deform=.3, seed=3000 + i, subdiv=2, rot=rng.uniform(0, 6), uv_tile=1.6)
    for i in range(30):
        x = rng.uniform(-28, 28); y = rng.uniform(-22, 30)
        if abs(x) < 14.5 and -16 < y < 14:
            continue
        if in_stream(x, y, 1.2):
            continue
        gz = ground_z(x, y)
        add_ico(snow, (x, y, gz + .03), (rng.uniform(1.4, 3.2), rng.uniform(1.1, 2.6), rng.uniform(.38, 1.0)),
                deform=.3, seed=3500 + i, subdiv=2, rot=rng.uniform(0, 6), uv_tile=2.2)


build_maple('West ancient maple', -8.75, -.65, 439, 1, size=1.0)
build_maple('East ancient maple', 8.55, 1.12, 983, -1, size=1.04)
build_forest_floor()


# -----------------------------------------------------------------------------
# Weathered stone lanterns and a small bronze votive brazier
# -----------------------------------------------------------------------------
def build_lantern(name, x, y, scale=1.0, glow=True):
    c = '04'
    sd = G('stone_dark', c)
    sl = G('stone_light', c)
    ember = G('ember', c)
    bronze = G('bronze', c)
    bz = .025
    add_box(sd, (x, y, bz + .10 * scale), (.98 * scale, .98 * scale, .22 * scale), grain='z', tile=1.25, rot=0)
    add_box(sl, (x, y, bz + .29 * scale), (.82 * scale, .82 * scale, .18 * scale), grain='z', tile=1.12)
    add_box(sd, (x, y, bz + .43 * scale), (.64 * scale, .64 * scale, .13 * scale), grain='z', tile=1.0)
    add_tube(sl, [(x, y, bz + .45 * scale), (x, y, bz + .70 * scale), (x, y, bz + 1.38 * scale),
                  (x, y, bz + 1.63 * scale), (x, y, bz + 1.76 * scale)],
             [.37 * scale, .30 * scale, .245 * scale, .285 * scale, .35 * scale], sides=12, tile=.9)
    add_tube(bronze, [(x, y, bz + .92 * scale), (x, y, bz + 1.00 * scale)], [.307 * scale, .307 * scale], sides=12, tile=.5)
    add_box(sd, (x, y, bz + 1.84 * scale), (.93 * scale, .93 * scale, .17 * scale), grain='z', tile=1.15)
    add_box(sl, (x, y, bz + 1.95 * scale), (.77 * scale, .77 * scale, .10 * scale), grain='z', tile=1.05)
    zc = bz + 2.39 * scale
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(sd, (x + sx * .32 * scale, y + sy * .32 * scale, zc), (.15 * scale, .15 * scale, .90 * scale), grain='z', tile=.9)
    # Four glowing inward paper panes seated in stone frames.
    for axis in (0, 1):
        for sgn in (-1, 1):
            px, py = x, y
            if axis == 0:
                px += sgn * .34 * scale
                add_box(ember, (px, py, zc), (.035 * scale, .48 * scale, .62 * scale), grain='z', tile=.8)
            else:
                py += sgn * .34 * scale
                add_box(ember, (px, py, zc), (.48 * scale, .035 * scale, .62 * scale), grain='z', tile=.8)
    add_box(sd, (x, y, bz + 2.88 * scale), (1.00 * scale, 1.00 * scale, .18 * scale), grain='z', tile=1.1)
    snow = G('snow', '09')
    add_roof(sd, sl, sd, name + ' cap', (x, y), .84 * scale, .84 * scale, bz + 2.97 * scale, .64 * scale,
             angle=0, tile=1.25, ribs=False, corner=.24 * scale, ridge_fraction=.06, detail=9, finial=True,
             snow_geo=snow, snow_thick=.095 * scale)
    # Thick snow bonnet resting on the lantern cap and heaped around its foot.
    add_ico(snow, (x, y, bz + 3.63 * scale), (.40 * scale, .40 * scale, .17 * scale), deform=.26, seed=int(4100 + abs(x) * 13),
            subdiv=2, rot=.4, uv_tile=1.2)
    add_ico(snow, (x, y, bz + 2.02 * scale), (.47 * scale, .47 * scale, .055 * scale), deform=.25, seed=int(4200 + abs(x) * 17),
            subdiv=1, rot=.2, uv_tile=1.2)
    for k, (dx, dy) in enumerate([(-.42, .2), (.38, -.3), (.05, .46)]):
        add_ico(snow, (x + dx * scale, y + dy * scale, bz + .06 * scale), (.42 * scale, .36 * scale, .15 * scale),
                deform=.3, seed=int(4300 + abs(x) * 19 + k), subdiv=1, rot=k, uv_tile=1.3)
    add_ico(sl, (x, y, bz + 3.64 * scale), (.15 * scale, .15 * scale, .17 * scale), deform=.05, seed=int(abs(x) * 11), subdiv=2, uv_tile=.8)
    if glow:
        add_point(name + ' flame', (x, y, zc), (1.0, .34, .12), 42 * scale, .28 * scale)


build_lantern('West lantern', -5.78, .55, 1.0, True)
build_lantern('East lantern', 5.76, 1.35, 1.03, True)
build_lantern('West inner lantern', -6.35, 7.15, .66, True)
build_lantern('East inner lantern', 6.48, 7.3, .64, True)

# Votive bronze brazier in the foreground.
bc = '04'
add_tube(G('bronze', bc), [(-3.68, -4.45, .08), (-3.68, -4.45, .21), (-3.68, -4.45, .43), (-3.68, -4.45, .52)],
         [.29, .38, .45, .40], sides=18, tile=.7)
for i in range(11):
    rx, ry = random.Random(200 + i).uniform(-.23, .23), random.Random(300 + i).uniform(-.19, .19)
    add_ico(G('ember', bc), (-3.68 + rx, -4.45 + ry, .53 + random.Random(400 + i).uniform(0, .09)),
            (random.Random(500 + i).uniform(.055, .11), random.Random(600 + i).uniform(.05, .1), random.Random(700 + i).uniform(.04, .075)),
            deform=.16, seed=60 + i, subdiv=1, uv_tile=.5)
d = bpy.data.lights.new('Votive embers', 'POINT')
d.energy = 52
d.color = (1.0, .29, .075)
d.shadow_soft_size = .28
o = bpy.data.objects.new('Votive embers', d)
COLLECTIONS[bc].objects.link(o)
o.location = (-3.68, -4.45, .75)


# -----------------------------------------------------------------------------
# Snowveil extension: outer walls, corner pavilions, side galleries, pagoda, rear hall
# -----------------------------------------------------------------------------
MATS['ridge'] = flat('Distant snowy ridge • aerial blue', (0.50, 0.57, 0.70), .95)
SNOW = G('snow', '09')
ICICLE = G('icicle', '09')


def add_wall_cap(x, y0, y1, z_eave, height=.80, half_w=.66):
    roof = G('roof_charcoal', '08')
    trim = G('roof_trim', '08')
    mid = (y0 + y1) / 2
    length = y1 - y0
    slope_len = sqrt(half_w * half_w + height * height)
    ang = atan2(height, half_w)
    for sgn in (-1, 1):
        cx = x + sgn * half_w * .5
        cz = z_eave + height * .5
        add_box(roof, (cx, mid, cz), (slope_len, length, .10), grain='y', tile=2.0, rot_y=sgn * ang)
        add_box(SNOW, (cx + sgn * .018, mid, cz + .135), (slope_len * .965, length - .05, .125), grain='x', tile=1.9, rot_y=sgn * ang)
    add_tube(trim, [(x, y0, z_eave + height + .03), (x, y1, z_eave + height + .03)], [.10, .10], sides=8, tile=1.2)
    add_tube(SNOW, [(x, y0 + .06, z_eave + height + .125), (x, y1 - .06, z_eave + height + .125)], [.12, .12], sides=7, tile=1.4)
    # Eave fascia strips on both sides.
    for sgn in (-1, 1):
        add_tube(trim, [(x + sgn * half_w, y0, z_eave - .02), (x + sgn * half_w, y1, z_eave - .02)], [.085, .085], sides=7, tile=1.2)


def build_corner_pavilion(name, px, py):
    c = '08'
    sd = G('stone_dark', c); sc = G('stone_court', c); sl = G('stone_light', c)
    red = G('wall_red', c); lag = G('wood_lacquer', c); drk = G('wood_dark', c)
    pls = G('plaster_old', c); roof = G('roof_charcoal', c); trim = G('roof_trim', c)
    laq = G('wood_lacquer', c); paper = G('paper', c); win = G('window_dark', c)
    brz = G('bronze', c); cedar = G('wood_cedar', c)
    # Podium and snow rim
    add_box(sd, (px, py, .60), (3.75, 3.75, 1.20), grain='z', tile=2.2)
    add_box(sc, (px, py, 1.30), (4.0, 4.0, .20), grain='z', tile=2.0)
    # body
    add_box(red, (px, py, 2.92), (2.55, 2.55, 2.94), grain='z', tile=1.9)
    add_box(drk, (px, py, 4.38), (3.02, 3.02, .24), grain='x', tile=1.15)
    add_box(drk, (px, py, 1.62), (2.72, 2.72, .20), grain='y', tile=1.15)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_tube(lag, [(px + sx * 1.36, py + sy * 1.36, 1.42), (px + sx * 1.36, py + sy * 1.36, 4.48)], [.17, .15], sides=10, tile=.78)
            add_ico(sl, (px + sx * 1.36, py + sy * 1.36, 1.44), (.25, .25, .12), deform=.05, seed=51 + sx + sy * 3, subdiv=1, uv_tile=1)
    # Glowing lattice windows, front and sides
    for axis in (0, 1):
        for sg in (-1, 1):
            if axis == 0:
                wx, wy = px, py + sg * 1.30
                add_box(paper if sg < 0 else win, (wx, wy, 2.98), (1.25, .06, 1.55), grain='z', tile=1.3)
                for k in range(-3, 4):
                    add_box(drk, (wx + k * .18, wy + sg * .035, 2.98), (.05, .07, 1.64), grain='z', tile=.6)
                for zz in (2.46, 2.98, 3.50):
                    add_box(drk, (wx, wy + sg * .04, zz), (1.36, .07, .055), grain='x', tile=.6)
            else:
                wx, wy = px + sg * 1.30, py
                add_box(win if sg > 0 else paper, (wx, wy, 2.98), (.06, 1.25, 1.55), grain='z', tile=1.3)
                for k in range(-3, 4):
                    add_box(drk, (wx + sg * .035, wy + k * .18, 2.98), (.07, .05, 1.64), grain='z', tile=.6)
                for zz in (2.46, 2.98, 3.50):
                    add_box(drk, (wx + sg * .04, wy, zz), (.07, 1.36, .055), grain='y', tile=.6)
    add_roof(roof, trim, drk, name + ' lower roof', (px, py), 2.74, 2.74, 4.34, 1.16,
             angle=0, tile=1.9, ribs=True, rib_spacing=.34, corner=.50, ridge_fraction=.26,
             detail=10, rib_geo=trim, finial=False, cap_mat=MATS['stone_light'],
             snow_geo=SNOW, snow_thick=.145, icicle_geo=ICICLE)
    add_box(pls, (px, py, 6.18), (1.42, 1.42, 1.32), grain='z', tile=1.6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_tube(lag, [(px + sx * .78, py + sy * .78, 5.52), (px + sx * .78, py + sy * .78, 6.92)], [.10, .09], sides=8, tile=.7)
    for sg in (-1, 1):
        add_box(paper, (px, py + sg * .74, 6.22), (.72, .055, .74), grain='z', tile=1.1)
        add_box(paper, (px + sg * .74, py, 6.22), (.055, .72, .74), grain='z', tile=1.1)
        add_box(drk, (px, py + sg * .78, 6.22), (.86, .07, .06), grain='x', tile=.6)
        add_box(drk, (px + sg * .78, py, 6.22), (.07, .86, .06), grain='y', tile=.6)
    add_roof(roof, trim, drk, name + ' upper roof', (px, py), 1.86, 1.86, 6.86, 1.44,
             angle=0, tile=1.7, ribs=True, rib_spacing=.28, corner=.42, ridge_fraction=.16,
             detail=9, rib_geo=trim, finial=True, cap_mat=MATS['stone_light'],
             snow_geo=SNOW, snow_thick=.15, icicle_geo=ICICLE)
    add_tube(brz, [(px, py, 8.42), (px, py, 8.95), (px, py, 9.42), (px, py, 9.80)], [.12, .16, .085, .012], sides=10, tile=.6)
    for zz, rr in [(8.68, .18), (8.86, .13)]:
        add_ico(brz, (px, py, zz), (rr, rr, .055), deform=.02, seed=int(zz * 10), subdiv=1, uv_tile=.6)
    add_point(name + ' lantern', (px, py, 3.0), (1.0, .40, .16), 22, .4)


def build_side_walls_and_galleries():
    c = '08'
    sd = G('stone_dark', c); sc = G('stone_court', c); sl = G('stone_light', c)
    red = G('wall_red', c); lag = G('wood_lacquer', c); drk = G('wood_dark', c)
    cedar = G('wood_cedar', c); roof = G('roof_charcoal', c); trim = G('roof_trim', c)
    paper = G('paper', c); win = G('window_dark', c)

    wall_specs = [(-13.25, -9.25, 3.95), (13.25, -9.25, 6.15)]
    for wx, y0, y1 in wall_specs:
        mid = (y0 + y1) / 2
        ln = y1 - y0
        add_box(sd, (wx, mid, .58), (.64, ln + .12, 1.16), grain='y', tile=2.2)
        add_box(red, (wx, mid, 2.04), (.46, ln, 2.76), grain='z', tile=2.15)
        add_box(sd, (wx, mid, 3.40), (.70, ln + .14, .14), grain='y', tile=1.9)
        add_wall_cap(wx, y0, y1, 3.46, .78, .68)
        # Occasional tile medallions and snow drifts at the wall foot.
        bn = int(ln / 2.4)
        for k in range(bn):
            yy = y0 + (k + .5) * ln / bn
            add_box(sd, (wx + (.25 if wx < 0 else -.25), yy, 2.15), (.06, .52, .52), grain='z', tile=1.2)

    # Covered galleries (回廊) hugging the inside of each wall.
    gal_specs = [(-1, -8.85, 3.55, 7), (1, -8.85, 5.65, 8)]
    for sgn, y0, y1, ncol in gal_specs:
        ln = y1 - y0
        mid = (y0 + y1) / 2
        xf = sgn * 11.45
        xc = sgn * 10.55
        xw = sgn * 12.95
        add_box(sc, (xf, mid, .17), (2.65, ln + .35, .34), grain='y', tile=2.1)
        add_box(sl, (xc, mid, .37), (.26, ln + .35, .12), grain='y', tile=1.8)
        ys = [y0 + .1 + (ln - .2) * i / (ncol - 1) for i in range(ncol)]
        for yy in ys:
            add_ico(sl, (xc, yy, .50), (.25, .25, .14), deform=.05, seed=int(5100 + abs(yy) * 17), subdiv=2, uv_tile=1.0)
            add_tube(lag, [(xc, yy, .58), (xc, yy, 2.0), (xc, yy, 3.38)], [.155, .14, .13], sides=10, tile=.8)
            add_box(drk, (xc, yy, 3.42), (.40, .42, .18), grain='x', tile=.7)
            add_box(cedar, (xc, yy, 3.24), (.28, .90, .11), grain='y', tile=.7)
            add_box(drk, ((xc + xw) / 2, yy, 3.30), (abs(xw - xc), .16, .17), grain='y', tile=.9)
            # low balustrade on the courtyard side
            add_tube(cedar, [(xc, yy - .92, 1.42), (xc, yy - .92, .82), (xc, yy + .92, .82), (xc, yy + .92, 1.42)],
                     .038, sides=5, tile=.8)
            add_tube(lag, [(xc, yy, 1.42), (xc, yy, 1.46)], .05, sides=5, tile=.5)
        # longitudinal beams
        add_box(lag, (xc, mid, 3.36), (.18, ln, .22), grain='y', tile=1.2)
        add_box(drk, (xw - sgn * .28, mid, 3.42), (.22, ln, .20), grain='y', tile=1.2)
        add_box(lag, (xc, mid, 2.86), (.13, ln, .12), grain='y', tile=1.1)
        # hanging openwork screens between every second column (keeps sightlines open)
        for i in range(0, len(ys) - 1, 2):
            ym = (ys[i] + ys[i + 1]) / 2
            add_box(win, (xc, ym, 2.45), (.05, .92, 1.15), grain='z', tile=1.3)
            for k in range(-2, 3):
                add_box(drk, (xc + sgn * .04, ym + k * .19, 2.45), (.07, .045, 1.22), grain='z', tile=.6)
            for zz in (2.06, 2.45, 2.84):
                add_box(cedar, (xc + sgn * .04, ym, zz), (.07, .98, .05), grain='y', tile=.6)
        # Lean-to roof sloping from wall down to the courtyard columns, with snow cover.
        run = abs(xw - xc) + .55
        rise = 1.02
        ang = atan2(rise, run)
        slope_len = sqrt(run * run + rise * rise)
        rcx = (xw + xc) / 2
        rcz = 3.92
        add_box(roof, (rcx, mid, rcz), (slope_len, ln + .55, .11), grain='y', tile=2.1, rot_y=-sgn * ang)
        add_box(SNOW, (rcx, mid, rcz + .145), (slope_len * .975, ln + .48, .13), grain='x', tile=1.9, rot_y=-sgn * ang)
        # tile ribs
        nr = int(ln / .62)
        for k in range(nr + 1):
            yy = y0 + .15 + (ln - .3) * k / nr
            add_tube(trim, [(xc + sgn * .42, yy, 3.50), (xw, yy, 4.44)], [.036, .040], sides=5, tile=1.1)
        add_tube(trim, [(xc + sgn * .42, y0 - .15, 3.47), (xc + sgn * .42, y1 + .15, 3.47)], [.09, .09], sides=7, tile=1.2)
        # icicles along the gallery eave
        gi = random.Random(610 + sgn)
        yy = y0 - .1
        while yy < y1 + .05:
            if gi.random() < .55:
                ln_i = gi.uniform(.16, .42)
                bx0 = xc + sgn * .44
                add_tube(ICICLE, [(bx0, yy, 3.40), (bx0, yy, 3.40 - ln_i * .4), (bx0, yy, 3.40 - ln_i)], [.032, .020, .003], sides=5, tile=.4)
            yy += gi.uniform(.3, .62)
        # paper lantern glow at gallery midpoints
        for i in range(1, len(ys) - 1, 2):
            ym = (ys[i] + ys[i + 1]) / 2
            add_tube(paper, [(xc, ym, 3.24), (xc, ym, 2.98), (xc, ym, 2.68)], [.13, .21, .14], sides=10, tile=.6)
            add_tube(drk, [(xc, ym, 3.30), (xc, ym, 3.18)], .022, sides=5, tile=.4)
            add_point('Gallery lantern ' + str(int(ym * 10)), (xc, ym, 2.96), (1.0, .42, .17), 14, .28)


def build_pagoda(name, px, py):
    c = '08'
    sd = G('stone_dark', c); sc = G('stone_court', c); sl = G('stone_light', c)
    red = G('wall_red', c); pls = G('plaster_old', c); lag = G('wood_lacquer', c); drk = G('wood_dark', c)
    cedar = G('wood_cedar', c); roof = G('roof_charcoal', c); trim = G('roof_trim', c)
    paper = G('paper', c); win = G('window_dark', c); brz = G('bronze', c)
    # Two-step stone podium and front stair.
    add_box(sd, (px, py, .70), (7.6, 7.6, 1.40), grain='z', tile=2.8)
    add_box(sc, (px, py, 1.48), (8.05, 8.05, .22), grain='z', tile=2.45)
    add_box(sl, (px, py - 3.95, .86), (3.6, 1.2, .5), grain='z', tile=2.2)
    for i in range(7):
        top = 1.60 - i * .215
        yy = py - 4.05 - i * .34
        add_box(sc if i % 2 else sl, (px, yy, top - .10), (2.6 + i * .10, .46, .20), grain='z', tile=1.9)
        for side in (-1, 1):
            add_ico(SNOW, (px + side * (1.6 + i * .05), yy, top + .01), (.42, .22, .075), deform=.3, seed=7100 + i + side, subdiv=1, rot=.1, flatten=.3, uv_tile=1.2)
    # Snow lining the podium lip.
    for sgn in (-1, 1):
        add_box(SNOW, (px, py + sgn * 3.72, 1.625), (8.0, .34, .10), grain='x', tile=1.7)
        add_box(SNOW, (px + sgn * 3.72, py, 1.625), (.34, 8.0, .10), grain='y', tile=1.7)
    tiers = [(4.35, 3.30, 3.92, 1.54, .205), (3.40, 2.72, 2.98, 1.38, .185), (2.60, 2.30, 2.36, 1.32, .175), (1.86, 1.88, 1.80, 1.58, .175)]
    z = 1.60
    for ti, (w, bh, hx, rh, sth) in enumerate(tiers):
        add_box(red, (px, py, z + bh / 2), (w, w, bh), grain='z', tile=1.9)
        for sx in (-1, 1):
            for sy in (-1, 1):
                add_tube(lag, [(px + sx * w / 2, py + sy * w / 2, z - .06), (px + sx * w / 2, py + sy * w / 2, z + bh + .08)], [.165, .14], sides=10, tile=.8)
        add_box(drk, (px, py, z + bh * .875), (w + .18, w + .18, .24), grain='x', tile=1.25)
        add_box(drk, (px, py, z + bh * .10), (w + .14, w + .14, .20), grain='y', tile=1.25)
        # snow ledge around eaves base
        for sgn in (-1, 1):
            add_box(SNOW, (px, py + sgn * (w / 2 + .13), z + .045), (w + .5, .30, .09), grain='x', tile=1.5)
            add_box(SNOW, (px + sgn * (w / 2 + .13), py, z + .045), (.30, w + .5, .09), grain='y', tile=1.5)
        wy = py - w / 2 - .035
        if ti == 0:
            add_box(win, (px, wy, z + bh * .42), (1.12, .07, bh * .62), grain='z', tile=1.3)
            add_box(cedar, (px, wy - .05, z + bh * .78), (1.5, .12, .16), grain='x', tile=.8)
            for sx in (-1, 1):
                add_box(paper, (px + sx * w * .31, wy, z + bh * .52), (w * .17, .06, bh * .40), grain='z', tile=1.2)
                for k in range(-2, 3):
                    add_box(drk, (px + sx * w * .31 + k * w * .034, wy - .035, z + bh * .52), (.045, .07, bh * .42), grain='z', tile=.6)
                add_box(drk, (px + sx * w * .31, wy - .04, z + bh * .52), (w * .19, .07, .05), grain='x', tile=.6)
        else:
            for sx in (-1, 1):
                add_box(paper if (ti + (1 if sx > 0 else 0)) % 2 else win, (px + sx * w * .24, wy, z + bh * .52), (w * .26, .06, bh * .42), grain='z', tile=1.2)
                for k in range(-2, 3):
                    add_box(drk, (px + sx * w * .24 + k * w * .052, wy - .035, z + bh * .52), (.042, .07, bh * .44), grain='z', tile=.6)
            add_box(win, (px, wy, z + bh * .52), (w * .20, .06, bh * .44), grain='z', tile=1.2)
            # paper glow also on east face (visible from the courtyard)
            ex = px + w / 2 + .035
            add_box(paper, (ex, py, z + bh * .52), (.06, w * .24, bh * .42), grain='z', tile=1.2)
            for k in range(-2, 3):
                add_box(drk, (ex + .035, py + k * w * .05, z + bh * .52), (.07, .042, bh * .44), grain='z', tile=.6)
        add_roof(roof, trim, drk, name + ' roof ' + str(ti + 1), (px, py), hx, hx, z + bh - .05, rh,
                 angle=0, tile=2.0 - ti * .12, ribs=True, rib_spacing=.36, corner=.56 - ti * .035, ridge_fraction=.24,
                 detail=11, rib_geo=trim, finial=(ti == len(tiers) - 1), cap_mat=MATS['stone_light'],
                 snow_geo=SNOW, snow_thick=sth, icicle_geo=ICICLE)
        z += bh + rh * .68
    # Sōrin spire with nine rings.
    top = z - 1.58 * .68 + 1.58 - .05
    base_spire = top + .15
    add_tube(brz, [(px, py, base_spire), (px, py, base_spire + 1.0), (px, py, base_spire + 2.6), (px, py, base_spire + 3.6)],
             [.16, .13, .075, .012], sides=10, tile=.65)
    for k in range(7):
        zz = base_spire + .55 + k * .30
        rr = .40 - k * .035
        add_ico(brz, (px, py, zz), (rr, rr, .052), deform=.02, seed=8200 + k, subdiv=1, uv_tile=.5)
    add_ico(sl, (px, py, top + .03), (.24, .24, .16), deform=.04, seed=77, subdiv=2, uv_tile=.8)
    add_point('Pagoda lamp', (px, py - 2.9, 3.3), (1.0, .42, .17), 42, .4)


def build_rear_hall(name, px, py):
    c = '08'
    sd = G('stone_dark', c); sc = G('stone_court', c); sl = G('stone_light', c)
    red = G('wall_red', c); pls = G('plaster_old', c); lag = G('wood_lacquer', c); drk = G('wood_dark', c)
    cedar = G('wood_cedar', c); roof = G('roof_charcoal', c); trim = G('roof_trim', c)
    paper = G('paper', c); win = G('window_dark', c)
    add_box(sd, (px, py, .70), (20.0, 9.8, 1.40), grain='z', tile=2.8)
    add_box(sc, (px, py, 1.48), (20.5, 10.3, .22), grain='z', tile=2.4)
    add_box(red, (px, py, 4.35), (18.6, 8.4, 5.5), grain='z', tile=2.25)
    add_box(drk, (px, py, 7.12), (19.4, 9.0, .30), grain='x', tile=1.3)
    add_box(drk, (px, py, 1.82), (19.0, 8.8, .22), grain='y', tile=1.3)
    yfront = py - 4.24
    # Columns and tall lattice windows on the south facade
    xs = [px - 8.2 + i * 2.34 for i in range(8)]
    for xx in xs:
        add_tube(lag, [(xx, yfront - .22, 1.62), (xx, yfront - .22, 3.6), (xx, yfront - .22, 7.02)], [.22, .19, .17], sides=12, tile=.8)
        add_ico(sl, (xx, yfront - .22, 1.58), (.32, .32, .14), deform=.05, seed=int(9000 + abs(xx) * 13), subdiv=1, uv_tile=1)
        add_box(cedar, (xx, yfront - .22, 6.82), (.62, .70, .16), grain='x', tile=.7)
    for i in range(len(xs) - 1):
        xm = (xs[i] + xs[i + 1]) / 2
        w = xs[i + 1] - xs[i]
        add_box(paper if i in (1, 3, 5) else win, (xm, yfront, 4.35), (w - .62, .06, 3.15), grain='z', tile=1.8)
        for k in range(1, 7):
            add_box(drk, (xm - (w - .62) / 2 + (w - .62) * k / 7, yfront - .04, 4.35), (.055, .08, 3.28), grain='z', tile=.7)
        for zz in (2.98, 4.35, 5.72):
            add_box(drk, (xm, yfront - .045, zz), (w - .5, .08, .075), grain='x', tile=.8)
    add_box(lag, (px, yfront - .22, 3.62), (19.0, .34, .28), grain='x', tile=1.25)
    add_box(SNOW, (px, yfront - .22, 3.80), (18.7, .36, .10), grain='x', tile=1.7)
    add_roof(roof, trim, drk, name + ' roof', (px, py - .4), 11.4, 5.5, 7.05, 2.78,
             angle=0, tile=2.25, ribs=True, rib_spacing=.45, corner=.66, ridge_fraction=.46,
             detail=12, rib_geo=trim, finial=True, cap_mat=MATS['stone_light'],
             snow_geo=SNOW, snow_thick=.235, icicle_geo=ICICLE)
    add_gable_dormer(roof, trim, drk, pls, px, py - 4.9, py - 1.4, 8.48, 10.22, 2.95, snow_geo=SNOW, snow_thick=.155)
    add_point(name + ' lamp', (px, yfront - .5, 4.4), (1.0, .43, .18), 55, .5)


def build_lion(name, x, y, face=-1):
    """Sitting stone guardian lion on a pedestal; face=-1 looks toward -y (south)."""
    c = '04'
    sd = G('stone_dark', c); sl = G('stone_light', c)
    # Pedestal with snow cushion
    add_box(sd, (x, y, .22), (1.18, 1.30, .44), grain='z', tile=1.3)
    add_box(sl, (x, y, .62), (1.02, 1.14, .36), grain='z', tile=1.2)
    add_box(sd, (x, y, .86), (.84, .96, .12), grain='z', tile=1.1)
    add_ico(SNOW, (x, y + .08 * face, .93), (.50, .56, .085), deform=.26, seed=int(9400 + x * 7), subdiv=2, uv_tile=1.3)
    # Haunches and chest
    add_ico(sl, (x, y + .18 * face, 1.24), (.44, .52, .47), deform=.10, seed=31, subdiv=2, uv_tile=1.4)
    add_ico(sl, (x, y - .12 * face, 1.44), (.38, .40, .50), deform=.09, seed=32, subdiv=2, uv_tile=1.4)
    # Front legs planted straight
    for sx in (-1, 1):
        add_tube(sl, [(x + sx * .22, y - .12 * face, 1.58), (x + sx * .24, y - .36 * face, 1.05), (x + sx * .25, y - .44 * face, .95)],
                 [.135, .115, .13], sides=9, tile=.8)
        add_ico(sl, (x + sx * .25, y - .50 * face, .95), (.14, .19, .09), deform=.08, seed=41 + sx, subdiv=1, uv_tile=.9)
    # Head, mane curls, brow, muzzle
    hz = 2.14
    add_ico(sl, (x, y - .18 * face, hz), (.40, .42, .40), deform=.09, seed=33, subdiv=2, uv_tile=1.3)
    for k in range(9):
        ang = pi * (0.12 + 0.76 * k / 8)
        mx = x + cos(ang) * .40 * (1 if k % 2 else -1) * .0
        add_ico(sl, (x + (-.36 + .72 * k / 8), y - .02 * face, hz + .28 - .10 * abs(-1 + 2 * k / 8)),
                (.17, .20, .17), deform=.14, seed=50 + k, subdiv=1, uv_tile=.9)
    for sx in (-1, 1):
        add_ico(sl, (x + sx * .40, y - .06 * face, hz + .08), (.13, .17, .19), deform=.12, seed=61 + sx, subdiv=1, uv_tile=.9)
    add_ico(sl, (x, y - .52 * face, hz - .10), (.26, .24, .22), deform=.08, seed=34, subdiv=2, uv_tile=1.0)
    add_ico(sd, (x, y - .74 * face, hz - .08), (.13, .09, .10), deform=.05, seed=35, subdiv=1, uv_tile=.8)
    for sx in (-1, 1):
        add_ico(sd, (x + sx * .16, y - .59 * face, hz + .07), (.055, .05, .045), deform=.03, seed=36 + sx, subdiv=1, uv_tile=.6)
    # Collar with bronze bell, snow on the head and back
    add_tube(G('bronze', c), [(x - .33, y - .34 * face, 1.72), (x, y - .46 * face, 1.58), (x + .33, y - .34 * face, 1.72)], .065, sides=7, tile=.6)
    add_ico(G('bronze', c), (x, y - .47 * face, 1.55), (.10, .09, .11), deform=.05, seed=37, subdiv=1, uv_tile=.5)
    add_ico(SNOW, (x, y - .16 * face, hz + .36), (.33, .32, .10), deform=.28, seed=int(9500 + x * 5), subdiv=2, uv_tile=1.2)
    add_ico(SNOW, (x, y + .26 * face, 1.66), (.37, .38, .075), deform=.28, seed=int(9600 + x * 5), subdiv=2, uv_tile=1.2)
    # Tail plume against the back
    add_tube(sl, [(x, y + .42 * face, 1.25), (x + .08, y + .52 * face, 1.55), (x - .06, y + .44 * face, 1.86)],
             [.13, .15, .17], sides=8, tile=.8)


def build_censer(x, y):
    """Large bronze tripod incense burner with snow-capped lid and glowing embers."""
    c = '04'
    sd = G('stone_dark', c); sc = G('stone_court', c); sl = G('stone_light', c)
    brz = G('bronze', c); gold = G('gold_patina', c); ember = G('snow_ember', c)
    add_box(sd, (x, y, .16), (2.0, 2.0, .32), grain='z', tile=1.4)
    add_box(sc, (x, y, .37), (1.66, 1.66, .14), grain='z', tile=1.25)
    add_box(sl, (x, y, .51), (1.24, 1.24, .14), grain='z', tile=1.15)
    add_ico(SNOW, (x, y, .60), (.70, .70, .10), deform=.28, seed=9701, subdiv=2, uv_tile=1.3)
    # Three cabriole legs
    for k in range(3):
        a = pi / 2 + k * 2 * pi / 3
        lx, ly = x + cos(a) * .42, y + sin(a) * .42
        add_tube(brz, [(lx, ly, .62), (lx + cos(a) * .12, ly + sin(a) * .12, .84), (x + cos(a) * .34, y + sin(a) * .34, 1.06)],
                 [.075, .095, .12], sides=9, tile=.6)
    # Bowl, rim, handles, lid, snow cap
    add_tube(brz, [(x, y, 1.02), (x, y, 1.16), (x, y, 1.34), (x, y, 1.50), (x, y, 1.56)],
             [.34, .58, .66, .60, .64], sides=20, tile=.7)
    add_tube(gold, [(x, y, 1.545), (x, y, 1.59), (x, y, 1.63)], [.655, .67, .645], sides=20, tile=.55)
    for sx in (-1, 1):
        add_tube(brz, [(x + sx * .58, y, 1.60), (x + sx * .80, y, 1.74), (x + sx * .70, y, 1.86), (x + sx * .55, y, 1.74)],
                 [.065, .06, .055, .05], sides=7, tile=.5)
    add_tube(brz, [(x, y, 1.62), (x, y, 1.74), (x, y, 1.86), (x, y, 1.94)], [.50, .48, .36, .20], sides=18, tile=.6)
    for k in range(8):
        a = k * pi / 4 + .2
        add_box(ember, (x + cos(a) * .34, y + sin(a) * .34, 1.83), (.115, .115, .05), grain='z', tile=.4, rot=a)
    add_ico(brz, (x, y, 1.98), (.16, .16, .13), deform=.05, seed=71, subdiv=2, uv_tile=.6)
    add_tube(gold, [(x, y, 2.06), (x, y, 2.20), (x, y, 2.32)], [.08, .095, .02], sides=9, tile=.5)
    add_ico(SNOW, (x, y, 2.02), (.36, .36, .12), deform=.26, seed=9702, subdiv=2, uv_tile=1.2)
    for k in range(5):
        a = k * 2 * pi / 5 + .4
        add_ico(SNOW, (x + cos(a) * .88, y + sin(a) * .88, .44), (.34, .30, .10), deform=.28, seed=9710 + k, subdiv=1, uv_tile=1.2)
    add_point('Censer embers', (x, y, 1.86), (1.0, .36, .12), 86, .32)


def build_stele(x, y):
    c = '04'
    sd = G('stone_dark', c); sl = G('stone_light', c)
    add_box(sd, (x, y, .22), (1.22, .72, .44), grain='z', tile=1.3)
    add_box(sl, (x, y, .50), (.96, .46, .18), grain='z', tile=1.15)
    add_box(sl, (x + .03, y, 1.42), (.72, .16, 1.72), grain='z', tile=1.25, rot_y=.045)
    add_ico(sl, (x - .08, y, 2.27), (.39, .10, .22), deform=.06, seed=81, subdiv=2, uv_tile=1.0)
    add_box(sd, (x + .035, y - .10, 1.46), (.46, .035, 1.16), grain='z', tile=1.0, rot_y=.045)
    add_box(SNOW, (x - .06, y, 2.40), (.46, .17, .10), grain='x', tile=1.2, rot_y=.045)
    add_ico(SNOW, (x, y + .05, .62), (.58, .34, .09), deform=.28, seed=9801, subdiv=2, uv_tile=1.3)


def build_pine(name, x, y, seed, height=7.4, spread=1.0):
    rng = random.Random(seed)
    c = '09'
    bark = G('bark', c); pine = G('pine', c); snow = G('snow', c); snowg = G('snow_ground', c)
    leanx, leany = rng.uniform(-.35, .35), rng.uniform(-.3, .3)
    tr = [Vector((x, y, -.05)), Vector((x + leanx * .18, y + leany * .18, height * .22)),
          Vector((x + leanx * .45, y + leany * .45, height * .5)), Vector((x + leanx * .72, y + leany * .72, height * .78)),
          Vector((x + leanx * .86, y + leany * .86, height * .97))]
    add_tube(bark, tr, [height * .045, height * .034, height * .024, height * .013, height * .004], sides=10, tile=1.0)
    # Snow at the foot
    for k in range(3):
        add_ico(snowg, (x + rng.uniform(-.7, .7), y + rng.uniform(-.7, .7), .08), (rng.uniform(.7, 1.15), rng.uniform(.65, 1.05), rng.uniform(.16, .28)),
                deform=.3, seed=rng.randint(1, 999999), subdiv=2, rot=rng.uniform(0, 6), uv_tile=1.8)
    tiers = 7
    for ti in range(tiers):
        f = ti / (tiers - 1)
        z = height * (.20 + .72 * f)
        cx = x + leanx * (.25 + .58 * f)
        cy = y + leany * (.25 + .58 * f)
        rr = (1.0 - .78 * f) * height * .20 * spread * rng.uniform(.92, 1.08)
        # dark needles tier
        add_ico(pine, (cx, cy, z), (rr * 1.07, rr * rng.uniform(.98, 1.08), rr * .38), deform=.24, seed=rng.randint(1, 999999), subdiv=2, rot=rng.uniform(0, 6), uv_tile=1.6)
        # snow blanket sitting on top of the tier, leaving dark needles visible below
        add_ico(snow, (cx + rng.uniform(-.08, .08), cy + rng.uniform(-.08, .08), z + rr * .20),
                (rr * .86, rr * rng.uniform(.82, .96), rr * .26), deform=.30, seed=rng.randint(1, 999999), subdiv=2, rot=rng.uniform(0, 6), uv_tile=1.8)
        # drooping snow-laden bough tips around the rim
        nt = 4 if f < .7 else 2
        for k in range(nt):
            a = rng.uniform(0, 2 * pi)
            add_ico(snow, (cx + cos(a) * rr * .82, cy + sin(a) * rr * .82, z - rr * .02),
                    (rr * .34, rr * .28, rr * .16), deform=.3, seed=rng.randint(1, 999999), subdiv=1, rot=a, uv_tile=1.4)
            add_ico(pine, (cx + cos(a) * rr * .86, cy + sin(a) * rr * .86, z - rr * .17),
                    (rr * .36, rr * .30, rr * .12), deform=.3, seed=rng.randint(1, 999999), subdiv=1, rot=a, uv_tile=1.2)
    add_ico(snow, (x + leanx * .86, y + leany * .86, height * .98), (height * .04, height * .04, height * .085), deform=.2, seed=rng.randint(1, 999999), subdiv=1, uv_tile=1.0)


def build_bare_tree(name, x, y, seed, height=6.4):
    rng = random.Random(seed)
    c = '09'
    bark = G('bark', c); snow = G('snow', c)

    def limb(p, dirv, length, radius, depth):
        pts, end_dir = bough(rng, p, dirv, length, [8, 6, 5, 4][depth - 1], [.12, .14, .12, .08][depth - 1], [.07, .09, .11, .12][depth - 1])
        n = len(pts) - 1
        radii = [max(.01, radius * (1 - .72 * i / n)) for i in range(n + 1)]
        add_tube(bark, pts, radii, sides=[10, 7, 5, 4][depth - 1], tile=.8)
        for i in range(1, n + 1):
            if radii[i] > .03 and i % 2 == 0:
                add_ico(snow, (pts[i].x, pts[i].y, pts[i].z + radii[i] * .75), (radii[i] * 1.5, radii[i] * 1.35, radii[i] * .6 + .02),
                        deform=.24, seed=rng.randint(1, 999999), subdiv=1, uv_tile=1.0)
        if depth < 4:
            for k in range(2 if depth == 1 else 3):
                if k == 0:
                    sp, nd, cl = pts[-1], end_dir + rand_unit(rng) * .3, length * .68
                else:
                    i = rng.randint(max(1, int(n * .35)), max(2, int(n * .85)))
                    side = rand_unit(rng); side = side - end_dir * side.dot(end_dir)
                    if side.length < .01:
                        side = Vector((1, 0, 0))
                    sp, nd, cl = pts[i], (end_dir * .4 + side.normalized() * rng.uniform(.65, 1.0) + Vector((0, 0, .2))).normalized(), length * rng.uniform(.5, .68)
                nd.z = max(.16, nd.z)
                limb(sp, nd.normalized(), cl, max(.012, radii[-1] * .72), depth + 1)

    trunk = [Vector((x, y, -.05)), Vector((x + rng.uniform(-.18, .18), y + rng.uniform(-.15, .15), height * .28)),
             Vector((x + rng.uniform(-.35, .35), y + rng.uniform(-.3, .3), height * .56))]
    add_tube(bark, trunk, [height * .034, height * .026, height * .017], sides=9, tile=.95)
    for k in range(3):
        dv = Vector((cos(k * 2.1 + seed) * .55, sin(k * 2.1 + seed) * .55, .78)).normalized()
        limb(trunk[-1], dv, height * .42, height * .015, 1)


def build_distant_ridges():
    ridge = G('ridge', '09')
    specs = [((0, 114, -5), (60, 26, 13)), ((-82, 108, -5), (54, 24, 11)), ((80, 112, -5), (56, 24, 12)),
             ((-134, 128, -6), (60, 26, 14)), ((136, 132, -6), (62, 26, 14))]
    for i, (c, s) in enumerate(specs):
        add_ico(ridge, c, s, deform=.20, seed=6100 + i, subdiv=2, rot=.3 * i, flatten=.25, uv_tile=12.0)


# -----------------------------------------------------------------------------
# v4: Stream, snow shoals, stone arch bridge, reeds and koi
# -----------------------------------------------------------------------------
def build_stream_landscape():
    c = '10'
    g = random.Random(7701)
    pebble = G('pebble', c)
    water = G('riverwater', c)
    snow = G('snow', c)
    ice = G('ice', c)
    stone_l = G('stone_light', c)
    stone_d = G('stone_dark', c)
    stone_c = G('stone_court', c)
    reed = G('reed', c)
    reed_head = G('reed_head', c)
    snow_patch = G('snow_patch', c)

    # --- River bed (PBR river pebbles), slightly below the snow-covered ground ---
    xs = [-38 + 76 * i / 104 for i in range(105)]
    bed_cols = 7
    for ix in range(len(xs) - 1):
        for j in range(bed_cols - 1):
            pts = []
            for xx, jj in ((xs[ix], j), (xs[ix + 1], j), (xs[ix + 1], j + 1), (xs[ix], j + 1)):
                cc = stream_center(xx); ww = stream_half(xx) + .30
                yy = cc + (-ww + 2 * ww * jj / (bed_cols - 1))
                zz = -.585 + .035 * sin(xx * .8 + yy * 1.1) - .05 * (1 - (abs(yy - cc) / ww) ** 2)
                pts.append((xx, yy, zz))
            bed_geo = pebble if (ix // 9 + j) % 3 else stone_d
            bed_geo.quad(pts, [(p[0] / 2.4, p[1] / 2.4) for p in pts], smooth=True)

    # --- Flowing water ribbon: transparency + ripples from the procedural normal map ---
    wxs = [-34 + 68 * i / 120 for i in range(121)]
    wcols = 10
    for ix in range(len(wxs) - 1):
        for j in range(wcols - 1):
            pts = []
            for xx, jj in ((wxs[ix], j), (wxs[ix + 1], j), (wxs[ix + 1], j + 1), (wxs[ix], j + 1)):
                cc = stream_center(xx); ww = stream_half(xx) + .18
                yy = cc + (-ww + 2 * ww * jj / (wcols - 1))
                zz = -.128 + .010 * sin(xx * .92 + yy * 1.35) + .006 * sin(yy * 2.7 - xx * .55)
                pts.append((xx, yy, zz))
            water.quad(pts, [(p[0] / 2.7, p[1] / 2.7) for p in pts], smooth=True)
            # Lower exit faces 3 cm beneath the surface: gives Cycles a real water/air boundary
            # to refract through instead of an infinitely thick glass half-space.
            bpts = [(p[0], p[1], p[2] - .030) for p in reversed(pts)]
            water.quad(bpts, [(p[0] / 2.7, p[1] / 2.7) for p in bpts], smooth=True)

    # --- Snow banks pushed up along both stream shoulders ---
    seed_i = 0
    for side in (-1, 1):
        x = -34.5
        while x < 34.5:
            cc = stream_center(x); ww = stream_half(x)
            # South bank (the camera side of the koi pools) is kept low and set back so
            # the open water stays visible from the main approach.
            in_pool = (3.4 < x < 10.8) or (-10.6 < x < -3.8)
            if side < 0 and in_pool:
                off = ww + g.uniform(.55, 1.02)
                scl = .80
            else:
                off = ww + g.uniform(.22, .78)
                scl = 1.0
            y = cc + side * off
            if abs(x) < 2.75 and abs(y - BRIDGE_Y0) < BRIDGE_HALF + .15:
                x += g.uniform(.34, .52); seed_i += 1; continue
            z = ground_z(x, y)
            sx = g.uniform(.45, .98) * scl; sy = g.uniform(.34, .74) * scl; sz = g.uniform(.12, .24) * scl
            sub = 2 if seed_i % 4 == 0 else 1
            add_ico(snow, (x, y, z + sz * .34), (sx, sy, sz), deform=.32, seed=11000 + seed_i,
                    subdiv=sub, rot=g.uniform(0, 6), flatten=.32, uv_tile=1.7)
            if g.random() < .34:
                # slush tongue overhanging the water edge
                oy = cc + side * (ww + g.uniform(-.18, .16))
                add_ico(snow, (x + g.uniform(-.15, .15), oy, -.085 + g.uniform(0, .025)),
                        (g.uniform(.28, .56), g.uniform(.20, .38), g.uniform(.035, .065)),
                        deform=.34, seed=14000 + seed_i, subdiv=1, rot=g.uniform(0, 6), flatten=.3, uv_tile=1.3)
            x += g.uniform(.36, .60); seed_i += 1

    # --- Dark ice shelves hugging the eddies ---
    for i, x in enumerate([-29.5, -24.8, -19.6, -15.8, -11.4, -7.6, -3.4, 3.6, 7.9, 12.6, 17.2, 22.4, 27.8, 31.5]):
        side = 1 if i % 2 else -1
        cc = stream_center(x); ww = stream_half(x)
        yy = cc + side * (ww - g.uniform(.25, .65))
        add_ico(ice, (x, yy, -.122), (g.uniform(.55, 1.15), g.uniform(.28, .52), .024),
                deform=.36, seed=16000 + i, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.5)

    # --- Pebble shoals (水滩) at the inside bends, with dusting of snow ---
    shoals = [(-14.8, -1, 1.85, .85), (-8.3, 1, 1.55, .72), (4.6, 1, 1.45, .72), (8.2, 1, 1.55, .70),
              (15.4, -1, 1.95, .82), (17.6, 1, 1.65, .75), (-20.6, 1, 1.9, .8), (23.3, -1, 1.55, .68)]
    for i, (sx0, side, sl, sw) in enumerate(shoals):
        cc = stream_center(sx0); ww = stream_half(sx0)
        base_y = cc + side * (ww - .42)
        for k in range(3):
            ox = sx0 + (k - 1) * sl * g.uniform(.42, .60)
            oy = base_y + side * g.uniform(-.15, .30) * k
            sc = (sl * g.uniform(.58, .86), sw * g.uniform(.55, .9), g.uniform(.10, .17))
            add_ico(pebble, (ox, oy, -.23 + .03 * k), sc, deform=.28, seed=17000 + i * 5 + k, subdiv=2,
                    rot=g.uniform(-.35, .35), flatten=.35, uv_tile=1.35)
            if k == 0:
                add_ico(snow, (ox - side * .1, oy + side * .12, -.065), (sc[0] * .58, sc[1] * .48, .055),
                        deform=.32, seed=17500 + i, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.3)
            for q in range(3):
                aa = g.uniform(0, 2 * pi)
                px = ox + cos(aa) * sc[0] * .85; py = oy + sin(aa) * sc[1] * .85
                ps = g.uniform(.12, .28)
                add_ico(stone_d if q % 2 else stone_l, (px, py, -.14 + ps * .55), (ps, ps * g.uniform(.7, 1.0), ps * .62),
                        deform=.28, seed=18000 + i * 20 + k * 5 + q, subdiv=1, rot=g.uniform(0, 6), uv_tile=.9)

    # --- Stream boulders (碣石), clustered at asymmetric positions; snow caps on top ---
    boulders = [(-6.6, .52, .98, .78, .72, 1), (-7.5, .62, .52, .46, .40, 0), (-11.3, 1.28, 1.42, 1.02, .94, 0),
                (-12.25, 1.12, .62, .55, .48, 1), (-16.5, -.88, .98, .78, .68, 0), (5.95, 1.02, 1.22, .94, .82, 1),
                (10.45, .58, .96, .80, .72, 0), (10.35, -.55, .55, .46, .42, 1), (14.8, .82, 1.06, .85, .72, 0),
                (-22.0, -.58, 1.46, 1.02, .90, 1), (21.4, -1.38, 1.32, 1.0, .82, 0), (25.6, .55, .95, .78, .62, 1),
                (-27.8, .62, 1.12, .86, .70, 0)]
    for i, (bx, oy, sx, sy, sz, mat_i) in enumerate(boulders):
        cc = stream_center(bx); yy = cc + oy
        zc = -.58 + sz * .53
        geo = stone_l if mat_i else stone_d
        add_ico(geo, (bx, yy, zc), (sx, sy, sz), deform=.27, seed=19000 + i, subdiv=2,
                rot=g.uniform(0, 6), flatten=.30, uv_tile=1.7)
        add_ico(snow, (bx - sx * .05, yy + sy * .04, zc + sz * .82), (sx * .78, sy * .72, sz * .25 + .04),
                deform=.30, seed=19500 + i, subdiv=2, rot=g.uniform(0, 6), flatten=.25, uv_tile=1.5)
        # wet skirt pebbles at the base
        for q in range(3):
            aa = g.uniform(0, 2 * pi); rr = g.uniform(.75, 1.15)
            ps = g.uniform(.18, .36)
            add_ico(stone_d, (bx + cos(aa) * sx * rr, yy + sin(aa) * sy * rr, -.20 + ps * .35),
                    (ps, ps * .82, ps * .55), deform=.28, seed=19600 + i * 4 + q, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.0)
    # small scattered river stones breaking the current
    for i in range(26):
        x = g.uniform(-30, 30)
        if abs(x) < 3.2:
            continue
        cc = stream_center(x); ww = stream_half(x)
        y = cc + g.uniform(-.78, .78) * ww
        ps = g.uniform(.16, .42)
        add_ico(stone_d if i % 3 else stone_l, (x, y, -.18 + ps * .42), (ps * g.uniform(1.0, 1.4), ps, ps * .68),
                deform=.28, seed=20000 + i, subdiv=1, rot=g.uniform(0, 6), flatten=.22, uv_tile=1.0)
        if ps > .28 and i % 2 == 0:
            add_ico(snow, (x, y, -.18 + ps * .42 + ps * .44), (ps * .8, ps * .66, .055), deform=.3,
                    seed=20500 + i, subdiv=1, rot=g.uniform(0, 6), uv_tile=1.1)

    # --- Dry winter reeds and feathery seed heads along shallow edges ---
    rg = random.Random(8842)
    placed = 0
    tries = 0
    cluster_x = [-27.0, -23.6, -19.4, -16.2, -12.4, -9.4, -6.3, 4.9, 6.7, 10.8, 13.4, 16.9, 19.6, 23.8, 27.3, 30.2]
    for i, cx in enumerate(cluster_x):
        for rep in range(2):
            x = cx + rg.uniform(-.7, .7)
            if abs(x) < 3.4:
                continue
            side = 1 if (i + rep) % 2 else -1
            cc = stream_center(x); ww = stream_half(x)
            y = cc + side * (ww + rg.uniform(-.35, .55))
            basez = max(-.20, ground_z(x, y)) - .02
            n = rg.randint(6, 11)
            for k in range(n):
                bx = x + rg.uniform(-.28, .28); by = y + rg.uniform(-.24, .24)
                basez = max(-.22, ground_z(bx, by)) - .02
                h = rg.uniform(.62, 1.28)
                lx = rg.uniform(-.28, .28); ly = rg.uniform(-.26, .26)
                pts = [(bx, by, basez), (bx + lx * .30, by + ly * .30, basez + h * .40),
                       (bx + lx * .72, by + ly * .72, basez + h * .74),
                       (bx + lx * 1.15 + rg.uniform(-.06, .06), by + ly * 1.15, basez + h)]
                add_tube(reed, pts, [.016, .013, .009, .003], sides=4, tile=.45)
                if rg.random() < .74:
                    add_ico(reed_head, (pts[3][0] + lx * .12, pts[3][1] + ly * .12, pts[3][2] - rg.uniform(.04, .09)),
                            (rg.uniform(.026, .044), rg.uniform(.024, .04), rg.uniform(.07, .12)),
                            deform=.24, seed=22000 + placed, subdiv=1, rot=rg.uniform(0, 6), uv_tile=.35)
                placed += 1

    # --- Snow-dusted boulders around the outer clearing where pines were thinned ---
    cluster_sites = [(-18.6, -17.6, 1.25), (18.2, -18.4, 1.1), (-25.4, -12.2, 1.35), (25.2, -12.9, 1.2),
                     (-24.6, 2.8, 1.45), (25.0, 3.4, 1.3), (-11.9, -19.0, .95), (12.3, -19.5, 1.0),
                     (-28.4, 9.5, 1.5), (29.2, 10.2, 1.35)]
    br = random.Random(9331)
    for ci, (cx, cy, cscale) in enumerate(cluster_sites):
        count = br.choice((3, 4, 4))
        for k in range(count):
            aa = br.uniform(0, 2 * pi); rr = br.uniform(0, .95) * cscale if k else 0
            bx = cx + cos(aa) * rr; by = cy + sin(aa) * rr
            sz = (br.uniform(.55, 1.25) if k else br.uniform(1.05, 1.55)) * cscale
            sx = sz * br.uniform(.95, 1.45); sy = sz * br.uniform(.82, 1.18); sh = sz * br.uniform(.66, .92)
            gz = ground_z(bx, by)
            zc = max(gz, 0.0) + sh * .30
            add_ico(stone_d if k % 2 else stone_l, (bx, by, zc), (sx, sy, sh), deform=.28, seed=23000 + ci * 7 + k,
                    subdiv=2, rot=br.uniform(0, 6), flatten=.32, uv_tile=1.6)
            add_ico(snow, (bx, by, zc + sh * .76), (sx * .86, sy * .82, sh * .26 + .05), deform=.30,
                    seed=23500 + ci * 7 + k, subdiv=2 if k == 0 else 1, rot=br.uniform(0, 6), flatten=.28, uv_tile=1.5)


def build_stone_bridge():
    c = '10'
    g = random.Random(5511)
    stone_l = G('stone_light', c); stone_c = G('stone_court', c); stone_d = G('stone_dark', c)
    snow = G('snow', c); bronze = G('bronze', c); paper = G('paper', c); dark = G('window_dark', c)
    y0 = BRIDGE_Y0; half = BRIDGE_HALF
    XO = 2.04; XI = 1.68
    a = 2.35; zs = -.27; zc = .615

    def deck_z(y):
        t = min(1.0, abs(y - y0) / half)
        return .17 + .96 * (1 - t * t)

    def arch_at(y):
        dy = y - y0
        if abs(dy) > a + 1e-9:
            return None
        return zs + (zc - zs) * sqrt(max(0.0, 1 - (dy / a) ** 2))

    # 1) Spandrel walls, outer faces stone_c and inner faces stone_d, with the arch cut out.
    ys = []
    for i in range(5):
        ys.append(y0 - half + (half - a) * i / 4)
    for i in range(1, 25):
        ys.append(y0 - a + 2 * a * i / 24)
    for i in range(1, 5):
        ys.append(y0 + a + (half - a) * i / 4)

    def wall_face(geo, xface, nrm, ya, yb, bota, botb, topa, topb):
        if nrm > 0:
            pts = [(xface, ya, bota), (xface, yb, botb), (xface, yb, topb), (xface, ya, topa)]
        else:
            pts = [(xface, yb, botb), (xface, ya, bota), (xface, ya, topa), (xface, yb, topb)]
        geo.quad(pts, [(p[1] / 1.8, p[2] / 1.8) for p in pts], smooth=False)

    for sx in (-1, 1):
        for is_inner in (False, True):
            xf = sx * (XI if is_inner else XO)
            geo = stone_d if is_inner else stone_c
            nrm = -sx if is_inner else sx
            for i in range(len(ys) - 1):
                ya_, yb_ = ys[i], ys[i + 1]
                ba, bb = arch_at(ya_), arch_at(yb_)
                # interval entirely inside arch zone?
                if ba is not None and bb is not None:
                    bota, botb = ba, bb
                else:
                    # outside: solid down below water line
                    bota = ba if ba is not None else -.62
                    botb = bb if bb is not None else -.62
                topa = deck_z(ya_) - .30
                topb = deck_z(yb_) - .30
                if topa > bota + .005 and topb > botb + .005:
                    wall_face(geo, xf, nrm, ya_, yb_, bota, botb, topa, topb)

    # 2) Arch intrados (underside vault), downward-facing.
    ths = [pi * k / 26 for k in range(27)]
    xs_ac = [-XI, -XI * .45, 0.0, XI * .45, XI]
    for ix in range(len(xs_ac) - 1):
        for k in range(len(ths) - 1):
            pts = []
            for x, th in ((xs_ac[ix], ths[k]), (xs_ac[ix + 1], ths[k]), (xs_ac[ix + 1], ths[k + 1]), (xs_ac[ix], ths[k + 1])):
                yy = y0 + a * cos(th); zz = zs + (zc - zs) * sin(th) - .012
                pts.append((x, yy, zz))
            stone_d.quad(pts, [(p[0] / 1.8, (p[1] - y0) / 1.8 + .5) for p in pts], smooth=True)

    # 3) Solid deck ribbon under the treads (seals any gaps between slabs).
    for i in range(30):
        ya_ = y0 - half + 2 * half * i / 30; yb_ = y0 - half + 2 * half * (i + 1) / 30
        pts = [(-XO, ya_, deck_z(ya_) - .035), (XO, ya_, deck_z(ya_) - .035),
               (XO, yb_, deck_z(yb_) - .035), (-XO, yb_, deck_z(yb_) - .035)]
        stone_d.quad(pts, [(p[0] / 1.8, p[1] / 1.8) for p in pts], smooth=False)

    # 4) Arch ring stones (voussoirs) and keystone on both faces.
    nv = 15
    for sx in (-1, 1):
        for k in range(nv):
            t0 = pi * k / nv; t1 = pi * (k + 1) / nv; tc = (t0 + t1) / 2
            ny = (zc - zs) * cos(tc); nz = a * sin(tc)
            nl = sqrt(ny * ny + nz * nz); ny /= nl; nz /= nl
            phi = atan2(-ny, nz)
            arc = nl * (t1 - t0)
            yc = y0 + a * cos(tc) + ny * .055
            zcc = zs + (zc - zs) * sin(tc) + nz * .055
            geo = stone_l if (k + (0 if sx > 0 else 1)) % 2 else stone_c
            add_box(geo, (sx * (XO + .012), yc, zcc), (.135, arc * 1.10, .225), grain='z', tile=1.05, rot_x=phi)
        add_box(stone_l, (sx * (XO + .045), y0, zc + .025), (.18, .40, .30), grain='z', tile=1.0)
        # stone imposts at both springers
        for sy in (-1, 1):
            add_box(stone_l, (sx * (XO + .02), y0 + sy * a, zs - .06), (.22, .36, .16), grain='z', tile=1.0)

    # 5) Swept stone steps: 15 risers, three slabs across each with snow shoved to the curbs.
    N = 15
    depth = 2 * half / N
    for i in range(N):
        yy = y0 - half + (i + .5) * depth
        top = deck_z(yy)
        cols = [(-1.43, 1.20), (0.0, 1.60), (1.43, 1.20)]
        for ci, (cxs, wxs_) in enumerate(cols):
            if ci == 1:
                geo = stone_d if (i % 4 == 2) else stone_c
            else:
                geo = stone_l if (i + ci) % 3 else stone_c
            add_box(geo, (cxs, yy, top - .16), (wxs_, depth - .022, .32), grain='z',
                    tile=g.uniform(1.55, 1.85), rot=g.uniform(-.004, .004))
        for sx in (-1, 1):
            add_ico(snow, (sx * 1.83, yy + g.uniform(-.03, .03), top + .030),
                    (g.uniform(.21, .27), depth * g.uniform(.36, .46), g.uniform(.050, .072)),
                    deform=.32, seed=25000 + i * 2 + (0 if sx < 0 else 1), subdiv=1, rot=g.uniform(-.15, .15), uv_tile=1.2)
        if i in (0, N - 1):
            for sx in (-1, 1):
                add_ico(snow, (sx * 1.80, yy, top + .06), (.30, depth * .42, .085), deform=.3,
                        seed=25200 + i + sx, subdiv=1, uv_tile=1.25)

    # 6) Balustrade: carved newel posts, stone panels, top rails and snow ribbons.
    post_dy = [-3.62, -2.42, -1.21, 0.0, 1.21, 2.42, 3.62]
    for sx in (-1, 1):
        rail_x = sx * 1.92
        # continuous snow & stone ribbon along the outer curb of the steps
        curb_pts = [(sx * 2.01, y0 - half + 2 * half * k / 24, deck_z(y0 - half + 2 * half * k / 24) + .035) for k in range(25)]
        add_tube(stone_l, curb_pts, .060, sides=7, tile=1.1)
        snow_pts = [(p[0] - sx * .01, p[1], p[2] + .075) for p in curb_pts]
        add_tube(snow, snow_pts, .048, sides=6, tile=1.0)

        for pidx, dy in enumerate(post_dy):
            yy = y0 + dy
            base = deck_z(yy) + .01
            end_post = pidx in (0, len(post_dy) - 1)
            w = .27 if end_post else .21
            hgt = 1.05 if end_post else .95
            pgeo = stone_l if pidx % 2 == 0 else stone_c
            add_box(stone_c, (rail_x, yy, base + .09), (w + .11, w + .11, .18), grain='z', tile=1.15)
            add_box(pgeo, (rail_x, yy, base + hgt / 2), (w, w, hgt), grain='z', tile=1.05)
            add_box(stone_l, (rail_x, yy, base + hgt - .06), (w + .08, w + .08, .085), grain='z', tile=.9)
            add_ico(stone_l, (rail_x, yy, base + hgt + .035), (.15 if end_post else .125, .15 if end_post else .125, .095),
                    deform=.06, seed=26000 + pidx, subdiv=2, uv_tile=.8)
            add_ico(snow, (rail_x, yy, base + hgt + .105), (.165 if end_post else .135, .165 if end_post else .135, .062),
                    deform=.28, seed=26500 + pidx + (0 if sx < 0 else 9), subdiv=1, uv_tile=1.05)
            if pidx == 0 and end_post:
                # small frosted bridge lamps on the two southern newels
                lz = base + hgt + .20
                add_ico(bronze, (rail_x, yy, lz - .105), (.095, .095, .035), deform=.04, seed=26700 + sx, subdiv=1, uv_tile=.5)
                add_ico(paper, (rail_x, yy, lz), (.092, .092, .115), deform=.05, seed=26710 + sx, subdiv=2, uv_tile=.4)
                add_ico(bronze, (rail_x, yy, lz + .108), (.115, .115, .035), deform=.05, seed=26720 + sx, subdiv=1, uv_tile=.5)
                add_ico(snow, (rail_x, yy, lz + .145), (.11, .11, .035), deform=.28, seed=26730 + sx, subdiv=1, uv_tile=.9)
                add_point('Bridge lantern ' + ('W' if sx < 0 else 'E'), (rail_x, yy, lz), (1.0, .42, .16), 30, .33)

        for bi in range(len(post_dy) - 1):
            y1 = y0 + post_dy[bi]; y2 = y0 + post_dy[bi + 1]
            z1 = deck_z(y1); z2 = deck_z(y2)
            ang = atan2(z2 - z1, y2 - y1)
            seg_len = sqrt((y2 - y1) ** 2 + (z2 - z1) ** 2)
            # carved spandrel panel between posts
            add_box(stone_l if bi % 2 else stone_c, (rail_x, (y1 + y2) / 2, (z1 + z2) / 2 + .44),
                    (.095, seg_len - .14, .50), grain='z', tile=1.35, rot_x=ang)
            # recessed/inlaid medallion on both faces
            for f in (-1, 1):
                add_ico(stone_l if bi % 2 else stone_c, (rail_x + f * .052, (y1 + y2) / 2, (z1 + z2) / 2 + .45),
                        (.022, .108, .108), deform=.06, seed=27000 + bi * 2 + (0 if f < 0 else 1), subdiv=2, uv_tile=.8)
            # round top rail + snow cap, sampled along the slope
            rail_pts = []; snow_pts2 = []
            for k in range(7):
                f = k / 6
                yk = y1 + (y2 - y1) * f
                zk = z1 + (z2 - z1) * f
                rail_pts.append((rail_x, yk, zk + .82))
                snow_pts2.append((rail_x, yk, zk + .82 + .078))
            add_tube(stone_l, rail_pts, .060, sides=8, tile=1.0)
            add_tube(snow, snow_pts2, .048, sides=7, tile=.95)
            add_ico(snow, (rail_x, (y1 + y2) / 2, (z1 + z2) / 2 + .82 + .088), (.062, .20, .05), deform=.30,
                    seed=27500 + bi + (0 if sx < 0 else 11), subdiv=1, uv_tile=1.0)
            # lower curb along deck
            curb2 = [(rail_x, y1 + (y2 - y1) * k / 3, z1 + (z2 - z1) * k / 3 + .115) for k in range(4)]
            add_tube(stone_c, curb2, .048, sides=6, tile=1.0)

        # Abutment cheek blocks at both landings + snow caps.
        for sy in (-1, 1):
            yy = y0 + sy * (half - .06)
            bx = sx * 2.30
            gz = max(0.01, ground_z(bx, yy))
            add_box(stone_d, (bx, yy, gz + .26), (.42, .82, .62), grain='z', tile=1.5)
            add_box(stone_l, (bx, yy, gz + .59), (.50, .90, .12), grain='z', tile=1.4)
            add_ico(snow, (bx, yy, gz + .68), (.32, .47, .085), deform=.3, seed=28000 + sy + sx, subdiv=1, uv_tile=1.3)
            add_ico(snow, (bx + sx * .20, yy - sy * .48, gz + .10), (.55, .55, .19), deform=.32,
                    seed=28100 + sy + sx, subdiv=2, rot=.3 * sx, uv_tile=1.6)


def build_koi():
    c = '10'
    rng = random.Random(5291)
    mats = {
        'white': G('koi_white', c), 'red': G('koi_orange', c), 'kohaku': G('koi_kohaku', c),
        'gold': G('koi_gold', c), 'ink': G('koi_ink', c), 'verm': G('koi_vermilion', c),
    }
    zc = -.295

    def place(x, y, ang, L, kind):
        ca, sa = cos(ang), sin(ang)
        def W(lx, ly, lz=0.0):
            return (x + ca * lx - sa * ly, y + sa * lx + ca * ly, zc + lz)
        prim = {'kohaku': 'white', 'tancho': 'white', 'sanke': 'white', 'showa': 'ink', 'ogon': 'gold', 'orange': 'red'}[kind]
        body_geo = mats[prim]
        # body, head slightly fuller than tail
        add_ico(body_geo, (x, y, zc), (L * .50, L * .165, L * .155), deform=.07, seed=int(abs(x * 100) + 3),
                subdiv=3, rot=ang, uv_tile=.6)
        add_ico(body_geo, W(L * .25, 0, .012), (L * .26, L * .145, L * .135), deform=.05, seed=int(abs(x * 100) + 5),
                subdiv=2, rot=ang, uv_tile=.5)
        # forked tail lobes
        for sg in (-1, 1):
            add_ico(body_geo if prim != 'white' else mats['white'], W(-L * .53, sg * L * .055, .004),
                    (L * .23, L * .026, L * .145), deform=.10, seed=4711 + sg, subdiv=2, rot=ang + sg * .38, uv_tile=.5)
        # dorsal + pectoral fins
        add_ico(body_geo, W(-L * .06, 0, L * .15), (L * .21, L * .020, L * .080), deform=.12, seed=4801, subdiv=2, rot=ang, uv_tile=.5)
        for sg in (-1, 1):
            add_ico(body_geo, W(L * .12, sg * L * .16, -.018), (L * .15, L * .028, L * .070), deform=.12,
                    seed=4810 + sg, subdiv=1, rot=ang + sg * .62, uv_tile=.4)
        # eyes
        for sg in (-1, 1):
            ex, ey, ez = W(L * .365, sg * L * .066, .032)
            add_ico(mats['ink'], (ex, ey, ez), (L * .026, L * .022, L * .026), deform=.03, seed=4900 + sg, subdiv=2, uv_tile=.2)
        # patches (flattened caps sitting just above the back)
        def patch(lx, ly, sx, sy, mat):
            px, py, pz = W(lx, ly, L * .118)
            add_ico(mat, (px, py, pz), (L * sx, L * sy, L * .054), deform=.14,
                    seed=int(abs(x * 77 + lx * 900)) + 7, subdiv=2, rot=ang, uv_tile=.5)
        if kind == 'kohaku':
            patch(.20, .01, .17, .13, mats['kohaku']); patch(-.06, -.015, .21, .125, mats['verm']); patch(-.25, .01, .09, .085, mats['kohaku'])
        elif kind == 'tancho':
            patch(.26, 0, .10, .105, mats['verm']); patch(-.22, .035, .07, .05, mats['ink']); patch(-.33, -.03, .05, .04, mats['ink'])
        elif kind == 'sanke':
            patch(.12, .0, .22, .125, mats['verm']); patch(-.15, .035, .075, .055, mats['ink']); patch(-.28, -.02, .085, .05, mats['ink'])
        elif kind == 'showa':
            patch(.16, -.01, .23, .135, mats['verm']); patch(-.10, .015, .15, .11, mats['white']); patch(-.27, -.02, .11, .085, mats['kohaku'])
        elif kind == 'ogon':
            patch(.10, .0, .24, .12, mats['kohaku']); patch(-.22, .0, .13, .09, mats['gold'])

    fish = [
        (-5.6, -0.58, 0.25, .72, 'kohaku'), (-6.55, .72, 2.62, .56, 'tancho'), (-4.65, 1.02, -2.72, .48, 'showa'),
        (-7.35, -.28, .06, .45, 'ogon'), (-3.35, .38, .52, .62, 'sanke'), (3.55, -.66, -2.72, .64, 'kohaku'),
        (4.65, .56, .42, .52, 'tancho'), (6.45, -.26, 2.86, .58, 'ogon'), (7.65, .86, -.45, .46, 'showa'),
        (3.05, .94, 3.30, .42, 'sanke'), (8.85, -.88, .16, .50, 'kohaku'), (-10.1, .18, .30, .50, 'sanke'),
        (11.3, -1.12, 2.92, .45, 'kohaku'), (1.55, 1.22, -.95, .55, 'verm' if False else 'showa'),
    ]
    for x, dy, ang, L, kind in fish:
        y = stream_center(x) + dy
        place(x, y, ang, L * 1.5, kind)


build_stream_landscape()
build_stone_bridge()
build_koi()

# --- Outer complex layout (asymmetric, layered silhouettes) ---
build_corner_pavilion('South-west corner pavilion', -13.25, -10.8)
build_corner_pavilion('South-east corner pavilion', 13.25, -10.8)
build_side_walls_and_galleries()
build_pagoda('Four-tier pagoda', -18.4, 21.8)
build_rear_hall('Rear dharma hall', 7.9, 27.6)
build_distant_ridges()

# Guardian lions flank the stair foot; bronze censer and stele sit in the forecourt.
build_lion('West guardian lion', -4.95, 3.15, face=-1)
build_lion('East guardian lion', 4.95, 3.15, face=-1)
build_censer(-4.15, -2.55)
build_stele(5.4, -2.35)

# No tall lanterns at the bridge landing: the two frosted newel lamps and four temple lanterns
# leave the pools, shoals and koi open to view.

# Sparse snow pines remain as far framing silhouettes; the dense corner rows are gone.
for i, (px, py, sd_, hh, sp) in enumerate([
        (-18.4, 16.6, 11, 8.8, 1.12), (-23.8, 7.6, 12, 9.8, 1.18), (-28.6, 21.5, 13, 9.2, 1.1),
        (18.6, 15.8, 21, 8.6, 1.12), (24.6, 8.4, 22, 10.0, 1.16), (22.8, 23.2, 23, 9.0, 1.08),
        (-7.2, 39.5, 31, 9.5, 1.12), (10.8, 40.0, 32, 8.6, 1.1), (-31.5, 12.8, 33, 9.6, 1.12),
        (30.5, 14.6, 34, 9.0, 1.1)]):
    build_pine('Snow pine ' + str(i + 1), px, py, sd_, hh, sp)

# Bare winter trees now carry the near silhouettes around the stream and open shoals.
for i, (px, py, sd_, hh) in enumerate([
        (-14.9, -18.6, 201, 6.9), (15.0, -18.9, 202, 6.5), (-20.8, -12.2, 203, 7.6),
        (20.4, -12.9, 204, 7.0), (-28.6, -5.2, 205, 7.2), (28.2, -4.8, 206, 6.8),
        (-11.0, 34.5, 207, 7.0), (17.0, 39.5, 208, 6.6), (-32.6, 28.4, 209, 7.4),
        (32.2, 24.6, 210, 7.0), (-26.2, 14.2, 211, 6.8)]):
    build_bare_tree('Winter bare tree ' + str(i + 1), px, py, sd_, hh)


# -----------------------------------------------------------------------------
# Physically lit dusk, volumetric atmosphere, cameras
# -----------------------------------------------------------------------------
COL_ATM = COLLECTIONS['06']

# --- Real winter-dusk sky: Poly Haven "Winter Lake 01" HDRI (CC0), rotated so its low sun
#     sits front-right at ~7 deg elevation.  Lighting rays see the full HDR; camera rays see
#     the upper sky only, with the snowfield horizon softly veiled so no foreign treeline shows.
HDRI_PATH = os.path.join(ROOT, 'assets_v4', 'pisztyk_2k.hdr')
world = bpy.data.worlds.new('Winter dusk • Pisztyk cloud bank HDRI + rose haze')
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
wout = nt.nodes.new('ShaderNodeOutputWorld')
coord = nt.nodes.new('ShaderNodeTexCoord')
mp = nt.nodes.new('ShaderNodeMapping')
mp.vector_type = 'POINT'
mp.inputs['Rotation'].default_value = (0, 0, -math.radians(78))
nt.links.new(coord.outputs['Generated'], mp.inputs['Vector'])
env = nt.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(HDRI_PATH)
env.image.pack()
nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])

# Ambient / specular lighting from the HDRI (dimmer than camera sky to hold contrast).
bg_light = nt.nodes.new('ShaderNodeBackground')
bg_light.inputs['Strength'].default_value = .42
nt.links.new(env.outputs['Color'], bg_light.inputs['Color'])

# Camera-visible sky: hide the below-horizon snowfield behind a soft dusk haze band.
sep = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(coord.outputs['Generated'], sep.inputs['Vector'])
mask = nt.nodes.new('ShaderNodeMapRange')
mask.clamp = True
mask.interpolation_type = 'SMOOTHSTEP'
mask.inputs['From Min'].default_value = -.015
mask.inputs['From Max'].default_value = .165
mask.inputs['To Min'].default_value = 0.0
mask.inputs['To Max'].default_value = .78
nt.links.new(sep.outputs['Z'], mask.inputs['Value'])
sky_mix = nt.nodes.new('ShaderNodeMixRGB')
sky_mix.blend_type = 'MIX'
sky_mix.inputs['Color1'].default_value = (0.56, 0.37, 0.29, 1)
nt.links.new(mask.outputs['Result'], sky_mix.inputs['Fac'])
sky_hs = nt.nodes.new('ShaderNodeHueSaturation')
sky_hs.inputs['Saturation'].default_value = 1.24
sky_hs.inputs['Value'].default_value = 1.05
sky_hs.inputs['Fac'].default_value = 1.0
nt.links.new(env.outputs['Color'], sky_hs.inputs['Color'])
sky_bc = nt.nodes.new('ShaderNodeBrightContrast')
sky_bc.inputs['Bright'].default_value = .02
sky_bc.inputs['Contrast'].default_value = .40
nt.links.new(sky_hs.outputs['Color'], sky_bc.inputs['Color'])
nt.links.new(sky_bc.outputs['Color'], sky_mix.inputs['Color2'])
sky_cam_col = sky_mix.outputs['Color']
# Add a little luminous haze along the horizon (sun-side weighted) for depth.
glow_dot = nt.nodes.new('ShaderNodeVectorMath')
glow_dot.operation = 'DOT_PRODUCT'
glow_dot.inputs[1].default_value = (0.577, 0.808, 0.127)
nt.links.new(coord.outputs['Generated'], glow_dot.inputs[0])
glow_clamp = nt.nodes.new('ShaderNodeMapRange')
glow_clamp.clamp = True
glow_clamp.inputs['From Min'].default_value = 0.25
glow_clamp.inputs['From Max'].default_value = 1.0
glow_clamp.inputs['To Min'].default_value = 0.0
glow_clamp.inputs['To Max'].default_value = 1.0
nt.links.new(glow_dot.outputs['Value'], glow_clamp.inputs['Value'])
horizon_band = nt.nodes.new('ShaderNodeMath')
horizon_band.operation = 'MULTIPLY'
nt.links.new(glow_clamp.outputs['Result'], horizon_band.inputs[0])
hband_v = nt.nodes.new('ShaderNodeMapRange')
hband_v.clamp = True
hband_v.interpolation_type = 'SMOOTHSTEP'
hband_v.inputs['From Min'].default_value = -.02
hband_v.inputs['From Max'].default_value = .22
hband_v.inputs['To Min'].default_value = 1.0
hband_v.inputs['To Max'].default_value = 0.0
nt.links.new(sep.outputs['Z'], hband_v.inputs['Value'])
nt.links.new(hband_v.outputs['Result'], horizon_band.inputs[1])
hglow = nt.nodes.new('ShaderNodeMixRGB')
hglow.blend_type = 'ADD'
hglow.inputs['Fac'].default_value = .28
hglow.inputs['Color2'].default_value = (1.0, 0.52, 0.27, 1)
nt.links.new(sky_cam_col, hglow.inputs['Color1'])
nt.links.new(horizon_band.outputs['Value'], hglow.inputs['Fac'])
bg_cam = nt.nodes.new('ShaderNodeBackground')
bg_cam.inputs['Strength'].default_value = .92
nt.links.new(hglow.outputs['Color'], bg_cam.inputs['Color'])

lpath = nt.nodes.new('ShaderNodeLightPath')
mixw = nt.nodes.new('ShaderNodeMixShader')
nt.links.new(lpath.outputs['Is Camera Ray'], mixw.inputs['Fac'])
nt.links.new(bg_light.outputs['Background'], mixw.inputs[1])
nt.links.new(bg_cam.outputs['Background'], mixw.inputs[2])
nt.links.new(mixw.outputs['Shader'], wout.inputs['Surface'])
scene.world = world


def light_obj(name, ltype, loc, target, energy, color, size=.5, angle_deg=45, blend=.35):
    d = bpy.data.lights.new(name, ltype)
    d.energy = energy
    d.color = color
    if ltype == 'AREA':
        d.shape = 'DISK'
        d.size = size
    elif ltype == 'SPOT':
        d.spot_size = math.radians(angle_deg)
        d.spot_blend = blend
        d.shadow_soft_size = size
    elif ltype == 'SUN':
        d.angle = math.radians(angle_deg)
    elif ltype == 'POINT':
        d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d)
    COL_ATM.objects.link(o)
    o.location = loc
    if target is not None:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


# The HDRI supplies most of the ambient; the sun lamp only adds crisp, low-angle warmth.
sun = light_obj('Low winter sun', 'SUN', (16.46, 33.86, 8.06), (-2.0, 8.0, 4.0), 5.8, (1.0, .65, .40), angle_deg=2.8)
light_obj('Cool open-sky fill', 'AREA', (-7.0, -11.0, 12.5), (0, 7, 5), 2000, (.58, .72, .98), size=13)
light_obj('Warm courtyard bounce', 'AREA', (9, -7, 4.2), (0, 8, 4), 2200, (1.0, .63, .40), size=8)
# Soft opening in the cloud deck lets cool skylight reach the koi pools and snowmelt.
light_obj('Open sky • stream glint', 'AREA', (0.0, -14.2, 8.2), (0, -12.3, 0.0), 520, (.66, .78, 1.0), size=8)
# Focused warm shafts slant down from the sun side across the stream and courtyard.
light_obj('Beam • east canopy', 'SPOT', (11.2, 12.6, 10.3), (-3.0, -6.6, .30), 11800, (1.0, .70, .41), size=.42, angle_deg=32, blend=.45)
light_obj('Beam • upper gable', 'SPOT', (2.0, 14.8, 9.8), (-2.4, 2.8, .6), 5200, (1.0, .75, .48), size=.34, angle_deg=24, blend=.42)


def fog_material(name, density, color, anisotropy, noise_scale=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    n.nodes.clear()
    out = n.nodes.new('ShaderNodeOutputMaterial')
    vol = n.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (*color, 1)
    vol.inputs['Anisotropy'].default_value = anisotropy
    vol.inputs['Density'].default_value = density
    n.links.new(vol.outputs['Volume'], out.inputs['Volume'])
    if noise_scale:
        noise = n.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = noise_scale
        noise.inputs['Detail'].default_value = 4.0
        noise.inputs['Roughness'].default_value = .62
        mapr = n.nodes.new('ShaderNodeMapRange')
        mapr.inputs['From Min'].default_value = .30
        mapr.inputs['From Max'].default_value = .72
        mapr.inputs['To Min'].default_value = density * .25
        mapr.inputs['To Max'].default_value = density * 2.15
        n.links.new(noise.outputs['Fac'], mapr.inputs['Value'])
        n.links.new(mapr.outputs['Result'], vol.inputs['Density'])
    m['exclude_from_glb'] = True
    return m


def volume_box(name, loc, scale, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.scale = scale
    ob.data.materials.append(material)
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    COL_FX.objects.link(ob)
    ob['exclude_from_glb'] = True
    return ob


COL_FX = bpy.data.collections.new('07 • Render-only Mist (not exported)')
scene.collection.children.link(COL_FX)
fog_m = fog_material('Courtyard mist • heterogeneous', .0036, (.68, .76, .92), .42, .22)
fog_box = volume_box('Volume • breathing courtyard mist', (0, 8, 10), (64, 58, 27), fog_m)

# Low drifting snow haze hugging the courtyard floor.
fog_low_m = fog_material('Ground snow haze • drifting', .0070, (.82, .89, 1.0), .55, .17)
fog_low = volume_box('Volume • ground snow haze', (0, 2, 1.5), (58, 54, 3.2), fog_low_m)

# Warm vapour lifting off the open snowmelt, visible under the bridge and around the shoals.
fog_stream_m = fog_material('Stream vapour • rising off snowmelt', .0090, (.82, .89, 1.0), .50, .34)
fog_stream = volume_box('Volume • stream vapour', (0, STREAM_Y, .55), (28, 8.5, 1.7), fog_stream_m)


def volume_beam(name, start, end, r_start, r_end, density):
    a, b = Vector(start), Vector(end)
    t = (b - a).normalized()
    ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
    u = t.cross(ref).normalized()
    v = t.cross(u).normalized()
    sides = 28
    vs = []
    for p, r in [(a, r_start), (b, r_end)]:
        for j in range(sides):
            ang = 2 * pi * j / sides
            vs.append(tuple(p + (u * cos(ang) + v * sin(ang)) * r))
    faces = [(j, (j + 1) % sides, sides + (j + 1) % sides, sides + j) for j in range(sides)]
    faces += [tuple(range(sides - 1, -1, -1)), tuple(range(sides, 2 * sides))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], faces)
    me.update()
    me.materials.append(fog_material(name + ' medium', density, (.86, .74, .58), .62))
    ob = bpy.data.objects.new(name, me)
    COL_FX.objects.link(ob)
    ob['exclude_from_glb'] = True
    ob.display_type = 'WIRE'
    return ob


volume_beam('Volume • eastern diagonal shaft', (11.0, 12.4, 10.1), (-3.0, -7.2, .28), .22, 3.35, .029)
volume_beam('Volume • gable shaft', (2.0, 14.3, 9.6), (-2.6, 2.4, .55), .12, 1.55, .024)
volume_beam('Volume • thin left veil', (-8.5, 12.0, 9.5), (1.4, 0.0, .3), .10, 1.3, .017)

# Cameras.
cam_d = bpy.data.cameras.new('Camera • realistic reference')
cam = bpy.data.objects.new('Camera • realistic reference', cam_d)
COL_ATM.objects.link(cam)
cam.location = (.55, -27.5, 6.0)
target = Vector((0, 4.8, 4.2))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam_d.lens = 22.5
cam_d.sensor_width = 36
cam_d.dof.use_dof = True
focus = bpy.data.objects.new('Focus • temple threshold', None)
COL_ATM.objects.link(focus)
focus.location = (0, 10.8, 5.0)
cam_d.dof.focus_object = focus
cam_d.dof.aperture_fstop = 8.0
scene.camera = cam


def make_camera(name, loc, tgt, lens):
    d = bpy.data.cameras.new(name)
    o = bpy.data.objects.new(name, d)
    COL_ATM.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    d.lens = lens
    d.sensor_width = 36
    return o


make_camera('Camera • courtyard walk', (0.25, -11.4, 2.95), (0.4, 8.6, 5.2), 27)
make_camera('Camera • architectural rise', (23.5, -26.5, 16.6), (-1.2, 10.8, 4.4), 29.5)
make_camera('Camera • beneath the maple', (-4.9, -3.1, 1.95), (-8.4, 1.5, 7.6), 33)
make_camera('Camera • pagoda and outer court', (1.8, -4.6, 6.8), (-17.0, 21.0, 12.0), 23.5)
make_camera('Camera • bridge and koi', (8.8, -16.2, 1.85), (2.2, -12.0, .45), 34)
scene.render.filepath = os.path.join(OUT, 'preview_v4.png' if QUICK else 'Crimson_Sanctuary_Snow_v4.png')
scene.view_settings.exposure = .52
scene['Title'] = '雪隐古寺 · 溪桥锦鲤 / Snowveil Sanctuary — Bridge over Snowmelt'
scene['Assets'] = 'Poly Haven Winter Lake 01 HDRI + snow/pebble PBR (CC0); floraZia Japanese maple scans (CC0) via billpwchan/sakura-fantasy'
scene['Rendering'] = 'Cycles / OptiX / AgX / HDRI sky / physical volumes'

# -----------------------------------------------------------------------------
# Materialize merged builders, pack resources, save, export, render
# -----------------------------------------------------------------------------
print('BUILDING_GEOMETRY', len(BUILDERS))
tris_before = 0
for (coll, key), geo in BUILDERS.items():
    collection = COLLECTIONS[coll if coll in COLLECTIONS else coll[:2]]
    ob = geo.build(collection)
    if ob and 'RiverWater' in geo.mat.name:
        ob.visible_shadow = False
    if ob:
        tris_before += sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)

# Embedded reference for future editing, hidden from render.
ref_path = os.path.join(ROOT, 'web', 'assets', 'reference.png')
if os.path.exists(ref_path):
    im = bpy.data.images.load(ref_path, check_existing=True)
    im.name = 'REFERENCE • Red maple courtyard'
    im.pack()
    im.use_fake_user = True
notes = bpy.data.texts.new('START HERE • Snowveil v4 Bridge')
notes.write('SNOWVEIL SANCTUARY v4 / 雪隐古寺 · 溪桥锦鲤\n\nGeometry is merged by material into editable semantic meshes.\nCollection 10 holds the stone arch bridge, stream, shoals, reeds and koi.\nCollection 07 contains render-only volumetric mist, snow haze and stream vapour; excluded from GLB.\nWorld uses Poly Haven Winter Lake 01 HDRI (CC0); F12 renders the active camera.\nLeaf sprays and bark are from floraZia CC0 scans via Sakura Fantasy.\nSnow, pebble, timber, plaster, slate and stone are Poly Haven CC0 scans.\n')

# Export only opaque/leaf mesh objects; lights, cameras and volume objects stay Blender-only.
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
    if ob.type == 'MESH' and not ob.get('exclude_from_glb', False) and ob.users_collection[0] != COL_FX:
        ob.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'Crimson_Sanctuary_Snow_v4.blend'))
print('EXPORTING_GLB')
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'web', 'assets', 'crimson_sanctuary_snow_v4.glb'),
                          export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                          export_cameras=False, export_lights=False, export_image_format='AUTO')
print('TRIANGLES', tris_before)
print('RENDERING', scene.render.resolution_x, scene.render.resolution_y, scene.cycles.samples)
bpy.ops.render.render(write_still=True)
print('SNOWVEIL_V4_BRIDGE_COMPLETE')
