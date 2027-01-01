#!/usr/bin/env python3
"""Build an offline gallery from PNGs and collision CSVs produced locally."""
import argparse,csv,html,json,shutil,pathlib
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('previews',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args()
root=a.output; root.mkdir(parents=True,exist_ok=True)
for n in ('maps','collision','thumbs'): (root/n).mkdir(exist_ok=True)
records=[]
for src in sorted(a.previews.glob('*.png')):
    stem=src.stem
    im=Image.open(src).convert('RGBA');w,h=im.size
    shutil.copyfile(src,root/'maps'/src.name)
    thumb=im.copy();thumb.thumbnail((360,260),Image.Resampling.NEAREST);thumb.save(root/'thumbs'/src.name)
    col=a.previews/(stem+'-collision.csv')
    rec={'id':stem,'width':w,'height':h,'collision':False,'gridWidth':None,'gridHeight':None}
    if col.exists():
        rows=list(csv.reader(col.open()))
        gw,gh=len(rows[0]),len(rows)
        assert all(len(row)==gw for row in rows) and w==gw*16 and h==gh*16,(stem,w,h,gw,gh)
        shutil.copyfile(col,root/'collision'/col.name)
        rec.update(collision=True,gridWidth=gw,gridHeight=gh)
    records.append(rec)
(root/'catalog.json').write_text(json.dumps(records,indent=2))
with (root/'catalog.csv').open('w',newline='') as f:
    tw=csv.DictWriter(f,fieldnames=list(records[0]));tw.writeheader();tw.writerows(records)
def e(t): return html.escape(str(t),quote=True)
def card(r):
    id=e(r['id'])
    c=f'<a href="collision/{id}-collision.csv">Colisão CSV</a>' if r['collision'] else '<span>Sem camada de colisão</span>'
    return f'<article data-id="{id}"><a href="maps/{id}.png"><img loading="lazy" src="thumbs/{id}.png" alt="Mapa {id}"></a><p><strong>{id}</strong> <small>{r["width"]} × {r["height"]} px</small></p><div>{c} · <a href="maps/{id}.png">PNG integral</a></div></article>'
style="body{margin:0;background:#f2f7f0;color:#26473c;font:16px system-ui}header{position:sticky;top:0;background:#e2f1e3;padding:20px;box-shadow:0 2px 7px #1233;z-index:2}h1{margin:0 0 5px;font-size:25px}input{padding:10px;border:1px solid #9aba9e;border-radius:8px;font:inherit;width:min(360px,90%)}main{padding:18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:14px}article{background:white;border:1px solid #d0dfd1;border-radius:12px;padding:12px;box-shadow:0 2px 2px #243f3822}article[hidden]{display:none}img{width:100%;height:175px;object-fit:contain;image-rendering:pixelated;background:#e8f0e7;border-radius:6px}p{margin:7px 0}small{color:#698070}a{color:#276e60}button{font:inherit;padding:9px;border:1px solid #9aba9e;border-radius:8px;background:#fff;color:#26473c}"
body="".join(map(card,records))
page='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almia — mapas da cópia pessoal</title><style>'+style+'</style><header><h1>Almia · biblioteca de mapas</h1><p>'+str(len(records))+' mapas e variantes · '+str(sum(r['collision'] for r in records))+' com colisão original · visualização da cópia pessoal do mantenedor</p><input id="search" placeholder="Buscar ID de mapa"><button id="only">Apenas com colisão: não</button> <span id="count"></span></header><main>'+body+'</main><script>let only=false;const els=[...document.querySelectorAll("article")],q=document.getElementById("search"),b=document.getElementById("only"),c=document.getElementById("count");function update(){let n=0;for(const a of els){a.hidden=!a.dataset.id.includes(q.value.toLowerCase().trim())||(only&&a.textContent.includes("Sem camada de colisão"));if(!a.hidden)n++;}c.textContent=n+" resultados"}q.oninput=update;b.onclick=()=>{only=!only;b.textContent="Apenas com colisão: "+(only?"sim":"não");update()};update();</script></html>'
(root/'index.html').write_text(page)
print(len(records),'maps',sum(r['collision'] for r in records),'with collision')
