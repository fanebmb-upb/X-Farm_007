import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
TAU=math.tau
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=.04
    c.max_bounces=8; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=8; c.transparent_max_bounces=16
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; c.blur_glossy=.5
    s.render.threads_mode='AUTO'; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    s.render.use_persistent_data=True
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    return s
def world(color=(0,0,0),strength=1):
    n=bpy.context.scene.world.node_tree.nodes
    b=n.get('Background') or n.new('ShaderNodeBackground'); b.inputs[0].default_value=(*color,1); b.inputs[1].default_value=strength
_m={}
def mat(name,color=(.8,.8,.8),rough=.4,metal=0,coat=0,trans=0,ior=1.5,emit=None,es=0,bump=0,bscale=400,sss=0,alpha=1,coatr=.03,var=0,spec=.5):
    if name in _m and _m[name].name in bpy.data.materials: return _m[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']; i=p.inputs
    i['Base Color'].default_value=(*color,1); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal
    i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=coatr; i['Transmission Weight'].default_value=trans; i['IOR'].default_value=ior
    i['Specular IOR Level'].default_value=spec; i['Alpha'].default_value=alpha
    if sss: i['Subsurface Weight'].default_value=sss; i['Subsurface Radius'].default_value=(.1,.08,.06); i['Subsurface Scale'].default_value=.3
    if emit: i['Emission Color'].default_value=(*emit,1); i['Emission Strength'].default_value=es
    if bump or var:
        co=t.nodes.new('ShaderNodeTexCoord'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=4; t.links.new(co.outputs['Object'],n.inputs['Vector'])
        if bump:
            b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.004; t.links.new(n.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],i['Normal'])
        if var:
            r=t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value=max(0,rough-var); r.inputs[4].default_value=rough+var
            n2=t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=6; n2.inputs['Detail'].default_value=6; t.links.new(co.outputs['Object'],n2.inputs['Vector']); t.links.new(n2.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],i['Roughness'])
    _m[name]=m; return m
def obj(name,me,m=None,parent=None,loc=(0,0,0),rot=(0,0,0)):
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: 
        me.materials.clear() if hasattr(me,'materials') else None
        me.materials.append(m)
    o.parent=parent; o.location=loc; o.rotation_euler=rot; return o
def empty(name,parent=None,loc=(0,0,0),rot=(0,0,0)): return obj(name,None,None,parent,loc,rot)
def mesh(name,verts,faces,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.update()
    if smooth: me.shade_smooth()
    return me
def sharp(o,deg=35):
    me=o.data; me.shade_smooth()
    try: me.set_sharp_from_angle(angle=math.radians(deg))
    except Exception: pass
    return o
def hexring(ap,r,n=14):
    """rounded hexagon outline (flat-top sides vertical), apothem ap, corner radius r"""
    r=max(.002,min(r,ap*.98)); R=(ap-r)/math.cos(math.pi/6); pts=[]
    for k in range(6):
        a=k*TAU/6+math.pi/2; cx,cz=math.cos(a)*R,math.sin(a)*R
        for j in range(n+1):
            b=a-math.pi/6+j/n*math.pi/3; pts.append((cx+math.cos(b)*r,cz+math.sin(b)*r))
    return pts
def circle(rad,n=128): return [(math.cos(i/n*TAU)*rad,math.sin(i/n*TAU)*rad) for i in range(n)]
def loft(name,rings,cap0=True,cap1=True,closed=False):
    """rings: list of (points2d, y). Axis along Y."""
    n=len(rings[0][0]); v=[]; f=[]
    for pts,y in rings: v+=[(p[0],y,p[1]) for p in pts]
    m=len(rings)
    for i in range(m if closed else m-1):
        a=i*n; b=((i+1)%m)*n
        for j in range(n):
            k=(j+1)%n; f.append((a+j,a+k,b+k,b+j))
    if not closed:
        if cap0: f.append(tuple(range(n))[::-1])
        if cap1: f.append(tuple(range((m-1)*n,m*n)))
    me=mesh(name,v,f); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth()
    return me
def arc(cx,cy,r,a0,a1,n=8): return [(cx+math.cos(a0+(a1-a0)*i/n)*r,cy+math.sin(a0+(a1-a0)*i/n)*r) for i in range(n+1)]
def slab(ap,cr,y0,y1,bev,hole=None,holecr=None,shape='hex'):
    """solid plate from y0 (front) to y1 (back) with round bevels, optional hole"""
    out=(lambda d: hexring(ap-d,cr-d)) if shape=='hex' else (lambda d: circle(ap-d))
    b=bev; prof=[(b-b*math.sin(t),y0+b-b*math.cos(t)) for t in [i/6*math.pi/2 for i in range(7)]]
    prof+=[(d,y1-(y-y0)) for d,y in prof[::-1]]
    rings=[(out(d),y) for d,y in prof]
    if hole:
        hb=min(b,.012); inn=(lambda d: hexring(hole+d,(holecr or cr)+d)) if shape=='hex' else (lambda d: circle(hole+d))
        hp=[(hb-hb*math.sin(t),y1-hb+hb*math.cos(t)) for t in [i/4*math.pi/2 for i in range(5)]]
        hp+=[(d,y0+(y1-y)) for d,y in hp[::-1]]
        rings+=[(inn(d),y) for d,y in hp]; return loft('ring',rings,closed=True)
    return loft('slab',rings)
def lathe(prof,n=96,axis='Z'):
    v=[];f=[];m=len(prof)
    for r,z in prof:
        for j in range(n):
            a=j/n*TAU; v.append((math.cos(a)*r,math.sin(a)*r,z))
    for i in range(m-1):
        for j in range(n):
            k=(j+1)%n; f.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
    me=mesh('lathe',v,f)
    if axis=='Y': me.transform(Matrix.Rotation(math.pi/2,4,'X'))
    if axis=='X': me.transform(Matrix.Rotation(math.pi/2,4,'Y'))
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth()
    try: me.set_sharp_from_angle(angle=math.radians(40))
    except Exception: pass
    return me
def cyl(r,h,bev=.01,axis='Z',n=64):
    return lathe([(0,-h/2),(r-bev,-h/2),*[(r-bev+bev*math.sin(t),-h/2+bev-bev*math.cos(t)) for t in (.4,.8,1.2,1.57)],*[(r-bev+bev*math.cos(t),h/2-bev+bev*math.sin(t)) for t in (0,.4,.8,1.2,1.57)],(0,h/2)],n,axis)
def box(x,y,z,bev=.01,seg=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(x,y,z),verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,x/2.1,y/2.1,z/2.1),segments=seg,profile=.5,affect='EDGES')
    me=bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.shade_smooth()
    try: me.set_sharp_from_angle(angle=math.radians(40))
    except Exception: pass
    return me
def tube(pts,r,n=16,res=10,r1=None):
    P=[Vector(p) for p in pts]; path=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for k in range(res):
            t=k/res; path.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    path.append(P[-1]); v=[];f=[];up=Vector((0,0,1)); m=len(path); prev=None
    for i,p in enumerate(path):
        d=(path[min(i+1,m-1)]-path[max(i-1,0)]).normalized()
        if prev is None: a=d.cross(up if abs(d.z)<.9 else Vector((1,0,0))).normalized()
        else: a=(prev-d*prev.dot(d)).normalized()
        prev=a; b=d.cross(a); rr=r if r1 is None else r+(r1-r)*i/(m-1)
        v+=[p+(a*math.cos(j/n*TAU)+b*math.sin(j/n*TAU))*rr for j in range(n)]
    for i in range(m-1):
        for j in range(n): k=(j+1)%n; f.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
    f.append(tuple(range(n))[::-1]); f.append(tuple(range((m-1)*n,m*n)))
    return mesh('tube',v,f)
def area(name,loc,target,size,power,color=(1,1,1),sy=None):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.color=color; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new(name,l); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,target,lens=70,fstop=None,focus=None,shift=(0,0)):
    c=bpy.data.cameras.new('cam'); c.lens=lens; c.shift_x,c.shift_y=shift; c.clip_start=.01; c.clip_end=500
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    o=bpy.data.objects.new('cam',c); s=bpy.context.scene; s.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.camera=o; return o
def shoot(path,w,h,spp,alpha=False,pct=100):
    s=bpy.context.scene; r=s.render; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=pct; s.cycles.samples=spp; r.film_transparent=alpha
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA' if alpha else 'RGB'; r.image_settings.compression=15; r.filepath=path; bpy.ops.render.render(write_still=True)
