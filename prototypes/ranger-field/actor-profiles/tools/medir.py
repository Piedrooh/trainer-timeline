#!/usr/bin/env python3
"""Mede as folhas que o rancho usa e escreve data/bodies.json. Só números: nenhum sprite sai daqui.

    python3 -I prototypes/ranger-field/actor-profiles/tools/medir.py CHECKOUT_DO_SPRITECOLLAB

Roda na raiz do repositório e precisa de Pillow e numpy. As contas copiam montaPMD() de tools/tt.js em bf9b922:
corpo = menor retângulo com pixel no primeiro quadro do Idle, linha 1; pé = pixel mais baixo de cada linha do Walk.

O checkout precisa de sprite/NNNN/ e sprite/NNNN/FFFF/ (com as pastas 0001 de dentro, que são as shiny): AnimData.xml e
Idle/Walk-Anim.png, e Walk-Shadow.png fora das shiny. Um checkout esparso com esses nomes basta."""
import json, os, re, subprocess, sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
# TT_RET/TT_COR de tools/tt.js: cinco espécies andam com a folha de outra cor, com os mesmos quadros.
COR = {45: '0001', 80: '0003', 124: '0001', 295: '0001', 365: '0002'}
VOO = ('Hover', 'FlapAround')


def le(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def animacoes(pasta):
    o = {}
    for a in ET.parse(pasta + '/AnimData.xml').getroot().iter('Anim'):
        n = a.findtext('Name')
        c = a.findtext('CopyOf')
        o[n] = c if c else (int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight')), len(a.findall('.//Duration')), n)
    for k in list(o):
        i = 0
        while isinstance(o.get(k), str) and i < 9:
            o[k] = o.get(o[k])
            i += 1
    return o


def rgba(p):
    return np.asarray(Image.open(p).convert('RGBA'))


def medir(t):
    """chave, pasta -> medidas, ou o motivo de não haver."""
    chave, pasta = t
    if not os.path.exists(pasta + '/AnimData.xml'):
        return chave, {'erro': 'no-folder'}
    A = animacoes(pasta)
    falta = [n for n in ('Walk', 'Idle') if not isinstance(A.get(n), tuple)]
    if falta:
        return chave, {'erro': 'no-' + falta[0].lower(), 'tem': sorted(A)}
    W, I = A['Walk'], A['Idle']
    try:
        w, i = rgba(f'{pasta}/{W[3]}-Anim.png'), rgba(f'{pasta}/{I[3]}-Anim.png')
    except FileNotFoundError as e:
        return chave, {'erro': 'no-image', 'tem': os.path.basename(str(e.filename))}
    lin = 1 if i.shape[0] // I[1] >= 8 else 0
    q = i[lin * I[1]:(lin + 1) * I[1], :I[0], 3] > 0
    if not q.any():
        return chave, {'erro': 'empty-frame'}
    ys, xs = np.where(q.any(1))[0], np.where(q.any(0))[0]
    pes = []
    for r in range(min(8, w.shape[0] // W[1])):
        y = np.where((w[r * W[1]:(r + 1) * W[1], :, 3] > 0).any(1))[0]
        pes.append(int(W[1] - y[-1] - 1) if len(y) else 0)
    m = {'lw': int(xs[-1] - xs[0] + 1), 'ch': int(ys[-1] - ys[0] + 1), 'w': [W[0], W[1], W[2]], 'pe': pes,
         'sh': int(ET.parse(pasta + '/AnimData.xml').getroot().findtext('ShadowSize') or 1),
         'voo': next((n for n in VOO if isinstance(A.get(n), tuple)), ''), 'sono': isinstance(A.get('Sleep'), tuple),
         'linhas': int(w.shape[0] // W[1])}
    # centro da sombra da biblioteca (pixel branco), no primeiro quadro de frente: diz onde fica o chão para quem desenhou
    s = f'{pasta}/{W[3]}-Shadow.png'
    if os.path.exists(s):
        z = rgba(s)[:W[1], :W[0]]
        b = np.argwhere((z[:, :, 3] > 0) & (z[:, :, :3] == 255).all(2))
        if len(b) == 1:
            y = np.where((w[:W[1], :W[0], 3] > 0).any(1))[0]
            m['chao'] = [int(b[0][1]) - W[0] // 2, int(b[0][0]) - int(y[-1]) if len(y) else 0]
    return chave, m


def main():
    sc = os.path.abspath(sys.argv[1])
    E, AV = le(RAIZ + '/especies.json'), le(RAIZ + '/avulsas.json')
    sha = subprocess.run(['git', '-C', sc, 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    chave = lambda e: str(e[0]) + ('/' + e[6] if len(e) > 6 and e[6] else '')
    lista = [(chave(e), f"{sc}/sprite/{e[0]:04d}" + (('/' + e[6]) if len(e) > 6 and e[6] else ('/' + COR[e[0]] if e[0] in COR else ''))) for e in E]
    reg = {k for k, _ in lista}
    extra = []
    for d in sorted(os.listdir(sc + '/sprite')):
        if re.fullmatch(r'\d{4}', d) and d != '0000':
            for f in sorted(os.listdir(f'{sc}/sprite/{d}')):
                if re.fullmatch(r'\d{4}', f) and f != '0000' and f'{int(d)}/{f}' not in reg:
                    extra.append((f'{int(d)}/{f}', f'{sc}/sprite/{d}/{f}'))
    shiny = []
    for k, p in lista + extra:
        d, _, f = k.partition('/')
        q = f'{sc}/sprite/{int(d):04d}/{f or "0000"}/0001'
        if (not f or f.isdigit()) and os.path.isdir(q):
            shiny.append((k, q))
    with ProcessPoolExecutor() as ex:
        R = dict(ex.map(medir, lista + extra, chunksize=32))
        S = dict(ex.map(medir, shiny, chunksize=32))
    bom = {k: v for k, v in R.items() if 'erro' not in v}
    ordem = sorted(bom, key=lambda k: (int(k.split('/')[0]), k))
    saida = {
        'about': 'Medidas das folhas de Pokémon do PMD SpriteCollab (CC BY-NC 4.0, créditos por espécie lá). Só números, feitos por tools/medir.py.',
        'library': 'PMDCollab/SpriteCollab', 'sha': sha,
        'columns': ['lw', 'ch', 'frameW', 'frameH', 'feet', 'shadowSize', 'groundGap', 'flyPose', 'sleep'],
        'bodies': {k: [bom[k]['lw'], bom[k]['ch'], *bom[k]['w'][:2], bom[k]['pe'], bom[k]['sh'], bom[k].get('chao', [0, None])[1],
                       bom[k]['voo'], int(bom[k]['sono'])] for k in ordem},
        # shiny com corpo diferente do comum; todas as outras são iguais
        'shiny': {k: [v['lw'], v['ch']] for k, v in S.items() if 'erro' not in v and k in bom and (v['lw'], v['ch']) != (bom[k]['lw'], bom[k]['ch'])},
        'missing': {k: R[k]['erro'] for k, _ in lista if 'erro' in R[k] and k not in AV}}
    with open(AQUI + '/data/bodies.json', 'w', encoding='utf-8') as f:
        t = json.dumps(saida, ensure_ascii=False, separators=(',', ':'))
        f.write(t.replace('"bodies":{', '"bodies":{\n').replace('],"', '],\n"').replace('"missing"', '\n"missing"') + '\n')
    iguais = sum(1 for k, v in S.items() if 'erro' not in v and k in bom) - len(saida['shiny'])
    print(len(lista), 'no cadastro;', sum(k in bom for k, _ in lista), 'medidas,', len(AV), 'folhas avulsas,', len(saida['missing']), 'sem folha de andar')
    print(len(extra), 'formas só da biblioteca;', sum(k in bom for k, _ in extra), 'medidas')
    print('shiny:', iguais, 'iguais ao comum,', len(saida['shiny']), 'diferentes')


if __name__ == '__main__':
    main()
