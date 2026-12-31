"""Adapt the already reviewed V4 FX metadata to existing project atlas URLs, no image copies."""
from pathlib import Path
import json,hashlib,sys
from PIL import Image
root=Path(__file__).resolve().parent.parent
old=json.loads(Path(sys.argv[1]).read_text())
a=json.loads((root/'ataques.json').read_text())
fx=root/'img/reserva/fx'
out={k:v for k,v in old.items() if k!='atlases'}
out['atlases']={}
for f in old['atlases']:
 p=fx/f;assert hashlib.sha256(p.read_bytes()).hexdigest()==old['sourceHashes'][f],f
 out['atlases'][f]='../img/reserva/fx/'+f
for k,m in out['moves'].items():
 if m['source']=='exact':
  f=a['ico'];i=a['g'].index(k);m['icon']={'atlas':f,'crop':[i*20,0,20,20]};out['atlases'][f]='../img/reserva/fx/'+f
 else:
  r=out['refs'][m['secondary'] if m['style']=='beam' and m['secondary'] else m['primary']];im=Image.open(fx/r['atlas']).convert('RGBA')
  def score(v):
   x,y,w,h,*_=v
   return sum(1 for n in im.crop((x,y,x+w,y+h)).getchannel('A').get_flattened_data() if n>100)
  x,y,w,h,*_=max(r['frames'],key=score);bb=im.crop((x,y,x+w,y+h)).getbbox()
  if bb:x+=bb[0];y+=bb[1];w=bb[2]-bb[0];h=bb[3]-bb[1]
  m['icon']={'atlas':r['atlas'],'crop':[x,y,w,h]}
(root/'dojo/fx.json').write_text(json.dumps(out,separators=(',',':')))
print('FX',len(out['moves']),'moves, only existing URLs,', (root/'dojo/fx.json').stat().st_size,'bytes')
