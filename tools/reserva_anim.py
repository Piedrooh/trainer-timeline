"""Ciclo de animações da Reserva: idle, dormir e ações (comer, pose, pulo) das folhas do PMD SpriteCollab.
Gera img/reserva/a/<nome>-<anim>.png (duas direções: baixo-direita e baixo-esquerda) e tools/reserva_anim.json."""
import json, os, re, numpy as np
from PIL import Image
B = '/home/claude'; R = B + '/trainer-timeline'
caminhos = json.load(open(B + '/pmd_paths.json'))
nomes = {}
for l in open(B + '/credit_names.txt', encoding='utf-8').read().splitlines()[1:]:
    p = l.split('\t')
    if len(p) >= 2: nomes.setdefault(p[1], p[0])
USADAS = {'Walk', 'Idle', 'Sleep', 'Eat', 'Pose', 'Hop', 'Attack', 'Hurt'}

def anims(d):
    s = open(f'{B}/{d}/AnimData.xml').read(); out = {}
    for blk in re.findall(r'<Anim>(.*?)</Anim>', s, re.S):
        n = re.search(r'<Name>(.*?)</Name>', blk).group(1); c = re.search(r'<CopyOf>(.*?)</CopyOf>', blk)
        if c: out[n] = c.group(1); continue
        out[n] = (int(re.search(r'<FrameWidth>(\d+)', blk).group(1)), int(re.search(r'<FrameHeight>(\d+)', blk).group(1)),
                  [int(x) for x in re.findall(r'<Duration>(\d+)</Duration>', blk)])
    for k, v in list(out.items()):
        while isinstance(v, str): v = out[v]
        out[k] = v
    return out

def pe(im, fw, fh, so_primeiro=False):
    """quanto sobra de transparente embaixo do pé, linha a linha"""
    a = np.array(im)[..., 3] > 0; r = []
    for y in range(im.height // fh):
        lin = a[y * fh:(y + 1) * fh, :fw if so_primeiro else im.width]; ys = np.where(lin.any(1))[0]
        r.append(int(fh - (ys[-1] + 1)) if len(ys) else 0)
    return r

def faixa(im, fh, linhas):
    out = Image.new('RGBA', (im.width, fh * len(linhas)))
    for i, l in enumerate(linhas): out.paste(im.crop((0, l * fh, im.width, (l + 1) * fh)), (0, i * fh))
    return out

dados = {}; artistas = {}
walk = {os.path.basename(w.split('|')[0])[:-4]: w for w in json.load(open(R + '/img/pmd/pmd.json'))['walk']}
for nome, d in caminhos.items():
    A = anims(d); e = {}
    wp = walk[nome].split('|')
    wim = Image.open(R + '/' + wp[0]).convert('RGBA')
    e['walk'] = {'du': A['Walk'][2], 'o': pe(wim, int(wp[1]), int(wp[2]))}
    for an in ('Idle', 'Sleep', 'Eat', 'Pose', 'Hop', 'Attack', 'Hurt'):
        p = f'{B}/{d}/{an}-Anim.png'
        if an not in A or not os.path.exists(p): continue
        fw, fh, du = A[an]; im = Image.open(p).convert('RGBA'); rows = im.height // fh
        if an == 'Sleep': st = faixa(im, fh, [0])
        elif rows >= 8: st = faixa(im, fh, [1, 7])
        else: st = faixa(im, fh, [0, 0])
        if st.getbbox() is None: continue
        fn = f'img/reserva/a/{nome}-{an.lower()}.png'; st.save(R + '/' + fn, optimize=True)
        e[an.lower()] = [fn, fw, fh, len(du), du, pe(st, fw, fh, an in ('Hop', 'Attack', 'Hurt'))]
    dados[nome] = e
    cr = f'{B}/{d}/credits.txt'
    if not os.path.exists(cr): cr = f'{B}/{os.path.dirname(d)}/credits.txt'
    if not os.path.exists(cr): cr = f'{B}/{os.path.dirname(os.path.dirname(d))}/credits.txt'
    for l in open(cr, encoding='utf-8'):
        p = l.rstrip('\n').split('\t')
        if len(p) >= 5 and USADAS & set(p[4].split(',')):
            nm = 'Spike Chunsoft' if p[1] == 'CHUNSOFT' else nomes.get(p[1], p[1]).strip()
            if nm and not nm.startswith('<@'): artistas[nm] = 1
json.dump({'mons': dados, 'artistas': sorted(artistas, key=str.lower)}, open(R + '/tools/reserva_anim.json', 'w'), ensure_ascii=False, indent=0)
from collections import Counter
print(len(dados), Counter(k for e in dados.values() for k in e), len(artistas))
print([a for a in artistas if a.startswith('<@')][:5])
