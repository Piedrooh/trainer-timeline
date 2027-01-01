from ranger_visual import *
import math,re
import argparse
ap=argparse.ArgumentParser();ap.add_argument('visual_root',type=Path);args=ap.parse_args();root=args.visual_root
sup=root.parent/'Ranger1-Suplemento'
dest=root.parent/'Ranger1-Terreno';dest.mkdir(exist_ok=True)
palette_index=[];tiles_all={};patch_all={};manifest=[]
def save_sheet(arr,sz,where,pal=None,alpha=False):
 cols=min(32,max(1,len(arr)));w=cols*sz;h=((len(arr)+cols-1)//cols)*sz
 shape=(h,w) if pal is not None else (h,w,3)
 c=np.zeros(shape,dtype=np.uint8)
 for i,im in enumerate(arr):c[(i//cols)*sz:(i//cols+1)*sz,(i%cols)*sz:(i%cols+1)*sz]=im
 where.parent.mkdir(parents=True,exist_ok=True)
 if pal is not None:
  im=Image.fromarray(c,mode='P');im.putpalette(pal.flatten().tolist())
  im.save(where,**({'transparency':0} if alpha else {}))
 else:Image.fromarray(c).save(where)
 return cols
def intern(d,x):
 key=hashlib.sha256(x.tobytes()).hexdigest()
 if key not in d:d[key]=(len(d),x.copy())
 return d[key][0]
def patch_unique(img):
 a=np.asarray(img.convert('RGB'));h,w=a.shape[:2];h-=h%16;w-=w%16
 if not h or not w:return np.zeros((0,16,16,3),dtype=np.uint8),[]
 p=a[:h,:w].reshape(h//16,16,w//16,16,3).transpose(0,2,1,3,4).reshape(-1,16,16,3)
 flat=p.reshape(-1,16*16*3);_,idx,inv=np.unique(flat,axis=0,return_index=True,return_inverse=True)
 return p[idx], inv.reshape(h//16,w//16)
for file in sorted((root/'originais'/'map').glob('*')):
 try:
  d=decomp(file.read_bytes()) if file.suffix=='.cat' else file.read_bytes();ptr=parse(d)
  if not all(k in ptr for k in ['map_cgx','map_pal','map_scr']):continue
  cg,pal,scr=[ptr[k]+32 for k in ['map_cgx','map_pal','map_scr']]
  colors=rgb565(d[pal:scr]);raw=d[cg:pal]
  if len(raw)%64 or len(colors)!=256:continue
  bank=np.frombuffer(raw,dtype='uint8').reshape(-1,8,8)
  rgb=colors[bank]
  ids=[intern(tiles_all,x) for x in rgb]
  name=file.stem
  save_sheet(bank,8,dest/'tiles-originais-indexados'/f'{name}.png',colors)
  save_sheet(bank,8,dest/'tiles-alpha-indice0-opcional'/f'{name}.png',colors,True)
  rec=dict(source=str(file.name),tile8_count=len(bank),tile8_columns=min(32,len(bank)),tile8_global_ids=ids,palette_original_bgr555=list(map(int,np.frombuffer(d[pal:scr],dtype='<u2'))))
  png=root/'mapas'/'map'/f'{name}.png'
  if not png.exists():png=sup/'mapas'/'map'/f'{name}.png'
  if png.exists():
   with Image.open(png) as im:
    patches,inv=patch_unique(im)
   if len(patches):
    save_sheet(patches,16,dest/'patches-originais-16px'/f'{name}.png')
    ids16=[intern(patch_all,x) for x in patches]
    rec.update(patch16_count=len(patches),patch16_columns=min(32,len(patches)),patch16_global_ids=ids16)
    rec.update(patch16_grid=inv.tolist())
  manifest.append(rec)
 except Exception as e:
  print(file.name,type(e).__name__,str(e),flush=True)
def export_global(d,folder,sz):
 a=[v[1] for v in d.values()]
 for start in range(0,len(a),4096):
  save_sheet(a[start:start+4096],sz,dest/folder/f'{start:07d}-{min(start+4096,len(a))-1:07d}.png')
export_global(tiles_all,'tiles8-deduplicados',8)
export_global(patch_all,'patches16-deduplicados',16)
summary={'map_tilebanks':len(manifest),'tile_slots_originais':sum(x['tile8_count'] for x in manifest),'tile8_global_unique':len(tiles_all),'map_patchbanks':sum('patch16_count' in x for x in manifest),'patches16_global_unique':len(patch_all),'patches16_locais':sum(x.get('patch16_count',0) for x in manifest)}
(dest/'catalogo-terreno.json').write_text(json.dumps({'summary':summary,'maps':manifest},separators=(',',':')))
(dest/'LEIA-ME.txt').write_text('''Banco de terreno extraído exclusivamente da cópia pessoal fornecida de Pokémon Ranger. Não redistribuir.
tiles-originais-indexados: tiles nativos de 8×8, 32 colunas, PNG indexado com os mesmos índices e paleta de cor de cada mapa. ID de tile = linha*32+coluna. A última linha pode conter preenchimento; total real no catálogo.
tiles-alpha-indice0-opcional: mesmo material, com transparência aplicada somente ao índice 0 para edição. É uma interpretação para edição; alguns fundos usam índice 0 como cor opaca. Não confundir com alpha original confirmado.
patches-originais-16px: amostras nativas de terreno recortadas exatamente a cada 16×16 a partir dos mapas estáticos, sem redimensionamento, deduplicadas dentro de cada mapa. Contêm combinações reais (inclusive arquitetura e áreas vazias); não são classificação manual de grama/rocha.
tiles8-deduplicados / patches16-deduplicados: bancos globais de pixels RGB únicos, 32 colunas, ID a partir do número no nome do arquivo. As listas no catálogo mapeiam IDs locais em globais; patch16_grid reconstrói o mapa no grid de 16px, sem as bordas de tamanho irregular.
O catálogo preserva os valores originais BGR555 das paletas. Sem música, ROM completa, scripts executáveis ou binários de jogo.
'''+json.dumps(summary,indent=2))
print(summary,flush=True)
zp=dest.parent/'Ranger1-Terreno-Tiles-Patches-Estudo-Privado.zip'
with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for f in sorted(dest.rglob('*')):
  if f.is_file():z.write(f,f.relative_to(dest))
with zipfile.ZipFile(zp) as z:assert z.testzip() is None
print(zp,zp.stat().st_size,flush=True)
