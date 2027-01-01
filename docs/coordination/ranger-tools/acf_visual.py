#!/usr/bin/env python3
"""Extract only confirmed Nintendo DS graphics formats from local Guardian Signs ACF archives."""
from pathlib import Path
import argparse,struct,re,json,collections,sys
from guardian_map import lz10
# NitroFS map-only catalog tool also exposes the generic filesystem table iterator.
from catalog_maps import read_fs
KNOWN={b'RGCN':'ncgr',b'RLCN':'nclr',b'RCSN':'nscr',b'RECN':'ncer',b'RNAN':'nanr',b'RTFN':'nftr'}
MAP={b'COLL':'coll'}
def head(data):
 if len(data)<4 or data[0]!=0x10:return data[:4]
 n=min(int.from_bytes(data[1:4],'little'),4);p=4;o=bytearray()
 while len(o)<n:
  flag=data[p];p+=1
  for k in range(8):
   if flag&(128>>k):
    a,b=data[p:p+2];p+=2;count=(a>>4)+3;dist=((a&15)<<8)+b+1
    for _ in range(count):
     o.append(o[-dist])
     if len(o)>=n:break
   else:o.append(data[p]);p+=1
   if len(o)>=n:break
 return bytes(o)
def narc(data):
 if data[:4]!=b'NARC' or len(data)<16:raise ValueError('NARC signature')
 offset=16; count=struct.unpack_from('<H',data,14)[0];sections={}
 for _ in range(count):
  if offset+8>len(data):raise ValueError('NARC section bounds')
  tag,size=struct.unpack_from('<4sI',data,offset)
  if size<8 or offset+size>len(data):raise ValueError('NARC section size')
  sections[tag]=data[offset+8:offset+size];offset+=size
 fat=sections[b'BTAF'];raw=sections[b'GMIF'];n=struct.unpack_from('<I',fat)[0]
 if 4+n*8>len(fat):raise ValueError('NARC allocation table')
 for i in range(n):
  a,b=struct.unpack_from('<II',fat,4+i*8)
  if not 0<=a<=b<=len(raw):raise ValueError('NARC allocation bounds')
  yield i,raw[a:b]
def safe_tag(data):
 tag=data[:4]
 return tag.decode('ascii') if re.fullmatch(b'[A-Za-z0-9_ ]{4}',tag) else 'unidentified'
def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('rom',type=Path);ap.add_argument('output',type=Path)
 a=ap.parse_args();root=a.output;root.mkdir(parents=True,exist_ok=True)
 for k in (*KNOWN.values(),*MAP.values()):(root/k).mkdir(exist_ok=True)
 title,code,entries=read_fs(a.rom);rows=[];alltags=collections.Counter();nestedtags=collections.Counter()
 def classify(data,archive,id,depth=0):
  tag=data[:4]
  if tag in KNOWN or tag in MAP:
   ext=(KNOWN|MAP)[tag]
   declared=None
   if tag in KNOWN:
    if len(data)<16 or data[4:6] not in (b'\xff\xfe',b'\xfe\xff'):raise ValueError(('Invalid Nitro header',archive,id))
    declared=struct.unpack_from('<I',data,8)[0]
   dest=root/ext/f'{archive}_{id}.{ext}'
   if dest.exists():raise FileExistsError(dest)
   dest.write_bytes(data)
   rows.append(dict(archive=archive,id=id,magic=tag.decode(),type=ext,bytes=len(data),declaredBytes=declared,path=str(dest.relative_to(root))))
   return
  if tag==b'NARC' and depth<5:
   for i,child in narc(data):
    nestedtags[safe_tag(child)]+=1
    classify(child,archive,f'{id}_{i:03d}',depth+1)
 with a.rom.open('rb') as f:
  for n,start,end in entries:
   if n not in {'data/data_game_us.acf','data/data_localize_us.acf'}:continue
   archive='game' if 'game' in n else 'localize'
   f.seek(start);hdr=f.read(32);magic,table,base,count=struct.unpack_from('<4sIII',hdr)
   if magic!=b'acf\0' or table+count*12!=base:raise ValueError('ACF header')
   f.seek(start+table);toc=f.read(count*12)
   for i in range(count):
    off,dec,size=struct.unpack_from('<III',toc,i*12)
    if off==0xffffffff or not size:continue
    if start+base+off+size>end or size>32*1024*1024:raise ValueError('ACF member range')
    f.seek(start+base+off);d=f.read(min(size,32))
    m=head(d);alltags[m.decode('ascii') if re.fullmatch(b'[A-Za-z0-9_ ]{4}',m) else 'unidentified']+=1
    if m not in KNOWN and m not in MAP and m!=b'NARC':continue
    f.seek(start+base+off);raw=lz10(f.read(size))
    if (len(raw)+3)&~3!=dec:raise ValueError('ACF member size')
    classify(raw,archive,f'{i:05d}')
 summary=dict(gameCode=code,totalExtracted=len(rows),typeCounts=dict(collections.Counter(x['type'] for x in rows)),outerSignatures=dict(alltags),nestedSignatures=dict(nestedtags),resources=rows)
 (root/'catalog.json').write_text(json.dumps(summary,indent=2)+'\n')
 print({k:v for k,v in summary.items() if k!='resources'})
if __name__=='__main__':main()
