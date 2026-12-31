from pathlib import Path
from PIL import Image
import base64,io,json,xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parent
REPO=ROOT.parents[1]
def uri(image,fmt='PNG'):
    b=io.BytesIO();image.save(b,format=fmt);return 'data:image/'+('webp' if fmt=='WEBP' else 'png')+';base64,'+base64.b64encode(b.getvalue()).decode()
def strip(p,w,h,side,offset=None,scale=1):
    im=Image.open(p).convert('RGBA');assert im.width%w==0 and im.height%h==0,(p,im.size,w,h)
    nr=im.height//h;row=(2 if side=='right' else (6 if nr>=8 else 3))%nr
    frames=[im.crop((i*w,row*h,(i+1)*w,(row+1)*h)) for i in range(im.width//w)]
    bottoms=[f.getbbox()[3] for f in frames if f.getbbox()]
    if offset is None:offset=h-max(bottoms,default=h)
    return {'w':w,'h':h,'offset':offset,'scale':scale,'frames':[uri(f) for f in frames]}
local={
 'minun':{'base':'minun','scale':1.1,'idle':(24,32,10,10),'attack':(72,80,34,34),'hurt':(48,56,22,22)},
 'garchomp':{'base':'garchomp-s','scale':1.15,'idle':(48,56,19,19),'attack':(72,80,31,31),'hurt':(48,72,27,27)},
 'gyarados':{'base':'gyarados-s-forma','scale':.85,'idle':(72,128,64,64),'attack':(104,136,60,60),'hurt':(72,120,55,55)}
}
sprites={}
for name,info in local.items():
    sprite={}
    for anim in ('idle','attack','hurt'):
        w,h,ro,lo=info[anim];p=REPO/'img/reserva/a'/(info['base']+'-'+anim+'.png')
        sprite[anim]={side:strip(p,w,h,side,ro if side=='right' else lo,info['scale']) for side in ('right','left')}
    sprites[name]=sprite
for name,no in [('magikarp','0129'),('feebas','0349')]:
    d=ROOT/'assets'/no;sprite={};tree=ET.parse(d/'AnimData.xml')
    for anim in ('Idle','Attack','Hurt'):
        a=next(a for a in tree.findall('.//Anim') if a.findtext('Name')==anim)
        w,h=int(a.findtext('FrameWidth')),int(a.findtext('FrameHeight'));p=d/(anim+'-Anim.png')
        sprite[anim.lower()]={side:strip(p,w,h,side,None,1.1) for side in ('right','left')}
    sprites[name]=sprite
mapim=Image.open(REPO/'img/reserva/cena/dojo-1ece0bd3.webp').convert('RGB').crop((180,126,532,334))
trainer=Image.open(REPO/'img/reserva/treinador/piedro.png').convert('RGBA').crop((0,64,24,96))
assets={'map':uri(mapim,'WEBP'),'sprites':sprites,'trainer':uri(trainer)}
(ROOT/'assets.json').write_text(json.dumps(assets,separators=(',',':')))
print('Map, trainer, 5 sprites with Idle/Attack/Hurt:',(ROOT/'assets.json').stat().st_size,'bytes')
