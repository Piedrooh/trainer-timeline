#!/usr/bin/env python3
"""Pokémon do PokeRanch que vêm das sprites de Pokémon Ranger (ripadas por Ragey), no mesmo formato das do PMD.
    python3 tools/reserva_ranger.py
Saída: img/reserva/a/<nome>-<anim>.png e tools/reserva_ranger.json (lido por paginas.page_reserva).
As sprites do jogo olham para a esquerda; as direções para a direita são espelho."""
import json, os
from PIL import Image, ImageOps
import numpy as np
R=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(R)
# linhas do andar na ordem do jogo (baixo, baixo-direita, direita, cima-direita, cima, cima-esquerda, esquerda, baixo-esquerda):
# qual grupo de quadros usar e se espelha
MONS={
 # Sharpedo nadando: só a barbatana e o dorso aparecem fora d'água; mergulha e volta; salta com a boca aberta
 'sharpedo':{'fonte':'sharpedo','cel':(48,48),'olho':1,
   # frente (barriga para a câmera), três quartos, lado, três quartos de costas, costas
   'grupos':{'frente':[90,91,92],'diag':[74,75,76],'lado':[87,88,73],'diag_c':[80,81,82],'costas':[84,85,86],
             'parado':[74,75],'mergulho':[55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70],'morde':[99,100,101]},
   'walk':{'g':['frente','diag','lado','diag_c','costas','diag_c','lado','diag'],'du':9},'idle':{'g':'parado','du':14},
   'extras':{'pose':('mergulho',5),'attack':('morde',8)}},
 # Tauros galopando; empina e bate as patas
 'tauros':{'fonte':'tauros','cel':(48,48),
   'grupos':{'galope':[34,35,36,37],'costas':[20,21],'parado':[7],'empina':[3,4,5,6]},
   'walk':{'g':['galope','galope','galope','costas','costas','costas','galope','galope'],'du':6},'idle':{'g':'parado','du':60},
   'extras':{'attack':('empina',7)}},
}
ESPELHO=[1,1,1,1,0,0,0,0]   # d0..d3 olham para a direita (espelho), d4..d7 para a esquerda
def quadro(im,box):
    x,y,w,h=box;a=np.array(im.crop((x,y,x+w,y+h)).convert('RGBA'))
    fundo=a[0,0,:3].copy()
    m=(a[:,:,0]==fundo[0])&(a[:,:,1]==fundo[1])&(a[:,:,2]==fundo[2])
    mag=(a[:,:,0]==255)&(a[:,:,1]==0)&(a[:,:,2]==255)
    # fundo da caixa = cor mais comum na borda (o canto pode ser magenta)
    borda=np.concatenate([a[0],a[-1],a[:,0],a[:,-1]])[:,:3];borda=borda[~((borda[:,0]==255)&(borda[:,1]==0)&(borda[:,2]==255))]
    if len(borda):
        cs,ns=np.unique(borda,axis=0,return_counts=True);f2=cs[ns.argmax()]
        m|=(a[:,:,0]==f2[0])&(a[:,:,1]==f2[1])&(a[:,:,2]==f2[2])
    a[m|mag,3]=0
    return Image.fromarray(a)
def cola(cel,q,esp):
    if esp:q=ImageOps.mirror(q)
    bb=q.getbbox();q=q.crop(bb);W,H=cel.size
    cel.alpha_composite(q,(int(round(W/2-q.width/2)),H-q.height))
def tira(qs,fw,fh,linhas):
    """linhas = lista de (quadros, espelho); todas com o mesmo número de colunas"""
    n=len(linhas[0][0]);out=Image.new('RGBA',(fw*n,fh*len(linhas)))
    for li,(fr,esp) in enumerate(linhas):
        for ci,q in enumerate(fr):
            c=Image.new('RGBA',(fw,fh));cola(c,q,esp);out.alpha_composite(c,(ci*fw,li*fh))
    return out,n
def pe(img,fh):
    a=np.array(img)[...,3]>0;r=[]
    for y in range(a.shape[0]//fh):
        ys=np.where(a[y*fh:(y+1)*fh].any(1))[0];r.append(int(fh-ys[-1]-1) if len(ys) else 0)
    return r
saida={}
for nome,M in MONS.items():
    im=Image.open(os.path.join(R,'ranger',M['fonte']+'.gif')).convert('RGB');B=json.load(open(os.path.join(R,'ranger',M['fonte']+'.json')))
    G={k:[quadro(im,B[i]) for i in v] for k,v in M['grupos'].items()}
    if M.get('olho'):   # nem todo quadro do jogo olha para o mesmo lado: deixa todos olhando para a esquerda pelo olho vermelho
        def esq(q):
            a=np.array(q).astype(int);m=(a[...,3]>0)&(a[...,0]>170)&(a[...,1]<90)&(a[...,2]<90);xs=np.nonzero(m)[1]
            bb=q.getbbox();return q if not len(xs) or xs.mean()<(bb[0]+bb[2])/2 else ImageOps.mirror(q)
        G={k:[esq(q) for q in v] for k,v in G.items()}
    fw,fh=M['cel'];E={}
    def salva(anim,linhas,du):
        img,n=tira(G,fw,fh,linhas);p=f'img/reserva/a/{nome}-{anim}.png';img.save(os.path.join(ROOT,p),optimize=True)
        return [p,fw,fh,n,[du]*n,pe(img,fh)]
    # o andar precisa de todas as linhas com o mesmo número de quadros: repete o grupo curto
    gs=M['walk']['g'];n=max(len(G[g]) for g in gs)
    linhas=[([G[g][i%len(G[g])] for i in range(n)],ESPELHO[d]) for d,g in enumerate(gs)]
    E['walk']=salva('walk',linhas,M['walk']['du'])
    g=M['idle']['g'];E['idle']=salva('idle',[(G[g],1),(G[g],0)],M['idle']['du'])
    for anim,(g,du) in M['extras'].items():E[anim]=salva(anim,[(G[g],1),(G[g],0)],du)
    saida[nome]=E;print(nome,{k:(v[3]) for k,v in E.items()})
json.dump(saida,open(os.path.join(R,'reserva_ranger.json'),'w'),indent=1)
