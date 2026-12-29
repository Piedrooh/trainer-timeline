#!/usr/bin/env python3
"""Formas alternativas do PMD SpriteCollab que substituem a forma normal no PokeRanch.
    python3 tools/reserva_formas.py
Hoje: Tauros (forma normal, trocando a sprite de Pokémon Ranger) e Wishiwashi em cardume (School Form, sprite/0746/0001), nadando com metade fora d'água.
Saída: img/reserva/a/<nome>-<anim>.png e tools/reserva_formas.json (mesmo formato de reserva_ranger.json)."""
import json, os, re
import numpy as np
from PIL import Image
B = '/home/claude/pmdcollab/spritecollab'; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMAS = {'wishiwashi': 'sprite/0746/0001', 'tauros': 'sprite/0128',
          'gyarados-s': 'sprite/0130/0000/0001', 'meganium-s': 'sprite/0154/0000/0001', 'sneasler': 'sprite/0903', 'sharpedo': 'sprite/0319'}   # Sharpedo do PMD no lugar do de Pokémon Ranger (Bruno, 29/12)
   # Scarlet e Hanajisai (Johto, shiny) e Wonyudo (Hisui), Bruno 29/12   # Tauros do PMD no lugar do de Pokémon Ranger (Bruno, 28/12)
CORTE = {'gyarados-s': .66}   # Bruno, 29/12: o Gyarados nada com a cabeça e metade do pescoço fora d'água
def corta(st, fw, fh, k):
    """Em cada linha (direção), mantém só a parte de cima do corpo e desce até onde ficava o pé: o resto fica dentro d'água."""
    a = np.array(st)[..., 3] > 0; out = Image.new('RGBA', st.size)
    for r in range(st.height // fh):
        ys = np.where(a[r * fh:(r + 1) * fh].any(1))[0]
        if not len(ys): continue
        top, bot = ys[0], ys[-1] + 1; cut = top + int(round(k * (bot - top)))
        for c in range(st.width // fw):
            cel = st.crop((c * fw, r * fh, (c + 1) * fw, r * fh + cut))
            out.paste(cel, (c * fw, r * fh + (bot - cut)))
    return out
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
def pe(im, fw, fh):
    a = np.array(im)[..., 3] > 0; r = []
    for y in range(im.height // fh):
        ys = np.where(a[y * fh:(y + 1) * fh].any(1))[0]; r.append(int(fh - (ys[-1] + 1)) if len(ys) else 0)
    return r
def faixa(im, fh, linhas):
    out = Image.new('RGBA', (im.width, fh * len(linhas)))
    for i, l in enumerate(linhas): out.paste(im.crop((0, l * fh, im.width, (l + 1) * fh)), (0, i * fh))
    return out
saida = {}; artistas = []
nomes = {}
for l in open('/home/claude/credit_names.txt', encoding='utf-8').read().splitlines()[1:]:
    p_ = l.split('\t')
    if len(p_) >= 2: nomes.setdefault(p_[1], p_[0])
for nome, d in FORMAS.items():
    A = anims(d); e = {}
    for an in ('Walk', 'Idle', 'Sleep', 'Hop', 'Attack', 'Hurt'):
        p = f'{B}/{d}/{an}-Anim.png'
        sub = an == 'Walk' and os.path.exists(os.path.join(R, 'tools', 'submerso_src', nome + '.png'))
        if sub: p = os.path.join(R, 'tools', 'submerso_src', nome + '.png')   # nado submerso feito no Gemini pelo Bruno (29/12)
        if an not in A or not os.path.exists(p): continue
        fw, fh, du = A[an]; im = Image.open(p).convert('RGBA'); rows = im.height // fh
        if an == 'Walk': st = im
        elif an == 'Sleep': st = faixa(im, fh, [0])
        elif rows >= 8: st = faixa(im, fh, [1, 7, 2, 6] if an in ('Idle', 'Attack', 'Hurt') else [1, 7])   # + direita e esquerda: batalha de perfil (29/12)
        else: st = faixa(im, fh, [0, 0])
        if nome in CORTE and an != 'Sleep' and not sub: st = corta(st, fw, fh, CORTE[nome])
        fn = f'img/reserva/a/{nome}-forma-{an.lower()}.png'; st.save(os.path.join(R, fn), optimize=True)
        e[an.lower()] = [fn, fw, fh, len(du), du, pe(st, fw, fh)]
        if sub: e['sub'] = 1
    saida[nome] = e; print(nome, {k: v[3] for k, v in e.items() if isinstance(v, list)}, 'submerso' if e.get('sub') else '')
    cr = f'{B}/{d}/credits.txt'
    if not os.path.exists(cr): cr = f'{B}/{os.path.dirname(d)}/credits.txt'
    for l in open(cr, encoding='utf-8'):
        p_ = l.rstrip('\n').split('\t')
        if len(p_) >= 5:
            nm = 'Spike Chunsoft' if p_[1] == 'CHUNSOFT' else nomes.get(p_[1], p_[1]).strip()
            if nm and not nm.startswith('<@') and nm not in artistas: artistas.append(nm)
json.dump(saida, open(os.path.join(R, 'tools', 'reserva_formas.json'), 'w'), indent=1)
json.dump(artistas, open(os.path.join(R, 'tools', 'reserva_formas_artistas.json'), 'w'), ensure_ascii=False); print(artistas)
