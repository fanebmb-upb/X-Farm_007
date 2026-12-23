from kit import *
from kit import _m
GA=2.39996
def leafmat(name,c0,c1,veins=9,gloss=.38):
    if name in _m and _m[name].name in bpy.data.materials: return _m[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links.new; p=N['Principled BSDF']; out=N['Material Output']
    uv=N.new('ShaderNodeUVMap'); s=N.new('ShaderNodeSeparateXYZ'); L(uv.outputs[0],s.inputs[0])
    def ma(op,a,b=None,c=None):
        n=N.new('ShaderNodeMath'); n.operation=op
        for i,x in enumerate((a,b,c)):
            if x is None: continue
            if isinstance(x,(int,float)): n.inputs[i].default_value=x
            else: L(x,n.inputs[i])
        return n.outputs[0]
    au=ma('ABSOLUTE',ma('SUBTRACT',s.outputs[0],.5)); ph=ma('SUBTRACT',ma('MULTIPLY',s.outputs[1],veins),ma('MULTIPLY',au,veins*.75))
    v=ma('ABSOLUTE',ma('SUBTRACT',ma('FRACT',ph),.5)); v=ma('SMOOTH_MIN',ma('MULTIPLY',v,3.2),ma('MULTIPLY',au,16),.1); vein=ma('SUBTRACT',1,ma('MINIMUM',ma('MAXIMUM',v,0),1))
    vein=ma('POWER',vein,2.5)
    oi=N.new('ShaderNodeObjectInfo'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=5; L(uv.outputs[0],ns.inputs['Vector'])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*c0,1); mx.inputs[7].default_value=(*c1,1); L(ma('ADD',ma('MULTIPLY',oi.outputs['Random'],.55),ma('MULTIPLY',ns.outputs[0],.5)),mx.inputs[0])
    mv=N.new('ShaderNodeMix'); mv.data_type='RGBA'; L(ma('MULTIPLY',vein,.55),mv.inputs[0]); L(mx.outputs[2],mv.inputs[6]); mv.inputs[7].default_value=(min(1,c1[0]*2+.1),min(1,c1[1]*1.6+.1),c1[2]*1.6+.02,1)
    L(mv.outputs[2],p.inputs['Base Color']); p.inputs['Roughness'].default_value=gloss; p.inputs['Specular IOR Level'].default_value=.45
    b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.55; b.inputs['Distance'].default_value=.006; b.invert=True; L(vein,b.inputs['Height']); L(b.outputs[0],p.inputs['Normal'])
    tr=N.new('ShaderNodeBsdfTranslucent'); g=N.new('ShaderNodeMix'); g.data_type='RGBA'; g.blend_type='MULTIPLY'; g.inputs[0].default_value=1; L(mv.outputs[2],g.inputs[6]); g.inputs[7].default_value=(1.5,1.7,.6,1); L(g.outputs[2],tr.inputs[0])
    ms=N.new('ShaderNodeMixShader'); ms.inputs[0].default_value=.36; L(p.outputs[0],ms.inputs[1]); L(tr.outputs[0],ms.inputs[2]); L(ms.outputs[0],out.inputs[0]); _m[name]=m; return m
def leaf(L,W,droop=.35,fold=.25,ruffle=0,lobes=0,taper=.75,rnd=None,nu=16,nv=36):
    r=(rnd or random).random; ph=r()*6; tw=(r()-.5)*.5; V=[];F=[]
    for i in range(nv+1):
        t=i/nv; h=math.sin(math.pi*t**taper)*W*.5+.0015
        if lobes: h*=.70+.30*abs(math.sin(t*math.pi*lobes))**.7
        h*=1+.02*math.sin(t*70+ph)
        for j in range(nu+1):
            s=j/nu*2-1; x=s*h; z=abs(s)*h*fold-droop*L*t*t+math.sin(t*math.pi)*L*.1+ruffle*W*abs(s)**2*math.sin(t*24+s*3+ph); a=tw*t
            V.append((x*math.cos(a)-z*math.sin(a)*.3,t*L,z+x*math.sin(a)*.6))
    for i in range(nv):
        for j in range(nu): q=i*(nu+1)+j; F.append((q,q+1,q+nu+2,q+nu+1))
    me=mesh('leaf',V,F); uv=me.uv_layers.new()
    for l in me.loops: q=l.vertex_index; uv.data[l.index].uv=((q%(nu+1))/nu,(q//(nu+1))/nv)
    return me
SP={
 'tomato':dict(k='vine',h=.95,n=20,pet=.24,lf=3,stake=1,cl=3,leaf=dict(L=.19,W=.115,lobes=3,droop=.5),c=((.018,.085,.012),(.10,.26,.03)),fruit='ball'),
 'pepper':dict(k='vine',h=.62,n=14,pet=.16,bush=3,leaf=dict(L=.20,W=.11),c=((.016,.10,.012),(.09,.30,.03)),fruit='pepper',gloss=.24),
 'cucumber':dict(k='vine',h=1.1,n=22,pet=.2,stake=1,leaf=dict(L=.18,W=.19,lobes=2.5,ruffle=.05,droop=.45),c=((.02,.10,.02),(.12,.30,.04)),fruit='cuke'),
 'eggplant':dict(k='vine',h=.7,n=12,pet=.18,bush=3,leaf=dict(L=.24,W=.17,lobes=2,droop=.4),c=((.03,.10,.04),(.14,.26,.08)),fruit='egg'),
 'zucchini':dict(k='vine',h=.2,n=9,pet=.36,bush=2,leaf=dict(L=.28,W=.30,lobes=3,ruffle=.04,droop=.4),c=((.02,.09,.025),(.10,.24,.05)),fruit='zuc'),
 'beans':dict(k='vine',h=.78,n=18,pet=.17,lf=1,bush=2,stake=1,cl=2,leaf=dict(L=.16,W=.13),c=((.02,.12,.012),(.12,.34,.03)),fruit='bean'),
 'strawberry':dict(k='vine',h=.08,n=11,pet=.22,bush=3,lf=1,leaf=dict(L=.13,W=.115,lobes=4,droop=.2),c=((.014,.09,.02),(.08,.27,.04)),fruit='berry'),
 'basil':dict(k='vine',h=.42,n=12,pet=.10,bush=6,leaf=dict(L=.13,W=.09,fold=.5,droop=.4,taper=.7),c=((.02,.14,.012),(.13,.42,.03)),gloss=.22),
 'lettuce':dict(k='ros',n=32,open=.25,leaf=dict(L=.24,W=.22,ruffle=.09,fold=.5,droop=.15,taper=.55),c=((.12,.36,.03),(.36,.62,.10))),
 'spinach':dict(k='ros',n=24,open=.4,leaf=dict(L=.24,W=.12,droop=.25,taper=.55),c=((.014,.12,.014),(.06,.28,.03)),gloss=.26),
 'cabbage':dict(k='ros',n=24,open=.15,heart=1,leaf=dict(L=.28,W=.28,fold=.5,ruffle=.04,droop=.1,taper=.55),c=((.10,.26,.14),(.26,.46,.24))),
 'carrot':dict(k='fea',n=22,h=.42,sp=20,ls=.06,lw=.014,root=1,c=((.03,.18,.012),(.14,.40,.04))),
 'parsley':dict(k='fea',n=34,h=.34,sp=12,ls=.062,lw=.055,c=((.02,.15,.014),(.10,.36,.03))),
 'dill':dict(k='fea',n=20,h=.62,sp=30,ls=.075,lw=.006,c=((.05,.20,.03),(.20,.42,.07))),
 'green-onion':dict(k='on',n=26,c=((.03,.20,.05),(.10,.36,.08))),
}
def fruitm(n,c,rough=.16): return mat('fr-'+n,c,rough,0,.7,sss=.12,coatr=.08)
def fruit(kind,p,rnd,parent,at):
    ripe=max(0,min(1,(p-.5)/.35)); mixc=lambda a,b:tuple(x+(y-x)*ripe for x,y in zip(a,b)); q=round(ripe*3)/3; ripe=q
    st=mat('stalk',(.10,.24,.04),.5)
    if kind=='ball':
        r=.036*(.8+.35*rnd.random()); o=obj('f',lathe([(max(0,r*math.sin(a)*(1+.03*math.cos(2*a))),-r*.9*math.cos(a)-(.006*math.exp(-((math.pi-a)*5)**2)))for a in [k/20*math.pi for k in range(21)]],40),fruitm(f'tom{q:.1f}',mixc((.22,.42,.05),(.75,.02,.008))),parent,at)
        for k in range(5): obj('cx',leaf(.034,.011,.9,.2,nu=4,nv=8),st,parent,(at[0],at[1],at[2]+r*.86),(0,0,k*TAU/5+rnd.random()*.2))
    elif kind in('pepper','cuke','egg','zuc','bean'):
        L,R,col,pr={'pepper':(.125,.040,mixc((.10,.36,.03),(.72,.018,.006)),lambda t:(math.sin(math.pi*min(1,t*1.0+.0)**.42)**.6)*(1-.35*t)),'cuke':(.19,.021,(.05,.20,.02),lambda t:math.sin(math.pi*t)**.28),'egg':(.17,.046,(.035,.006,.05),lambda t:math.sin(math.pi*(t**1.45))**.6),'zuc':(.22,.03,(.04,.17,.02),lambda t:math.sin(math.pi*t)**.25),'bean':(.13,.0085,(.18,.44,.05),lambda t:math.sin(math.pi*t)**.3*(1+.12*math.sin(t*30)))}[kind]
        me=lathe([(R*max(0,pr(k/30)),-L*k/30) for k in range(31)],32); w=rnd.uniform(-1,1)
        for v in me.vertices: t=-v.co.z/L; v.co.x+=math.sin(t*1.8)*R*.9*w
        rot=(math.pi/2*.96,0,rnd.random()*6) if kind=='zuc' else (rnd.uniform(-.2,.2),rnd.uniform(-.2,.2),0)
        obj('f',me,fruitm(kind+(f'{q:.1f}' if kind=='pepper' else ''),col,.12 if kind in('egg','pepper') else .3),parent,at,rot); obj('cap',lathe([(0,.02),(.006,.02),(.007,.004),(R*.62,-.002),(R*.7,-.012),(R*.3,-.004),(0,0)],20),st,parent,at,rot)
    elif kind=='berry':
        r=.034; me=lathe([(r*(math.sin(math.pi*(t**.62))**.75) if 0<t<1 else 0,-t*.085) for t in [k/26 for k in range(27)]],44); m=fruitm(f'berry{q:.1f}',mixc((.55,.62,.25),(.72,.012,.016)),.2); obj('f',me,m,parent,at); sd=lathe([(0,-.0016),(.0011,0),(0,.0024)],8); sm=mat('seed',(.75,.55,.15),.4)
        for k in range(70):
            t=.06+.88*k/70; rr=r*math.sin(math.pi*t**.62)**.75; a=k*GA; obj('sd',sd,sm,parent,(at[0]+math.cos(a)*rr,at[1]+math.sin(a)*rr,at[2]-t*.085))
        for k in range(8): obj('cx',leaf(.036,.014,.7,.2,nu=4,nv=8),st,parent,(at[0],at[1],at[2]+.001),(rnd.uniform(-.1,.3),0,k*TAU/8))
def plant(sp,p=1,seed=1,parent=None,loc=(0,0,0),yaw=0,scale=1):
    c=SP[sp]; rnd=random.Random(seed*97+len(sp)*13); g=empty(sp,parent,loc,(0,0,yaw)); g.scale=(scale*(.45+.55*p),)*3
    lm=leafmat('leaf-'+sp,*c['c'],gloss=c.get('gloss',.38)); stm=mat('stem-'+sp,tuple(.6*a+.4*b for a,b in zip(*c['c'])),.45,sss=.1)
    def put(me,at,yaw,pitch=0,s=1): 
        o=obj('l',me,None,g,at,(pitch,0,-yaw)); o.scale=(s,)*3; return o
    if c['k']=='vine':
        lv=[leaf(**c['leaf'],rnd=rnd) for _ in range(6)]; [m.materials.append(lm) for m in lv]; h=c['h']; pts=[Vector(((rnd.random()-.5)*.05 if i else 0,(rnd.random()-.5)*.05 if i else 0,i/5*h)) for i in range(6)]
        obj('stem',tube(pts,.015,12,8,.007),stm,g)
        if c.get('stake'): obj('stake',cyl(.007,h*1.1,.002,n=12),mat('cane',(.42,.27,.12),.6),g,(.035,-.02,h*.55))
        B=c.get('bush',1); n=max(3,round(c['n']*(.4+.6*p)))
        def at(t): t=min(1,t)*5; i=min(4,int(t)); return pts[i].lerp(pts[i+1],t-i)
        for i in range(n*B):
            t=.10+(i//B)/n*.9; yaw=i*GA+rnd.random()*.4; b=at(t); s=(1.05-t*.55)*(.85+rnd.random()*.3); rc=c['pet']*s; d=Vector((math.sin(yaw),math.cos(yaw),0)); e=b+d*rc+Vector((0,0,rc*(.35+t*.5)))
            obj('pt',tube([b,b.lerp(e,.5)+Vector((0,0,rc*.12)),e],.0052,8,5,.003),stm,g)
            for k in range(c.get('lf',0)):
                q=b.lerp(e,.35+k/c['lf']*.55)+Vector((0,0,.004))
                for sd in(-1,1): put(rnd.choice(lv),q,yaw+sd*1.15,.12-rnd.random()*.25,s*(.5+k*.16))
            put(rnd.choice(lv),e,yaw,.15-rnd.random()*.25,s)
            if c.get('fruit') and c['fruit'] not in('berry','zuc') and p>.5 and .22<t<.88 and i%3==0:
                a=yaw+1.3; q=b+Vector((math.sin(a)*.15,math.cos(a)*.15,-.015)); obj('fs',tube([b,q+Vector((0,0,.03)),q],.0042,8,5),stm,g)
                for k in range(c.get('cl',1)): fruit(c['fruit'],p-k*.09,rnd,g,q+Vector(((rnd.random()-.5)*.08,(rnd.random()-.5)*.08,-k*.058)))
        if c.get('fruit')=='berry' and p>.5:
            for k in range(8):
                a=k*GA+.5; q=Vector((math.sin(a)*(.24+rnd.random()*.06),math.cos(a)*(.24+rnd.random()*.06),.10+rnd.random()*.03)); obj('fs',tube([(0,0,.06),q*.6+Vector((0,0,.16)),q+Vector((0,0,.02)),q],.0034,8,6),stm,g); fruit('berry',p-(k%3)*.05,rnd,g,q)
        if c.get('fruit')=='zuc' and p>.5:
            for k in range(3): a=k*2.1+.6; fruit('zuc',p,rnd,g,Vector((math.sin(a)*.09,math.cos(a)*.09,.05)))
    elif c['k']=='ros':
        n=round(c['n']*(.4+.6*p)); lv=[leaf(**c['leaf'],rnd=rnd) for _ in range(7)]; [m.materials.append(lm) for m in lv]
        for i in range(n): t=i/n; put(rnd.choice(lv),(0,0,.015+(1-t)*.03),i*GA,1.35+(c['open']-1.35)*math.sqrt(t)+(rnd.random()-.5)*.15,.5+t*.6)
        if c.get('heart') and p>.5:
            for k in range(9): o=put(leaf(.26,.30,.95,.9,.01,taper=.5,rnd=rnd),(0,0,.02),k*GA,1.35,.72); o.data.materials.append(lm)
            obj('ht',lathe([(max(0,.105*math.sin(a)),.105-.10*math.cos(a)) for a in [k/20*math.pi for k in range(21)]],40),mat('heart',(.38,.56,.26),.4,sss=.2),g)
    elif c['k']=='fea':
        n=round(c['n']*(.5+.5*p)); lv=[leaf(c['ls'],c['lw'],.2,.25,0,2.5 if c['lw']>.03 else 0,rnd=rnd,nu=6,nv=12) for _ in range(5)]; [m.materials.append(lm) for m in lv]
        for i in range(n):
            yaw=i*GA; le=.1+rnd.random()*.55; H=c['h']*(.65+rnd.random()*.4); d=Vector((math.sin(yaw),math.cos(yaw),0)); P=[d*(le*H*t*t)+Vector((0,0,H*t*(1-le*.25*t))) for t in(0,.4,.75,1)]
            obj('s',tube(P,.0055,8,6,.002),stm,g)
            for k in range(c['sp']):
                t=.36+k/c['sp']*.64; q=d*(le*H*t*t)+Vector((0,0,H*t*(1-le*.25*t))); put(rnd.choice(lv),q,yaw+k*1.9+rnd.random(),.35+rnd.random()*.5,1.5-t*.6)
        if c.get('root'):
            for k in range(3): obj('rt',lathe([(0,.045),(.02,.045),(.034,.036),(.038,.01),(.034,-.06),(0,-.06)],40),mat('carrot',(.85,.20,.015),.4,sss=.2,bump=.3,bscale=60),g,(math.cos(k*2.1)*.055,math.sin(k*2.1)*.055,0))
    else:
        w=mat('onw',(.75,.85,.55),.35,sss=.2)
        for i in range(round(c['n']*(.5+.5*p))):
            y=i*GA; sp_=.04+i/26*.14; H=.34+rnd.random()*.2; d=Vector((math.sin(y),math.cos(y),0)); obj('o',tube([d*.02,d*sp_*.5+Vector((0,0,H*.6)),d*sp_*1.3+Vector((0,0,H))],.0095,14,10,.003),lm if i%5 else stm,g); obj('w',cyl(.0115,.09,.003,n=20),w,g,(d.x*.021,d.y*.021,.03))
    return g
def soilmat(wet=0):
    n=f'soil{wet}'
    if n in _m and _m[n].name in bpy.data.materials: return _m[n]
    m=mat(n,(.03,.018,.010) if not wet else (.012,.007,.004),.95 if not wet else .42,bump=1,bscale=60,spec=.3); t=m.node_tree; b=[x for x in t.nodes if x.type=='BUMP'][0]; b.inputs['Distance'].default_value=.02
    oi=t.nodes.new('ShaderNodeObjectInfo'); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.016,.009,.005,1) if not wet else (.006,.0035,.002,1); r.color_ramp.elements[1].color=(.075,.045,.026,1) if not wet else (.026,.015,.009,1); t.links.new(oi.outputs['Random'],r.inputs[0]); t.links.new(r.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']); return m
def soil(x0,x1,y0,y1,z=0,n=5000,size=(.008,.05),wet=0,seed=3,amp=.05,parent=None,keep=None):
    from mathutils import noise
    rnd=random.Random(seed); nx=max(8,int((x1-x0)*36)); ny=max(8,int((y1-y0)*36)); nx,ny=min(nx,260),min(ny,260)
    hf=lambda x,y: z+amp*(noise.noise(Vector((x*2.2,y*2.2,seed)))+.5*noise.noise(Vector((x*6,y*6,seed)))+.25*noise.noise(Vector((x*17,y*17,seed))))
    V=[(x0+(x1-x0)*i/nx,y0+(y1-y0)*j/ny,0) for j in range(ny+1) for i in range(nx+1)]; V=[(x,y,hf(x,y)) for x,y,_ in V]; F=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]
    m=soilmat(wet); obj('soil',mesh('soil',V,F),m,parent); cl=[]
    for k in range(7):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1)
        for v in bm.verts: v.co*=1+.45*noise.noise(v.co*1.3+Vector((k*7,0,0)))+.22*noise.noise(v.co*3.5+Vector((k*3,0,0)))
        me=bpy.data.meshes.new('clod'); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(m); cl.append(me)
    for i in range(n):
        x,y=rnd.uniform(x0,x1),rnd.uniform(y0,y1); s=size[0]+(size[1]-size[0])*rnd.random()**4
        o=obj('c',rnd.choice(cl),None,parent,(x,y,hf(x,y)+s*.3),(rnd.random()*6,rnd.random()*6,rnd.random()*6)); o.scale=(s,s*rnd.uniform(.7,1),s*rnd.uniform(.6,1))
    return hf
def sky(elev,azim,strength=.2,sun=True):
    t=bpy.context.scene.world.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputWorld'); b=t.nodes.new('ShaderNodeBackground'); s=t.nodes.new('ShaderNodeTexSky')
    try: s.sky_type='MULTIPLE_SCATTERING'
    except Exception: pass
    s.sun_elevation=math.radians(elev); s.sun_rotation=math.radians(azim); s.sun_disc=sun; s.sun_size=math.radians(1.2); b.inputs[1].default_value=strength; t.links.new(s.outputs[0],b.inputs[0]); t.links.new(b.outputs[0],o.inputs[0]); return s,b
