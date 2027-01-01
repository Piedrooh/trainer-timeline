import argparse,csv,json,hashlib,struct,re,sys,zipfile
from collections import Counter,defaultdict
from pathlib import Path
u32=lambda b,o:struct.unpack_from('<I',b,o)[0]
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
def decomp(b):
 if b[0]!=16:raise ValueError('not LZ10')
 n=int.from_bytes(b[1:4],'little');o=bytearray();i=4
 while len(o)<n:
  fl=b[i];i+=1
  for j in range(8):
   if len(o)>=n:break
   if fl&(128>>j):
    v=int.from_bytes(b[i:i+2],'big');i+=2
    for k in range((v>>12)+3):
     if len(o)>=n:break
     o.append(o[-(v&4095)-1])
   else:o.append(b[i]);i+=1
 return bytes(o)

ap=argparse.ArgumentParser();ap.add_argument('rom',type=Path);ap.add_argument('out',type=Path);args=ap.parse_args()
root=args.out;root.mkdir(parents=True,exist_ok=True)
fpath=args.rom;_,_,files=read_fs(fpath)
tables=defaultdict(list);counts=Counter();srcs=[];errors=[]
def u16s(x):return list(struct.unpack('<'+'H'*(len(x)//2),x[:len(x)//2*2]))
def u32s(x):return list(struct.unpack('<'+'I'*(len(x)//4),x[:len(x)//4*4]))
def word_signed(x):return x if x<32768 else x-65536
def s32(x):return x if x<2**31 else x-2**32
def sec(d,o,e):return d[o+32:e+32]
def ascii_at(d,p):
 try:return d[p:p+64].split(b'\0',1)[0].decode('ascii')
 except:return None
def add(table,name,i,o,x,extra=None):
 tables[table].append(dict(source=name,record_index=i,byte_offset=o,record_size=len(x),**(extra or {}),raw_u16=u16s(x),raw_hex=x.hex()))
 counts[table]+=1
def block(d,n,p,table,start,end,size):
 a=p[start];b=p[end];x=sec(d,a,b)
 if len(x)%size:raise ValueError(f'{table} misaligned')
 for i in range(0,len(x),size):
  v=x[i:i+size];w=u16s(v);extra={}
  if table=='npc_placements':
   extra=dict(npc_id_candidate=w[0],species_or_appearance_id_candidate=w[1],map_id_candidate=w[5],x_world_candidate=word_signed(w[6]),y_world_candidate=word_signed(w[7]),facing_angle_candidate=w[8])
   if w[1]!=0:counts['npc_nonzero_species_field']+=1
  if table=='event_polygons':
   w32=u32s(v);extra=dict(event_id_candidate=w32[0],map_id_candidate=w[2],vertices_candidate=[[s32(w32[j]),s32(w32[j+1])] for j in (2,4,6,8)])
  if table=='map_events':extra=dict(map_id_candidate=w[0])
  add(table,n,i//size,a+32+i,v,extra)
def padded(d,n,table,a,b,size):
 x=d[a:b];last=0
 for i in range(0,len(x)-size+1,size):
  if any(x[i:i+size]):last=i+size
 for i in range(0,last,size):
  v=x[i:i+size];extra={}
  if table=='waypoints_candidate':
   w=u32s(v);extra=dict(map_id_candidate=w[0],x_world_candidate=s32(w[1]),y_world_candidate=s32(w[2]))
  add(table,n,i//size,a+i,v,extra)
 return dict(unused_tail_bytes=len(x)-last,tail_hex=x[last:].hex())
def text_bank(n,d):
 size=u32(d,0)
 if size%2 or size+4>=len(d):raise ValueError('bad text header')
 offsets=u16s(d[4:4+size]);base=size+4;entries=[]
 for i,o in enumerate(offsets):
  if i and o<offsets[i-1]:
   if o==0 and all(x==0 for x in offsets[i:]):break
   raise ValueError('nonmonotonic text')
  start=base+4*o
  if i+1<len(offsets) and offsets[i+1]>=o:end=base+4*offsets[i+1]
  else:end=len(d)
  if not start<=end<=len(d):raise ValueError('text offset out of range')
  raw=d[start:end]
  decoded=raw.decode('utf-16-le','surrogatepass').rstrip('\0')
  entries.append(dict(id=i,offset_units_4_bytes=o,byte_offset=start,text_raw=decoded,utf16_code_units=u16s(raw)))
 tables['dialogue_banks'].append(dict(source=n,entries=entries));counts['dialogue_banks']+=1;counts['dialogue_entries']+=len(entries)
with fpath.open('rb') as r:
 for n,s,e in files:
  if not n.startswith(('mission/','scenario/','trial/','text/','map/')):continue
  pth=Path(n);r.seek(s);raw=r.read(e-s)
  try:
   d=decomp(raw) if pth.suffix=='.cat' else raw
   if n.startswith('text/') or n.startswith('mission/message_'):
    text_bank(n,d);continue
   if n.startswith('mission/set_'):
    tables['delivery_catalog'].append(dict(source=n,byte_size=len(d),sha256=hashlib.sha256(raw).hexdigest(),header_hex=d[:32].hex(),header_u32=u32s(d[:32]),note='structure not validated; nested payload omitted'));counts['delivery_catalog']+=1;continue
   if n.startswith('mission/param_'):
    data_len=u32(d,4)
    if data_len%4 or 32+data_len>len(d):raise ValueError('invalid paramlist data region')
    symstart=32+data_len
    tables['mission_param_lists'].append(dict(source=n,values_u32=u32s(d[32:symstart]),sha256=hashlib.sha256(raw).hexdigest(),note='numeric parameters; semantic unknown',named_tail_ascii=[m.decode('ascii') for m in re.findall(rb'[A-Za-z_][A-Za-z0-9_]{3,}',d[symstart:])]))
    counts['mission_param_lists']+=1
    counts['mission_param_scalar_values']+=data_len//4
    continue
   p=parse(d)
   if n.startswith('mission/script_'):
    tables['script_metadata_only'].append(dict(source=n,compressed_bytes=len(raw),decompressed_bytes=len(d),sha256=hashlib.sha256(raw).hexdigest(),symbols=p,relocation_count=u32(d,8),note='compiled game script payload omitted; no opcode interpretation'));counts['script_metadata_only']+=1;continue
   if n.startswith('mission/') and 'npclist' in p:
    src=dict(source=n,sha256=hashlib.sha256(raw).hexdigest(),symbols=p)
    for t,a,b,z in [('map_events','mapevent','mapeventend',60),('npc_placements','npclist','npclistend',92),('event_polygons','eventlist','eventlistend',88),('object_messages','yakumsg','yakumsgend',64)]:block(d,n,p,t,a,b,z)
    src['pointlist_tail']=padded(d,n,'waypoints_candidate',p['pointlist']+32,p['eventlist']+32,12)
    src['npcparam_tail']=padded(d,n,'npc_parameters_candidate',p['npcparam']+32,u32(d,4),24)
    for t,a,b in [('missioninfo','missioninfo','mapevent'),('missionscore','missionscore','mssionscoreend'),('missiontrick','missiontrick','missiontrickend')]:
     if p[b]>p[a]:add(t,n,0,p[a]+32,sec(d,p[a],p[b]))
    srcs.append(src);counts['mission_tables']+=1;continue
   if n.startswith('scenario/'):
    a0=p['scenariolist'];b0=p['max'];x=sec(d,a0,b0);assert len(x)%100==0
    for i in range(0,len(x),100):
     y=x[i:i+100];add('scenarios',n,i//100,32+a0+i,y,{'scenario_code':ascii_at(y,0),'mission_stem_candidate':ascii_at(y,44)})
    continue
   if n.startswith('trial/') or pth.name=='gene_csv.dat':
    tables['trial_generator_catalog'].append(dict(source=n,sha256=hashlib.sha256(raw).hexdigest(),symbols=p,data_region_bytes=u32(d,4)-32,note='numeric challenge/generation tables; no field semantics claimed'))
    add('trial_generator_raw_data',n,0,32,d[32:u32(d,4)]);counts['trial_generator_catalog']+=1;continue
   if n.startswith('map/') and 'header_mapcoll' in p:
    h=p['header_mapcoll']+32;coll,w,ht,fl,con,sp,num=struct.unpack_from('<7I',d,h)
    if not(0<w<=512 and 0<ht<=512 and 0<=fl<=con<=coll<=sp and (coll-con)%28==0 and 0<=num<=1000 and sp+32+24*num<=len(d)):raise ValueError('invalid collision header')
    tables['map_headers'].append(dict(source=n,width_tiles=w,height_tiles=ht,collision_grid_offset=coll+32,collision_flag_table_offset=fl+32,connection_table_offset=con+32,spawn_table_offset=sp+32,spawn_table_count=num,raw_symbols=p));counts['map_headers']+=1
    flags=sec(d,fl,con)
    for i,v in enumerate(u32s(flags)):tables['map_collision_flags'].append(dict(source=n,flag_index=i,value_raw=v))
    counts['map_collision_flags']+=len(flags)//4
    for i in range((coll-con)//28):
     o=con+32+i*28;y=d[o:o+28];dst,label=struct.unpack_from('<2I',y);ww=u16s(y)
     add('map_connections',n,i,o,y,{'destination_map_id_candidate':dst,'destination_spawn_label':ascii_at(d,label+32),'label_pointer_relative':label,'region_tile_coords_candidate':ww[10:14]})
    for i in range(num):
     o=sp+32+i*24;y=d[o:o+24];label=u32(y,0);ww=u16s(y)
     add('map_spawn_entries',n,i,o,y,{'spawn_label':ascii_at(d,label+32),'label_pointer_relative':label,'x_tile_candidate':ww[2],'y_tile_candidate':ww[3]})
  except Exception as exc:errors.append(dict(source=n,error=str(exc)))
banks={x['source']:x['entries'] for x in tables['dialogue_banks']}
questnames=banks.get('text/scenario_name.dat',[]);quests=banks.get('text/scenario_text.dat',[])
for i,(a,b) in enumerate(zip(questnames,quests)):
 if a['id']==b['id']:
  tables['quest_display_labels'].append(dict(text_id=a['id'],name_exact=a['text_raw'],objective_exact=b['text_raw']))
counts['quest_display_labels']=len(tables['quest_display_labels'])
for name,rows in tables.items():
 (root/(name+'.json')).write_text(json.dumps(rows,ensure_ascii=True,indent=2))
 if name not in ['dialogue_banks','trial_generator_raw_data']:
  fields=list(dict.fromkeys(k for x in rows for k in x))
  with (root/(name+'.csv')).open('w',newline='') as out:
   wr=csv.DictWriter(out,fieldnames=fields);wr.writeheader()
   for x in rows:wr.writerow({k:(json.dumps(v) if isinstance(v,(list,dict)) else v) for k,v in x.items()})
(root/'source_sections.json').write_text(json.dumps(srcs,indent=2))
(root/'unresolved.json').write_text(json.dumps(errors,indent=2))
print(dict(counts),'unresolved',len(errors),flush=True)
(root/'README.md').write_text('''# Pokémon Ranger (ARGE) – dados de gameplay (estudo privado)
Extração dos dados da cópia pessoal fornecida pelo usuário. Não inclui ROM, áudio nem bytecode executável de scripts de missão. Não redistribuir.
## Evidência de formato
- FNT/FAT Nintendo DS e contêineres com LZ10: leitura direta, sem execução do jogo.
- Bancos de texto UTF-16LE com offsets em múltiplos de 4 bytes, IDs por índice. Texto original preservado inclusive controles e símbolos; a fonte do jogo substitui alguns sinais por glifos alternativos. dialogue_banks.json mantém unidades originais.
- 65 registros de cenário de 100 bytes: nomes de cenários e possíveis IDs de missão. Campos numéricos não rotulados continuam preservados.
- Blocos das missões com símbolos de início/fim: mapevent: 60 bytes/registro; eventlist: 88; npclist: 92; yakumsg: 64. Os tamanhos são confirmados pela divisibilidade de todos os blocos. Coordenadas de NPCs/zonas são estruturalmente consistentes, mas os campos marcados candidate não foram conferidos no emulador; conservamos palavras de 16 bits e bytes.
- pointlist aparenta conter tuplas de 3 inteiros de 32 bits (mapa, x, y). npcparam aparenta registros de 24 bytes. Ambas têm padding, omitido após último registro não nulo e descrito em source_sections.json.
- Cabeçalhos de colisão com largura/altura, ponteiros e quantidade de spawns. Conexões de 28 bytes contêm ID numérico de destino e rótulo de spawn; spawns de 24 bytes possuem rótulo e coordenadas de tile. Mantemos os rótulos/IDs originais. Não há correspondência numérica de todos os IDs aos nomes de arquivos comprovada; não inventamos grafo completo.
- trial_csv e gene_csv: tabelas numéricas de desafios/geração, com símbolos preservados e dados brutos legíveis em JSON; ainda não há interpretação de ondas, regras ou dificuldade.
- script_metadata_only: apenas símbolos, tamanho e hash de scripts compilados. Código/opcodes de ações, IA de boss, condições de transição e lógica de quest não foram decompilados; não prometer reconstrução. delivery_catalog é metadata-only enquanto formato não validado.
- CSVs são auxiliares para filtros e revisão; JSON guarda valores brutos. Campos desconhecidos não têm semântica certificada.
## Contagens
'''+json.dumps(dict(counts),indent=2,ensure_ascii=False)+f'\n\nErros de interpretação: {len(errors)} (consulte unresolved.json).\n')
zp=root.parent/'Ranger1-Dados-Gameplay-Estudo-Privado.zip'
with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
 for f in sorted(root.glob('*')):
  if f.is_file():z.write(f,f.name)
with zipfile.ZipFile(zp) as z:assert z.testzip() is None
print(zp,zp.stat().st_size,flush=True)
