import json, os, re, numpy as np, collections
from PIL import Image
B=os.environ.get('PMD_SRC','/home/claude'); R=B+'/trainer-timeline'
dex=json.load(open(B+'/team_dex.json'))
names={}
for l in open(B+'/credit_names.txt',encoding='utf-8').read().splitlines()[1:]:
    p=l.split('\t')
    if len(p)>=2: names.setdefault(p[1],p[0])
team=sorted(f[3:-4] for f in os.listdir(R+'/img/hof') if f.startswith('2d-') and f.endswith('.gif') and '-gmax' not in f and '-mega' not in f)
out=[];walk=[];arts=collections.OrderedDict();miss=[]
for t in team:
    if t.startswith('silvally-'): continue          # um Silvally só
    base=t[:-2] if t.endswith('_s') else t
    src=None
    for k in ([t] if t.endswith('_s') else [])+[base]:
        if os.path.exists(f'{B}/pmdraw/{k}.png'): src=k;break
    if not src:
        d=dex.get(base)
        if d and os.path.exists(f'{B}/pmdraw/{d:04d}.png') and not t.endswith('_s'): src=f'{d:04d}'
    if not src: miss.append(t);continue
    cred=f'{B}/pmdcred/{src}.txt' if os.path.exists(f'{B}/pmdcred/{src}.txt') else f'{B}/pmdcred/{dex[base]:04d}.txt'
    im=Image.open(f'{B}/pmdraw/{src}.png').convert('RGBA');W,H=im.size;fh=H//8;a=np.array(im)[:,:,3]>0
    cnt=collections.Counter()
    for r in range(8):
        col=a[r*fh:(r+1)*fh].any(0);runs=0;pv=False
        for v in col:
            if v and not pv: runs+=1
            pv=v
        cnt[runs]+=1
    m=cnt.most_common(1)[0][0]
    n=min([d for d in range(1,W+1) if W%d==0 and W//d>=16],key=lambda d:(abs(d-m),-d));cw=W//n
    strip=Image.new('RGBA',(W,fh*2));strip.paste(im.crop((0,fh,W,2*fh)),(0,0));strip.paste(im.crop((0,7*fh,W,8*fh)),(0,fh))
    fn=t.replace('_s','-s')+'.png';strip.save(f'{R}/img/pmd/{fn}',optimize=True)
    ms=max(110,min(600,round(1300/n)))
    out.append(f'img/pmd/{fn}|{cw}|{fh}|{n}|{ms}')
    wp=f'{B}/pmdwalk/{fn[:-4]}.png'
    if os.path.exists(wp):
        wi=Image.open(wp).convert('RGBA');WW,WH=wi.size;wh=WH//8;wa=np.array(wi)[:,:,3]>0;c2=collections.Counter()
        for r in range(8):
            col=wa[r*wh:(r+1)*wh].any(0);runs=0;pv=False
            for v in col:
                if v and not pv: runs+=1
                pv=v
            c2[runs]+=1
        m2=c2.most_common(1)[0][0];wn=min([d for d in range(1,WW+1) if WW%d==0 and WW//d>=16],key=lambda d:(abs(d-m2),-d))
        os.makedirs(f'{R}/img/pmd/walk',exist_ok=True);wi.save(f'{R}/img/pmd/walk/{fn}',optimize=True)
        walk.append(f'img/pmd/walk/{fn}|{WW//wn}|{wh}|{wn}|img/pmd/{fn}|{cw}|{fh}|{n}|{ms}')
    for l in open(cred,encoding='utf-8'):
        p=l.rstrip('\n').split('\t')
        if len(p)>=5 and ('Idle' in p[4].split(',') or (os.path.exists(f'{B}/pmdwalk/{fn[:-4]}.png') and 'Walk' in p[4].split(','))):
            nm='Spike Chunsoft' if p[1]=='CHUNSOFT' else names.get(p[1],p[1])
            arts[nm]=1
A=list(arts);A=(['Spike Chunsoft'] if 'Spike Chunsoft' in A else [])+sorted((x for x in A if x!='Spike Chunsoft'),key=str.lower)
json.dump({'duo':out,'walk':walk,'artistas':A},open(f'{R}/img/pmd/pmd.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(out),'sprites,',len(walk),'andando; faltam',miss);print(list(arts))
