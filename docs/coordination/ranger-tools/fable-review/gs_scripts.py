#!/usr/bin/env python3
"""Structural catalogue of the script members (first u32 == 0x20) inside data_game_us.acf of a local
Guardian Signs copy. Writes decompressed members to a PRIVATE folder and prints header statistics only."""
import sys, struct, collections, os, json, hashlib
sys.path.append(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..'))
from guardian_map import lz10
from catalog_maps import read_fs
rom, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
_,code,entries=read_fs(__import__('pathlib').Path(rom))
rows=[]
with open(rom,'rb') as f:
    for n,start,end in entries:
        if n!='data/data_game_us.acf': continue
        f.seek(start); magic,table,base,count=struct.unpack_from('<4sIII', f.read(32))
        f.seek(start+table); toc=f.read(count*12)
        for i in range(count):
            off,dec,sz=struct.unpack_from('<III',toc,i*12)
            if not sz or off==0xffffffff: continue
            f.seek(start+base+off); raw=f.read(sz)
            data=lz10(raw) if raw[:1]==b'\x10' else raw
            if data[:4]!=b'\x20\x00\x00\x00' or len(data)<32: continue
            h=struct.unpack_from('<8I',data)
            q,r,t,u=h[:4]
            ok = q==32<=r<=t<=u<=len(data) and all(x%4==0 for x in (q,r,t,u)) and (t-r)%12==0 and (u-t)%16==0
            open(os.path.join(out,f'{i:05d}.bin'),'wb').write(data)
            rows.append(dict(id=i,bytes=len(data),hdr=h,fsb_like=ok,sha=hashlib.sha256(data).hexdigest()[:16]))
json.dump(rows,open(os.path.join(out,'catalog.json'),'w'))
print('script-like members',len(rows),'fsb-like',sum(r['fsb_like'] for r in rows))
ids=[r['id'] for r in rows]
# contiguous id ranges
rng=[];s=p=ids[0]
for x in ids[1:]:
    if x!=p+1: rng.append((s,p)); s=x
    p=x
rng.append((s,p)); print('id ranges',rng[:30])
print('sizes min/median/max',min(r['bytes'] for r in rows),sorted(r['bytes'] for r in rows)[len(rows)//2],max(r['bytes'] for r in rows))
print('hdr[4..7] distinct', collections.Counter(tuple(r['hdr'][4:]) for r in rows).most_common(5))
print('section sizes (code, rec12, rec16, tail) totals', sum(r['hdr'][1]-32 for r in rows), sum((r['hdr'][2]-r['hdr'][1])//12 for r in rows), sum((r['hdr'][3]-r['hdr'][2])//16 for r in rows), sum(r['bytes']-r['hdr'][3] for r in rows))
