import sys,time,json,os; sys.path.insert(0,'.')
from kit import *; import devices as D
from bpy_extras.object_utils import world_to_camera_view as wc
id=sys.argv[1]; N=48; os.makedirs(f'seq/{id}',exist_ok=True); reset(); r,L,pose=D.build(id); D.studio(id)
z0={'node':-1.02,'flow':-.95,'climate':-.28}[id]; d0={'node':11.2,'flow':11.8,'climate':13.2}[id]; ss=lambda x:max(0,min(1,x))**2*(3-2*max(0,min(1,x)))
def put(i):
    t=i/(N-1); k=ss((t-.38)/.62); yaw=-34+58*ss(t/.45)+26*k; pose(k,.2+t*2.2); r.rotation_euler=(0,0,math.radians(yaw)); z=z0-(.30 if id!='climate' else .22)*k; d=d0*(1+(.36 if id!='climate' else .22)*k)
    for o in [o for o in bpy.data.objects if o.type=='CAMERA']: bpy.data.objects.remove(o)
    c=camera((0,-d,z+1.4),(0,0,z),85); bpy.context.view_layer.update(); return c
only=sys.argv[2:] 
if 'still' in only or not only:
    for n,i in (('a',0),('b',N-1)):
        c=put(i)
        if n=='b': json.dump({k:[round(q,4) for q in ((lambda p:(p.x,1-p.y))(wc(bpy.context.scene,c,e.matrix_world.translation)))] for k,(e,_,_) in L.items()},open(f'seq/{id}.json','w'))
        t=time.time(); shoot(f'seq/{id}-{n}.png',2160,2160,32); print('TIME',id,n,round(time.time()-t),flush=True)
if 'frames' in only or not only:
    t=time.time()
    bpy.context.scene.cycles.adaptive_threshold=.1
    for i in range(N): put(i); shoot(f'seq/{id}/{i:02d}.png',960,960,14)
    print('TIME',id,'frames',round(time.time()-t),flush=True)
