"""v6 供桌 — procedural high-detail altar assets for the 雪隐签亭 (Blender 4.5, meters, Z-up).
Coordinates: pavilion-local JS frame (x right, y up, z toward viewer/front); Blender Y = -JS z.
Exports output_v6/altar.glb with:
  altar_static : joined table + cloth + 五供 + offerings + book + seal set + stick tray + plinth tools
  tube         : bamboo 签筒 (origin at base centre)
  stick        : one bamboo 签 (origin at centre, +Z up), cloned 16x and driven by cannon-es in the web
  fx_*         : empties marking incense embers, candle wicks, censer smoke, censer centre
"""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Euler, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'output_v6', 'tex_out')
OUT = os.path.join(ROOT, 'output_v6', 'altar.glb')
random.seed(2027)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materials
def img(fn, cs='sRGB'):
    im = bpy.data.images.load(os.path.join(TEX, fn), check_existing=True)
    im.colorspace_settings.name = cs
    return im


def pmat(name, diff=None, nor=None, rough=None, color=(1, 1, 1, 1), metallic=0.0, rough_val=0.5,
         emit=None, emit_strength=1.0, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = color
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = rough_val
    if diff:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(diff)
        nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
        if alpha:
            nt.links.new(n.outputs['Alpha'], b.inputs['Alpha'])
    if rough:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(rough, 'Non-Color')
        nt.links.new(n.outputs['Color'], b.inputs['Roughness'])
    if nor:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(nor, 'Non-Color')
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if emit:
        b.inputs['Emission Color'].default_value = emit
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha:
        try: m.blend_method = 'BLEND'
        except Exception: pass
    m.use_backface_culling = not alpha
    return m


M = {}
M['walnut'] = pmat('walnut', 'walnut_diff.jpg', 'walnut_nor.jpg', 'walnut_rough.jpg', rough_val=0.42)
M['darkwood'] = pmat('darkwood', 'darkwood_diff.jpg', 'darkwood_nor.jpg', rough_val=0.55)
M['brocade'] = pmat('brocade', 'cloth_brocade_diff.jpg', 'cloth_brocade_nor.jpg', 'cloth_brocade_rough.jpg', rough_val=0.72)
M['decal_medal'] = pmat('decal_medal', 'cloth_medallion.png', rough_val=0.55, alpha=True)
M['decal_band'] = pmat('decal_band', 'cloth_band.png', rough_val=0.6, alpha=True)
M['bronze'] = pmat('bronze', 'bronze_diff.jpg', None, 'bronze_rough.jpg', metallic=0.85, rough_val=0.42)
M['brass'] = pmat('brass', 'bronze_diff.jpg', None, 'bronze_rough.jpg', color=(1.15, 0.98, 0.72, 1), metallic=0.92, rough_val=0.3)
M['bronze_dark'] = pmat('bronze_dark', 'bronze_diff.jpg', None, 'bronze_rough.jpg', color=(0.62, 0.58, 0.52, 1), metallic=0.75, rough_val=0.52)
M['bamboo_tube'] = pmat('bamboo_tube', 'bamboo_tube_diff.jpg', 'bamboo_nor.jpg', 'bamboo_rough.jpg', rough_val=0.55)
M['bamboo_stick'] = pmat('bamboo_stick', 'bamboo_stick_diff.jpg', None, None, rough_val=0.58)
M['tube_label'] = pmat('tube_label', 'tube_label_diff.jpg', None, None, rough_val=0.72)
M['candle'] = pmat('candle_wax', None, None, None, color=(0.33, 0.026, 0.022, 1), rough_val=0.40)
M['wick'] = pmat('wick', None, None, None, color=(0.05, 0.04, 0.03, 1), rough_val=0.9)
M['porcelain'] = pmat('porcelain', None, None, None, color=(0.90, 0.88, 0.83, 1), rough_val=0.12)
M['porcelain_blue'] = pmat('porcelain_blue', None, None, None, color=(0.16, 0.26, 0.42, 1), rough_val=0.16)
M['paper_book'] = pmat('paper_book', 'book_pages_diff.jpg', None, None, rough_val=0.86)
M['paper_plain'] = pmat('paper_plain', None, None, None, color=(0.83, 0.77, 0.64, 1), rough_val=0.88)
M['cover_blue'] = pmat('cover_blue', None, None, None, color=(0.045, 0.075, 0.13, 1), rough_val=0.8)
M['apple'] = pmat('apple', None, None, None, color=(0.42, 0.045, 0.032, 1), rough_val=0.30)
M['apple_blush'] = pmat('apple_blush', None, None, None, color=(0.58, 0.20, 0.05, 1), rough_val=0.32)
M['orange'] = pmat('orange', None, None, None, color=(0.66, 0.24, 0.025, 1), rough_val=0.46)
M['persimmon'] = pmat('persimmon', None, None, None, color=(0.56, 0.10, 0.02, 1), rough_val=0.34)
M['calyx'] = pmat('calyx', None, None, None, color=(0.18, 0.17, 0.07, 1), rough_val=0.72)
M['stem'] = pmat('stem', None, None, None, color=(0.20, 0.12, 0.06, 1), rough_val=0.85)
M['cake'] = pmat('cake', None, None, None, color=(0.88, 0.80, 0.62, 1), rough_val=0.62)
M['ash'] = pmat('ash', None, None, None, color=(0.42, 0.40, 0.37, 1), rough_val=0.95)
M['incense'] = pmat('incense', None, None, None, color=(0.38, 0.20, 0.09, 1), rough_val=0.85)
M['ember'] = pmat('ember', None, None, None, color=(1.0, 0.35, 0.08, 1), rough_val=0.6, emit=(1.0, 0.28, 0.05, 1), emit_strength=6.0)
M['tea'] = pmat('tea', None, None, None, color=(0.36, 0.16, 0.04, 1), rough_val=0.05)
M['wine'] = pmat('wine', None, None, None, color=(0.72, 0.58, 0.32, 1), rough_val=0.05)
M['bark'] = pmat('bark', 'darkwood_diff.jpg', None, None, color=(0.42, 0.36, 0.32, 1), rough_val=0.9)
M['blossom_red'] = pmat('blossom_red', None, None, None, color=(0.62, 0.06, 0.08, 1), rough_val=0.55)
M['blossom_pink'] = pmat('blossom_pink', None, None, None, color=(0.85, 0.45, 0.52, 1), rough_val=0.55)
M['berry'] = pmat('berry', None, None, None, color=(0.62, 0.035, 0.03, 1), rough_val=0.28)
M['leaf_green'] = pmat('leaf_green', None, None, None, color=(0.10, 0.20, 0.11, 1), rough_val=0.7)
M['snow'] = pmat('snow', None, None, None, color=(0.93, 0.95, 0.98, 1), rough_val=0.9)
M['cushion_red'] = pmat('cushion_red', 'cloth_brocade_diff.jpg', None, None, rough_val=0.8)
M['seal_paste'] = pmat('seal_paste', None, None, None, color=(0.62, 0.045, 0.03, 1), rough_val=0.55)
M['seal_stone'] = pmat('seal_stone', None, None, None, color=(0.62, 0.50, 0.36, 1), rough_val=0.28)
M['gold_thread'] = pmat('gold_thread', None, None, None, color=(0.84, 0.63, 0.32, 1), metallic=0.72, rough_val=0.36)

# ---------------------------------------------------------------- mesh helpers
PARTS = []          # static parts to be joined
TUBE_PARTS = []
STICK_PARTS = []


def new_obj(name, verts, faces, mat, uvs=None, smooth=False, loc=(0, 0, 0), rot=(0, 0, 0), bucket=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if uvs is not None:
        uv = me.uv_layers.new(name='UVMap')
        for li, l in enumerate(me.loops):
            uv.data[li].uv = uvs[l.vertex_index] if not isinstance(uvs, list) or len(uvs) == len(verts) else uvs[li]
    if smooth:
        for p in me.polygons: p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc; ob.rotation_euler = Euler(rot, 'XYZ')
    scene.collection.objects.link(ob)
    (bucket if bucket is not None else PARTS).append(ob)
    return ob


def box_uv_apply(ob, scale=1.0, offset=(0, 0, 0)):
    me = ob.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = ob.data.vertices[me.loops[li].vertex_index].co
            if ax == 2: u, v = co.x, co.y
            elif ax == 0: u, v = co.y, co.z
            else: u, v = co.x, co.z
            uv[li].uv = (u * scale + offset[0], v * scale + offset[1])


def box(name, size, loc, mat, bevel=0.004, uv_scale=1.0, rot=(0, 0, 0), bucket=None, segs=2):
    """Axis aligned box in Blender coords with bevelled edges + box projection UVs."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45), segments=segs, affect='EDGES', profile=0.6)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = Euler(rot, 'XYZ')
    scene.collection.objects.link(ob)
    box_uv_apply(ob, uv_scale)
    (bucket if bucket is not None else PARTS).append(ob)
    return ob


def lathe(name, profile, mat, seg=28, loc=(0, 0, 0), rot=(0, 0, 0), uv=(2.0, 1.0), cap_top=True, cap_bot=True,
          smooth=True, bucket=None, scale=(1, 1, 1)):
    """Revolve [(r, z), ...] around Z. r=0 points collapse to axis vertices."""
    verts, uvs = [], []
    rings = []
    zlen = 0.0
    prev = None
    for (r, z) in profile:
        if prev is not None: zlen += math.hypot(r - prev[0], z - prev[1])
        prev = (r, z)
        if r <= 1e-5:
            rings.append([len(verts)]); verts.append((0, 0, z * scale[2])); uvs.append((0.5, zlen * uv[1]))
        else:
            ring = []
            for i in range(seg):
                a = i / seg * math.pi * 2
                ring.append(len(verts))
                verts.append((math.cos(a) * r * scale[0], math.sin(a) * r * scale[1], z * scale[2]))
                uvs.append((i / seg * uv[0], zlen * uv[1]))
            rings.append(ring)
    faces = []
    for k in range(len(rings) - 1):
        A, B = rings[k], rings[k + 1]
        if len(A) == 1 and len(B) == 1: continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(A) == 1: faces.append((A[0], B[j], B[i]))
            elif len(B) == 1: faces.append((A[i], A[j], B[0]))
            else: faces.append((A[i], A[j], B[j], B[i]))
    if cap_bot and len(rings[0]) > 1: faces.append(tuple(reversed(rings[0])))
    if cap_top and len(rings[-1]) > 1: faces.append(tuple(rings[-1]))
    return new_obj(name, verts, faces, mat, uvs=uvs, smooth=smooth, loc=loc, rot=rot, bucket=bucket)


def sphere_mesh(r=1.0, seg=20, rings=12, scale=(1, 1, 1), uv_rep=(1, 1)):
    verts, uvs, faces = [], [], []
    for j in range(rings + 1):
        phi = math.pi * j / rings
        for i in range(seg):
            th = 2 * math.pi * i / seg
            verts.append((r * math.sin(phi) * math.cos(th) * scale[0], r * math.sin(phi) * math.sin(th) * scale[1], r * math.cos(phi) * scale[2]))
            uvs.append((i / seg * uv_rep[0], 1 - j / rings * uv_rep[1]))
    for j in range(rings):
        for i in range(seg):
            a = j * seg + i; b = j * seg + (i + 1) % seg; c = (j + 1) * seg + i; d = (j + 1) * seg + (i + 1) % seg
            faces.append((a, b, d, c))
    return verts, faces, uvs


def sphere(name, r, loc, mat, seg=20, rings=12, scale=(1, 1, 1), rot=(0, 0, 0), bucket=None, uv_rep=(1, 1)):
    v, f, u = sphere_mesh(r, seg, rings, scale, uv_rep)
    return new_obj(name, v, f, mat, uvs=u, smooth=True, loc=loc, rot=rot, bucket=bucket)


def torus(name, R, r, loc, mat, rot=(0, 0, 0), major=24, minor=8, bucket=None, arc=math.pi * 2):
    verts, uvs, faces = [], [], []
    for i in range(major + 1):
        a = arc * i / major
        for j in range(minor):
            b = 2 * math.pi * j / minor
            x = (R + r * math.cos(b)) * math.cos(a); y = (R + r * math.cos(b)) * math.sin(a); z = r * math.sin(b)
            verts.append((x, y, z)); uvs.append((i / major * 3, j / minor * 1))
    for i in range(major):
        for j in range(minor):
            a = i * minor + j; b = i * minor + (j + 1) % minor; c = (i + 1) * minor + j; d = (i + 1) * minor + (j + 1) % minor
            faces.append((a, c, d, b))
    return new_obj(name, verts, faces, mat, uvs=uvs, smooth=True, loc=loc, rot=rot, bucket=bucket)


def tube_along(name, pts, radii, mat, seg=8, bucket=None):
    """Skinned polyline tube (branches)."""
    verts, uvs, faces = [], [], []
    rings = []
    for k, p in enumerate(pts):
        p = Vector(p)
        d = (Vector(pts[min(k + 1, len(pts) - 1)]) - Vector(pts[max(k - 1, 0)]))
        if d.length < 1e-6: d = Vector((0, 0, 1))
        d.normalize()
        up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
        u = d.cross(up).normalized(); v = d.cross(u).normalized()
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            pos = p + (u * math.cos(a) + v * math.sin(a)) * radii[k]
            ring.append(len(verts)); verts.append(tuple(pos)); uvs.append((i / seg, k / max(1, len(pts) - 1)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            faces.append((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    faces.append(tuple(rings[0])); faces.append(tuple(reversed(rings[-1])))
    return new_obj(name, verts, faces, mat, uvs=uvs, smooth=True, bucket=bucket)


def empty(name, loc):
    e = bpy.data.objects.new(name, None)
    e.location = loc; scene.collection.objects.link(e)
    return e


# JS (x, up, z) -> Blender (x, -z, up)
def J(x, up, z):
    return (x, -z, up)

# ---------------------------------------------------------------- constants
TOP = 1.04              # tabletop height (JS up, pavilion local)
TZ = 0.29               # table centre depth (JS z)
TW, TD = 2.04, 0.66     # table width / depth
PLINTH_TOP = 0.31

# ================================================================= TABLE
def build_table():
    # 案面 (top slab)
    box('table_top', (TW, TD, 0.058), J(0, TOP - 0.029, TZ), M['walnut'], bevel=0.012, uv_scale=1.15)
    # 翘头 (raised scrolled ends)
    for sx in (-1, 1):
        box('table_qi', (0.075, TD + 0.02, 0.10), J(sx * (TW / 2 - 0.02), TOP + 0.026, TZ), M['walnut'], bevel=0.022, uv_scale=0.6,
            rot=(0, sx * -0.16, 0))
        lathe('table_qi_roll', [(0.036, 0.0), (0.042, 0.025), (0.038, 0.06), (0.02, 0.078), (0.0001, 0.082)], M['walnut'], seg=14,
              loc=J(sx * (TW / 2 - 0.005), TOP + 0.075, TZ), rot=(0, math.pi / 2, 0), uv=(2, 2), cap_top=False, cap_bot=False)
    # 束腰 / apron strips under top (front & back)
    apron_y = 0.966
    for sz in (-1, 1):   # front (+z JS) and back
        zc = TZ + sz * (TD / 2 - 0.03)
        box('apron', (TW - 0.24, 0.028, 0.082), J(0, apron_y, zc), M['walnut'], bevel=0.004, uv_scale=1.1)
        # carved ruyi cloud curls on apron
        for k in range(7):
            x = -0.72 + k * 0.24
            if abs(x) < 0.1: continue
            s = 1 if sz > 0 else -1
            torus('apron_curl_a', 0.030, 0.0085, J(x, apron_y - 0.004, zc + s * 0.018), M['darkwood'], rot=(math.pi / 2, 0, 0), major=14, minor=6, arc=math.pi * 1.5)
            torus('apron_curl_b', 0.018, 0.007, J(x + 0.055, apron_y - 0.016, zc + s * 0.018), M['darkwood'], rot=(math.pi / 2, 0, 0.4), major=12, minor=6, arc=math.pi * 1.4)
            box('apron_curl_c', (0.036, 0.018, 0.018), J(x - 0.035, apron_y + 0.018, zc + s * 0.014), M['darkwood'], bevel=0.004, uv_scale=1.2)
    # 牙头 (side aprons + spandrels)
    for sx in (-1, 1):
        xc = sx * (TW / 2 - 0.055)
        box('side_apron', (0.028, TD - 0.10, 0.075), J(xc, apron_y, TZ), M['walnut'], bevel=0.004, uv_scale=0.7)
        box('side_spandrel', (0.026, 0.16, 0.13), J(xc, apron_y - 0.03, TZ - TD / 2 + 0.16), M['walnut'], bevel=0.010, uv_scale=0.8)
        box('side_spandrel2', (0.026, 0.16, 0.13), J(xc, apron_y - 0.03, TZ + TD / 2 - 0.16), M['walnut'], bevel=0.010, uv_scale=0.8)
    # legs
    leg_x, leg_z0, leg_z1 = 0.80, 0.085, 0.505
    for sx in (-1, 1):
        for zz in (leg_z0, leg_z1 - 0.035):
            box('leg', (0.072, 0.072, 0.96), J(sx * leg_x, 0.505, zz + 0.035), M['walnut'], bevel=0.008, uv_scale=1.1)
            box('leg_foot', (0.092, 0.092, 0.028), J(sx * leg_x, 0.014, zz + 0.035), M['darkwood'], bevel=0.007, uv_scale=0.9)
            # brass foot sleeve
            box('leg_sleeve', (0.079, 0.079, 0.035), J(sx * leg_x, 0.055, zz + 0.035), M['bronze'], bevel=0.006, uv_scale=1.4)
    # stretchers (罗锅枨 approximated with straight rails + raised centre arch piece)
    for sz in (leg_z0, leg_z1):
        box('stretcher', (leg_x * 2 - 0.07, 0.036, 0.052), J(0, 0.185, sz + 0.035), M['walnut'], bevel=0.006, uv_scale=0.7)
    for sx in (-1, 1):
        box('s_stretcher', (0.036, (leg_z1 - leg_z0) - 0.05, 0.052), J(sx * leg_x, 0.185, TZ), M['walnut'], bevel=0.006, uv_scale=0.7)
    # brass collar band under top corners
    for sx in (-1, 1):
        for zz in (leg_z0, leg_z1):
            box('leg_cap', (0.079, 0.079, 0.022), J(sx * leg_x, 0.955, zz + 0.035), M['brass'], bevel=0.005, uv_scale=1.4)
    # small drawer front (virtual) & pull
    box('drawer_plate', (0.30, 0.02, 0.06), J(0, 0.955, TZ + TD / 2 - 0.016), M['darkwood'], bevel=0.006, uv_scale=0.9)
    torus('drawer_pull', 0.022, 0.004, J(0, 0.947, TZ + TD / 2 + 0.008), M['brass'], rot=(math.pi / 2, 0, 0), major=14, minor=6, arc=math.pi)
    sphere('drawer_knob', 0.011, J(-0.022, 0.952, TZ + TD / 2 + 0.004), M['brass'], seg=10, rings=8)
    sphere('drawer_knob', 0.011, J(0.022, 0.952, TZ + TD / 2 + 0.004), M['brass'], seg=10, rings=8)


def build_cloth():
    """Embroidered front cloth with pleats, top/bottom gold bands, tassels and medallions."""
    W, Hght = 1.74, 0.70
    zFront = 0.632
    topY, botY = 0.925, 0.445
    cols, rows = 96, 26
    verts, uvs, faces = [], [], []
    def zsurf(u, v):
        x = (u - 0.5) * W
        pleat = math.sin(u * math.pi * 14.0) * 0.014 * (0.35 + 0.65 * v)
        sway = math.sin(u * math.pi * 3.0 + 0.7) * 0.010 * v
        return zFront + pleat + sway - 0.022 * v * v   # hangs slightly inward at the top shadow line
    for j in range(rows + 1):
        v = j / rows
        for i in range(cols + 1):
            u = i / cols
            x = (u - 0.5) * W
            y = topY - v * (topY - botY)
            z = zsurf(u, v)
            verts.append(J(x, y, z))
            uvs.append((u * 2.4, v * 1.6))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i; b = a + 1; c = a + cols + 1; d = c + 1
            faces.append((a, b, d, c))
    new_obj('table_cloth', verts, faces, M['brocade'], uvs=uvs, smooth=True)

    # gold bands (decal strips) following the cloth surface
    for (v0, v1, name) in ((0.0, 0.062, 'band_top'), (0.885, 1.0, 'band_bot')):
        vs, us, fs = [], [], []
        for j, v in enumerate((v0, (v0 + v1) / 2, v1)):
            for i in range(cols + 1):
                u = i / cols
                x = (u - 0.5) * W
                y = topY - v * (topY - botY)
                vs.append(J(x, y, zsurf(u, v) + 0.004)); us.append((u * 3.2, j / 2))
        for j in range(2):
            for i in range(cols):
                a = j * (cols + 1) + i; b = a + 1; c = a + cols + 1; d = c + 1
                fs.append((a, b, d, c))
        new_obj(name, vs, fs, M['decal_band'], uvs=us, smooth=True)

    # embroidered medallions (center + two smaller flanking clouds)
    for (cx, cy, size, name) in ((0.0, 0.672, 0.41, 'medal_c'), (-0.55, 0.725, 0.21, 'medal_l'), (0.55, 0.725, 0.21, 'medal_r')):
        sub = 12
        vs, us, fs = [], [], []
        for j in range(sub + 1):
            for i in range(sub + 1):
                lx = (i / sub - 0.5) * size; ly = (j / sub - 0.5) * size
                x = cx + lx; y = cy + ly
                u = x / W + 0.5; v = (topY - y) / (topY - botY)
                vs.append(J(x, y, zsurf(u, v) + 0.008 + 0.002 * math.cos(lx * 12)))
                us.append((i / sub, j / sub))
        for j in range(sub):
            for i in range(sub):
                a = j * (sub + 1) + i; b = a + 1; c = a + sub + 1; d = c + 1
                fs.append((a, b, d, c))
        new_obj(name, vs, fs, M['decal_medal'], uvs=us, smooth=True)

    # silk fringe tassels along the bottom edge (knot + hanging threads)
    for k in range(29):
        u = (k + 0.5) / 29
        x = (u - 0.5) * W
        z = zsurf(u, 1.0) + 0.006
        sphere('tass_knot', 0.011, J(x, botY - 0.010, z), M['gold_thread'], seg=10, rings=8)
        for dx in (-0.006, 0.0, 0.006):
            lathe('tass', [(0.0015, 0.0), (0.0046, 0.018), (0.0038, 0.070), (0.0008, 0.082)], M['gold_thread'], seg=6,
                  loc=J(x + dx, botY - 0.088, z + (0.004 if dx == 0 else 0)), uv=(1, 1), cap_top=True, cap_bot=True)


# ================================================================= 五供
def build_censer(cx, cz):
    x0, z0 = cx, J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    prof = [(0.095, 0.0), (0.115, 0.006), (0.118, 0.02), (0.09, 0.03),   # foot ring
            (0.105, 0.045), (0.128, 0.085), (0.132, 0.12), (0.122, 0.158), (0.100, 0.185),
            (0.096, 0.198), (0.112, 0.208), (0.132, 0.225), (0.134, 0.238), (0.122, 0.243),
            (0.112, 0.232), (0.106, 0.20), (0.0, 0.198)]
    lathe('censer_body', prof, M['bronze'], seg=32, loc=base, uv=(2.2, 2.2), cap_top=False, cap_bot=True)
    # relief bands
    torus('censer_band1', 0.129, 0.0075, base + Vector((0, 0, 0.10)), M['brass'], major=32, minor=8)
    torus('censer_band2', 0.126, 0.0065, base + Vector((0, 0, 0.168)), M['brass'], major=32, minor=8)
    # lotus-petal bosses on belly (8 around)
    for k in range(10):
        a = k * math.pi * 2 / 10
        p = base + Vector((math.cos(a) * 0.127, math.sin(a) * 0.127, 0.132))
        sphere('censer_boss', 0.013, p, M['brass'], seg=10, rings=8, scale=(1, 1, 1.35))
    # two upright loop handles on the rim
    for sx in (-1, 1):
        torus('censer_ear', 0.048, 0.010, base + Vector((sx * 0.128, 0, 0.245)), M['bronze'], rot=(math.pi / 2, 0, math.pi / 2), major=18, minor=8, arc=math.pi * 1.15)
        box('censer_ear_base', (0.04, 0.034, 0.024), base + Vector((sx * 0.108, 0, 0.238)), M['bronze'], bevel=0.008, uv_scale=2)
    # three cabriole legs
    for k in range(3):
        a = math.pi / 2 + k * math.pi * 2 / 3
        lx, ly = math.cos(a) * 0.092, math.sin(a) * 0.092
        lathe('censer_leg', [(0.030, 0.0), (0.036, 0.012), (0.028, 0.04), (0.024, 0.07), (0.036, 0.095), (0.0, 0.10)], M['bronze'], seg=12,
              loc=base + Vector((lx, ly, -0.078)), uv=(2, 2), cap_top=False, cap_bot=True)
        sphere('censer_paw', 0.024, base + Vector((lx * 1.22, ly * 1.22, 0.008)), M['bronze'], seg=12, rings=8, scale=(1.1, 0.9, 0.7))
    # ash bed + lumps
    lathe('censer_ash', [(0.0, 0.214), (0.06, 0.219), (0.102, 0.214), (0.104, 0.206), (0.0, 0.206)], M['ash'], seg=24, loc=base, uv=(1.6, 1.6), cap_top=False, cap_bot=False)
    rngs = random.Random(3)
    for k in range(7):
        a = rngs.random() * math.pi * 2; rr = rngs.random() * 0.07
        sphere('ash_lump', 0.016 + rngs.random() * 0.012, base + Vector((math.cos(a) * rr, math.sin(a) * rr, 0.219)),
               M['ash'], seg=10, rings=6, scale=(1.2, 1, 0.55))
    # three incense sticks + embers (fx anchors)
    for i, (dx, dy, tilt) in enumerate(((-0.022, 0.008, (-0.10, 0.06)), (0.0, -0.012, (0.02, 0.02)), (0.024, 0.006, (0.11, 0.05)))):
        h = 0.30 - i * 0.012
        p0 = base + Vector((dx, dy, 0.205))
        e = Euler((tilt[0], tilt[1], 0), 'XYZ')
        axis = e.to_matrix() @ Vector((0, 0, 1))
        p1 = p0 + axis * h
        lathe('incense_stick', [(0.0032, 0.0), (0.003, h * 0.5), (0.0026, h)], M['incense'], seg=6, loc=p0, rot=(tilt[0], tilt[1], 0), uv=(1, 1), cap_top=True, cap_bot=True)
        lathe('incense_tip', [(0.0038, -0.004), (0.0042, 0.0), (0.0026, 0.010), (0.0001, 0.013)], M['ember'], seg=6, loc=p0 + axis * (h - 0.01), rot=(tilt[0], tilt[1], 0), uv=(1, 1))
        empty(f'fx_incense_{i}', tuple(p1))
    empty('fx_censer', tuple(base + Vector((0, 0, 0.24))))


def build_candlestick(cx, cz, tag):
    z0 = J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    prof = [(0.010, 0.0), (0.064, 0.0), (0.068, 0.007), (0.060, 0.016), (0.045, 0.022), (0.052, 0.032), (0.040, 0.045),
            (0.024, 0.07), (0.020, 0.10), (0.036, 0.108), (0.038, 0.124), (0.022, 0.136), (0.017, 0.165), (0.020, 0.20),
            (0.034, 0.212), (0.034, 0.228), (0.019, 0.24), (0.016, 0.275), (0.056, 0.292), (0.066, 0.305), (0.066, 0.318),
            (0.058, 0.324), (0.0, 0.306)]
    lathe(f'candlestick_{tag}', prof, M['bronze'], seg=28, loc=base, uv=(1.6, 1.8), cap_top=True, cap_bot=True)
    torus(f'candlestick_band_{tag}', 0.036, 0.005, base + Vector((0, 0, 0.12)), M['brass'], major=24, minor=6)
    torus(f'candlestick_band2_{tag}', 0.034, 0.0045, base + Vector((0, 0, 0.22)), M['brass'], major=24, minor=6)
    # candle (slightly tapered, melted top cup) + drips + wick
    cprof = [(0.0, 0.0), (0.0225, 0.0), (0.023, 0.02), (0.022, 0.11), (0.0235, 0.155), (0.020, 0.166), (0.013, 0.168), (0.0, 0.158)]
    lathe(f'candle_{tag}', cprof, M['candle'], seg=20, loc=base + Vector((0, 0, 0.318)), uv=(1, 1), cap_top=False, cap_bot=True)
    # wax drips on the candle side
    for k, (a, dz, ln) in enumerate(((0.4, 0.12, 0.035), (2.1, 0.145, 0.028), (3.9, 0.10, 0.045), (5.4, 0.152, 0.02))):
        p = base + Vector((math.cos(a) * 0.0225, math.sin(a) * 0.0225, 0.318 + dz))
        sphere(f'wax_drip_{tag}', 0.008, p, M['candle'], seg=10, rings=8, scale=(0.75, 0.75, ln / 0.016))
    # wax pool in cup + wick
    lathe(f'wax_pool_{tag}', [(0.0, 0.1665), (0.012, 0.166), (0.018, 0.162), (0.0, 0.162)], M['candle'], seg=16, loc=base + Vector((0, 0, 0.318)), uv=(1, 1), cap_top=False, cap_bot=False)
    lathe(f'wick_{tag}', [(0.0022, 0.0), (0.0016, 0.016), (0.001, 0.024)], M['wick'], seg=5, loc=base + Vector((0, 0, 0.318 + 0.162)), rot=(0.06, 0.05, 0), uv=(1, 1))
    empty(f'fx_candle_{tag}', tuple(base + Vector((0, 0, 0.318 + 0.168 + 0.024))))


def build_vase(cx, cz, tag, kind='plum'):
    z0 = J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    prof = [(0.062, 0.0), (0.066, 0.006), (0.052, 0.02), (0.060, 0.036), (0.046, 0.05), (0.040, 0.075), (0.044, 0.10),
            (0.052, 0.12), (0.040, 0.14), (0.034, 0.17), (0.040, 0.205), (0.056, 0.24), (0.078, 0.272), (0.092, 0.292),
            (0.096, 0.302), (0.088, 0.308), (0.074, 0.296), (0.058, 0.262), (0.0, 0.25)]
    mat = M['bronze'] if kind == 'plum' else M['porcelain_blue']
    lathe(f'vase_{tag}', prof, mat, seg=28, loc=base, uv=(2, 2), cap_top=False, cap_bot=True)
    if kind == 'plum':
        for zz, rr in ((0.06, 0.044), (0.15, 0.038), (0.275, 0.078)):
            torus(f'vase_band_{tag}', rr, 0.004, base + Vector((0, 0, zz)), M['brass'], major=24, minor=6)
    else:
        for zz, rr in ((0.06, 0.045), (0.27, 0.076)):
            torus(f'vase_band_{tag}', rr, 0.004, base + Vector((0, 0, zz)), M['brass'], major=24, minor=6)
    # dark inner mouth
    lathe(f'vase_mouth_{tag}', [(0.0, 0.297), (0.066, 0.297)], M['darkwood'], seg=20, loc=base, uv=(1, 1), cap_top=False, cap_bot=False)

    rng = random.Random(11 if kind == 'plum' else 29)
    stems = 4
    for s in range(stems):
        ang = (s / stems) * math.pi * 2 + rng.random() * 0.8
        lean = 0.041 + rng.random() * 0.014
        height = 0.36 + rng.random() * 0.15
        pts, radii = [], []
        segs = 7
        for k in range(segs + 1):
            t = k / segs
            wob = 0.045 * math.sin(t * 3.0 + s * 2.1) * t
            x = math.cos(ang) * (lean * t * 2.2 + wob) + rng.uniform(-0.02, 0.02) * t
            y = math.sin(ang) * (lean * t * 2.2 + wob) + rng.uniform(-0.02, 0.02) * t
            z = 0.26 + height * t - 0.04 * t * t
            pts.append(base + Vector((x, y, 1.0 and z * 1.0)))
            radii.append(0.0085 * (1 - t * 0.72) + 0.002)
        tube_along(f'branch_{tag}_{s}', pts, radii, M['bark'], seg=6)
        # twigs + blossoms / berries
        for k in range(2, segs + 1):
            t = k / segs
            p = Vector(pts[k])
            n_tw = 1 if k < segs else 2
            for q in range(n_tw):
                ta = ang + rng.uniform(-1.5, 1.5)
                tl = 0.05 + rng.random() * 0.07
                e = Vector((math.cos(ta) * tl, math.sin(ta) * tl, tl * 0.55))
                mid = p + e * 0.5 + Vector((0, 0, -0.01)); tip = p + e
                tube_along(f'twig_{tag}', [p, mid, tip], [0.0042, 0.0032, 0.0018], M['bark'], seg=5)
                if kind == 'plum':
                    bm = M['blossom_pink'] if rng.random() < 0.38 else M['blossom_red']
                    for bb in range(3):
                        bp = tip + Vector((rng.uniform(-0.018, 0.018), rng.uniform(-0.018, 0.018), rng.uniform(-0.012, 0.016)))
                        sphere(f'blossom_{tag}', 0.011 + rng.random() * 0.006, bp, bm, seg=10, rings=8)
                    if rng.random() < 0.35:
                        sphere(f'blossom_snow_{tag}', 0.017, p + Vector((rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02), 0.018)),
                               M['snow'], seg=10, rings=6, scale=(1.4, 1.3, 0.55))
                else:
                    # nandina: berry clusters + slender leaves
                    for bb in range(5):
                        bp = tip + Vector((rng.uniform(-0.022, 0.022), rng.uniform(-0.022, 0.022), rng.uniform(-0.03, 0.008)))
                        sphere(f'berry_{tag}', 0.009, bp, M['berry'], seg=8, rings=6)
                    for lf in range(2):
                        la = ta + rng.uniform(-0.9, 0.9)
                        lp = p + Vector((math.cos(la) * 0.07, math.sin(la) * 0.07, 0.02 + rng.random() * 0.03))
                        sphere(f'leaf_{tag}', 1.0, lp, M['leaf_green'], seg=8, rings=6, scale=(0.036, 0.013, 0.003),
                               rot=(rng.uniform(-0.4, 0.4), 0.3, la))
    if kind == 'plum':
        # snow resting at the mouth & on a big fork
        for k in range(4):
            a = rng.random() * math.pi * 2
            sphere(f'vase_snow_{tag}', 0.03, base + Vector((math.cos(a) * 0.05, math.sin(a) * 0.05, 0.30 + rng.random() * 0.015)),
                   M['snow'], seg=10, rings=6, scale=(1.3, 1.1, 0.55))


# ================================================================= 供品
def build_fruit_tray(cx, cz):
    z0 = J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    # footed bronze/wood tray
    prof = [(0.045, 0.0), (0.07, 0.0), (0.072, 0.008), (0.05, 0.016), (0.045, 0.022), (0.10, 0.032), (0.150, 0.052),
            (0.166, 0.066), (0.171, 0.078), (0.163, 0.080), (0.148, 0.062), (0.095, 0.040), (0.0, 0.036)]
    lathe('fruit_tray', prof, M['bronze'], seg=32, loc=base, uv=(2, 2), cap_top=False, cap_bot=True)
    torus('fruit_tray_rim', 0.167, 0.0055, base + Vector((0, 0, 0.074)), M['brass'], major=32, minor=8)
    topz = 0.045
    # apples (back row)
    for (dx, dy, r) in ((-0.07, 0.05, 0.046), (0.02, 0.062, 0.049), (0.095, 0.028, 0.043)):
        p = base + Vector((dx, dy, topz + r * 0.82))
        sphere('apple', r, p, M['apple'], seg=20, rings=12, scale=(1.0, 0.96, 0.88))
        sphere('apple_patch', r * 0.82, p + Vector((r * 0.22, -r * 0.18, -r * 0.05)), M['apple_blush'], seg=16, rings=10, scale=(0.8, 0.62, 0.68))
        lathe('apple_stem', [(0.004, 0.0), (0.003, 0.026), (0.0006, 0.032)], M['stem'], seg=5, loc=p + Vector((0.002, 0.002, r * 0.80)), rot=(0.18, 0.1, 0), uv=(1, 1))
    # oranges (front row)
    for (dx, dy, r) in ((-0.095, -0.045, 0.042), (-0.012, -0.075, 0.045), (0.06, -0.06, 0.040), (0.115, -0.02, 0.036)):
        p = base + Vector((dx, dy, topz + r * 0.8 + 0.012))
        sphere('orange', r, p, M['orange'], seg=20, rings=12, scale=(1.0, 1.0, 0.9))
        sphere('orange_navel', 0.008, p + Vector((r * 0.3, -r * 0.25, r * 0.82)), M['calyx'], seg=8, rings=5, scale=(1, 1, 0.4))
    # persimmons (on top)
    for (dx, dy, r) in ((0.035, 0.005, 0.044), (-0.048, 0.012, 0.041)):
        p = base + Vector((dx, dy, topz + 0.10 + 0.008 + r * 0.68))
        sphere('persimmon', r, p, M['persimmon'], seg=20, rings=12, scale=(1.08, 1.04, 0.72))
        for k in range(4):
            a = k * math.pi / 2 + 0.3
            sphere('persimmon_calyx', 1.0, p + Vector((math.cos(a) * 0.016, math.sin(a) * 0.016, r * 0.66)), M['calyx'], seg=8, rings=5,
                   scale=(0.024, 0.010, 0.004), rot=(0, 0.15, a))
        sphere('persimmon_stem', 0.006, p + Vector((0, 0, r * 0.74)), M['stem'], seg=8, rings=5, scale=(1, 1, 1.6))
    # snow dusting on the fruit rim / back
    for (dx, dy, s) in ((-0.115, 0.085, 0.03), (0.135, 0.075, 0.026), (0.055, 0.11, 0.022)):
        sphere('fruit_snow', s, base + Vector((dx, dy, 0.085)), M['snow'], seg=10, rings=6, scale=(1.4, 1.1, 0.5))


def build_cup(cx, cz, mat_tea):
    z0 = J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    prof = [(0.019, 0.0), (0.026, 0.004), (0.024, 0.010), (0.028, 0.022), (0.034, 0.040), (0.036, 0.050), (0.032, 0.050),
            (0.030, 0.040), (0.025, 0.024), (0.020, 0.016), (0.0, 0.014)]
    lathe('tea_cup', prof, M['porcelain'], seg=22, loc=base, uv=(1, 1), cap_top=False, cap_bot=True)
    torus('tea_cup_rim', 0.0345, 0.0022, base + Vector((0, 0, 0.0495)), M['porcelain_blue'], major=22, minor=6)
    # tiny blue band motif
    torus('tea_cup_band', 0.0335, 0.002, base + Vector((0, 0, 0.034)), M['porcelain_blue'], major=22, minor=6)
    lathe('tea_surface', [(0.0, 0.041), (0.0295, 0.041)], mat_tea, seg=20, loc=base, uv=(1, 1), cap_top=False, cap_bot=False)


def build_book(cx, cz):
    """Open thread-bound 签诗簿 with curved pages, text spread, page edges and cover."""
    bx, by = J(cx, TOP, cz)[0], J(cx, TOP, cz)[1]
    W, D = 0.46, 0.31
    # cover (slightly larger, tilted open flat)
    box('book_cover', (W + 0.02, D + 0.02, 0.008), (bx, by, TOP + 0.004), M['cover_blue'], bevel=0.004, uv_scale=1.2)
    # page block edges (left/right)
    for sx in (-1, 1):
        box('book_edge', (W / 2 - 0.012, D - 0.012, 0.012), (bx + sx * (W / 4 + 0.002), by, TOP + 0.014), M['paper_plain'], bevel=0.002, uv_scale=1.0)
    # curved spread surface with the painted 签诗 texture
    nx, ny = 28, 6
    verts, uvs, faces = [], [], []
    for j in range(ny + 1):
        v = j / ny
        for i in range(nx + 1):
            u = i / nx
            x = bx + (u - 0.5) * W
            y = by + (0.5 - v) * D
            s = abs(u - 0.5) * 2
            z = TOP + 0.021 + 0.011 * (1 - s) ** 1.6 + 0.004 * math.sin(v * math.pi) * (1 - s) - 0.006 * (1 - s) ** 6
            if abs(u - 0.5) < 0.05: z -= 0.004 * (1 - abs(u - 0.5) / 0.05)
            verts.append((x, y, z)); uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; b = a + 1; c = a + nx + 1; d = c + 1
            faces.append((a, b, d, c))
    new_obj('book_pages', verts, faces, M['paper_book'], uvs=uvs, smooth=True)
    # red thread binding stitches along two spine segments
    for (sy, length) in ((by - 0.09, 0.05), (by + 0.09, 0.05)):
        box('book_thread', (0.003, 0.003, length), (bx - W / 2 - 0.004, sy, TOP + 0.012), M['candle'], bevel=0.0, uv_scale=1)
    # ribbon bookmark
    box('book_ribbon', (0.012, 0.11, 0.002), (bx + 0.06, by + D / 2 + 0.02, TOP + 0.012), M['candle'], bevel=0.001, rot=(0.08, 0, 0.06))


def build_seal_set(cx, cz):
    bx, by = cx, J(cx, TOP, cz)[1]
    base = Vector((bx, by, TOP))
    # round porcelain seal-paste box (open)
    lathe('seal_box_base', [(0.0, 0.0), (0.044, 0.0), (0.048, 0.006), (0.049, 0.024), (0.044, 0.030), (0.040, 0.026), (0.0, 0.02)],
          M['porcelain'], seg=22, loc=base, uv=(1, 1), cap_top=False, cap_bot=True)
    lathe('seal_paste', [(0.0, 0.027), (0.038, 0.027), (0.041, 0.023), (0.0, 0.023)], M['seal_paste'], seg=22, loc=base + Vector((0, 0, 0.0)), uv=(1, 1), cap_top=False, cap_bot=False)
    torus('seal_box_rim', 0.046, 0.0022, base + Vector((0, 0, 0.029)), M['porcelain_blue'], major=22, minor=6)
    # lid resting tilted beside the box
    lid = Vector((bx + 0.052, by - 0.024, TOP + 0.010))
    lathe('seal_lid', [(0.0, 0.0), (0.049, 0.0), (0.050, 0.008), (0.042, 0.016), (0.02, 0.02), (0.012, 0.03), (0.0, 0.032)], M['porcelain'], seg=22,
          loc=lid, rot=(0.25, 0.35, 0), uv=(1, 1), cap_top=True, cap_bot=False)
    sphere('seal_lid_knob', 0.008, lid + Vector((0.0, 0.006, 0.034)), M['porcelain_blue'], seg=10, rings=8)
    # wooden seal (lying on the table near the book)
    sx, sy = bx - 0.042, by - 0.078
    box('seal_stamp', (0.036, 0.036, 0.068), (sx, sy, TOP + 0.019), M['seal_stone'], bevel=0.004, uv_scale=1.2, rot=(0.0, 0.0, 0.25))
    box('seal_face', (0.036, 0.036, 0.004), (sx, sy, TOP + 0.002), M['seal_paste'], bevel=0.001, uv_scale=1, rot=(0.0, 0.0, 0.25))


def build_stick_tray(cx, cz):
    bx, by = cx, J(cx, TOP, cz)[1]
    base = Vector((bx, by, TOP))
    # shallow dark wood tray with 散签
    box('stick_tray_base', (0.20, 0.115, 0.012), base + Vector((0, 0, 0.006)), M['walnut'], bevel=0.004, uv_scale=0.9)
    for (dx, dy, sx, sy) in ((0, 0.052, 0.20, 0.012), (0, -0.052, 0.20, 0.012), (0.094, 0, 0.012, 0.115), (-0.094, 0, 0.012, 0.115)):
        box('stick_tray_lip', (sx, sy, 0.020), base + Vector((dx, dy, 0.014)), M['darkwood'], bevel=0.003, uv_scale=1.1)
    rng = random.Random(17)
    for k in range(5):
        yaw = rng.uniform(-0.22, 0.22) + (0.06 if k % 2 else -0.04)
        py = rng.uniform(-0.036, 0.036)
        px = rng.uniform(-0.03, 0.03)
        lathe('loose_stick', [(0.004, 0.0), (0.0045, 0.02), (0.004, 0.40), (0.003, 0.421), (0.0, 0.423)], M['bamboo_stick'], seg=6,
              loc=base + Vector((px, py, 0.021 + (k % 2) * 0.006)), rot=(math.pi / 2 + 0.02, 0, yaw), uv=(1, 1))
        lathe('loose_stick_tip', [(0.0048, 0.0), (0.0048, 0.048), (0.003, 0.055), (0.0, 0.056)], M['candle'], seg=6,
              loc=base + Vector((px, py, 0.021 + (k % 2) * 0.006)), rot=(math.pi / 2 + 0.02, 0, yaw), uv=(1, 1))


# ================================================================= 签筒 / 签
def build_tube(cx, cz):
    z0 = J(cx, TOP, cz)[1]
    base = Vector((cx, z0, TOP))
    # --- tube bucket: origin at base centre (we export as its own object)
    tube_prof = [(0.0, 0.0), (0.090, 0.0), (0.094, 0.004), (0.096, 0.014), (0.090, 0.022),
                 (0.088, 0.05), (0.094, 0.07), (0.098, 0.10), (0.096, 0.13), (0.100, 0.16),
                 (0.106, 0.20), (0.112, 0.26), (0.116, 0.32), (0.118, 0.355), (0.118, 0.372),
                 (0.112, 0.380), (0.104, 0.374), (0.101, 0.35), (0.098, 0.30), (0.092, 0.22),
                 (0.086, 0.12), (0.084, 0.03), (0.0, 0.026)]
    lathe('tube_body', tube_prof, M['bamboo_tube'], seg=36, loc=base, uv=(1.6, 2.2), cap_top=False, cap_bot=True, bucket=TUBE_PARTS)
    # bamboo nodes as subtle raised rings (deep brown)
    for zz, rr in ((0.075, 0.0948), (0.165, 0.1012), (0.27, 0.1118)):
        torus('tube_node', rr, 0.0036, base + Vector((0, 0, zz)), M['stem'], major=32, minor=6, bucket=TUBE_PARTS)
        torus('tube_node_hi', rr - 0.0008, 0.0016, base + Vector((0, 0, zz + 0.0055)), M['bamboo_tube'], major=32, minor=5, bucket=TUBE_PARTS)
    # brass foot ring + brass rim with studs
    torus('tube_foot', 0.095, 0.0065, base + Vector((0, 0, 0.016)), M['brass'], major=32, minor=8, bucket=TUBE_PARTS)
    torus('tube_rim', 0.1145, 0.0075, base + Vector((0, 0, 0.374)), M['brass'], major=32, minor=8, bucket=TUBE_PARTS)
    for k in range(16):
        a = k * math.pi * 2 / 16
        sphere('tube_stud', 0.0052, base + Vector((math.cos(a) * 0.097, math.sin(a) * 0.097, 0.016)), M['brass'], seg=8, rings=6, bucket=TUBE_PARTS)
    # incised ring grooves + tiny carved roundels between them
    for zz, rr in ((0.215, 0.1045), (0.235, 0.1065)):
        torus('tube_groove', rr, 0.0018, base + Vector((0, 0, zz)), M['stem'], major=32, minor=5, bucket=TUBE_PARTS)
    for k in range(8):
        a = k * math.pi * 2 / 8 + 0.2
        sphere('tube_roundel', 0.0085, base + Vector((math.cos(a) * 0.105, math.sin(a) * 0.105, 0.225)), M['bronze'], seg=8, rings=6,
               scale=(1.0, 1.0, 1.0), bucket=TUBE_PARTS)
    # paper label curved on the front (-Y in Blender = front JS +z faces viewer? front JS z+ => Blender y negative)
    front_ang = -math.pi / 2
    lv, lu, lf = [], [], []
    segs = 12
    tube_r = [0.088, 0.094, 0.098, 0.096, 0.100, 0.106, 0.112, 0.116, 0.118, 0.118]
    tube_z = [0.05, 0.07, 0.10, 0.13, 0.16, 0.20, 0.26, 0.32, 0.355, 0.372]
    def tube_rad(zz):
        for k in range(len(tube_z) - 1):
            if tube_z[k] <= zz <= tube_z[k + 1]:
                f = (zz - tube_z[k]) / (tube_z[k + 1] - tube_z[k])
                return tube_r[k] + (tube_r[k + 1] - tube_r[k]) * f
        return 0.118
    for j in range(4):
        zz = 0.135 + j * (0.215 / 3)
        rr_surf = tube_rad(zz)
        for i in range(segs + 1):
            a = front_ang + (i / segs - 0.5) * 1.06
            rr = rr_surf + 0.0065
            lv.append(tuple(base + Vector((math.cos(a) * rr, math.sin(a) * rr, zz))))
            lu.append((i / segs, j / 3))
    for j in range(3):
        for i in range(segs):
            a0 = j * (segs + 1) + i
            lf.append((a0, a0 + 1, a0 + segs + 1 + 1, a0 + segs + 1))
    new_obj('tube_label', lv, lf, M['tube_label'], uvs=lu, smooth=True, bucket=TUBE_PARTS)
    # dark bronze inner sleeve + bottom disc so the mouth reads deep even before sticks are added
    lathe('tube_sleeve', [(0.0945, 0.356), (0.089, 0.20), (0.083, 0.06), (0.0, 0.06)], M['bronze_dark'], seg=28, loc=base, uv=(1, 2), cap_top=False, cap_bot=False, bucket=TUBE_PARTS)


def build_stick_template():
    """One 签 at origin (centre), +Z up, length 0.44, radius ~0.009; red-dipped top."""
    L = 0.44
    prof = [(0.0, -L / 2), (0.0078, -L / 2), (0.0092, -L / 2 + 0.008), (0.0090, -0.12), (0.0095, 0.02),
            (0.0090, 0.14), (0.0086, L / 2 - 0.06), (0.0, L / 2 - 0.055)]
    lathe('stick_body', prof, M['bamboo_stick'], seg=10, loc=(0, 0, 0), uv=(1, 2.2), cap_top=True, cap_bot=True, bucket=STICK_PARTS)
    # red-dipped head + ink ring
    tip = [(0.0, L / 2 - 0.07), (0.0094, L / 2 - 0.07), (0.0090, L / 2 - 0.055), (0.0086, L / 2 - 0.022), (0.0076, L / 2 - 0.002), (0.0, L / 2)]
    lathe('stick_tip', tip, M['candle'], seg=10, loc=(0, 0, 0), uv=(1, 1), cap_top=False, cap_bot=False, bucket=STICK_PARTS)
    torus('stick_ink', 0.0093, 0.0012, (0, 0, L / 2 - 0.078), M['stem'], major=12, minor=5, bucket=STICK_PARTS)


# ================================================================= plinth-shelf tools (outside table)
def build_cushion_bowl(cx, cz, plinth_y=PLINTH_TOP, tag='left'):
    """铜磬 on a small cushion (tag left) or 木鱼+槌 (tag right)."""
    z0 = J(cx, plinth_y, cz)[1]
    base = Vector((cx, z0, plinth_y))
    if tag == 'left':
        # brocade round cushion
        lathe('bowl_cushion', [(0.0, 0.0), (0.10, 0.0), (0.112, 0.014), (0.106, 0.034), (0.07, 0.042), (0.0, 0.044)], M['cushion_red'], seg=24, loc=base, uv=(1.6, 1.6), cap_top=True, cap_bot=True)
        torus('bowl_cushion_trim', 0.104, 0.004, base + Vector((0, 0, 0.016)), M['brass'], major=24, minor=6)
        # bronze bowl 磬 (open upward with thick lip)
        prof = [(0.0, 0.0), (0.036, 0.0), (0.047, 0.006), (0.072, 0.026), (0.088, 0.056), (0.092, 0.078), (0.096, 0.086),
                (0.090, 0.090), (0.084, 0.080), (0.076, 0.052), (0.058, 0.026), (0.034, 0.014), (0.0, 0.012)]
        lathe('qing_bowl', prof, M['bronze'], seg=30, loc=base + Vector((0, 0, 0.042)), uv=(1.6, 1.6), cap_top=False, cap_bot=True)
        torus('qing_rim', 0.091, 0.005, base + Vector((0, 0, 0.042 + 0.086)), M['brass'], major=30, minor=8)
        for k in range(3):
            a = k * math.pi * 2 / 3 + 0.4
            torus('qing_band', 0.080, 0.0035, base + Vector((0, 0, 0.042 + 0.05)), M['brass'], major=26, minor=6)
        # mallet resting across the rim
        p0 = base + Vector((-0.08, -0.03, 0.165)); p1 = base + Vector((0.11, 0.035, 0.118))
        lathe('qing_mallet', [(0.009, 0.0), (0.010, 0.02), (0.008, 0.24), (0.014, 0.26), (0.02, 0.285), (0.019, 0.31), (0.0, 0.315)], M['walnut'], seg=10,
              loc=p0, rot=(0.28, 0.55, -0.35), uv=(1, 2))
    else:
        # wooden fish (木鱼) + mallet
        lathe('woodfish_cushion', [(0.0, 0.0), (0.085, 0.0), (0.095, 0.012), (0.088, 0.03), (0.06, 0.038), (0.0, 0.040)], M['cushion_red'], seg=22, loc=base, uv=(1.6, 1.6))
        body = base + Vector((0, 0, 0.04 + 0.062))
        sphere('woodfish', 0.095, body, M['darkwood'], seg=24, rings=14, scale=(1.16, 0.86, 0.74))
        # slit mouth + carved scale arcs
        box('woodfish_slit', (0.13, 0.028, 0.028), body + Vector((0.0, -0.07, -0.012)), M['stem'], bevel=0.01, uv_scale=1)
        for k in range(3):
            torus('woodfish_ring', 0.030 - k * 0.006, 0.0022, body + Vector((0.055 - k * 0.012, 0.0, 0.055 - k * 0.002)), M['walnut'], rot=(math.pi / 2, 0, 0.2), major=14, minor=5, arc=math.pi * 1.2)
        # little tail handle
        sphere('woodfish_tail', 0.022, body + Vector((0.108, 0, -0.030)), M['darkwood'], seg=10, rings=8, scale=(0.8, 0.9, 1.6))
        # mallet
        p0 = base + Vector((0.07, -0.12, 0.045)); e = Euler((1.45, 0.0, 0.7), 'XYZ')
        lathe('woodfish_mallet', [(0.007, 0.0), (0.008, 0.02), (0.007, 0.19), (0.016, 0.205), (0.019, 0.232), (0.012, 0.25), (0.0, 0.252)], M['walnut'], seg=10, loc=p0, rot=(e.x, e.y, e.z), uv=(1, 2))


def build_cake_plate(cx, cz, plinth_y=PLINTH_TOP):
    z0 = J(cx, plinth_y, cz)[1]
    base = Vector((cx, z0, plinth_y))
    # porcelain plate + stacked 年糕 with red dot
    lathe('cake_plate', [(0.0, 0.0), (0.045, 0.0), (0.05, 0.005), (0.10, 0.018), (0.105, 0.028), (0.098, 0.028), (0.092, 0.020), (0.0, 0.012)],
          M['porcelain'], seg=26, loc=base, uv=(1, 1), cap_top=False, cap_bot=True)
    torus('cake_plate_rim', 0.103, 0.0022, base + Vector((0, 0, 0.027)), M['porcelain_blue'], major=26, minor=5)
    for k, (dx, dy, yaw) in enumerate(((0.0, 0.0, 0.0), (0.012, -0.008, 0.35), (-0.01, 0.012, -0.28))):
        z = 0.032 + k * 0.026
        box('cake', (0.082, 0.082, 0.030), base + Vector((dx, dy, z)), M['cake'], bevel=0.008, uv_scale=2, rot=(0, 0, yaw))
    sphere('cake_dot', 0.009, base + Vector((-0.01, 0.012, 0.032 + 0.052 + 0.015)), M['seal_paste'], seg=10, rings=6, scale=(1, 1, 0.28))


# ================================================================= build all
build_table()
build_cloth()
build_censer(0.0, 0.12)
build_candlestick(-0.50, 0.15, 'L')
build_candlestick(0.50, 0.15, 'R')
build_vase(-0.84, 0.13, 'L', 'plum')
build_vase(0.84, 0.13, 'R', 'nandina')
build_fruit_tray(-0.52, 0.43)
build_cup(-0.28, 0.30, M['tea'])
build_cup(-0.14, 0.30, M['tea'])
build_cup(0.0, 0.30, M['wine'])
build_book(0.60, 0.40)
build_seal_set(0.885, 0.50)
build_stick_tray(0.895, 0.305)
build_tube(0.22, 0.47)
build_stick_template()
build_cushion_bowl(-0.62, 1.06, PLINTH_TOP, 'left')
build_cushion_bowl(0.62, 1.06, PLINTH_TOP, 'right')
build_cake_plate(-0.82, 0.80, PLINTH_TOP)

# ---------------------------------------------------------------- join & export
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name; ob.data.name = name
    return ob


# make tube & stick roots with proper origins: children are already in pavilion-local coords,
# so bake their transforms relative to the desired root location.
def regroup(parts, root_name, root_loc_js):
    root_loc = Vector(J(*root_loc_js))
    for o in parts:
        o.location = Vector(o.location) - root_loc
    root = join(parts, root_name)
    root.location = root_loc
    return root


tube = regroup(TUBE_PARTS, 'tube', (0.22, TOP, 0.47))
stick = regroup(STICK_PARTS, 'stick', (0.22, TOP, 0.47))
static = join(PARTS, 'altar_static')

# speed up draw & keep glTF tidy: drop unused camera/lights (none created)
for o in bpy.data.objects:
    o.select_set(False)

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
    export_materials='EXPORT', export_image_format='AUTO', export_jpeg_quality=80,
    use_selection=False, export_cameras=False, export_lights=False, export_extras=False,
    export_texcoords=True, export_normals=True, export_tangents=False, export_animations=False)
print('ALTAR_EXPORTED', OUT, round(os.path.getsize(OUT) / 1048576, 2), 'MB',
      'tris≈', sum(len(p.vertices) - 2 for o in (static, tube, stick) for p in o.data.polygons))
