# converts finished renders into the web files; safe to run again as more appear
import os,json,glob
from PIL import Image
S='./'; D='../../public/media/'
os.makedirs(D+'devices',exist_ok=True); os.makedirs(D+'plants',exist_ok=True)
def out(im,p,w,q):
    if os.path.exists(p): return
    im2=im if im.width==w else im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im2.save(p,'WEBP',quality=q,method=5)
def do(src,name,ws,q=82):
    if not os.path.exists(S+src): print('wait',src); return
    try: im=Image.open(S+src); im.load()
    except Exception: print('busy',src); return
    for w in ws: out(im,f'{D}{name}-{w}.webp',w,q)
do('f-hero.png','node-place',(1280,1920,3840)); do('f-hero-tall.png','hero-tall',(900,1440)); do('f-flow.png','flow-place',(1280,1920,3840)); do('f-climate.png','climate-place',(1280,1920,3840))
do('f-light.png','light',(1280,2560)); do('f-drop.png','water',(1280,2560)); do('f-soil.png','soil',(1280,2560))
if os.path.exists(S+'f-climate.png'): do('f-climate.png','air',(1280,2560))
for n in('dawn','noon','dusk','night','lamps'): do(f'f-{n}.png','greenhouse-'+n,(1280,2560))
A={}
for d in('node','flow','climate'):
    for k in 'ab': do(f'seq/{d}-{k}.png',f'devices/{d}-{k}',(1080,2160),86)
    fr=sorted(glob.glob(f'{S}seq/{d}/*.png'))
    for sz,q in((960,82),(720,76)):
        os.makedirs(f'{D}devices/{d}-{sz}',exist_ok=True)
        for f in fr[:-1] if len(fr)<48 else fr: out(Image.open(f),f'{D}devices/{d}-{sz}/{os.path.basename(f)[:-4]}.webp',sz,q)
    print(d,len(fr)); A[d]=json.load(open(f'{S}seq/{d}.json')) if os.path.exists(f'{S}seq/{d}.json') else {}
json.dump(A,open('../../lib/device-anchors.json','w'),indent=1)
ps=sorted(glob.glob(S+'pots/*.png'))
import time
for f in ps:
    if time.time()-os.path.getmtime(f)<4: continue
    n=os.path.basename(f)[:-4]; im=Image.open(f); out(im,f'{D}plants/{n}-1000.webp',1000,84); out(im,f'{D}plants/{n}-320.webp',320,82)
print('plants',len(ps))
