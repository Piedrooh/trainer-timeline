#!/usr/bin/env python3
"""Build exact-pixel deduplicated native 16/32px MBG0 patch atlas from your local ACZ maps."""
import argparse,csv,hashlib,json,struct,math,shutil,collections
from pathlib import Path
import numpy as np
from PIL import Image
from guardian_map import parse
PAGE=1024
LUT=np.empty((256,2),dtype=np.uint8)
LUT[:,0]=np.arange(256)&15;LUT[:,1]=np.arange(256)>>4
class Atlas:
 def __init__(self,root,size):
  self.root=root;self.size=size;self.capacity=(PAGE//size)**2
  self.keys={};self.pages=[];self.page=Image.new('RGBA',(PAGE,PAGE))
  self.empty=None
 def add(self,pixels):
  key=pixels.tobytes()
  if key in self.keys:return self.keys[key]
  n=len(self.keys);self.keys[key]=n
  if not pixels[...,3].any():self.empty=n
  slot=n%self.capacity;grid=PAGE//self.size
  self.page.paste(Image.fromarray(pixels,'RGBA'),((slot%grid)*self.size,(slot//grid)*self.size))
  if slot==self.capacity-1:self.flush()
  return n
 def flush(self):
  no=len(self.pages);name=f'patch-{self.size}-{no:04d}.png'
  self.page.save(self.root/name,compress_level=3)
  self.pages.append(name);self.page=Image.new('RGBA',(PAGE,PAGE))
 def finish(self):
  if len(self.keys)%self.capacity:self.flush()
  return dict(size=self.size,pageSize=PAGE,tilesPerPage=self.capacity,count=len(self.keys),emptyId=self.empty,pages=self.pages)
def pal_table(raw):
 vals=np.frombuffer(raw,dtype='<u2').astype(np.uint32)
 colors=np.column_stack(((vals&31)*255//31,((vals>>5)&31)*255//31,((vals>>10)&31)*255//31,np.full(len(vals),255))).astype(np.uint8)
 return colors.reshape(-1,16,4)
def decode(data,palette,size):
 indexes=LUT[np.frombuffer(data,dtype=np.uint8)].reshape(size,size)
 pixels=palette[indexes].copy()
 pixels[indexes==0]=0
 return pixels
def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('input',type=Path,help='Directory of privately extracted m*.acz/n*.acz map files')
 p.add_argument('output',type=Path);p.add_argument('--thumbs',type=Path,help='Optional native map gallery thumbnail directory')
 p.add_argument('--copy-sources',action='store_true',help='Preserve raw ACZ map-only sources inside private package')
 a=p.parse_args();out=a.output
 for d in ('atlas','map-refs','map-thumbs','source-map-data','palettes'): (out/d).mkdir(parents=True,exist_ok=True)
 atlas={s:Atlas(out/'atlas',s) for s in (16,32)}
 sources=sorted(a.input.glob('[mn]*.acz'));maps=[];totals=collections.Counter()
 f=open(out/'occurrences.csv','w',newline='');writer=csv.writer(f)
 writer.writerow(['map','block','x','y','size','plane','quadrant','globalPaletteBank','localPaletteBank','atlasTileId'])
 for index,path in enumerate(sources):
  raw=path.read_bytes();info,entry=parse(raw)
  if not info['supported']:raise ValueError(f'Unsupported map {path.name}')
  name=path.stem;palraw=entry(1)[16:];pal=pal_table(palraw)
  # Original 16-bit BGR555 values preserved in each map palette catalog.
  (out/'palettes'/f'{name}.json').write_text(json.dumps(dict(source=path.name,bankCounts=info['paletteBanksByLayer'],bgr555=list(struct.unpack(f'<{len(palraw)//2}H',palraw))),separators=(',',':')))
  refs=[];seen=set();gallery=[];counts=collections.Counter();blocks_w=(info['width']+31)//32
  for i in range(info['blocks']):
   b=entry(i+2);d=b[16:];ox=i%blocks_w*32;oy=i//blocks_w*32
   quads=[q for q in range(4) if b[0]&(1<<q)]
   overlays=[k for k in range(4) if b[0]&(16<<k)]
   base_len=len(quads)*128
   if len(d)!=base_len+len(overlays)*512:raise ValueError('block size mismatch')
   for qi,q in enumerate(quads):
    size=16;plane=0;bank=b[4+q];x=ox+q%2*16;y=oy+q//2*16
    tile=decode(d[qi*128:(qi+1)*128],pal[bank],16);tid=atlas[16].add(tile)
    row=(name,i,x,y,16,0,q,bank,bank,tid);writer.writerow(row);counts['16']+=1
    if (size,tid) not in seen:gallery.append([size,tid,plane,bank,x,y]);seen.add((size,tid))
   for k,layer in enumerate(overlays):
    size=32;plane=layer+1;local=b[8+layer];bank=sum(info['paletteBanksByLayer'][:plane])+local
    tile=decode(d[base_len+k*512:base_len+(k+1)*512],pal[bank],32);tid=atlas[32].add(tile)
    writer.writerow((name,i,ox,oy,32,plane,-1,bank,local,tid));counts['32']+=1
    if (size,tid) not in seen:gallery.append([size,tid,plane,bank,ox,oy]);seen.add((size,tid))
  totals.update(counts)
  if a.copy_sources:shutil.copyfile(path,out/'source-map-data'/path.name)
  if a.thumbs and (a.thumbs/f'{name}.png').exists():shutil.copyfile(a.thumbs/f'{name}.png',out/'map-thumbs'/f'{name}.png')
  # JS rather than fetch supports file:// offline use.
  (out/'map-refs'/f'{name}.js').write_text('window.patchMap='+json.dumps(dict(id=name,patches=gallery),separators=(',',':'))+';')
  maps.append(dict(id=name,width=info['width'],height=info['height'],source=path.name,sha256=hashlib.sha256(raw).hexdigest(),occurrence16=counts['16'],occurrence32=counts['32'],uniqueVisibleChoices=len(seen)))
  if index%50==0:print('processed',index+1,'/',len(sources),'unique', {k:len(v.keys) for k,v in atlas.items()},flush=True)
 f.close()
 catalog=dict(sourceCount=len(maps),occurrences=dict(totals),atlases={str(s):x.finish() for s,x in atlas.items()},maps=maps)
 (out/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n')
 (out/'catalog.js').write_text('window.patchCatalog='+json.dumps(catalog,separators=(',',':'))+';')
 print('final',len(maps),'maps',dict(totals),{s:c['count'] for s,c in catalog['atlases'].items()},flush=True)
if __name__=='__main__':main()
