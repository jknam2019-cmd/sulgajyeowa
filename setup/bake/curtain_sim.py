import bpy, bmesh, math, time, sys, numpy as np
HALF=1.72; H=3.34; L=HALF*2.0; NX=int(sys.argv[-2]) if len(sys.argv)>2 else 192; NY=60; RINGS=17
FR=[(1,0),(50,0),(95,.33),(125,.33),(170,.66),(200,.66),(250,1),(300,1)]   # (프레임, 열림)
CAP={50:0,125:.33,200:.66,300:1}
rng=np.random.default_rng(5)
def rail(f): w=.3+(HALF-.3)*(1-f); sp=w/(RINGS-1); seg=L/(RINGS-1); D=min(.26,math.sqrt(max(seg*seg-sp*sp,1e-6))); return w,sp,D
bpy.ops.wm.read_factory_settings(use_empty=True)
w,sp,D=rail(0); amp=rng.uniform(.7,1.25,RINGS+1); jit=np.concatenate([[0],np.cumsum(rng.uniform(.85,1.15,RINGS-1))]); jit=jit/jit[-1]
me=bpy.data.meshes.new('c'); bm=bmesh.new(); vs=[]
for j in range(NY+1):
    row=[]
    for i in range(NX+1):
        u=i/NX; t=u*(RINGS-1); r=int(min(t,RINGS-2)); fr=t-r; a_=amp[r]*(1-fr)+amp[r+1]*fr
        lo=(j/NY)**1.5; sway=.035*lo*math.sin(u*7.3+j*.11)+.02*lo*math.sin(u*17.1-j*.07)
        row.append(bm.verts.new((u*w+sway, D/2*math.cos(math.pi*t)*a_*(1+.35*lo*math.sin(u*11+1.7))+rng.normal(0,.002), H-j*(H/NY))))
    vs.append(row)
for j in range(NY):
    for i in range(NX): bm.faces.new((vs[j][i],vs[j][i+1],vs[j+1][i+1],vs[j+1][i]))
bm.to_mesh(me); bm.free()
ob=bpy.data.objects.new('c',me); sc=bpy.context.scene; sc.collection.objects.link(ob)
pin=ob.vertex_groups.new(name='pin'); ridx=[round(r*NX/(RINGS-1)) for r in range(RINGS)]; pin.add(ridx,1.0,'REPLACE')
# 고리마다 빈 물체 + 훅(천 모디파이어보다 앞)
for r,vi in enumerate(ridx):
    e=bpy.data.objects.new(f'R{r}',None); sc.collection.objects.link(e)
    for fno,f in FR:
        w,sp,D=rail(f); e.location=(jit[r]*w, (D/2*.95)*amp[r]*(1 if r%2==0 else -1), H); e.keyframe_insert('location',frame=fno)
    hk=ob.modifiers.new(f'h{r}','HOOK'); hk.object=e; g=ob.vertex_groups.new(name=f'g{r}'); g.add([vi],1.0,'REPLACE'); hk.vertex_group=f'g{r}'
    hk.center=ob.data.vertices[vi].co.copy()
for e in [o for o in sc.objects if o.type=='EMPTY']:
    for fc in e.animation_data.action.fcurves if hasattr(e.animation_data.action,'fcurves') else []:
        for kp in fc.keyframe_points: kp.interpolation='BEZIER'
sc.frame_set(1); bpy.context.view_layer.update()
for m in ob.modifiers:
    if m.type=='HOOK': m.matrix_inverse=m.object.matrix_world.inverted()
cm=ob.modifiers.new('cloth','CLOTH'); s=cm.settings
s.quality=10; s.mass=.2; s.air_damping=1.2; s.tension_stiffness=25; s.compression_stiffness=25; s.shear_stiffness=5; s.bending_stiffness=float(sys.argv[-1]) if len(sys.argv)>2 else .8; s.vertex_group_mass='pin'; s.pin_stiffness=1
c=cm.collision_settings; c.use_collision=False; c.use_self_collision=True; c.self_distance_min=.004; c.self_friction=3
sc.frame_start=1; sc.frame_end=300; cm.point_cache.frame_end=300
out={}; t=time.time()
for fno in range(1,301):
    sc.frame_set(fno)
    if fno in CAP:
        dg=bpy.context.evaluated_depsgraph_get(); ev=ob.evaluated_get(dg); m2=ev.to_mesh(); P=np.array([v.co[:] for v in m2.vertices],np.float32); ev.to_mesh_clear()
        out[str(CAP[fno])]=P; print('cap',CAP[fno],'frame',fno,'sec',round(time.time()-t),'x',P[:,0].min().round(2),P[:,0].max().round(2),'y',P[:,1].min().round(2),P[:,1].max().round(2),'zmin',P[:,2].min().round(2)); sys.stdout.flush()
np.savez('/tmp/cloth/states.npz',**out); print('done',round(time.time()-t))
