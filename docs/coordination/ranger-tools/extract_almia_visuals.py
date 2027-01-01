#!/usr/bin/env python3
"""Stage visual candidate files from a local NDS ROM into a temporary directory.
Use catalog_maps.py for safe NitroFS traversal; inspect each archive separately before inclusion.
"""
from pathlib import Path
from catalog_maps import read_fs
from collections import Counter
import sys,re
src=Path(sys.argv[1]); out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
allowed = {'battle/bg','battle/result','battle/system','effect','ending','event','eventicon','field/character','field/effect',
           'interface','menu','npc','opening','player','poke','pokeOBJ','target','targetOBJ','font','title','uppict','system'}
_,_,files=read_fs(src); counts=Counter()
with src.open('rb') as fp:
 for name,start,end in files:
  p=Path(name); group=str(p.parent).removeprefix('data/')
  if not (group in allowed or (p.parent==Path('data') and re.fullmatch(r'(?:battle_disk01|cursor|disk02|disk_break)_LZ\.bin|(?:battle_line01|shadow)\.NC[BL]R',p.name))):continue
  fp.seek(start); data=fp.read(end-start)
  if p.suffix.lower() not in ('.ncbr','.nclr','.ntfp','.ntft','.nftr') and not (data[:1]==b'\x10' and any(m in data[:24] for m in (b'NARC',b'RCSN',b'RGCN',b'RLCN',b'RECN',b'RNAN'))): continue
  dest=out/name;dest.parent.mkdir(parents=True, exist_ok=True);dest.write_bytes(data);counts[group]+=1
print(dict(counts))
