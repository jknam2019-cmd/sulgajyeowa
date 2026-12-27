import bpy, numpy as np
d=np.load('/tmp/cloth/states.npz'); NX=192; NY=60; H=3.34; L=1.72*2
bpy.ops.wm.read_factory_settings(use_empty=True)
P0=d['0']; faces=[(j*(NX+1)+i, j*(NX+1)+i+1, (j+1)*(NX+1)+i+1, (j+1)*(NX+1)+i) for j in range(NY) for i in range(NX)]
me=bpy.data.meshes.new('curtain'); me.from_pydata(P0.tolist(),[],faces); me.update()
for p in me.polygons: p.use_smooth=True
uv=me.uv_layers.new(name='UVMap')
for poly in me.polygons:
    for li in poly.loop_indices:
        vi=me.loops[li].vertex_index; i=vi%(NX+1); j=vi//(NX+1); uv.data[li].uv=(i/NX*L*3, (NY-j)/NY*H*3)
ob=bpy.data.objects.new('curtain',me); bpy.context.scene.collection.objects.link(ob)
ob.shape_key_add(name='Basis')
for k in ['0.33','0.66','1']:
    sk=ob.shape_key_add(name='s'+k); sk.data.foreach_set('co', d[k].reshape(-1))
mat=bpy.data.materials.new('drape'); me.materials.append(mat)
ob.select_set(True); bpy.context.view_layer.objects.active=ob
bpy.ops.export_scene.gltf(filepath='/tmp/cloth/curtain.glb', export_format='GLB', use_selection=True, export_morph=True, export_morph_normal=True, export_materials='EXPORT', export_image_format='NONE')
print('ok')
