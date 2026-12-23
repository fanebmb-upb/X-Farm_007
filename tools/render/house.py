from kit import *; from kit import _m; import devices as D, nature as N
def glassmat():
    if 'pane' in _m and _m['pane'].name in bpy.data.materials: return _m['pane']
    m=bpy.data.materials.new('pane'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); mx=t.nodes.new('ShaderNodeMixShader'); f=t.nodes.new('ShaderNodeFresnel'); f.inputs[0].default_value=1.35; tr=t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.93,.97,.96,1); g=t.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.06
    L=t.links.new; L(f.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(g.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); _m['pane']=m; return m
W,WL,L0,L1=2.7,1.7,-1.0,9.2
LAY=[('tomato',1),('basil',.95),('pepper',1),('lettuce',1),('eggplant',1),('strawberry',1),('cucumber',1),('cabbage',1),('beans',1),('dill',1),('tomato',1),('basil',1)]
def prof(n=22):
    return [(W,0),(W,WL*.5),(W,WL)]+[(math.cos(i/n*math.pi)*W,WL+math.sin(i/n*math.pi)*1.55) for i in range(1,n)]+[(-W,WL),(-W,WL*.5),(-W,0)]
def house(elev,azim,sk=.12,lamp=0,plants=True,skip=(),flow=True,node=True,wet=1,exposure=0,soiln=4200,dens=1):
    s=bpy.context.scene; s.view_settings.exposure=exposure; alu=D.mats('node')['alu']; gm=D.mats('node')['graph']; P=prof(); H=empty('house')
    if sk and elev<-3:
        world((.010,.020,.048),1); l=bpy.data.lights.new('moon','SUN'); l.energy=.5; l.color=(.55,.70,1); l.angle=.03; o=bpy.data.objects.new('moon',l); s.collection.objects.link(o); o.rotation_euler=(math.radians(52),0,math.radians(-35))
    elif sk: N.sky(elev,azim,sk)
    else: world((0,0,0),0)
    pr=[(x,0,z) for x,z in P]; rib=tube(pr,.034,10,3); thin=tube(pr,.018,8,3)
    n=9
    for i in range(n+1): obj('rib',rib if i%3==0 else thin,alu,H,(0,L0+(L1-L0)*i/n,0))
    for k in (2,6,10,14,18,22): x,z=P[k]; obj('pur',cyl(.016,L1-L0,.002,'Y',12),alu,H,(x,(L0+L1)/2,z))
    V=[(x,y,z) for y in(L0,L1) for x,z in P]; q=len(P); obj('pane',mesh('pane',V,[(i,i+1,q+i+1,q+i) for i in range(q-1)]),glassmat(),H); obj('end',mesh('end',[(x,L1,z) for x,z in P],[tuple(range(q))],False),glassmat(),H)
    for x in(-1.35,-.5,.5,1.35): obj('mul',box(.05,.05,3.1 if abs(x)<1 else 2.8,.01),alu,H,(x,L1,1.5 if abs(x)<1 else 1.36))
    for z in(1.0,2.0): obj('tr',box(2*W,.05,.05,.01),alu,H,(0,L1,z))
    obj('floor',box(2*W,L1-L0+.2,.06,0),mat('concrete',(.16,.155,.148),.62,bump=.35,bscale=22,var=.2),H,(0,(L0+L1)/2,-.03))
    obj('land',box(300,300,.1,0),mat('land',(.045,.06,.022),.95,bump=1,bscale=2),H,(0,120,-.12))
    from mathutils import noise
    rnd=random.Random(4); tm=mat('tree',(.030,.050,.026),1,bump=1,bscale=5,spec=.1); far=mat('far',(.055,.075,.085),1,spec=0); tr=[]
    for k in range(6):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=1)
        for v in bm.verts: c=v.co.copy(); v.co*=1+.30*noise.noise(c*1.7+Vector((k*9,0,0)))+.16*noise.noise(c*5+Vector((k*5,0,0)))+.10*noise.noise(c*14)
        me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.shade_smooth(); tr.append(me); me.materials.append(tm)
    for i in range(150):
        a=rnd.uniform(-1.3,1.3); d=rnd.uniform(55,95); o=obj('t',rnd.choice(tr),None,H,(math.sin(a)*d,math.cos(a)*d,rnd.uniform(.4,1.6)),(0,0,rnd.random()*6)); q_=rnd.uniform(1.6,3.4); o.scale=(q_*1.2,q_*1.2,q_*rnd.uniform(.8,1.4))
    V=[];n_=160
    for i in range(n_+1): a=-1.6+3.2*i/n_; h=5+6*abs(noise.noise(Vector((a*2.2,1,0))))+2.5*noise.noise(Vector((a*7,3,0))); V+=[(math.sin(a)*230,math.cos(a)*230,-2),(math.sin(a)*230,math.cos(a)*230,h*1.5)]
    obj('hills',mesh('h',V,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n_)]),far,H)
    bedm=mat('bed',(.035,.038,.04),.42,.4,bump=.15,bscale=90); led=mat(f'led{lamp}',(.6,.45,.5),.4,emit=(1,.56,.68),es=lamp); BY0,BY1=.4,8.6
    dl=D.mats('node')['rubber']
    for sx in(-1,1):
        x=sx*1.55
        for e,d in((-.72,0),(.72,0)): obj('bw',box(.05,BY1-BY0,.58,.012),bedm,H,(x+e,(BY0+BY1)/2,.31))
        for y in(BY0,BY1): obj('be',box(1.49,.05,.58,.012),bedm,H,(x,y,.31))
        obj('cap',box(.075,BY1-BY0+.05,.02,.006),alu,H,(x-sx*.72,(BY0+BY1)/2,.61)); obj('cp2',box(1.5,.075,.02,.006),alu,H,(x,BY0,.61))
        hf=N.soil(x-.69,x+.69,BY0+.02,BY1,.53,soiln,(.008,.042),wet,5+sx,.035,H)
        for d in(-.3,.3): obj('dr',cyl(.013,BY1-BY0-.1,.003,'Y',14),dl,H,(x+d,(BY0+BY1)/2,.575))
        obj('lb',box(.30,7.4,.05,.015),alu,H,(x,4.6,2.52)); obj('ll',box(.22,7.3,.012,.003),led,H,(x,4.6,2.49))
        for y in(1.2,4.6,8): obj('lw',cyl(.004,.55,.001,n=8),gm,H,(x,y,2.8))
        if plants:
            for i in range(12):
                sp,p=LAY[(i+(5 if sx<0 else 0))%12]; row=i; y=BY0+.42+i*.66
                for d,off in((-.32,0),(.32,.3)):
                    if (sx,i,d) in skip or (sx,i) in skip: continue
                    N.plant(sp,p*(.92+.08*((i+int(d>0))%2)),i%4+(1 if d>0 else 5),H,(x+d,y+off*.6,.54),i*1.9+d*3,.92)
    M=D.build('climate',H); M[2](0,.6); M[0].scale=(.30,)*3; M[0].location=(0,L1-.35,2.35); M[0].rotation_euler=(0,0,0)
    if node: R=D.build('node',H); R[2](0); R[0].scale=(.17,)*3; R[0].location=(.98,1.02,1.05); R[0].rotation_euler=(0,0,math.radians(-14))
    if flow: R=D.build('flow',H); R[2](0,.3); R[0].scale=(.19,)*3; R[0].location=(-.70,.22,1.02); R[0].rotation_euler=(0,0,math.radians(16)); obj('post',box(.05,.05,1.0,.01),alu,H,(-.72,.36,.5))
    return H
