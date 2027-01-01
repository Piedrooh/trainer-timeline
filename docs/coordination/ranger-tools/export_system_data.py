#!/usr/bin/env python3
"""Read only structured data from the supplied game ROM. Exports no FSB bytecode, audio, ROM or executables."""
from pathlib import Path
from collections import Counter, defaultdict
import re,struct,hashlib,json,csv,sys,shutil
from catalog_maps import read_fs
rom=Path(sys.argv[1]);out=Path(sys.argv[2]);script_catalog=Path(sys.argv[3])
title,code,fs=read_fs(rom);files={n:(s,e) for n,s,e in fs};out.mkdir(exist_ok=True,parents=True)
def tsv(path,rows,headers=None):
 path.parent.mkdir(exist_ok=True,parents=True)
 rows=list(rows)
 with path.open('w',encoding='utf8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=headers or list(rows[0]),delimiter='\t',lineterminator='\n');w.writeheader();w.writerows(rows)
def read_tsv(path):return list(csv.DictReader(path.open(encoding='utf8'),delimiter='\t'))
def read_data(fp,n):s,e=files[n];fp.seek(s);return fp.read(e-s)
def decode_messages(d):
 total,count=struct.unpack_from('<2I',d)
 assert total==len(d)
 pos=8
 for i in range(count):
  l,=struct.unpack_from('<I',d,pos);pos+=4
  assert l%4==0 and l<=len(d)-pos
  text=d[pos:pos+l].rstrip(b'\x00').decode('utf8');yield i,pos,l,text;pos+=l
 assert pos==len(d)
mroot=out/'mensagens';mroot.mkdir(exist_ok=True)
allfiles=[];mcounts=Counter();tags=Counter();allmsgs={};qrows=[];missionrows=[]
with rom.open('rb') as fp:
 with (mroot/'messages.jsonl').open('w',encoding='utf8') as jf:
  for n in sorted(files):
   if not n.startswith('data/message/') or not n.endswith('.mes'):continue
   d=read_data(fp,n);messages=list(decode_messages(d));allmsgs[n]=[x[3] for x in messages]
   category=n.split('/')[2];lang='JP' if re.search(r'[_]jp(?:_mes)?\.mes$',n) else ('US' if n.endswith('_us.mes') else 'unknown')
   mcounts[category]+=len(messages)
   allfiles.append(dict(source=n,category=category,language_filename=lang,records=len(messages),bytes=len(d),sha256=hashlib.sha256(d).hexdigest()))
   for i,offset,length,text in messages:
    tags.update(re.findall(r'\[([A-Za-z]+)(?::[^\]]*)?\]',text))
    jf.write(json.dumps(dict(source=n,index=i,offset=offset,record_bytes=length,text=text),ensure_ascii=False)+'\n')
   match=re.fullmatch(r'data/message/etc/(quest|mission)_info_(\d+)_(us|jp)\.mes',n)
   if match:
    kind,idx,lang=match.groups();texts=allmsgs[n];base=dict(source=n,id=int(idx),language=lang,title=texts[1],place=texts[2],requester=texts[3],objective_text=texts[4])
    if kind=='quest':
     base.update(raw_field_5=texts[5],raw_field_6=texts[6],raw_field_7=texts[7],candidate_dialogue_file=f'data/message/quest/quest{int(idx):03d}_mes_us.mes',candidate_script_file=f'data/Script/quest/q{int(idx):03d}.fsb');qrows.append(base)
    else:missionrows.append(base)
 tsv(mroot/'message-files.tsv',allfiles);tsv(mroot/'quest-catalog.tsv',qrows);tsv(mroot/'mission-catalog.tsv',missionrows)
 (mroot/'message-summary.json').write_text(json.dumps(dict(files=len(allfiles),records=sum(mcounts.values()),categories=dict(mcounts),markup_tag_counts=dict(tags)),indent=2))
 # Six generic parameter matrices; 7 descriptors consume zero bytes, other known widths validated via both independent size equations.
 proot=out/'parametros';proot.mkdir(exist_ok=True);pstats=[];poke_map={}
 for n in sorted(files):
  if not n.startswith('data/param/') or not n.endswith('.bin'):continue
  d=read_data(fp,n);total,cols,bytes_data,nfields=struct.unpack_from('<4I',d)
  assert total==len(d) and bytes_data==len(d)-16-cols and nfields%cols==0
  types=d[16:16+cols];count=nfields//cols;widths=[{1:1,2:1,3:2,5:4,7:0}[t] for t in types]
  stride=sum(widths);assert count*stride==bytes_data
  result=[]
  for idx in range(count):
   pos=16+cols+idx*stride;r={'record_index':idx}
   for i,(typ,width) in enumerate(zip(types,widths)):
    if not width:continue
    # Keep unsigned interpretation, signed semantics unverified.
    val=int.from_bytes(d[pos:pos+width],'little');pos+=width;r[f'field_{i:02d}_type_{typ}']=val
    if n.endswith('/PokeID.bin') and i==1:poke_map[idx]=val
   if n.endswith('/PokeID.bin'):
    dex=poke_map[idx];names=allmsgs['data/message/etc/pokemon_name_us.mes'];r['national_dex_id_verified']=dex;r['name_from_rom']=names[dex] if dex<len(names) else ''
   result.append(r)
  tsv(proot/(Path(n).stem+'.tsv'),result)
  pstats.append(dict(source=n,record_count=count,descriptors=list(types),row_bytes=stride,bytes=len(d),sha256=hashlib.sha256(d).hexdigest(),semantic_status='PokeID descriptor 1 crosschecked to Dex; remaining columns unlabeled' if n.endswith('/PokeID.bin') else 'numeric fields only; semantics not decoded'))
 (proot/'schema.json').write_text(json.dumps(pstats,indent=2))
 # Script catalog contains headers and text identifiers only (no bytecode).
 scripts=out/'scripts-catalogo';scripts.mkdir(exist_ok=True)
 for filename in ('fsb-structure.csv','fsb-symbols.csv','fsb-summary.json'):shutil.copy2(script_catalog/filename,scripts/filename)
 coll=out/'colisoes-estudo';coll.mkdir(exist_ok=True)
 for filename in ('collision-connectivity.csv','collision-study.json','collision-compare.png'):shutil.copy2(script_catalog/filename,coll/filename)
 srows=list(csv.DictReader((scripts/'fsb-structure.csv').open()))
 # Separate battle registry by known directory names.
 bstats=Counter()
 bout=[]
 for r in srows:
  match=re.fullmatch(r'data/Script/battle/([^/]+)/([^/]+)\.fsb',r['path'])
  if not match:continue
  group,stem=match.groups();bstats[group]+=1;bout.append(dict(group=group,filename_id=stem,source=r['path'],bytes=r['bytes'],sha256=r['sha256'],section2_records=r['section2_12byte_record_count'],symbols=r['symbol_occurrences'],meaning='source category only; behavior not decoded'))
 tsv(scripts/'battle-catalog.tsv',bout)
 # Event map selectors joined exactly by numeric filename. Zero selectors are often special placeholders, kept separate.
 maps=out/'mapas';joins=[]
 def append_links(file,field,regex,label):
  ids={int(re.search(regex,n).group(1)):n for n in files if re.search(regex,n)}
  rows=read_tsv(maps/file)
  for r in rows:
   k=int(r[field]);dest=ids.get(k,'');joins.append(dict(kind=label,map=r.get('map_id',''),layer=r.get('layer',''),index=r.get('index',''),selector=k,candidate_source=dest,verification='numeric_filename_match' if dest and (k!=0 or label=='event_rectangle') else ('zero_selector_do_not_infer_behavior' if k==0 else 'no_filename_match')))
  return rows
 npc=append_links('npc-placements.tsv','script_selector',r'/Npc(\d+)\.fsb$','npc_script')
 objects=append_links('interactive-objects.tsv','normal_script_override',r'/TargetObject(\d+)\.fsb$','target_normal_override')
 append_links('interactive-objects.tsv','touch_script_id',r'/TargetTouch(\d+)\.fsb$','target_touch')
 triggers=append_links('triggers.tsv','event_id',r'/EventRect(\d+)\.fsb$','event_rectangle')
 for r in read_tsv(maps/'maps.tsv'):
  n=f"data/Script/field/map/{r['map_id'].split('_')[0]}/{r['map_id']}.fsb"
  if r['map_id']=='imakuni':n='data/Script/field/map/m000/m000_000.fsb'
  joins.append(dict(kind='map_script',map=r['map_id'],layer='',index='',selector='',candidate_source=n if n in files else '',verification='map_filename_match' if n in files else 'no_filename_match'))
 tsv(maps/'script-selector-links.tsv',joins)
 # Enrich spawns with dex directly from source table, verify PRSA lookup used by map renderer.
 spawns=read_tsv(maps/'pokemon-spawns.tsv');mismatches=0
 for r in spawns:
  dex=poke_map[int(r['internal_species_id'])];mismatches+=bool(r['dex_id'] and int(r['dex_id'])!=dex);r['dex_id_from_pokeid']=dex;r['name_from_rom']=allmsgs['data/message/etc/pokemon_name_us.mes'][dex]
 tsv(maps/'pokemon-spawns.tsv',spawns)
 # Summary encounter counts as design study, no inferred timing/probability.
 encounters=Counter((r['map_id'],r['internal_species_id'],r['name_from_rom']) for r in spawns)
 tsv(maps/'encounter-distribution.tsv',[dict(map_id=m,internal_species_id=s,name=n,placement_count=c) for (m,s,n),c in sorted(encounters.items())])
 summary={'title':title,'game_code':code,'message_files':len(allfiles),'message_records':sum(mcounts.values()),'quest_info_ids':len({r['id'] for r in qrows}),'quest_info_US_unique_titles':len({r['title'] for r in qrows if r['language']=='us' and r['title'] not in ('NONE','ＮＯＮＥ')}),'mission_info_ids':len({r['id'] for r in missionrows}),'mission_info_US_nonplaceholder':sum(r['language']=='us' and r['title'] not in ('NONE','ＮＯＮＥ') for r in missionrows),'npc_actor_records':len(npc),'npc_mode0_records':sum(r['actor_source_mode']=='0' for r in npc),'npc_pokemon_actor_records':sum(r['actor_source_mode']!='0' for r in npc),'npc_enabled':sum(r['enabled']=='true' for r in npc),'pokemon_spawn_records':len(spawns),'encounter_distinct_internal_ids':len({r['internal_species_id'] for r in spawns}),'encounter_distinct_dex_ids':len({r['dex_id_from_pokeid'] for r in spawns}),'dex_crosscheck_mismatches':mismatches,'interactive_objects':len(objects),'trigger_rectangles':len(triggers),'unique_trigger_ids':len({r['event_id'] for r in triggers}),'trigger_script_exact_match':sum(r['kind']=='event_rectangle' and r['verification']=='numeric_filename_match' for r in joins),'script_links':dict(Counter((r['kind']+'|'+r['verification']) for r in joins)),'battle_script_categories':dict(bstats),'parameter_tables':{Path(r['source']).stem:r['record_count'] for r in pstats},'field_definition_counts':{p.stem:len(read_tsv(p)) for p in maps.glob('*-definitions.tsv')},'attribute_layers':len(read_tsv(maps/'attribute-grids.tsv')),'map_count':len(read_tsv(maps/'maps.tsv'))}
 (out/'resumo.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
 print(json.dumps(summary,indent=2,ensure_ascii=False))
