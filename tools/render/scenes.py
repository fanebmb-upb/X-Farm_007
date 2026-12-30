import sys,time; sys.path.insert(0,'.')
from kit import *; from kit import _m; import devices as D, nature as N, house as G
def hero(portrait=False):
    G.house(7,205,.10,0,node=False,flow=False,exposure=-.75,wet=1,skip={(1,0,-.32),(1,1,-.32)},soiln=6000)
    r,L,pose=D.build('node'); pose(0); s=.205; r.scale=(s,)*3; r.location=(1.06,.98,1.13); r.rotation_euler=(0,0,math.radians(-22))
    area('soft',(-.6,-1.2,2.0),(1.05,1,1.0),.9,16,(.9,.96,1)); area('rim',(2.2,2.3,2.3),(1.05,1,1.1),.5,26,(1,.72,.42))
    if portrait: camera((.60,-1.15,1.22),(1.05,1,.93),52,fstop=1.6,focus=(1.02,.93,1.12),shift=(0,-.05))
    else: camera((.33,-.78,1.22),(.60,1.2,1.06),40,fstop=1.6,focus=(1.02,.93,1.12))
def soilshot():
    G.house(9,205,.10,0,node=False,flow=False,exposure=-.55,wet=1,skip={(1,0,-.32),(1,1,-.32)},soiln=9000)
    r,L,pose=D.build('node'); pose(0); s=.205; r.scale=(s,)*3; r.location=(1.06,.98,1.10); r.rotation_euler=(0,0,math.radians(-22))
    area('soft',(.1,-.6,1.3),(1.05,1,.7),.6,7,(.9,.96,1)); area('rim',(1.9,2.0,1.4),(1.05,1,.7),.4,12,(1,.72,.42)); camera((.62,-.08,.84),(.86,1.0,.735),50,fstop=1.8,focus=(1.05,.93,.72))
def aisle(e,a,sk,lamp,exp): G.house(e,a,sk,lamp,exposure=exp); camera((.10,-2.15,1.62),(-.02,4,1.22),26,fstop=5.6,focus=(.9,1.4,1))
def flow():
    G.house(16,215,.10,0,exposure=-.55,flow=False,node=False); alu=D.mats('flow')['alu']; r,L,pose=D.build('flow'); pose(0,.3); r.scale=(.2,)*3; r.location=(-.74,.10,1.14); r.rotation_euler=(0,0,math.radians(24)); obj('post',box(.05,.05,1.2,.01),alu,None,(-.76,.25,.6))
    area('soft',(.8,-1.3,1.9),(-.74,.1,1),.8,15,(.9,.96,1)); area('rim',(-1.9,1.4,2.1),(-.74,.1,1),.5,22,(1,.8,.55)); camera((.12,-1.62,1.12),(-.42,.3,.98),50,fstop=1.8,focus=(-.72,.0,1.1))
def climate():
    G.house(3,214,.10,20,exposure=.1,flow=False,node=False,soiln=2500); camera((-.55,5.6,1.75),(.12,8.8,2.12),40,fstop=2.8,focus=(0,8.8,2.3))
def light():
    G.house(1.5,212,.06,20,exposure=.35,flow=False,node=False,soiln=2500); camera((.35,1.0,1.42),(1.45,4.2,1.42),34,fstop=2,focus=(1.35,2.9,1.2))
def drop():
    hf=N.soil(-1.2,1.2,-.6,2.6,0,9000,(.004,.03),1,9,.03); N.sky(12,200,.10); bpy.context.scene.view_settings.exposure=-.5; ru=D.mats('node')['rubber']; obj('dl',cyl(.028,4,.004,'X',40),ru,None,(0,0,.20)); obj('em',lathe([(0,-.05),(.012,-.05),(.016,-.02),(.03,-.015),(.03,.02),(0,.02)],40),mat('emit',(.02,.3,.5),.3),None,(.18,0,.175))
    w=D.mats('node')['water']; dp=lathe([(max(0,.0165*math.sin(a)*(1-.45*max(0,-math.cos(a))**2)),.0165*(-math.cos(a) if a<1.57 else -math.cos(a)*1.75)) for a in [k/40*math.pi for k in range(41)]],64); obj('d1',dp,w,None,(.18,0,.105)); o=obj('d2',dp,w,None,(.18,0,.045)); o.scale=(.62,.62,.55)
    for i,(sp,x,y,p) in enumerate([('lettuce',-.42,.55,.6),('basil',.62,.75,.6),('lettuce',.12,1.15,.7),('basil',-.75,1.3,.8),('pepper',1.0,1.6,.7),('tomato',-.1,2.1,.8)]): N.plant(sp,p,i+3,None,(x,y,hf(x,y)),i)
    area('rim',(.6,1.4,.7),(.18,0,.1),.35,5,(1,.85,.6)); area('soft',(-.6,-.9,.7),(.1,0,.1),.5,2.5,(.9,.96,1)); camera((-.02,-.88,.19),(.03,0,.135),60,fstop=1.1,focus=(.18,-.01,.11))
JOBS={'hero':(hero,3840,2160,20),'hero-tall':(lambda:hero(True),1440,2560,20),'flow':(flow,3840,2160,18),'climate':(climate,3840,2160,18),'light':(light,2560,1440,22),'drop':(drop,2560,1440,28),
 'soil':(soilshot,2560,1440,24),
 'dawn':(lambda:aisle(6,150,.09,0,-.55),2560,1440,20),'noon':(lambda:aisle(52,205,.09,0,-1.55),2560,1440,20),'dusk':(lambda:aisle(2.5,212,.10,0,-.1),2560,1440,20),'night':(lambda:aisle(-7,212,.10,0,.6),2560,1440,24),'lamps':(lambda:aisle(0,0,0,20,.35),2560,1440,26)}
if __name__=='__main__':
    draft=sys.argv[1]=='draft'
    for n in sys.argv[2:]:
        _m.clear(); reset(); t=time.time(); f,w,h,spp=JOBS[n]; f(); b=time.time()-t
        shoot(f'./{"d" if draft else "f"}-{n}.png',w,h,16 if draft else spp,pct=int(96000/max(w,h)) if draft else 100); print('TIME',n,round(b),round(time.time()-t),flush=True)
