from ranger_visual import *
import re, traceback, time
import argparse
ap=argparse.ArgumentParser();ap.add_argument('rom',type=Path);ap.add_argument('output',type=Path)
args=ap.parse_args(); root=args.output; rpath=args.rom
root.mkdir(parents=True,exist_ok=False)
_,_,f=read_fs(rpath)
categories='anchor demo ef fieldline item letter mainmenu map menu menubg minimap pe player pokemon pz staffroll telop title travel window wipe yakumono'.split()
root_files={'arrow.dat','cross.dat','flash.dat','line.dat','num.dat','num_mark.dat','num_ok.dat','obj_msg_icon.dat','star.dat','timebonus.dat'}
manifest=[]
with rpath.open('rb') as r:
 for n,s,e in f:
  p=Path(n)
  if not (p.parts[0] in categories or n in root_files):continue
  if '_csv' in n.lower() or 'gene_csv' in n:continue
  if p.suffix not in ('.cat','.dat'):continue
  r.seek(s);data=r.read(e-s)
  if data[:4] in (b'SDAT',b'SSEQ',b'SWAR',b'SWAV',b'SBNK',b'STRM'):continue
  raw=root/'originais'/p;raw.parent.mkdir(parents=True,exist_ok=True);raw.write_bytes(data)
  rec=dict(path=n,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),map=None,sprites={},errors={})
  try:
   d=decomp(data) if p.suffix=='.cat' else data
   ptr=parse(d)
   rec['named_symbols']=sorted(ptr)
   if all(k in ptr for k in ['map_cgx','map_pal','map_scr']):
    dest=root/'mapas'/p.parent/p.stem;dest.parent.mkdir(parents=True,exist_ok=True)
    try:rec['map']=rendermap(d,ptr,dest)
    except Exception as exc:rec['errors']['map']=str(exc)
   for k,v in ptr.items():
    if not k.endswith('ObjDesc') or not re.fullmatch('[a-zA-Z0-9_-]+',k):continue
    dest=root/'sprites'/p.parent/p.stem/(k+'.png');dest.parent.mkdir(parents=True,exist_ok=True)
    try:
     v2=sprite_sheet(d,ptr,v,dest)
     if v2 and dest.exists():rec['sprites'][k]=dict(frames=v2[0],cell_width=v2[1],cell_height=v2[2],path=str(dest.relative_to(root)))
    except Exception as exc:rec['errors'][k]=str(exc)
  except Exception as exc:rec['errors']['container']=str(exc)
  manifest.append(rec)
summary={'source':'Pokémon Ranger; ARGE; ROM supplied by user','raw_visual_resources':len(manifest),'decoded_maps':sum(x['map']!=None for x in manifest),'maps_with_raw_collision':sum(bool(x['map'] and x['map']['collision_raw_codes']) for x in manifest),'sprite_resources':sum(bool(x['sprites']) for x in manifest),'sprite_sheets':sum(len(x['sprites']) for x in manifest),'decoded_cells':sum(v['frames'] for x in manifest for v in x['sprites'].values()),'resources_with_no_visual_preview':sum(not x['sprites'] and not x['map'] for x in manifest),'resources_with_errors':sum(bool(x['errors']) for x in manifest),'no_rom_executable_audio':True}
(root/'catalogo.json').write_text(json.dumps({'summary':summary,'resources':manifest},indent=2,ensure_ascii=False))
(root/'LEIA-ME.txt').write_text('''Extração privada da cópia pessoal do Pokémon Ranger (ARGE) fornecida pelo usuário.
As pastas originais preservam contêineres gráficos visuais selecionados; não incluem ROM integral, executáveis, áudio nem scripts externos.
Mapas PNG: composição estática a 8 pixels por tile, sem objetos móveis/sobreposições dinâmicas. CSV de tiles conserva os índices originais incluindo bits de espelhamento; collision CSV contém códigos brutos do jogo e NÃO é um mapa binário de caminhabilidade validado.
Sprites PNG são folhas de quadros visuais decodificadas do contêiner, com alinhamento preservado em cada folha; nomes são os nomes originais. A ordem temporal, direção, velocidade e efeitos especiais ainda precisam de validação, não são GIFs de animação certificados. Alguns contêineres contêm formatos não reconhecidos: estão preservados em originais e identificados no catálogo.
Não redistribuir nem publicar esses materiais; dados originais são protegidos e estão aqui apenas para estudo privado.
'''+json.dumps(summary,indent=2,ensure_ascii=False))
print(json.dumps(summary,indent=2),flush=True)
for kind,dirs in [('Mapas',['mapas']),('Sprites-e-Originais',['sprites','originais'])]:
 dest=root.parent/f'Ranger1-{kind}-Estudo-Privado.zip'
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for file in sorted(root.rglob('*')):
   if not file.is_file():continue
   rel=file.relative_to(root)
   if rel.parts[0] in dirs or rel.name in ['catalogo.json','LEIA-ME.txt']:z.write(file,rel)
 with zipfile.ZipFile(dest) as z:assert z.testzip() is None
 print(dest,dest.stat().st_size,flush=True)
