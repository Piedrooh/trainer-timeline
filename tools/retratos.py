#!/usr/bin/env python3
"""Retratos dos moradores para a ficha do PokeRanch, com todas as expressões (Bruno, 31/12: "use todos os portraits... pra mostrar as emoções").
    python3 tools/retratos.py PASTA      (PASTA = clone do PMDCollab/SpriteCollab com portrait/, tracker.json e credit_names.txt)
Uma folha por morador, 4x4 quadros de 40x40 na ordem de EMO; nada é redesenhado. Baixada só quando a ficha dele abre (fica em img/, fora da instalação do sw.js).
Saída: img/ficha/<id>-<hash>.webp, ficha/retratos.json ({id: [arquivo, máscara das expressões que existem]}) e docs/retratos-creditos.md.
Quem entra pelo [+] não passa por aqui: usa o endereço do próprio SpriteCollab, como as folhas dele (m.ret em tools/tt.js)."""
import glob, hashlib, io, json, os, re, sys
from PIL import Image
S = sys.argv[1]; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
EMO = ['Normal', 'Happy', 'Joyous', 'Inspired', 'Surprised', 'Determined', 'Shouting', 'Angry', 'Sigh', 'Dizzy', 'Worried', 'Stunned', 'Sad', 'Pain', 'Teary-Eyed', 'Crying']   # mesma ordem em ficha/ficha.js
FORMA = {'farfetchd-galar': '0083/0001', 'floette-eternal': '0670/0005', 'gimmighoul-roaming-s': '0999/0001/0001', 'goodra-hisui': '0706/0001', 'lilligant-hisui': '0549/0001',
         'lycanroc-dusk': '0745/0002', 'meowstic-f': '0678/0000/0000/0002', 'ninetales-alola': '0038/0001', 'samurott-hisui': '0503/0001', 'zygarde-10': '0718/0001', 'wishiwashi': '0746/0001',
         'miraidon': '1008/0001', 'aegislash': '0681/0001'}   # só essas formas têm as emoções: Miraidon andando e Aegislash espada (Bruno, 31/12: "Os dois")
html = open('rancho.html', encoding='utf-8').read(); D = json.loads(re.search(r'id="reserva-dados">(.*?)</script>', html, re.S)[1])
dex = json.load(open('tools/reserva_gritos.json')); nomes = {}
for l in open(S + '/credit_names.txt', encoding='utf-8').read().splitlines()[1:]:
    c = l.split('\t'); nomes[c[1]] = c[0] or 'artista sem nome registrado (' + re.sub(r'\D', '', c[1]) + ')'
nomes['CHUNSOFT'] = 'Spike Chunsoft'
mons = [m for m in D['mons'] if m.get('id') and not m.get('npc')]
out = {}; cred = {}
for f in glob.glob('img/ficha/*.webp'): os.remove(f)   # só o que este script gera
for m in mons:
    i = m['id']; p = FORMA.get(i)
    if not p:
        n = dex.get(i) or next(v for k, v in dex.items() if re.sub(r'-s(-|$).*', '', k) == re.sub(r'-s(-|$).*', '', i)); p = '%04d' % n + ('/0000/0001' if re.search(r'-s(-|$)', i) else '')   # -s = shiny
    folha = Image.new('RGBA', (160, 160)); mask = 0
    for k, e in enumerate(EMO):
        a = f'{S}/portrait/{p}/{e}.png'
        if os.path.exists(a): folha.paste(Image.open(a).convert('RGBA'), (k % 4 * 40, k // 4 * 40)); mask |= 1 << k
    assert mask & 1, (i, p)
    b = io.BytesIO(); folha.save(b, 'WEBP', lossless=True, quality=100, method=6); b = b.getvalue(); nome = f'{i}-{hashlib.sha256(b).hexdigest()[:8]}.webp'
    open('img/ficha/' + nome, 'wb').write(b); out[i] = [nome, mask]
    quem = []
    for l in open(f'{S}/portrait/{p}/credits.txt', encoding='utf-8').read().splitlines():
        c = l.split('\t')
        if c[2] == 'CUR' and nomes.get(c[1], c[1]) not in quem: quem.append(nomes.get(c[1], c[1]))
    cred[i] = (m['r'], p, bin(mask).count('1'), quem)
open('ficha/retratos.json', 'w').write(json.dumps(out, separators=(',', ':')))
todos = sorted({q for c in cred.values() for q in c[3]}, key=str.lower)
with open('docs/retratos-creditos.md', 'w', encoding='utf-8') as f:
    f.write('# Créditos dos retratos da ficha\n\nRetratos do [PMD Sprite Repository (PMDCollab/SpriteCollab)](https://github.com/PMDCollab/SpriteCollab), uso sem fins comerciais (CC BY-NC 4.0 e as licenças próprias do repositório), com crédito aos artistas. Gerado por `tools/retratos.py`.\n\nArtistas: ' + ', '.join(todos) + '.\n\n| Morador | Pasta | Expressões | Artistas |\n| --- | --- | --- | --- |\n')
    for r, p, n, q in cred.values(): f.write(f'| {r} | portrait/{p} | {n} de 16 | {", ".join(q)} |\n')
    # quem entra pelo [+] com a versão de 16 rostos (TT_RET em tools/tt.js)
    alt = re.findall(r"(\d+):'(\d{4})'", re.search(r'var TT_RET=\{(.*?)\};', open('tools/tt.js', encoding='utf-8').read())[1]); tr = json.load(open(S + '/tracker.json'))
    f.write('\n## Pelo [+], na versão com os 16 rostos\n\n| Pokémon | Pasta | Artistas |\n| --- | --- | --- |\n')
    for d, a in alt:
        p = '%04d/%s' % (int(d), a); assert all(os.path.exists(f'{S}/portrait/{p}/{e}.png') for e in EMO), p; quem = []
        for l in open(f'{S}/portrait/{p}/credits.txt', encoding='utf-8').read().splitlines():
            c = l.split('\t')
            if c[2] == 'CUR' and nomes.get(c[1], c[1]) not in quem: quem.append(nomes.get(c[1], c[1]))
        f.write(f'| {tr["%04d" % int(d)]["name"]} | portrait/{p} | {", ".join(quem)} |\n')
    # e o corpo da mesma versão (TT_COR em tools/tt.js); a PASTA precisa ter também sprite/
    cor = re.findall(r'(\d+):1', re.search(r'var TT_COR=\{(.*?)\};', open('tools/tt.js', encoding='utf-8').read())[1])
    f.write('\n## Corpo na cor do rosto\n\n| Pokémon | Pasta | Artistas |\n| --- | --- | --- |\n')
    for d in cor:
        p = '%04d/%s' % (int(d), dict(alt)[d]); quem = []
        for l in open(f'{S}/sprite/{p}/credits.txt', encoding='utf-8').read().splitlines():
            c = l.split('\t')
            if c[2] == 'CUR' and nomes.get(c[1], c[1]) not in quem: quem.append(nomes.get(c[1], c[1]))
        f.write(f'| {tr["%04d" % int(d)]["name"]} | sprite/{p} | {", ".join(quem)} |\n')
print(len(out), 'moradores,', sum(os.path.getsize('img/ficha/' + v[0]) for v in out.values()) // 1024, 'KB; com menos de 16:', [(i, c[2]) for i, c in cred.items() if c[2] < 16]); print(', '.join(todos))
