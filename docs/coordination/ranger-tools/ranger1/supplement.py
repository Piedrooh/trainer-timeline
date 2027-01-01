from ranger_visual import *
import re
import argparse
ap=argparse.ArgumentParser();ap.add_argument('initial_output',type=Path);args=ap.parse_args();root=args.initial_output
sup=root.parent/'Ranger1-Suplemento';sup.mkdir(exist_ok=True)
old=json.loads((root/'catalogo.json').read_text())['resources'];new=[]
for rec in old:
 n=rec['path'];p=Path(n);data=(root/'originais'/p).read_bytes();newmap=None;newsprites={}
 try:
   d=decomp(data) if p.suffix=='.cat' else data;ptr=parse(d)
   if not rec['map'] and all(k in ptr for k in ['map_cgx','map_pal','map_scr']):
    dest=sup/'mapas'/p.parent/p.stem;dest.parent.mkdir(parents=True,exist_ok=True)
    try:newmap=rendermap(d,ptr,dest)
    except Exception as exc:pass
   for k,v in ptr.items():
    if k in rec['sprites'] or not k.endswith('ObjDesc') or not re.fullmatch('[a-zA-Z0-9_-]+',k):continue
    dest=sup/'sprites'/p.parent/p.stem/(k+'.png');dest.parent.mkdir(parents=True,exist_ok=True)
    try:
     v2=sprite_sheet(d,ptr,v,dest)
     if v2 and dest.exists():newsprites[k]=dict(frames=v2[0],cell_width=v2[1],cell_height=v2[2],path=str(dest.relative_to(sup)))
    except Exception as exc:pass
 except Exception:pass
 if newmap or newsprites:new.append(dict(path=n,map=newmap,sprites=newsprites))
summary={'extra_decoded_maps':sum(x['map']!=None for x in new),'extra_raw_collision':sum(bool(x['map'] and x['map']['collision_raw_codes']) for x in new),'extra_sprite_resources':sum(bool(x['sprites']) for x in new),'extra_sprite_sheets':sum(len(x['sprites']) for x in new),'extra_decoded_cells':sum(v['frames'] for x in new for v in x['sprites'].values())}
(sup/'catalogo.json').write_text(json.dumps({'summary':summary,'resources':new},indent=2,ensure_ascii=False))
(sup/'LEIA-ME.txt').write_text('Suplemento da extração privada inicial; contém somente novos PNG/CSV decodificados e catálogo. As folhas não representam animações validadas. Colisões mantêm códigos originais, não classificação. Não redistribuir.\n'+json.dumps(summary,indent=2))
print(summary,flush=True)
for kind,dirs in [('Mapas-Suplemento',['mapas']),('Sprites-Suplemento',['sprites'])]:
 dest=sup.parent/f'Ranger1-{kind}-Estudo-Privado.zip'
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for file in sorted(sup.rglob('*')):
   if not file.is_file():continue
   rel=file.relative_to(sup)
   if rel.parts[0] in dirs or rel.name in ['catalogo.json','LEIA-ME.txt']:z.write(file,rel)
 with zipfile.ZipFile(dest) as z:assert z.testzip() is None
 print(dest,dest.stat().st_size,flush=True)
