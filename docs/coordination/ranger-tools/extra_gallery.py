#!/usr/bin/env python3
"""Create an offline searchable gallery of decoded local Nitro texture previews."""
import argparse,html,json,pathlib,csv
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('root',type=pathlib.Path);a=p.parse_args();root=a.root
rows=json.loads((root/'preview-catalog.json').read_text())['previews'];(root/'thumbs').mkdir(exist_ok=True)
def e(s):return html.escape(str(s),quote=True)
cards=[]
for r in rows:
 stem=r['id'];thumb=root/'thumbs'/(stem+'.png')
 with Image.open(root/r['path']) as im:
  im.thumbnail((220,170),Image.Resampling.NEAREST);im.save(thumb)
 cards.append(f'<article data-id="{e(stem)}" data-format="{r["pixelFormat"]}"><a href="{e(r["path"])}"><img loading="lazy" src="thumbs/{e(stem)}.png"></a><p><b>{e(stem)}</b> · {r["width"]}×{r["height"]}</p><small>{e(r["layout"])} · modo {r["pixelFormat"]}</small><p><a href="ncgr/{e(stem)}.ncgr">NCGR original</a>'+ (f' · <a href="{e(r["palette"])}">Paleta associada</a>' if r.get('palette') else '')+'</p></article>')
style='body{margin:0;background:#f2f7f0;color:#26473c;font:16px system-ui}header{position:sticky;top:0;background:#e2f1e3;padding:20px;box-shadow:0 2px 7px #1233;z-index:2}h1{margin:0 0 5px;font-size:25px}input,select{padding:10px;border:1px solid #9aba9e;border-radius:8px;font:inherit}main{padding:18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:14px}article{background:white;border:1px solid #d0dfd1;border-radius:12px;padding:12px;box-shadow:0 2px 2px #243f3822}article[hidden]{display:none}img{width:100%;height:150px;object-fit:contain;image-rendering:pixelated;background:#e8f0e7;border-radius:6px}p{margin:7px 0}small{color:#698070}a{color:#276e60}'
page='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guardian Signs — recursos visuais</title><style>'+style+'</style><header><h1>Guardian Signs · texturas e tiles</h1><p>'+str(len(rows))+' prévias de texturas originais · paletas adjacentes, banco zero · não são sprites animados recompostos</p><input id="search" placeholder="Buscar ID"><select id="mode"><option value="">Todos os formatos</option>'+''.join(f'<option value="{k}">Formato {k}</option>' for k in sorted({r["pixelFormat"] for r in rows}))+'</select> <span id="count"></span></header><main>'+''.join(cards)+'</main><script>const els=[...document.querySelectorAll("article")],q=document.getElementById("search"),b=document.getElementById("mode"),c=document.getElementById("count");function update(){let n=0;for(const a of els){a.hidden=!a.dataset.id.includes(q.value.toLowerCase().trim())||(b.value&&a.dataset.format!==b.value);if(!a.hidden)n++;}c.textContent=n+" resultados"}q.oninput=update;b.onchange=update;update();</script></html>'
(root/'index.html').write_text(page)
rs=json.loads((root/'catalog.json').read_text())['resources']
with (root/'catalog.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(rs[0]));w.writeheader();w.writerows(rs)
print('gallery',len(rows),'tiles')
