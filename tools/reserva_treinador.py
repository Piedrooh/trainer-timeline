#!/usr/bin/env python3
"""Folhas dos treinadores jogáveis do PokeRanch a partir das sprites de Pokémon Ranger (ripadas por Ragey).
    python3 tools/reserva_treinador.py
Saída: img/reserva/treinador/<nome>.png, 8 linhas (direções na ordem do jogo: baixo, baixo-direita, direita,
cima-direita, cima, cima-esquerda, esquerda, baixo-esquerda) por 7 colunas de 24x32:
coluna 0 = parado, colunas 1..n = corrida (n por linha em CORRIDA_N)."""
import json, os
from PIL import Image, ImageOps
import numpy as np
R=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(R)
FW,FH=24,32
# por personagem: parado e corrida nas 5 direções desenhadas (as viradas para a direita são espelho)
TREINADORES={
 # 29/12 (Bruno: "fica meio na diagonal em todas"): cada direção parada estava com o quadro da direção vizinha.
 # Agora: de frente reto, 3/4 de frente, perfil, 3/4 de costas e de costas reto.
 'lunick':{'parado':{'b':159,'be':173,'e':182,'ce':190,'c':158},
           'corre':{'b':[202,203],'be':[204,205,206,207],'e':[214,215],'ce':[216,190],'c':[218,219]}},
 'solana':{'parado':{'b':114,'be':116,'e':92,'ce':103,'c':106},
           'corre':{'b':[115,116],'be':[117,118,119,120],'e':[121,122,123,124,125,126],'ce':[127,128,129],'c':[131,132]}},
}
# linha -> (direção desenhada, espelhar)
LINHAS=[('b',0),('be',1),('e',1),('ce',1),('c',0),('ce',0),('e',0),('be',0)]
def quadro(im,box):
    x,y,w,h=box;q=im.crop((x,y,x+w,y+h)).convert('RGBA');a=np.array(q)
    fundo=a[0,0,:3].copy();m=(a[:,:,0]==fundo[0])&(a[:,:,1]==fundo[1])&(a[:,:,2]==fundo[2])
    mag=(a[:,:,0]==255)&(a[:,:,1]==0)&(a[:,:,2]==255);a[m|mag,3]=0
    return Image.fromarray(a)
def centro_cabeca(q):
    a=np.array(q)[:14,:,3];xs=np.nonzero(a)[1]
    return xs.mean() if len(xs) else q.width/2
def poe(folha,q,col,lin,esp):
    if esp:q=ImageOps.mirror(q)
    cx=centro_cabeca(q);dx=int(round(FW/2-cx))
    folha.alpha_composite(q,(col*FW+dx,lin*FH+FH-q.height))
NS={}
for nome,t in TREINADORES.items():
    im=Image.open(os.path.join(R,'ranger',nome+'.gif')).convert('RGB');B=json.load(open(os.path.join(R,'ranger',nome+'.json')))
    folha=Image.new('RGBA',(FW*7,FH*8),(0,0,0,0))
    for lin,(dd,esp) in enumerate(LINHAS):
        cel=Image.new('RGBA',(FW,FH));poe(folha,quadro(im,B[t['parado'][dd]]),0,lin,esp)
        for k,i in enumerate(t['corre'][dd]):poe(folha,quadro(im,B[i]),k+1,lin,esp)
    folha.save(os.path.join(ROOT,'img','reserva','treinador',nome+'.png'),optimize=True)
    NS[nome]=[len(t['corre'][dd]) for dd,_ in LINHAS]
    print(nome,'ok',NS[nome])
# Piedro: o Lunick nas cores do Piedro (Champions). Só troca de cor, por faixa do quadro (cabeça, tronco, pernas).
H=lambda c:tuple(int(c[i:i+2],16) for i in (1,3,5))
def _m(d):return {H(k):H(v) for k,v in d.items()}
P_CAB=_m({'#004058':'#221d1a','#006888':'#3e3832'});P_PELE=_m({'#e0a888':'#e8b48e','#f0d0c0':'#fed2af'})
P_CABECA=_m({'#e82840':'#4a423b','#c03848':'#2e2824','#c0d8e0':'#c9cdd6'})
P_TRONCO=_m({'#e82840':'#c8aa86','#c03848':'#9c8064','#f8d000':'#d7de37','#c0a000':'#a8ad2a','#505858':'#2b2a28','#404830':'#3a3936','#b09058':'#b59679','#805820':'#7d6448','#c0d8e0':'#c9cdd6'})
P_PERNAS=_m({'#b09058':'#c8aa86','#805820':'#7d6448','#505858':'#9c8064','#404830':'#2b2a28','#e82840':'#d7de37','#c03848':'#a8ad2a','#f8d000':'#d7de37','#c0a000':'#a8ad2a'})
def piedro(folha):
    out=folha.copy();px=out.load()
    for y in range(out.height):
        fy=y%FH
        for x in range(out.width):
            r,g,b,a=px[x,y]
            if not a:continue
            c=(r,g,b)
            n=P_CAB.get(c) or P_PELE.get(c) or (P_CABECA if fy<11 else P_TRONCO if fy<21 else P_PERNAS).get(c,c)
            px[x,y]=n+(a,)
    return out
piedro(Image.open(os.path.join(ROOT,'img','reserva','treinador','lunick.png')).convert('RGBA')).save(os.path.join(ROOT,'img','reserva','treinador','piedro.png'),optimize=True)
NS['piedro']=NS['lunick'];print('piedro ok')
json.dump(NS,open(os.path.join(R,'reserva_treinador.json'),'w'))
