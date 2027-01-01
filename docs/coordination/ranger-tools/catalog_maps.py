#!/usr/bin/env python3
"""List and optionally extract ONLY map file resources from a user-supplied Nintendo DS ROM.
No ROM or audio is downloaded, no executable game data is run.
"""
import argparse, json, re, struct, pathlib, hashlib
from collections import Counter

MAX_RESOURCE=64*1024*1024
def read_fs(path):
    size=path.stat().st_size
    with path.open('rb') as f:
        header=f.read(512)
        if len(header)!=512:raise ValueError('Incomplete NDS header')
        fnt_off,fnt_len,fat_off,fat_len=struct.unpack_from('<4I',header,0x40)
        if fnt_len>8*1024*1024 or fat_len>8*1024*1024 or fat_len%8 or fnt_off+fnt_len>size or fat_off+fat_len>size:raise ValueError('Invalid file tables')
        f.seek(fnt_off);fnt=f.read(fnt_len);f.seek(fat_off);fat=f.read(fat_len)
    ranges=[struct.unpack_from('<2I',fat,x) for x in range(0,len(fat),8)]
    files=[]; visited=set()
    def walk(id,base):
        if id in visited or id<0xf000: raise ValueError('Invalid directory cycle')
        visited.add(id); i=(id&0xfff)*8
        if i+8>len(fnt):raise ValueError('Directory out of bounds')
        pos,fileid,parent=struct.unpack_from('<IHH',fnt,i)
        while pos<len(fnt):
            flag=fnt[pos];pos+=1
            if not flag:return
            length=flag&0x7f;name=fnt[pos:pos+length].decode('ascii','strict');pos+=length
            if not name or name in ('.','..') or '/' in name or '\\' in name:raise ValueError('Invalid resource name')
            if flag&0x80:
                cid=struct.unpack_from('<H',fnt,pos)[0];pos+=2;walk(cid,base+name+'/')
            else:
                start,end=ranges[fileid]
                if start>end or end>size:raise ValueError('File out of bounds')
                files.append((base+name,start,end));fileid+=1
        raise ValueError('Truncated FNT')
    walk(0xf000,'')
    return header[:12].decode('ascii','replace').strip(),header[12:16].decode('ascii','replace'),files
def is_map(path):
    return bool(re.fullmatch(r'data/field/map/[A-Za-z0-9_-]+\.map\.(?:dat|tex)\.lz',path,re.I) or re.fullmatch(r'data/mapz/[A-Za-z0-9_-]+\.acz',path,re.I))
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('rom',type=pathlib.Path);ap.add_argument('out',type=pathlib.Path)
    ap.add_argument('--extract',action='store_true');ap.add_argument('--only',help='Only resources of this map id, for example m001_001')
    a=ap.parse_args()
    code,title,files=read_fs(a.rom)
    candidates=[(n,s,e) for n,s,e in files if is_map(n)]
    selected=[(n,s,e) for n,s,e in candidates if not a.only or n.rsplit('/',1)[-1].split('.')[0]==a.only]
    a.out.mkdir(parents=True,exist_ok=True)
    summary={'title':code,'gameCode':title,'mapResourceCount':len(candidates),'mapDat':sum('.map.dat.lz' in n for n,_,_ in candidates),'mapTex':sum('.map.tex.lz' in n for n,_,_ in candidates),'mapAcz':sum(n.endswith('.acz') for n,_,_ in candidates),'selectedResources':len(selected),'resources':[{'path':n,'bytes':e-s} for n,s,e in selected]}
    (a.out/'catalog.json').write_text(json.dumps(summary,indent=2))
    if a.extract:
        with a.rom.open('rb') as f:
            for n,s,e in selected:
                if e-s>MAX_RESOURCE:raise ValueError('Resource too large')
                dest=a.out/n
                dest.parent.mkdir(parents=True,exist_ok=True)
                if dest.exists():raise FileExistsError(dest)
                f.seek(s);dest.write_bytes(f.read(e-s))
    print(json.dumps({k:v for k,v in summary.items() if k!='resources'},indent=2))
if __name__=='__main__':main()
