# lê as folhas de masmorra (SilverDeoxys563): legenda de 47 encaixes -> peças de 24x24
import glob,os,random
import numpy as np
from PIL import Image
import os; B=os.path.join(os.environ['FOLHAS'],'')
F={os.path.basename(f)[:-4]:f for f in sorted(glob.glob(B+'*/Dungeon Tiles/*.png'))}
# ordem das colunas: W parede, a/b variações, G chão, g/h variações, u sem uso, A água, S brilho da água
E7='W a b G g h A'; E8='W a b G g h u A'
ORD={}
for n in ('4th Station Pass','7th Station Pass','Deep Limestone Cavern','Limestone Cavern','Joyous Tower','Mt. Freeze'): ORD[n]=E7
for n in ('Barren Valley','Dark Ice Mountain Peak','Dark Ice Mountain','Dark Wasteland','Icicle Forest','Murky Forest','Spacial Cliffs','Temporal Spire (In the Future of Darkness)','Temporal Tower (In the Future of Darkness)','Vast Ice Mountain Peak','Vast Ice Mountain','Mt. Faraway 30F - 39F'): ORD[n]=E8
ORD['Deep Boulder Quarry']='W a b G g u A S'
ORD['Buried Relic B1F - B20F']='W a b G g h A'
for n in ('Buried Relic B21F - B50F','Buried Relic B51F - B99F','Desert Region','Purity Forest 80F-99F','Silent Chasm','Solar Cave B01F - B06F','Southern Cavern B01F - B23F','Thunderwave Cave','Western Cave B1F - B27F','Western Cave B28F - B39F','Wish Cave B01F - B13F'): ORD[n]='W a b G g h u A S'
for n in ('Darknight Relic','Electric Maze','Great Canyon','Howling Forest 01F - 06F','Lapis Cave','Mt. Faraway 10F - 20F','Mt. Steel 01F - 05F','Mt. Steel 06F - 08F','Mt. Thunder Peak','Murky Cave','Northern Range 01F - 07F','Pitfall Valley B1F - B10F','Purity Forest 04F-07F','Purity Forest 13F-20F','Purity Forest 30F-43F','Purity Forest 44F-60F','Purity Forest 61F-79F','Rescue Team Maze','Rock Path','Southern Cavern B24F - B50F','Wish Cave B90F - B99F','Wyvern Hill'): ORD[n]='W a b G g h A S'
for n in ('Frosty Forest',): ORD[n]='W a b G g A'
for n in ('Lightning Field','Mt. Thunder','Normal Maze','Sinister Woods','Snow Path','Uproar Forest'): ORD[n]='W a b G g A S'
ORD['Howling Forest 07F - 15F']=ORD['Magma Cavern B18F - B23F']='W a B b C G g h A'
ORD['Ice Maze']='W a b G g u A'
ORD['Magma Cavern B08F - B17F']=ORD['Meteor Cave']=ORD['Northern Range 08F - 16F']='W a b G g A'
ORD['Mt. Blaze']='W a b k G g A'
ORD['Northwind Field 20F - 30F']='W a b G g u A'
ORD['Poison Maze']=ORD['Water Maze']='W a G g h u X A'
ORD['Sky Tower']='W a b G g A'
ORD['Stormy Sea B01F - B16F']=ORD['Stormy Sea B16F - B39F']='W a b G A'
ORD['Tiny Woods']='W a b G g A'
ORD['Waterfall Pond']='W a b G g h A'
MAG=np.array([255,0,255]); TEAL=np.array([0,128,128])
def norm(m):
    # m: 9 bits (linha a linha, centro ignorado); canto só vale com os dois lados
    m=list(m)
    for c,(p,q) in {0:(1,3),2:(1,5),6:(7,3),8:(7,5)}.items():
        if not(m[p] and m[q]): m[c]=0
    m[4]=1
    return tuple(int(v) for v in m)
class Folha:
    def __init__(s,n):
        s.n=n; a=np.array(Image.open(F[n]).convert('RGB')).astype(int); y0=213 if 'B18F - B23F' in n else 163
        s.t={}
        x0=8 if n=='Lightning Field' else 9; cel=lambda c,r:a[y0+25*r:y0+25*r+24,x0+25*c:x0+25*c+24]
        leg={}
        for r in range(23+1):
            for c in range(3):
                q=cel(c,r)
                if q.shape!=(24,24,3): continue
                cen=[q[8*i+4,8*j+4] for i in range(3) for j in range(3)]
                if cen[4].sum()<700: continue
                leg[(r,c)]=norm([int(v.sum()<60) for v in cen])
        s.leg=leg
        for g,k in enumerate(ORD[n].split()):
            d={}
            for (r,c),m in leg.items():
                q=cel(3+3*g+c,r)
                if q.shape!=(24,24,3) or (abs(q-TEAL).sum(2)<12).mean()>.9: continue
                d.setdefault(m,[]).append(q.astype(np.uint8))
            s.t[k]=d
        if 'S' in s.t:   # brilho por cima da água
            for m,l in s.t['A'].items():
                for i,q in enumerate(l):
                    b=s.t['S'].get(m)
                    if b is None: continue
                    b=b[min(i,len(b)-1)]; mg=(q==MAG).all(2); q=q.copy(); q[mg]=b[mg]; l[i]=q
        if 'X' in s.t:   # água funda sobre água rasa
            full=s.t['G'][(1,)*9][0]
            for m,l in s.t['A'].items():
                b=s.t['X'].get(m)
                for i,q in enumerate(l):
                    q=q.copy(); mg=(q==MAG).all(2)
                    if b is not None: q[mg]=b[0][mg]
                    mg=(q==MAG).all(2); q[mg]=full[mg]; l[i]=q
        if n.startswith('Howling Forest 01F'):   # recado do ripador num quadradinho
            for k in list(s.t['b']): s.t['b'][k]=[q for q in s.t['b'][k] if not ((abs(q.astype(int)-TEAL).sum(2)<12).mean()>.2)]; 
            s.t['b']={k:v for k,v in s.t['b'].items() if v}
        for x,y in (('a','B'),('b','C')):
            if y in s.t:
                for m,l in s.t[x].items():
                    b=s.t[y].get(m)
                    if b is None: continue
                    q=l[0].copy(); mg=(q==MAG).all(2); q[mg]=b[0][mg]; l[0]=q
        if 'k' in s.t:
            for m,l in s.t['b'].items():
                b=s.t['k'].get(m)
                if b is None: continue
                q=l[0].copy(); mg=(q==MAG).all(2); q[mg]=b[0][mg]; l[0]=q
    def cabe(s,k,m):
        d=s.t[k]
        if m in d: return d[m][0]
        return None
def viz(M,x,y,fora=True):
    H,W=M.shape; r=[]
    for j in(-1,0,1):
        for i in(-1,0,1):
            u,v=x+i,y+j
            # fora do mapa: repete a borda
            r.append(int(M[min(max(v,0),H-1),min(max(u,0),W-1)]))
    return norm(r)
def pinta(f,par,agua,seed=1,pa=.12,pg=.10,chao=None,cheio=None):
    """par/agua: matrizes de células de 24 px. chao: outra folha para o chão"""
    H,W=par.shape; im=np.zeros((H*24,W*24,3),np.uint8); rr=random.Random(seed); fg=chao or f; falta=set()
    for y in range(H):
        for x in range(W):
            if par[y,x]: k='W';m=viz(par,x,y);alt=[c for c in 'ab' if c in f.t and m in f.t[c]];p=pa if cheio is None or m!=(1,)*9 else cheio;ff=f
            elif agua[y,x]: k='A';m=viz(agua,x,y);alt=[];p=0;ff=f
            else: k='G';m=viz(1-par,x,y);alt=[c for c in 'gh' if c in fg.t and m in fg.t[c]];p=pg;ff=fg
            q=ff.cabe(k,m)
            if alt and rr.random()<p: q=ff.cabe(rr.choice(alt),m)
            if q is None: falta.add((k,m)); q=ff.cabe(k,(1,)*9)
            im[y*24:y*24+24,x*24:x*24+24]=q
    if falta: print(f.n,'faltou',falta)
    return Image.fromarray(im)
