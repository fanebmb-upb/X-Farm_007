import sys,time,os; sys.path.insert(0,'.')
from kit import *; from kit import _m; import nature as N, devices as D
os.makedirs('pots',exist_ok=True); t0=time.time()
for sp in (sys.argv[1:] or N.SP):
    for st,p in ((1,.28),(2,.62),(3,1)):
        _m.clear(); reset(); world((.55,.6,.66),.55); M=D.mats('node'); R=.27
        obj('pot',lathe([(0,0),(.17,0),(.185,.012),(R-.012,.25),(R-.004,.265),(R-.004,.28),(R-.016,.286),(R-.030,.278),(R-.034,.22),(0,.22)],110),M['shell']); obj('ln',lathe([(.1935,.05),(.1965,.052),(.1985,.066),(.1965,.068),(.1935,.05)],110),M['alu'])
        rnd=random.Random(3)
        hf=lambda x,y:.335
        sm=N.soilmat(0); obj('s',cyl(R-.034,.02,.004),sm,None,(0,0,.225))
        for k in range(420):
            a=rnd.random()*TAU; q=(R-.045)*math.sqrt(rnd.random()); s=.006+.02*rnd.random()**3; bm=None
            if k<6:
                b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=1)
                for v in b.verts: v.co*=rnd.uniform(.75,1.15)
                me=bpy.data.meshes.new('c'); b.to_mesh(me); b.free(); me.shade_smooth(); me.materials.append(sm); globals().setdefault('CL',[]); 
                if k==0: CL=[]
                CL.append(me)
            o=obj('c',CL[k%len(CL)],None,None,(math.cos(a)*q,math.sin(a)*q,.235+s*.2),(rnd.random()*6,rnd.random()*6,0)); o.scale=(s,)*3
        g=N.plant(sp,p,3,None,(0,0,.23),.4,1.0); bpy.context.view_layer.update()
        top=max((o.matrix_world@Vector(c)).z for o in g.children for c in o.bound_box); wd=max(abs((o.matrix_world@Vector(c)).x) for o in g.children for c in o.bound_box)
        full={'tomato':1.45,'cucumber':1.6}.get(sp,1.2); H=max(top+.06,.72 if st==1 else .80 if st==2 else .86,wd*2.05); cz=H/2-.015
        area('k',(-1.8,-2.2,2.6),(0,0,.5),1.3,95,(1,.96,.9)); area('r',(2.0,1.6,1.7),(0,0,.5),.9,75,(1,.95,.85)); area('f',(2,-2.4,.8),(0,0,.4),1.6,14,(.85,.93,1))
        camera((0,-7.2,cz+1.15),(0,0,cz),36*7.3/H*.955); shoot(f'pots/{sp}-{st}.png',1000,1000,22,alpha=True)
    print('TIME',sp,round(time.time()-t0),flush=True)
