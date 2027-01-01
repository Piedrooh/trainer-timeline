# instrumenta só a cópia do teste: por que a evolução espera
import glob,sys,os
d=sys.argv[1]
for f in glob.glob(d+'/tt.*.ranch.js'):
    s=open(f).read();a="pos:W[0]&&W[0].el.style.transform"
    if s.count(a)!=1: continue
    open(f,'w').write(s.replace(a,"luta:!!(W[0]&&W[0].luta),tr:!!(W[0]&&W[0].treinando),"+a))
f=d+'/tests/open-world/evoluir-browser.cjs';s=open(f).read();a="await p.evaluate(i=>ranchoV3Teste.ocupa(i,0),id);await X.fim(id,57);"
assert s.count(a)==1
s=s.replace(a,"""await p.evaluate(i=>{ranchoV3Teste.ocupa(i,0);window.R=[];const t0=performance.now();setInterval(()=>{const m=ranchoV3Teste.morador(i)||{},c=ranchoV3Teste.cena(),k=c?'cena':m.luta?'luta real':m.tr?'treino real':'livre',u=R[R.length-1];if(!u||u[1]!==k)R.push([((performance.now()-t0)/1000).toFixed(0),k]);},250);},id);try{await X.fim(id,57);}finally{console.log('ESPERA '+JSON.stringify(await p.evaluate(()=>R)));}""")
open(f,'w').write(s)
