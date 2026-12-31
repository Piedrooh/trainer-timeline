#!/usr/bin/env python3
"""Ataques com objetivo e eventos aleatórios do rancho (conceito aprovado pelo Bruno em 31/12: 24 ataques, 10 eventos, um ataque por Pokémon).
Só efeitos prontos, nada desenhado: Pokémon Mystery Dungeon, Explorers of Sky (effect.bin), e peças que já são do rancho (fogueira do Vulcão, flores do Posto).
Gera img/reserva/fx/at-<efeito>-<hash>.webp (cada um só baixa quando é usado) e ataques.json:
  g: nomes dos ataques; fx: {efeito: [folha, largura, altura, colunas, centro x, centro y, [[quadro, duração em 1/60 s], ...]]};
  id: {morador: [ataque, marcas]} (forma certa: Alola, Hisui, Galar...); dex: [[ataque, marcas] por número da Pokédex].
  ataque -1 = copia o do amigo mais perto (Ditto, Smeargle, Unown, Wobbuffet, Wynaut). marcas: 1 barulhento (aprende Uproar), 2 aprende Lucky Chant, 4 lobo ou cão.
  Quem não aprende nenhum dos 24 usa o da evolução. Listas de golpes: PokeAPI (CSV), em tools/fx_src/ataques-especies.json.
A cena de cada um está em AT_CENA e EV_CENA (tools/tt.js). Uso, na raiz do repo: python3 tools/ataques.py CAMINHO/effect.bin"""
import glob, hashlib, io, json, os, re, sys
from PIL import Image
import struct,numpy as np
U=struct.unpack_from
B=open(sys.argv[1],'rb').read()
_n=U('<I',B,4)[0]; FS=[U('<II',B,8+8*i) for i in range(_n)]
SH={(3,0):(8,8),(3,1):(16,16),(3,2):(32,32),(3,3):(64,64),(0,0):(8,8),(0,1):(16,16),(0,2):(32,32),(0,3):(64,64),(1,0):(16,8),(1,1):(32,8),(1,2):(32,16),(1,3):(64,32),(2,0):(8,16),(2,1):(8,32),(2,2):(16,32),(2,3):(32,64)}
class Wan:
    def __init__(s,i):
        o,l=FS[i]; f=s.f=B[o:o+l]; p=U('<I',f,4)[0]
        s.ai,s.ii,s.t,s.u=U('<IIHH',f,p)
        s.imt,s.pal,s.u13,s.bpp8,s.u11,s.nim=U('<IIHHHH',f,s.ii)
        pp,s.pu,s.nc,s.pu4,s.pu5=U('<IHHII',f,s.pal); s.pp=pp
        s.P=np.frombuffer(f[pp:s.pal-(s.pal-pp)%4],np.uint8).reshape(-1,4)
        s.mf,s.po,s.gt,s.ng=U('<IIIH',f,s.ai)
        s.imgs=[]
        for k in range(s.nim):
            q=U('<I',f,s.imt+4*k)[0]; d=b''
            while 1:
                a,n,w,z=U('<IHHI',f,q); q+=12
                if a==0 and n==0: break
                d+= bytes(n) if a==0 else f[a:a+n]
            s.imgs.append(d)
        # grupos
        s.g=[]
        for k in range(s.ng):
            a,n,w=U('<IHH',f,s.gt+8*k); s.g.append([U('<I',f,a+4*j)[0] for j in range(n)] if a else [])
    def seq(s,p):
        r=[]
        while 1:
            d,fl,m,x,y,sx,sy=U('<BBHhhhh',s.f,p); p+=12
            if d==0: return r
            r.append((d,m,x,y))
    def meta(s,m):
        q=U('<I',s.f,s.mf+4*m)[0]; r=[]
        while 1:
            i,u,a0,a1,a2=U('<hHHHH',s.f,q); q+=10
            r.append((i,u,a0,a1,a2))
            if a1&0x800: return r
_o,_l=FS[292]; _f=B[_o:_o+_l]; PB=np.frombuffer(_f[0x5f80:0x5f80+1024],np.uint8).reshape(16,16,4)
def quadro(w,m,data=None,P=None,off=16):
    """RGBA 512x512, centro 256,256"""
    data=data if data is not None else b''.join(x.ljust(-(-len(x)//128)*128,b'\0') for x in w.imgs); 
    C=np.zeros((512,512,4),np.uint8)
    for i,u,a0,a1,a2 in reversed(w.meta(m)):
        W,H=SH[(a0>>14)&3,(a1>>14)&3]; y=(a0&0x3ff)-512; x=(a1&0x1ff)-256
        if y<-256: y+=512
        t=(a2&0x3ff)*128; d=np.frombuffer(data[t:t+W*H].ljust(W*H,b'\0'),np.uint8)
        T=d.reshape(H//8,W//8,8,8).swapaxes(1,2).reshape(H,W)
        if a1&0x1000: T=T[:,::-1]
        if a1&0x2000: T=T[::-1]
        Y,X=y+256,x+256
        y0,x0=max(Y,0),max(X,0); T=T[y0-Y:512-Y,x0-X:512-X]
        c=np.zeros(T.shape+(4,),np.uint8); v=T>0; n=(a2>>12) if P is None else P; Q=w.P[(n-13)*16:(n-12)*16] if n>=13 and len(w.P)>=48 else PB[n]; c[...,:3]=Q[T&15][...,:3]; c[...,3]=v*255
        R=C[y0:y0+T.shape[0],x0:x0+T.shape[1]]; R[v]=c[v]
    return C

# efeito: (pasta, animação, meia caixa máxima, quadros escolhidos ou None)
FX = {
 'bolha-verde': (67,0,64,None), 'sol': (32,0,130,None), 'poeira': (235,1,40,None), 'vento': (242,0,40,None), 'rajada': (244,0,64,None), 'agua': (73,0,62,None),
 'jato': (34,1,60,None), 'brasa-voa': (34,0,40,None), 'respingo': (102,4,40,None), 'clarao': (31,0,40,None), 'alma': (29,0,40,None), 'segue': (63,0,40,None),
 'brasa': (53,0,20,None), 'fogo-bate': (53,3,40,None), 'estrela': (107,0,20,[0]), 'anel': (20,0,40,None), 'coluna': (111,0,130,None), 'cava': (2,0,60,None),
 'forca': (20,5,50,None), 'forca-bate': (20,4,40,None), 'musculo': (8,2,40,None), 'espada': (130,0,110,None), 'canto': (7,1,60,None), 'nota': (7,2,30,None),
 'zz': (78,0,50,[0]), 'sino': (7,0,60,None), 'brilho': (77,0,60,None), 'algodao': (133,0,40,None), 'carga': (42,2,60,None), 'ima': (216,0,46,None),
 'bolha': (102,3,30,None), 'bolhao': (87,0,50,[6]), 'grito': (91,0,70,None), 'petala': (33,3,80,None), 'semente': (235,0,20,None), 'broto': (137,1,30,None),
 'flor-luz': (190,16,50,None), 'giro': (135,0,70,None), 'pena': (232,0,60,None), 'sorte': (193,0,40,None), 'uivo': (121,0,50,None), 'aneis': (89,0,40,None), 'neve': (129,3,20,[6])}
O = 'img/reserva/fx/'
# ícone de cada ataque na plaquinha, na ordem de g: (pasta, animação, quadro)
ICO = {'protect': (67,0,0), 'sunny-day': (105,0,0), 'follow-me': (63,0,8), 'helping-hand': (25,0,6), 'flash': (31,0,4), 'wish': (77,0,2), 'water-sport': (102,3,2), 'ember': (53,3,3), 'rain-dance': 'chuva', 'sing': (7,1,3),
 'heal-bell': (7,0,0), 'defog': (242,0,3), 'charge': (42,2,4), 'magnet-rise': (216,0,12), 'will-o-wisp': (29,0,1), 'dig': (2,0,2), 'swords-dance': (130,0,12), 'teleport': (20,0,1), 'blizzard': (129,3,0), 'swift': (107,0,0), 'eruption': (34,0,0),
 'bulk-up': (8,2,3), 'cotton-spore': (133,0,18), 'tailwind': (135,0,15)}
def E(p, a):
    w = Wan(p); o = []
    for d, m, x, y in w.seq(w.g[0][a]):
        im = Image.fromarray(quadro(w, m))
        if x or y: z = Image.new('RGBA', (512, 512)); z.paste(im, (x, y)); im = z
        o.append((d, im))
    return o
def maior(q):
    """o pedaço maior de um quadro (um tufo de algodão)"""
    import numpy as np
    A = np.array(q)[..., 3] > 0; h, w = A.shape; V = np.zeros_like(A); best = []
    for y, x in zip(*np.nonzero(A)):
        if V[y, x]: continue
        d = [(y, x)]; V[y, x] = 1; o = []
        while d:
            a, b = d.pop(); o.append((a, b))
            for yy, xx in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                if 0 <= yy < h and 0 <= xx < w and A[yy, xx] and not V[yy, xx]: V[yy, xx] = 1; d.append((yy, xx))
        if len(o) > len(best): best = o
    ys = [p[0] for p in best]; xs = [p[1] for p in best]; return q.crop((min(xs), min(ys), max(xs)+1, max(ys)+1))
def grava(nome, im):
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, method=6); b = b.getvalue(); f = f'at-{nome}-{hashlib.md5(b).hexdigest()[:8]}.webp'; open(O + f, 'wb').write(b); return f, len(b)
def tira(nome, qs, cx, cy, larg, alt):
    """qs: [(duração, imagem larg x alt)]. Quadros iguais entram uma vez só."""
    un = []; k = {}; seq = []
    for d, q in qs:
        h = q.tobytes(); v = bool(q.getbbox())
        i = -1 if not v else k.get(h)
        if i is None: i = k[h] = len(un); un.append(q)
        if seq and seq[-1][0] == i: seq[-1][1] += d
        else: seq.append([i, d])
    col = min(len(un), max(1, 1024 // larg)); lin = -(-len(un) // col); S = Image.new('RGBA', (col * larg, lin * alt))
    for i, q in enumerate(un): S.paste(q, ((i % col) * larg, (i // col) * alt))
    f, n = grava(nome, S); return [f, larg, alt, col, cx, cy, seq], n
def peca(R, cena, nome):
    """peça de um mapa: [quadros]"""
    C = R['cenas'][cena]; a, u, v = C['sp'][nome]; w, h, n, ms = (R['tam'][nome] + [1, 0])[:4]; im = Image.open('img/reserva/cena/' + C['fl'][a][0]).convert('RGBA')
    return [((ms or 60) * 60 / 1000, im.crop((u + w * i, v, u + w * i + w, v + h))) for i in range(n or 1)], w, h
def main():
    for f in glob.glob(O + 'at-*.webp'): os.remove(f)
    fx = {}; tot = 0
    for nome, (p, a, m, esc) in FX.items():
        l = E(p, a); l = [l[i] for i in esc] if esc else l; l = [(d, q.crop((256 - m, 256 - m, 256 + m, 256 + m))) for d, q in l]; bs = [q.getbbox() for _, q in l if q.getbbox()]
        b = (min(x[0] for x in bs), min(x[1] for x in bs), max(x[2] for x in bs), max(x[3] for x in bs))
        fx[nome], n = tira(nome, [(d, q.crop(b)) for d, q in l], m - b[0], m - b[1], b[2] - b[0], b[3] - b[1]); tot += n
    t = maior(E(133, 0)[8][1]); fx['tufo'], n = tira('tufo', [(1, t)], t.width // 2, t.height, *t.size); tot += n
    R = json.loads(re.search(r'id="reserva-dados"[^>]*>(.*?)</script>', open('rancho.html', encoding='utf-8').read(), re.S)[1])
    for nome, cena, o in (('fogueira', 'vulcao', 'fogo'), ('flor-1', 'centro', 'p8'), ('flor-2', 'centro', 'p9'), ('flor-3', 'centro', 'p11')):
        q, w, h = peca(R, cena, o); fx[nome], n = tira(nome, [(round(d), i) for d, i in q], w // 2, h, w, h); tot += n
    S = json.load(open('tools/fx_src/ataques-especies.json'))
    I = Image.new('RGBA', (20 * len(S['g']), 20))
    for i, g in enumerate(S['g']):
        c = ICO[g]; q = Image.open(O + 'baloes.png').convert('RGBA').crop((0, 112, 16, 128)) if c == 'chuva' else E(c[0], c[1])[c[2]][1]
        q = q.crop(q.getbbox()); k = 2 if max(q.size) <= 9 else min(1, 18 / max(q.size)); q = q.resize((max(1, round(q.width * k)), max(1, round(q.height * k))), Image.LANCZOS if k < 1 else Image.NEAREST); I.paste(q, (i * 20 + (20 - q.width) // 2, (20 - q.height) // 2))
    ico, n = grava('icones', I); tot += n
    json.dump({'ico': ico, 'g': S['g'], 'fx': fx, 'id': S['id'], 'dex': S['dex']}, open('ataques.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(fx), 'efeitos,', tot // 1024, 'KB; ataques.json', os.path.getsize('ataques.json') // 1024, 'KB')
main()
