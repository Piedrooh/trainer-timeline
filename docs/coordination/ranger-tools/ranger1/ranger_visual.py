import sys,json,struct,zipfile,csv,hashlib,io
from collections import Counter
from pathlib import Path
from PIL import Image
import numpy as np
from inspect1 import decomp, read_fs
u32=lambda b,o:struct.unpack_from('<I',b,o)[0]
def parse(d):
  sz,o,c,p,extra=struct.unpack_from('<5I',d);p+=extra
  a=o+4*(c+8); ss=a+p*8
  if sz!=len(d) or ss>len(d) or p>10000 or o<32:raise ValueError('not a named resource')
  obj={}
  for i in range(p):
    v,so=struct.unpack_from('<2I',d,a+8*i); end=d.index(b'\0',ss+so); name=d[ss+so:end].decode('ascii')
    if v>len(d) or not name:raise ValueError('invalid named pointer')
    obj[name]=v
  return obj
def rgb565(d):
  c=np.frombuffer(d,dtype='<u2'); return np.stack([((c&31)<<3)|((c&31)>>2), (((c>>5)&31)<<3)|(((c>>5)&31)>>2), (((c>>10)&31)<<3)|(((c>>10)&31)>>2)],axis=-1).astype('uint8')
def rendermap(d,ptr,out):
  cg,pal,scr=[ptr[k]+32 for k in ['map_cgx','map_pal','map_scr']]
  w,h=struct.unpack_from('<HH',d,scr)
  if not 0<w<=512 or not 0<h<=512 or scr+4+2*w*h>len(d):raise ValueError('invalid screen dimensions')
  raw=d[cg+32:pal] # mapcgx begins at ptr+32 actual pixels? first 32 bytes at ptr are header with size; next is first tile? pointer=0x20; actual start=0x40. 
  raw=d[cg:pal]
  if len(raw)%64:raise ValueError('invalid tile data')
  colors=rgb565(d[pal:scr]);tiles=np.frombuffer(raw,dtype='uint8').reshape(-1,8,8)
  if len(colors)!=256:raise ValueError('nonstandard palette')
  grid=np.frombuffer(d[scr+4:scr+4+w*h*2],dtype='<u2').reshape(h,w)
  ids=grid&1023
  if ids.max()>=len(tiles):raise ValueError(f'tile index {ids.max()} / {len(tiles)}')
  px=tiles[ids].copy(); mask=(grid&1024)>0;px[mask]=px[mask,:,::-1];mask=(grid&2048)>0;px[mask]=px[mask,::-1,:]
  img=colors[px.transpose(0,2,1,3).reshape(h*8,w*8)]
  Image.fromarray(img).save(out.with_suffix('.png'))
  # rendered native grid with indices and raw collision codes
  np.savetxt(out.with_name(out.stem+'-tiles.csv'),grid,fmt='%d',delimiter=',')
  cols=None
  if 'header_mapcoll' in ptr:
    coll,w2,h2,*_=struct.unpack_from('<7I',d,ptr['header_mapcoll']+32)
    if (w2,h2)==(w,h) and coll+32+2*w*h<=len(d):
      col=np.frombuffer(d[coll+32:coll+32+2*w*h],dtype='<u2').reshape(h,w)
      np.savetxt(out.with_name(out.stem+'-collision.csv'),col,fmt='%d',delimiter=',')
      cols={str(int(v)):int(c) for v,c in zip(*np.unique(col,return_counts=True))}
  return dict(width=w*8,height=h*8,collision_raw_codes=cols)
def part_pixels(raw,w,h,pal):
  a=np.frombuffer(raw,dtype='uint8')
  if len(a)!=w*h//2:raise ValueError('part length')
  # 8x8 tiled, nibble order low-high, hardware 1D
  b=np.stack([a&15,a>>4],axis=-1).reshape(h,w)
  rgba=np.zeros((h,w,4),dtype=np.uint8);rgba[:,:,:3]=pal[b];rgba[:,:,3]=(b!=0)*255
  return Image.fromarray(rgba)
def sprite_frames(d,name,v):
  desc=struct.unpack_from('<8I',d,v);a,ac,t,tc,q,glen,p,plen=desc
  if not 0<=ac<5000 or not 0<tc<10000 or p+32+min(plen,32)>len(d) or t+32+8>len(d):raise ValueError('invalid desc')
  colors=rgb565(d[p+32:min(p+32+plen,len(d)//2*2)]);
  result=[]
  for i in range(min(tc,(len(d)-t-32)//8)):
   o,k=struct.unpack_from('<2I',d,t+32+i*8)
   if k>1000 or o+32+12*k>len(d) or o>=t:break
   parts=[]
   for j in range(k):
    idx,wx,hy,flags,palbank,unused,x,y=struct.unpack_from('<HBBBBHhh',d,o+32+j*12)
    if wx>3 or hy>3 or q+32+idx*8+8>len(d):break
    off,other=struct.unpack_from('<2I',d,q+32+8*idx)
    w,h=8<<wx,8<<hy
    # flag from record index4; unknown palette byte usage; choose zero for standard default, optional bank if valid
    start=32+off;length=w*h//2
    if start+length>len(d):raise ValueError('invalid tile offset')
    im=part_pixels(d[start:start+length],w,h,colors[:16])
    # infer flip flags later
    parts.append((im,x,y))
   if not parts:result.append(None);continue
   result.append(parts)
  return result
def sprite_sheet(d,ptr,v,out):
  fr=sprite_frames(d,'',v); ps=[p for x in fr if x for p in x]
  if not ps:return
  x0=min(x for im,x,y in ps);y0=min(y for im,x,y in ps);x1=max(x+im.width for im,x,y in ps);y1=max(y+im.height for im,x,y in ps)
  w,h=x1-x0,y1-y0
  if w>512 or h>512:raise ValueError('sprite too large')
  cols=min(12,len(fr));sheet=Image.new('RGBA',(w*cols,h*((len(fr)+cols-1)//cols)))
  for i,parts in enumerate(fr):
   if not parts:continue
   frame=Image.new('RGBA',(w,h))
   for im,x,y in reversed(parts):frame.alpha_composite(im,(x-x0,y-y0))
   sheet.alpha_composite(frame,((i%cols)*w,(i//cols)*h))
  sheet.save(out)
  return len(fr),w,h
