import bpy, sys, os
argv = sys.argv[sys.argv.index('--') + 1:]
src, dst, target_tris = os.path.abspath(argv[0]), os.path.abspath(argv[1]), int(argv[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers):
        bpy.data.objects.remove(o, do_unlink=True)        # stray helper icosphere in the mint source
birds = [o for o in bpy.data.objects if o.type == 'MESH']
bird = birds[0]
tris0 = sum(len(p.vertices) - 2 for p in bird.data.polygons)
ratio = min(1.0, target_tris / tris0)
bpy.context.view_layer.objects.active = bird
for o in bpy.data.objects: o.select_set(False)
bird.select_set(True)
mod = bird.modifiers.new('dec', 'DECIMATE'); mod.decimate_type = 'COLLAPSE'; mod.ratio = ratio; mod.use_collapse_triangulate = True
idx = list(bird.modifiers).index(mod)
if idx > 0:
    bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
bpy.ops.object.modifier_apply(modifier='dec')
tris1 = sum(len(p.vertices) - 2 for p in bird.data.polygons)
# shading: smooth normals after decimation
for p in bird.data.polygons: p.use_smooth = True
print('TRIS', tris0, '->', tris1, 'ratio', round(ratio, 3))
# keep every action reachable on the armature so ACTIONS export mode emits all clips
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
KEEP = {'Idle', 'LookAround', 'Eat', 'Call', 'Jump'}
if arm.animation_data:
    for tr in list(arm.animation_data.nla_tracks):
        for st in list(tr.strips):
            if st.action and st.action.name not in KEEP: tr.strips.remove(st)
    if arm.animation_data.action and arm.animation_data.action.name not in KEEP: arm.animation_data.action = None
for act in list(bpy.data.actions):
    if act.name not in KEEP: bpy.data.actions.remove(act)
bpy.ops.export_scene.gltf(
    filepath=dst, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_skins=True, export_yup=True, export_image_format='AUTO', export_jpeg_quality=82,
    export_materials='EXPORT', export_apply=False, export_optimize_animation_size=True,
    export_anim_slide_to_zero=True, export_bake_animation=False)
print('EXPORTED', dst, round(os.path.getsize(dst) / 1024), 'KB')
