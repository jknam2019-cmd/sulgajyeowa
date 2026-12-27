import bpy, json, math, mathutils, sys, time
RES=int(sys.argv[-2]) if len(sys.argv)>2 else 2048; SAMP=int(sys.argv[-1]) if len(sys.argv)>2 else 64
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/tmp/bake/room.glb')
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
print('objects',len(objs))
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); ob=bpy.context.view_layer.objects.active
me=ob.data; print('faces',len(me.polygons),'uv',[u.name for u in me.uv_layers])
base_uv=me.uv_layers[0].name; lm=me.uv_layers.new(name='lm'); me.uv_layers.active=lm; me.uv_layers[base_uv].active_render=True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
t=time.time(); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=0.004, rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); print('unwrap',round(time.time()-t,1))
# 빛: three(Y-up) → Blender(Z-up)
C=mathutils.Matrix(((1,0,0),(0,0,-1),(0,1,0)))
v=lambda a: C@mathutils.Vector(a)
K=683.0
L=json.load(open('/tmp/bake/lights.json'))
for i,l in enumerate(L):
    if l['t']=='hemi': continue
    if l['t']=='spot':
        d=bpy.data.lights.new(f'L{i}','SPOT'); d.spot_size=min(2*l['a'],math.pi); d.spot_blend=l['pen']; d.energy=l['i']*4*math.pi/683*K
        o=bpy.data.objects.new(f'L{i}',d); o.location=v(l['p']); o.rotation_euler=(v(l['tg'])-v(l['p'])).to_track_quat('-Z','Y').to_euler()
    elif l['t']=='point':
        d=bpy.data.lights.new(f'L{i}','POINT'); d.energy=l['i']*4*math.pi/683*K; d.shadow_soft_size=.05; o=bpy.data.objects.new(f'L{i}',d); o.location=v(l['p'])
    else:
        d=bpy.data.lights.new(f'L{i}','AREA'); d.shape='RECTANGLE'; d.size=l['w']; d.size_y=l['h']; d.energy=l['i']*l['w']*l['h']*math.pi/683*K
        o=bpy.data.objects.new(f'L{i}',d); q=l['q']; Rt=mathutils.Quaternion((q[3],q[0],q[1],q[2])).to_matrix(); o.matrix_world=(mathutils.Matrix.Translation(v(l['p']))@(C@Rt).to_4x4())
    d.color=l['c'][:3]; bpy.context.scene.collection.objects.link(o)
w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.03,.06,1); w.node_tree.nodes['Background'].inputs[1].default_value=.3
# 굽기 대상 이미지
img=bpy.data.images.new('lm',RES,RES,float_buffer=True)
for m in me.materials:
    m.use_nodes=True; n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; n.select=True; m.node_tree.nodes.active=n
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=SAMP; sc.cycles.max_bounces=4; sc.cycles.diffuse_bounces=3
sc.render.bake.use_pass_direct=False; sc.render.bake.use_pass_indirect=True; sc.render.bake.use_pass_color=False; sc.render.bake.margin=6
ob.select_set(True); bpy.context.view_layer.objects.active=ob
t=time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'}, margin=6, use_clear=True); print('bake',round(time.time()-t,1))
import numpy as np; arr=np.empty(RES*RES*4,np.float32); img.pixels.foreach_get(arr); np.save('/tmp/bake/lm.npy',arr.reshape(RES,RES,4)[::-1])
# 내보내기: 재질은 이름만 남긴 빈 재질로
for i,m in enumerate(me.materials):
    nm=m.name; nmat=bpy.data.materials.new(nm+'_x'); me.materials[i]=nmat; nmat.name=nm if nm not in bpy.data.materials or bpy.data.materials[nm] is nmat else nm
for l in [o for o in sc.objects if o.type=='LIGHT']: bpy.data.objects.remove(l)
bpy.ops.export_scene.gltf(filepath='/tmp/bake/room_lm.glb', export_format='GLB', use_selection=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='NONE')
print('done')
