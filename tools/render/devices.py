from kit import *
import cairocffi as cairo, os
LIME=(.52,1,.06); CYAN=(.05,.6,1); PINK=(1,.12,.38); ACC={'node':LIME,'flow':CYAN,'climate':PINK}
def screen(id):
    """2048px interface shown behind the glass"""
    p=f'./ui-{id}.png'
    S=2048; s=cairo.ImageSurface(cairo.FORMAT_RGB24,S,S); c=cairo.Context(s); c.set_source_rgb(0,0,0); c.paint(); c.translate(S/2,S/2)
    col={'node':(.78,1,.25),'flow':(.22,.84,1),'climate':(1,.36,.66)}[id]; share={'node':.62,'flow':.78,'climate':.48}[id]; val={'node':'42','flow':'78','climate':'24'}[id]; unit={'node':'%','flow':'%','climate':'°'}[id]
    c.set_line_cap(cairo.LINE_CAP_ROUND); a0=math.radians(140); a1=math.radians(400)
    n=60
    for i in range(n+1):
        a=a0+(a1-a0)*i/n; on=i/n<=share; c.set_source_rgb(*(col if on else (.13,.14,.14))); c.set_line_width(13); L=74 if on else 54
        c.move_to(math.cos(a)*780,math.sin(a)*780); c.line_to(math.cos(a)*(780-L),math.sin(a)*(780-L)); c.stroke()
    c.select_font_face('Archivo',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_BOLD); c.set_source_rgb(.97,.98,.96)
    c.set_font_size(620); x=c.text_extents(val); c.set_font_size(240); u=c.text_extents(unit); tw=x[4]+u[4]
    c.set_font_size(620); c.move_to(-tw/2-10,200); c.show_text(val); c.set_font_size(240); c.move_to(-tw/2+x[4]+4,-40); c.show_text(unit)
    c.set_source_rgb(*col); c.set_line_width(20); c.translate(0,560)
    if id=='node': c.move_to(0,90); c.line_to(0,0); c.curve_to(-10,-70,-70,-90,-120,-90); c.curve_to(-120,-30,-60,10,0,0); c.move_to(0,-10); c.curve_to(10,-90,60,-130,120,-130); c.curve_to(120,-60,70,-10,0,-10); c.stroke()
    elif id=='flow': c.move_to(0,-130); c.curve_to(10,-110,85,-20,85,25); c.arc(0,25,85,0,math.pi); c.curve_to(-85,-20,-10,-110,0,-130); c.stroke()
    else:
        for k in range(3): 
            c.move_to(-110,-60+k*55); c.curve_to(-50,-110+k*55,40,-10+k*55,110,-60+k*55); c.stroke()
    s.write_to_png(p); return p
def mats(id):
    a=ACC[id]
    M=dict(
     shell=mat('shell',(.71,.71,.69),.34,.0,.25,bump=.10,bscale=260,var=.04,coatr=.25),
     alu=mat('alu',(.62,.63,.64),.27,1,bump=.12,bscale=300,var=.05),
     graph=mat('graph',(.022,.024,.026),.38,.3,.2,bump=.1,bscale=260,coatr=.2),
     steel=mat('steel',(.75,.76,.77),.14,1,var=.05), brass=mat('brass',(.83,.58,.27),.2,1,var=.06),
     rubber=mat('rubber',(.012,.012,.013),.62), glass=mat('blackglass',(.003,.003,.004),.03,0,1,spec=.6),
     clear=mat('clear',(1,1,1),.0,0,0,1,1.47), frost=mat('frost',(1,1,1),.32,0,0,1,1.45),
     pcb=mat('pcb',(.006,.028,.02),.32,0,.5,coatr=.12), gold=mat('gold',(1,.68,.26),.2,1), ic=mat('ic',(.012,.012,.014),.42), white=mat('white',(.8,.8,.8),.5),
     copper=mat('copper',(.9,.42,.22),.22,1), water=mat('water',(.72,.93,1),.0,0,0,1,1.33), hose=mat('hose',(.86,.95,1),.06,0,0,1,1.4),
     glow=mat('glow-'+id,(0,0,0),.4,emit=a,es=5), cell=mat('cell-'+id,tuple(.02+.55*x for x in a),.3,0,.6))
    n='ui-'+id
    if n not in _m or _m[n].name not in bpy.data.materials:
        m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']; im=t.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(screen(id)); im.image.colorspace_settings.name='sRGB'; im.extension='CLIP'
        p.inputs['Base Color'].default_value=(0,0,0,1); p.inputs['Roughness'].default_value=.04; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.02
        t.links.new(im.outputs[0],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=1.7; _m[n]=m
    M['ui']=_m[n]; return M
from kit import _m
def rrect(w,d,r,h):
    P=[]
    for k,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for j in range(9): a=k*math.pi/2+j/8*math.pi/2; P.append((sx*(w/2-r)+math.cos(a)*r,sy*(d/2-r)+math.sin(a)*r))
    n=len(P); V=[(x,y,-h/2) for x,y in P]+[(x,y,h/2) for x,y in P]
    return mesh('rr',V,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))],False)
def text(s,size,m,parent,loc,rot,ext=.002):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.extrude=ext
    f='./Archivo.ttf'
    if os.path.exists(f): cu.font=bpy.data.fonts.load(f,check_existing=True)
    return obj('text',cu,m,parent,loc,rot)
def pcb(M,parent):
    rnd=random.Random(5); g=empty('board',parent)
    obj('b',slab(.80,.17,-.012,.012,.003),M['pcb'],g); obj('edge',slab(.803,.17,-.004,.004,.001,hole=.78,holecr=.16),M['gold'],g)
    # module with shield can
    obj('can',box(.40,.05,.30,.012),M['alu'],g,(0,-.04,.18)); obj('mod',box(.44,.016,.50,.003),M['ic'],g,(0,-.018,.26))
    for i in range(6): obj('ant',box(.30 if i%2==0 else .02,.004,.012,.001),M['gold'],g,(0 if i%2==0 else (.14 if i%4==1 else -.14),-.028,.37+i*.018))
    def chip(x,z,w,h,pins=8):
        obj('ic',box(w,.034,h,.006),M['ic'],g,(x,-.032,z)); pm=box(.012,.01,.026,.002)
        for s in (-1,1):
            for k in range(pins): obj('p',pm,M['steel'],g,(x-w/2+.02+(w-.04)*k/(pins-1),-.018,z+s*(h/2+.010)))
        obj('dot',cyl(.008,.002,.0005,'Y',16),M['white'],g,(x-w/2+.025,-.05,z+h/2-.025))
    chip(-.42,-.06,.20,.20,9); chip(.42,-.08,.24,.14,10); chip(.03,-.24,.16,.16,7); chip(-.36,-.36,.14,.10,5)
    for x,z in ((.34,.30),(.46,.24),(-.44,.26)): obj('capc',cyl(.05,.075,.008,'Y',32),M['alu'],g,(x,-.05,z)); obj('capb',box(.108,.012,.108,.01),M['ic'],g,(x,-.016,z))
    obj('coil',box(.13,.07,.13,.02),M['graph'],g,(-.22,-.045,-.12)); obj('usb',box(.19,.075,.16,.03),M['steel'],g,(0,-.03,-.60)); obj('conn',box(.24,.09,.09,.008),M['white'],g,(.30,-.05,-.42))
    for k in range(6): obj('cp',box(.012,.05,.05,.002),M['gold'],g,(.21+k*.036,-.06,-.42))
    b1=box(.026,.014,.014,.002); b2=box(.018,.015,.015,.002)
    for i in range(150):
        a=rnd.random()*TAU; r=.72*math.sqrt(rnd.random()); x,z=math.cos(a)*r,math.sin(a)*r
        if abs(x)<.26 and -.02<z<.54: continue
        v=rnd.random()<.5; m=M[rnd.choice(['ic','white','copper','gold'])]
        obj('smd',b1,m,g,(x,-.018,z),(0,math.pi/2 if v else 0,0)); 
        for s in (-1,1): obj('e',b2,M['steel'],g,(x+(0 if v else s*.014),-.017,z+(s*.014 if v else 0)))
    tr=mat('trace',(.012,.07,.045),.3,0,.4)
    for i in range(70):
        x,z=rnd.uniform(-.62,.62),rnd.uniform(-.55,.6); L=rnd.uniform(.08,.3); q=rnd.choice([0,math.pi/2,math.pi/4])
        if math.hypot(x,z)<.5: obj('tr',box(L,.002,.006,0),tr,g,(x,-.0125,z),(0,q,0))
    for k in range(6):
        a=k/6*TAU; obj('hole',lathe([(.02,-.014),(.036,-.014),(.036,.014),(.02,.014),(.02,-.014)],32,'Y'),M['gold'],g,(math.cos(a)*.74,0,math.sin(a)*.74))
    return g
def screwm(M,parent,loc):
    g=empty('screw',parent,loc); obj('h',cyl(.042,.03,.008,'Y',40),M['steel'],g); obj('hex',lathe([(0,-.0155),(.02,-.0155)],6,'Y'),M['rubber'],g); return g
def build(id,parent=None):
    """returns root, layers{name:(empty,travel)}, anim fn(time)"""
    M=mats(id); root=empty(id,parent); L={}; spin=[]
    def lay(n,tr,loc=(0,0,0)): e=empty(n,root,loc); L[n]=(e,Vector(tr),Vector(loc)); return e
    # front glass + interface
    e=lay('screen',(0,-1.9,0)); obj('g',slab(.735,.135,-.232,-.196,.012),M['glass'],e)
    hp=hexring(.722,.125); ui=mesh('ui',[(x,-.2328,z) for x,z in hp],[tuple(range(len(hp)))],False); uv=ui.uv_layers.new()
    for l in ui.loops: x,z=hp[l.vertex_index]; uv.data[l.index].uv=(x/1.24+.5,z/1.24+.5)
    obj('ui',ui,M['ui'],e)
    e=lay('ring',(0,-1.42,0)); obj('l',slab(.757,.15,-.222,-.196,.006,hole=.739,holecr=.138),M['glow'],e); obj('gs',slab(.80,.17,-.196,-.17,.008,hole=.70,holecr=.12),M['rubber'],e)
    # body frame: one continuous soft shell with a machined aluminium band
    e=lay('body',(0,-.88,0))
    b=.085; pr=[(0.02,-.226),(.0,-.222)]
    prof=[(.035-0,-.226)]+[(b-b*math.sin(t),-.226+b-b*math.cos(t)) for t in [k/12*math.pi/2 for k in range(1,13)]]+[(0,.0)]
    rings=[(hexring(.94-d,.27-d),y) for d,y in prof]+[(hexring(.94,.27),.02),(hexring(.80,.16),.02),(hexring(.80,.16),-.17),(hexring(.762,.152),-.17),(hexring(.762,.152),-.222)]
    obj('shell',loft('shell',rings,closed=True),M['shell'],e); sharp(e.children[-1],50)
    obj('band',slab(.946,.274,.004,.026,.004,hole=.86,holecr=.2),M['alu'],e)
    e=lay('board',(0,-.22,0)); pcb(M,e); e.location.y=.0; L['board']=(e,Vector((0,-.22,0)),Vector((0,.0,0)))
    if id=='node':
        e=lay('battery',(0,.42,0),(0,.13,0)); obj('c',cyl(.15,1.05,.02,'X',72),M['cell'],e); obj('t',cyl(.152,.10,.004,'X',72),M['graph'],e,(-.40,0,0)); obj('n',cyl(.055,.05,.01,'X',40),M['steel'],e,(.545,0,0)); obj('cap',cyl(.140,.012,.004,'X',72),M['steel'],e,(.528,0,0))
        obj('cr',box(1.16,.05,.40,.03),M['graph'],e,(0,.14,0)); 
        for x in (-.61,.61): obj('cl',box(.05,.28,.30,.02),M['graph'],e,(x,.03,0))
        depth=.31
    elif id=='flow':
        e=lay('pump',(0,.52,0),(0,.2,.02)); obj('mo',cyl(.225,.62,.03,'X',80),M['alu'],e,(-.12,0,0)); obj('hd',cyl(.27,.24,.05,'X',80),M['graph'],e,(.33,0,0)); obj('hc',cyl(.20,.05,.015,'X',80),M['steel'],e,(.47,0,0))
        for x in (-.38,-.30,-.22,-.14): obj('fin',lathe([(.225,-.008),(.24,-.008),(.24,.008),(.225,.008)],80,'X'),M['alu'],e,(x,0,0))
        for z in (.12,-.12): obj('po',cyl(.05,.16,.012,'Z',40),M['brass'],e,(.33,0,z*2.2))
        for y,z,c in ((-.06,.1,'copper'),(-.06,.05,'white')): obj('w',tube([(-.42,y*.3,z*.6),(-.56,y,z),(-.55,-.12,.2+z)],.016),M[c],e)
        depth=.47
    else: depth=.20
    if id!='climate':
        e=lay('back',(0,1.35 if id=='node' else 1.65,0)); bb=.10
        pr=[(0,.03),(0,depth-bb)]+[(bb-bb*math.cos(t),depth-bb+bb*math.sin(t)) for t in [k/12*math.pi/2 for k in range(1,13)]]
        rings=[(hexring(.80,.16),.03)]+[(hexring(.94-d,.27-d),y) for d,y in pr]+[(hexring(.80,.16),depth-.03),]
        rings=[(hexring(.94-d,.27-d),y) for d,y in pr]
        outer=loft('back',rings+[(hexring(.70,.14),depth)],cap0=False,cap1=True); obj('bk',outer,M['shell'],e); sharp(e.children[-1],50)
        obj('bi',loft('bi',[(hexring(.94,.27),.03),(hexring(.88,.21),.03),(hexring(.88,.21),depth-.05)],cap0=False,cap1=True),M['graph'],e)
        for k in range(6):
            if k%3: a=k/6*TAU+math.pi/2; screwm(M,e,(math.cos(a)*.76,depth-.004,math.sin(a)*.76))
        text('X_Farm',.17,M['graph'],e,(0,depth+.001,.0),(math.pi/2,0,math.pi))
    if id=='node':
        e=lay('dome',(0,0,.50),(0,.04,.93)); obj('b',lathe([(0,-.03),(.23,-.03),(.245,-.01),(.235,.05),(.215,.075),(.19,.08),(0,.08)],96),M['alu'],e); obj('d',lathe([(.185*math.cos(t),.08+.150*math.sin(t)) for t in [k/20*math.pi/2 for k in range(21)]],96),M['clear'],e)
        obj('pl',cyl(.165,.012,.003),M['pcb'],e,(0,0,.088)); obj('s1',box(.09,.09,.02,.004),M['ic'],e,(-.045,0,.102)); obj('s1w',box(.05,.05,.004,.001),M['gold'],e,(-.045,0,.114)); obj('s2',box(.06,.06,.018,.003),M['white'],e,(.06,.02,.10)); obj('s2w',box(.034,.034,.003,.001),M['glass'],e,(.06,.02,.111))
        e=lay('shield',(0,0,-.42),(0,.05,-1.0)); obj('n',cyl(.13,.24,.01),M['graph'],e,(0,0,.06))
        for k in range(6):
            r=.40-k*.018; z=-k*.088
            obj('f',lathe([(.17,z+.030),(r-.06,z+.024),(r-.012,z-.012),(r,z-.036),(r-.004,z-.044),(r-.016,z-.040),(r-.07,z+.002),(.17,z+.008),(.17,z+.030)],110),M['shell'],e)
        obj('cag',cyl(.15,.50,.01),M['graph'],e,(0,0,-.24)); obj('end',lathe([(0,-.535),(.22,-.535),(.27,-.52),(.285,-.495),(.27,-.475),(0,-.47)],96),M['alu'],e)
        e=lay('probe',(0,0,-.95),(0,.05,-1.53)); obj('st',cyl(.058,.72,.006),M['alu'],e,(0,0,-.32)); obj('co',lathe([(.058,-.60),(.09,-.62),(.105,-.68),(.058,-.68)],64),M['graph'],e)
        obj('h',box(.54,.21,.42,.085,8),M['shell'],e,(0,0,-.88)); obj('hl',rrect(.548,.218,.088,.012),M['glow'],e,(0,0,-.77)); obj('hb',box(.46,.16,.05,.02),M['graph'],e,(0,0,-1.10))
        for x in (-.165,-.055,.055,.165): obj('pin',lathe([(0,-1.98),(.006,-1.95),(.024,-1.84),(.024,-1.11),(.034,-1.11),(.034,-1.085),(0,-1.085)],40),M['steel'],e,(x,0,0))
    elif id=='flow':
        e=lay('meter',(0,0,-.45),(0,.14,-1.32)); H=.32
        for s in (1,-1): obj('cp',lathe([(0,s*(H+.10)),(.30,s*(H+.10)),(.37,s*(H+.085)),(.395,s*(H+.04)),(.395,s*(H-.01)),(.36,s*(H-.02)),(0,s*(H-.02))],110),M['shell'] if s>0 else M['alu'],e); obj('or',lathe([(.33+.02*math.cos(t),s*(H-.035)+.02*math.sin(t)) for t in [k/12*TAU for k in range(13)]],96),M['rubber'],e)
        obj('gl',lathe([(.345,-H),(.345,H),(.315,H),(.315,-H),(.345,-H)],128),M['clear'],e); obj('wa',lathe([(0,-H+.01),(.312,-H+.01),(.312,H-.09),(.300,H-.095),(0,H-.095)],128),M['water'],e)
        for x,y in ((.30,.30),(-.30,.30),(.30,-.30),(-.30,-.30)): obj('ro',cyl(.017,2*H+.1,.003,n=24),M['steel'],e,(x*.99,y*.99,0)); obj('nt',lathe([(0,0),(.034,0),(.034,.03),(0,.03)],6),M['steel'],e,(x*.99,y*.99,H+.10))
        rt=empty('rt',e); spin.append((rt,'Y',5)); obj('hub',cyl(.065,.17,.02,'Y'),M['white'],rt)
        for k in range(8):
            a=k/8*TAU; o=obj('bl',box(.022,.15,.17,.006),M['shell'],rt,(math.sin(a)*.14,0,math.cos(a)*.14),(0,a,0)); 
        obj('mag',cyl(.03,.176,.004,'Y'),M['glow'],rt); obj('ax',cyl(.012,.6,.002,'Y',20),M['steel'],e)
        e=lay('valves',(0,0,-.92),(0,.14,-1.98)); obj('man',box(1.16,.24,.17,.05,6),M['alu'],e,(0,0,.08)); obj('mn',cyl(.10,.16,.01),M['brass'],e,(0,0,.18))
        for s in (-1,1):
            obj('sol',box(.32,.34,.34,.06,6),M['graph'],e,(s*.44,0,-.13)); obj('sl',box(.324,.012,.05,.004),M['glow'],e,(s*.44,-.168,-.13)); obj('cn',cyl(.085,.10,.012),M['brass'],e,(s*.44,0,-.34)); obj('hx',lathe([(.06,-.02),(.115,-.02),(.115,.03),(.06,.03)],6),M['brass'],e,(s*.44,0,-.40))
            P=[(s*.44,0,-.38),(s*.45,-.02,-.62),(s*.72,-.12,-.92),(s*1.22,-.10,-.92),(s*1.75,.05,-1.10),(s*2.5,.2,-1.12)]
            obj('ho',tube(P,.074,28,14),M['hose'],e); obj('hw',tube(P,.052,24,14),M['water'],e)
    else:
        e=lay('fan',(0,.42,0),(0,.10,0)); rt=empty('rt',e); spin.append((rt,'Y',-4))
        obj('hub',slab(.86,.86,-.05,.13,.03,shape='c'),M['graph'],rt); obj('hr',slab(.80,.80,.13,.15,.008,hole=.5,shape='c'),M['alu'],rt)
        nb=11; V=[];F=[];nu,nv=18,9
        for i in range(nu+1):
            t=i/nu; r=.84+t*.77; tw=math.radians(48-26*t); ch=.40+.20*math.sin(t*math.pi*.8); sw=.42*t*t
            for j in range(nv+1):
                u=j/nv-.5; cam=.10*(1-(2*u)**2)*ch; x=u*ch; yy=x*math.sin(tw)-cam*math.cos(tw); xx=x*math.cos(tw)+cam*math.sin(tw); a=sw+xx/r
                rr=r-(.05*(2*u)**2 if i==nu else 0); V.append((math.sin(a)*rr,yy,math.cos(a)*rr))
        for i in range(nu):
            for j in range(nv): q=i*(nv+1)+j; F.append((q,q+1,q+nv+2,q+nv+1))
        bm=mesh('blade',V,F); 
        for k in range(nb):
            o=obj('bl',bm,M['shell'],rt,(0,.04,0),(0,k/nb*TAU,0)); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.022; md.offset=0; mb=o.modifiers.new('b','BEVEL'); mb.width=.007; mb.segments=3
        e=lay('duct',(0,1.15,0),(0,.10,0))
        pr=[(1.66,-.30),(1.70,-.335),(1.78,-.35),(1.87,-.335),(1.93,-.28),(1.95,-.2),(1.94,.16),(1.90,.22),(1.82,.24),(1.74,.22),(1.68,.14),(1.655,.0),(1.65,-.2),(1.66,-.30)]
        obj('d',lathe(pr[::-1],200,'Y'),M['shell'],e); e.children[-1].data.shade_smooth(); obj('dl',lathe([(1.70,.337),(1.716,.352),(1.735,.352),(1.75,.35),(1.73,.33),(1.70,.337)],200,'Y'),M['glow'],e)
        for k in range(3):
            a=k/3*TAU+math.pi; obj('sp',box(.15,.05,1.02,.02),M['alu'],e,(math.sin(a)*1.2,.21,math.cos(a)*1.2),(0,a,0))
        for r in (.55,.75,.95,1.15,1.35,1.52): obj('gr',lathe([(r-.010,.222),(r,.232),(r+.010,.222),(r,.212),(r-.010,.222)],140,'Y').copy(),M['steel'],e,(0,.47,0))
        e=lay('light',(0,0,-.55),(0,.10,-2.34)); obj('b',box(3.9,.42,.12,.045,6),M['alu'],e)
        fm=box(.022,.40,.10,.004,1)
        for k in range(52): obj('fi',fm,M['alu'],e,(-1.84+k*.0722,0,.10))
        obj('pn',box(3.76,.34,.02,.006),M['white'],e,(0,0,-.062)); led=box(.075,.075,.02,.012); em=mat('ledr',(1,.5,.6),.4,emit=(1,.10,.30),es=22); eb=mat('ledb',(.5,.5,1),.4,emit=(.45,.25,1),es=16)
        for k in range(34):
            for y in (-.09,.09): obj('le',led,eb if (k+(y>0))%4==0 else em,e,(-1.78+k*.108,y,-.076))
        for x in (-.8,.8): obj('ar',cyl(.03,.40,.006),M['steel'],e,(x,0,.30)); obj('jn',cyl(.06,.14,.015,'Y'),M['graph'],e,(x,0,.13))
    def pose(k,t=0):
        for n,(e,tr,home) in L.items(): e.location=home+tr*k
        for o,ax,sp in spin: o.rotation_euler=(0,t*sp,0)
    return root,L,pose
def studio(id):
    """black to the camera, a soft gradient room to every reflection"""
    a=ACC[id]; w=bpy.context.scene.world; t=w.node_tree; t.nodes.clear()
    out=t.nodes.new('ShaderNodeOutputWorld'); lp=t.nodes.new('ShaderNodeLightPath'); mx=t.nodes.new('ShaderNodeMixShader'); b0=t.nodes.new('ShaderNodeBackground'); b1=t.nodes.new('ShaderNodeBackground')
    b0.inputs[0].default_value=(0,0,0,1); tc=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); rp=t.nodes.new('ShaderNodeValToRGB'); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1
    rp.color_ramp.elements[0].color=(.012,.013,.015,1); rp.color_ramp.elements[1].color=(.42,.45,.5,1); e=rp.color_ramp.elements.new(.52); e.color=(.05,.055,.062,1)
    L=t.links.new; L(tc.outputs['Generated'],sp.inputs[0]); L(sp.outputs[2],mr.inputs[0]); L(mr.outputs[0],rp.inputs[0]); L(rp.outputs[0],b1.inputs[0]); b1.inputs[1].default_value=.55
    L(lp.outputs['Is Camera Ray'],mx.inputs[0]); L(b1.outputs[0],mx.inputs[1]); L(b0.outputs[0],mx.inputs[2]); L(mx.outputs[0],out.inputs[0])
    area('key',(-4.8,-6,5),(0,0,-.6),2.6,520,(1,.965,.92)); area('top',(1.2,.5,7),(0,0,-.5),4.5,330,(.95,.98,1),1.6)
    area('rimL',(-6,4.2,.5),(0,0,-1),.8,620,(1,1,1),9); area('rimR',(6.3,2.6,0),(0,0,-1),1.1,520,tuple(.6+.4*x for x in a),9); area('fill',(6,-6.5,-1.5),(0,0,-1),4,60,(.8,.9,1))
    area('strip',(-3.2,-6.5,-2.2),(0,0,-1.6),.35,70,(1,1,1),5)
