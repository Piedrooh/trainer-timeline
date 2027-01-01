#!/usr/bin/env python3
"""Preview locally extracted Nintendo DS graphics as raw textures/tile atlases, not cell animations."""
import argparse,json,struct,math,collections
from pathlib import Path
from PIL import Image
def color(v,a=255):return ((v&31)*255//31,((v>>5)&31)*255//31,((v>>10)&31)*255//31,a)
def palette(path):
 d=path.read_bytes()
 if d[:4]!=b'RLCN' or d[16:20]!=b'TTLP' or len(d)<40:raise ValueError('unsupported palette header')
 fmt,ext,sz,off=struct.unpack_from('<4I',d,24);base=24+off
 if sz%2 or base+sz>len(d):raise ValueError('palette bounds')
 return [color(v) for v in struct.unpack_from(f'<{sz//2}H',d,base)]
def texture(path,pal):
 d=path.read_bytes()
 if d[:4]!=b'RGCN' or d[16:20]!=b'RAHC' or len(d)<48:raise ValueError('unsupported texture header')
 h,w,fmt,mapping,layout,sz,off=struct.unpack_from('<HH5I',d,24);base=24+off
 if base+sz>len(d):raise ValueError('texture data truncated')
 bpp={1:8,2:2,3:4,4:8,6:8,7:16}.get(fmt)
 if not bpp:raise ValueError('unsupported texture fmt')
 data=d[base:base+sz];pixels=len(data)*8//bpp
 if fmt!=7 and not pal:raise ValueError('missing adjacent palette')
 inferred=h==65535 or w==65535
 if inferred:
  if layout!=0 or pixels%64:raise ValueError('unsupported inferred dimensions')
  tiles=pixels//64; w=min(16,max(1,tiles));h=(tiles+w-1)//w
 if w<=0 or h<=0 or w*h*64>16*1024*1024:raise ValueError('invalid dimensions')
 width=w*8;height=h*8
 if not inferred and pixels!=width*height:raise ValueError('dimension/data mismatch')
 if layout not in (0,1):raise ValueError('unsupported layout')
 im=Image.new('RGBA',(width,height));pix=im.load()
 for i in range(pixels):
  if fmt==7:
   val=int.from_bytes(data[i*2:i*2+2],'little');rgba=color(val,255 if val&0x8000 else 0)
  else:
   if bpp<8:val=(data[(i*bpp)//8]>>((i*bpp)%8))&((1<<bpp)-1)
   else:val=data[i]
   if fmt==1:idx=val&31;a=(val>>5)*255//7
   elif fmt==6:idx=val&7;a=(val>>3)*255//31
   else:idx=val;a=0 if val==0 else 255
   if idx>=len(pal):raise ValueError('palette index out of range')
   rgba=(*pal[idx][:3],a)
  if layout==0:x=(i//64%w)*8+i%8;y=(i//64//w)*8+(i%64)//8
  else:x=i%width;y=i//width
  pix[x,y]=rgba
 return im,dict(pixelFormat=fmt,layout='tiles' if layout==0 else 'bitmap',inferredAtlas=inferred,bank=0)
def main():
 p=argparse.ArgumentParser();p.add_argument('directory',type=Path);a=p.parse_args();root=a.directory
 j=json.loads((root/'catalog.json').read_text());rows=j['resources'];ids={(r['archive'],r['id']):r for r in rows}
 dest=root/'previews';dest.mkdir(exist_ok=True)
 out=[];fail=[];counts=collections.Counter()
 for r in rows:
  if r['type']!='ncgr':continue
  name=Path(r['path']).stem
  palrow=ids.get((r['archive'],f'{int(r["id"])+1:05d}'))
  try:
   pal=palette(root/palrow['path']) if palrow and palrow['type']=='nclr' else None
   im,meta=texture(root/r['path'],pal)
   im.save(dest/(name+'.png'))
   out.append(dict(id=name,path=str((dest/(name+'.png')).relative_to(root)),width=im.width,height=im.height,palette=palrow['path'] if palrow and palrow['type']=='nclr' else None,**meta))
  except (ValueError,IndexError,struct.error,OSError) as e:
   fail.append(dict(id=name,reason=str(e)));counts[str(e)]+=1
 (root/'preview-catalog.json').write_text(json.dumps(dict(rendered=len(out),notRendered=len(fail),reasons=dict(counts),previews=out,unrendered=fail),indent=2)+'\n')
 print('rendered',len(out),'not rendered',len(fail),'reasons',counts)
if __name__=='__main__':main()
