#!/usr/bin/env python3
"""Gera evolucoes.json: para onde cada espécie do especies.json evolui (botão Evoluir da Ficha, pedido do Bruno em 31/12).
    python3 -I tools/evolucoes.py pokedex.json
pokedex.json é o data/pokedex.ts do smogon/pokemon-showdown convertido em JSON: ele separa as formas regionais (Meowth de Galar vira Perrserker, o comum vira Persian).
Só entra evolução com folha de andar, porque o Pokémon precisa andar no rancho depois. "m" liga os moradores fixos (id) à espécie."""
import json, os, re, sys
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
le = lambda p: json.load(open(p, encoding='utf-8'))
D, E, AV = le(sys.argv[1]), le(raiz + '/especies.json'), le(raiz + '/avulsas.json')
MOR = le(raiz + '/expedicoes/aptidoes.json')['moradores']
NAO = {'floette-eternal'}  # a Floette da Flor Eterna não evolui
IGUAL = {'frillishf': 'frillish'}
limpa = lambda s: re.sub('[^a-z0-9]', '', s.lower())
forma = lambda e: e[6] if len(e) > 6 else ''
chave = lambda e: str(e[0]) + ('/' + forma(e) if forma(e) else '')
sid = {limpa(e[4]): e for e in E if not forma(e) or re.fullmatch(r'\d{4}', forma(e))}
evo = {}
for e in E:
    if e[0] == 150: continue
    p = D.get(IGUAL.get(limpa(e[4]), limpa(e[4])))
    if not p: raise SystemExit('fora da Pokédex: %s' % e[1])
    l = [chave(sid[limpa(v)]) for v in p.get('evos', []) if limpa(v) in sid and (sid[limpa(v)][5] & 1 or chave(sid[limpa(v)]) in AV)]
    if l: evo[chave(e)] = l
mor = {i: k for i, k in sorted(MOR.items()) if k in evo and i not in NAO}
json.dump({'e': evo, 'm': mor}, open(raiz + '/evolucoes.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(evo), 'evoluem;', len(mor), 'moradores fixos:', mor)
