#!/usr/bin/env python3
"""Extract ACF NARC map layout records validated as MPIF + LYR, not graphics or audio archives."""
import argparse,json,struct,sys
from pathlib import Path
from acf_visual import narc,head
from guardian_map import lz10
from catalog_maps import read_fs
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('rom',type=Path);p.add_argument('output',type=Path);a=p.parse_args();a.output.mkdir(exist_ok=True,parents=True)
 _,code,entries=read_fs(a.rom);rows=[]
 with a.rom.open('rb') as f:
  n,start,end=next(x for x in entries if x[0]=='data/data_game_us.acf');f.seek(start);hdr=f.read(32);magic,table,base,count=struct.unpack_from('<4sIII',hdr)
  if magic!=b'acf\0' or table+count*12!=base:raise ValueError('ACF header')
  f.seek(start+table);toc=f.read(count*12)
  for i in range(count):
   off,dec,size=struct.unpack_from('<III',toc,i*12)
   if off==0xffffffff or not size:continue
   if start+base+off+size>end:raise ValueError('member bounds')
   f.seek(start+base+off);d=f.read(min(size,32))
   if head(d)!=b'NARC':continue
   f.seek(start+base+off);raw=lz10(f.read(size));kids=list(narc(raw))
   if len(kids)!=2 or kids[0][1][:4]!=b'MPIF' or len(kids[0][1])!=20 or kids[1][1][:4]!=b'LYR\0':raise ValueError('unexpected map NARC layout')
   w,h,tw,th=struct.unpack_from('<4I',kids[0][1],4)
   nrecords=0
   layer=kids[1][1][4:]
   if layer.startswith(b'NARC'):
    for _,group in narc(layer):
     if group[:4]!=b'NARC':raise ValueError('unexpected map group')
     for _,record in narc(group):
      if len(record)<4 or not 1<=struct.unpack_from('<I',record)[0]<=10:raise ValueError('unexpected map record type')
      nrecords+=1
   elif layer and any(layer):raise ValueError('unexpected nonempty layer')
   name=f'game_{i:05d}.narc';(a.output/name).write_bytes(raw)
   rows.append(dict(id=i,path=name,width=w,height=h,cellWidth=tw,cellHeight=th,records=nrecords,bytes=len(raw)))
 (a.output/'catalog.json').write_text(json.dumps(dict(gameCode=code,total=len(rows),records=rows),indent=2)+'\n')
 print(len(rows),'validated layout archives')
if __name__=='__main__':main()
