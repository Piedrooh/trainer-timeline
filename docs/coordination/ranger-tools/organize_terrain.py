#!/usr/bin/env python3
"""Organize user-supplied extracted terrain patches by source region; exact palette/placement metadata is retained."""
import csv,collections,json,hashlib,sys,re,random
from pathlib import Path
from PIL import Image,ImageDraw
import zipfile
root=Path(sys.argv[1]);source=Path(sys.argv[2])
# Region themes assigned from visual review of one representative map, not the semantics of every tile.
themes={
 'Florestas-e-campos': ['m001','m003','m007','m015','m017','m021'],
 'Rios-lagoas-e-litoral':['m002','m005','m011','m032','m041','m201'],
 'Vilarejos-e-estruturas':['m004','m008','m010','m014','m020','m030','m038','m039','m042','m043','m044'],
 'Cavernas-rocha-e-vulcao':['m006','m009','m016','m018','m019','m023','m024'],
 'Neve-e-gelo':['m022','m025','m026','m027','m028','m029'],
 'Deserto-e-ruinas':['m033','m034','m035','m036'],
 'Outros-e-teste':['imakuni']
}
region_to_theme={k:g for g,areas in themes.items() for k in areas}
rows=list(csv.DictReader((root/'patches-source.tsv').open(),delimiter='\t'))
theme_patches=collections.defaultdict(set);theme_maps=collections.defaultdict(set);patchmaps=collections.defaultdict(set)
for r in rows:
 area=r['map_id'].split('_')[0];theme=region_to_theme.get(area,'Outros-e-teste')
 theme_patches[theme].add(r['patch_id']);theme_maps[theme].add(r['map_id']);patchmaps[r['patch_id']].add(r['map_id'])
out=root/'por-tema';out.mkdir(exist_ok=True)
for theme,ids in theme_patches.items():
 d=out/theme;d.mkdir(exist_ok=True)
 with (d/'patches.tsv').open('w') as f:
  f.write('patch_id\tfile\tsource_maps\n')
  for pid in sorted(ids):f.write(f'{pid}\t../../patches/{pid}.png\t{",".join(sorted(patchmaps[pid]))}\n')
 # Deterministic set of starter examples; no claim these are exhaustive semantic matches.
 options=[]
 for pid in sorted(ids):
  p=root/'patches'/f'{pid}.png'
  with Image.open(p) as im:
   w,h=im.size
   if 16<=w<=192 and 16<=h<=192 and min(w,h)/max(w,h)>=0.25:
    cc=im.convert('RGBA').getcolors(w*h);n=len([1 for count,c in cc if c[3]>0])
    if n>=4: options.append((pid,n,w,h))
 rng=random.Random(2027);rng.shuffle(options)
 options=sorted(options[:400],key=lambda r:r[1],reverse=True)[:72]
 cols=8;cw=126;ch=110
 sheet=Image.new('RGB',(cw*cols,ch*((len(options)+cols-1)//cols)+40),(222,234,226));dr=ImageDraw.Draw(sheet)
 dr.text((8,8),theme.replace('-',' ')+' / exemplo dos mapas de origem',fill=(31,66,49))
 for i,(pid,n,w,h) in enumerate(options):
  with Image.open(root/'patches'/f'{pid}.png') as im:
   im=im.convert('RGBA');scale=min(3,112/max(im.size));im=im.resize((max(1,round(w*scale)),max(1,round(h*scale))),Image.Resampling.NEAREST)
   if im.height>75:im.thumbnail((112,75),Image.Resampling.NEAREST)
   x=i%cols*cw;y=40+i//cols*ch;sheet.paste(im,(x+(cw-im.width)//2,y+(76-im.height)//2),im)
   dr.text((x+3,y+81),pid,fill=(31,66,49))
 sheet.save(d/'exemplos.png')
 # map representative thumbs for regional context (not full maps)
 thumbs=[source/'thumbs'/f'{map_id}.png' for map_id in sorted(theme_maps[theme])]
 thumbs=[p for p in thumbs if p.exists()]
 per_area={}
 for p in thumbs:per_area.setdefault(p.stem.split('_')[0],p)
 thumb_sheet=Image.new('RGB',(150*min(6,max(1,len(per_area))),125*((len(per_area)+5)//6)),(222,234,226));dr=ImageDraw.Draw(thumb_sheet)
 for i,p in enumerate(per_area.values()):
  im=Image.open(p).convert('RGBA');im.thumbnail((144,100),Image.Resampling.NEAREST);x=i%6*150;y=i//6*125
  thumb_sheet.paste(im,(x+(150-im.width)//2,y+(100-im.height)//2),im);dr.text((x+5,y+104),p.stem,fill='black')
 thumb_sheet.save(d/'referencia-map.png')

atlas_dir=root/'atlases-16x16';atlas_dir.mkdir(exist_ok=True);files=sorted((root/'tiles16').glob('*.png'))
# IDs are zero-padded, but explicitly sort numerically to support >99999.
files=sorted(files,key=lambda p:int(p.stem.split('-')[1]))
cols=64;rows_per=64;cap=cols*rows_per
with (atlas_dir/'tile-index.tsv').open('w') as f:
 f.write('tile_id\tfile\tx\ty\twidth\theight\n')
 for start in range(0,len(files),cap):
  batch=files[start:start+cap];atlas=Image.new('RGBA',(cols*16,((len(batch)+cols-1)//cols)*16),(0,0,0,0));name=f'atlas-{start//cap+1:02d}.png'
  for i,p in enumerate(batch):
   im=Image.open(p).convert('RGBA');assert im.size==(16,16);x=i%cols*16;y=i//cols*16
   atlas.paste(im,(x,y));f.write(f'{p.stem}\t{name}\t{x}\t{y}\t16\t16\n')
  atlas.save(atlas_dir/name)
  with Image.open(atlas_dir/name) as saved:
   for i,p in enumerate(batch):
    x=i%cols*16;y=i//cols*16
    assert saved.crop((x,y,x+16,y+16)).convert('RGBA').tobytes()==Image.open(p).convert('RGBA').tobytes()
  print('verified',name,len(batch))
for p in files:p.unlink()
(root/'tiles16').rmdir()

coverage=list(csv.DictReader((root/'tileset-coverage.tsv').open(),delimiter='\t'))
st={'maps_with_patches':len({r['map_id'] for r in rows}),'texture_instances':len(coverage),'texture_instances_placed':sum(bool(r['placed_banks']) for r in coverage),'unique_patches':len(patchmaps),'unique_16px_tiles':len(files),'patch_source_links':len(rows),'theme_counts':{t:len(ids) for t,ids in theme_patches.items()}}
(root/'resumo.json').write_text(json.dumps(st,indent=2))
(root/'LEIA-ME.txt').write_text(f"""Almia — biblioteca de terreno, vegetação e estruturas (estudo privado)
{st['maps_with_patches']} mapas, {st['unique_patches']} recortes nativos sem duplicatas de pixels, {st['unique_16px_tiles']} tiles únicos de 16x16.
A paleta de cada recorte foi escolhida usando a referência real de sua colocação no mapa original, não recoloração arbitrária. Transparência preservada. As orientações de origem foram mantidas, e as flags de espelhamento originais estão no catálogo.
patches/ — imagens PNG individuais com todos os retângulos de colocação estática reconhecidos, prontas para edição.
atlases-16x16/ — imagens PNG de tiles 16x16 sem duplicatas; tile-index.tsv indica coordenadas de cada ID.
por-tema/ — índices de recortes e prévias agrupados pelo tema visual amplo da região de origem. A classificação é contextual, não uma etiqueta semântica precisa de cada objeto; um recorte pode pertencer a múltiplas regiões.
patches-source.tsv — recorte → mapa, camada, textura, tile inicial, largura/altura, paleta e flags.
tiles-source.tsv — tile → recorte e coordenadas.
tileset-coverage.tsv — instâncias de tilesets decodificadas, com indicação de bancos observados.
Foram reconhecidas colocações estáticas em {st['texture_instances_placed']} de {st['texture_instances']} instâncias de textura; animações e recursos não usados estaticamente não foram convertidos neste pacote. Não inclui jogo, código executável, script ou áudio.
""")
with (root/'sha256.tsv').open('w') as f:
 f.write('path\tbytes\tsha256\n')
 for p in sorted(root.rglob('*')):
  if p.is_file() and p.name!='sha256.tsv':f.write(f'{p.relative_to(root)}\t{p.stat().st_size}\t{hashlib.sha256(p.read_bytes()).hexdigest()}\n')
print(st)
zp=root.with_name(root.name+'-Estudo-Privado.zip')
with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file():z.write(p,root.name+'/'+str(p.relative_to(root)))
with zipfile.ZipFile(zp) as z:
 assert z.testzip() is None;assert not any(n.lower().endswith(('.nds','.fsb','.sdat','.wav','.mp3','.ogg','.exe','.jar')) for n in z.namelist())
 print('verified zip',zp,zp.stat().st_size,len(z.namelist()))
