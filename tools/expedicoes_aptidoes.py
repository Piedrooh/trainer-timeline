"""Gera expedicoes/aptidoes.json: quais espécies e formas do rancho aprendem a habilidade de cada expedição.
Uso: python3 -I tools/expedicoes_aptidoes.py [PASTA_COM_OS_CSV]
Sem a pasta, só refaz a tabela dos moradores fixos (id do rancho -> chave da espécie e forma).
Os CSV são os públicos do PokeAPI (data/v2/csv): pokemon, pokemon_species e pokemon_moves.
A chave é a mesma do jogo (ttChave em tools/tt.js): número da Pokédex, com /forma quando a forma tem folha própria.
Vale o golpe da própria forma, em qualquer jogo da série e no Champions. Nada é deduzido pelo tipo."""
import csv, json, re, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent; SAIDA = RAIZ / 'expedicoes/aptidoes.json'
ESPECIES = json.loads((RAIZ / 'especies.json').read_text(encoding='utf-8'))
chave = lambda e: str(e[0]) + ('/' + e[6] if len(e) > 6 else '')

# moradores fixos: o id é o nome da folha, às vezes com -s (shiny) e o apelido no fim
SID = {e[4]: chave(e) for e in ESPECIES}
FORA = {'floette-eternal': '670', 'gimmighoul-roaming': '999', 'lycanroc-dusk': '745', 'meowstic-f': '678', 'porygonz': '474', 'zygarde-10': '718'}   # forma sem linha própria em especies.json: vale a espécie
def morador(i):
    i = re.sub(r'-s(-[a-z]+)?$', '', i)
    return SID.get(i) or FORA[i]                             # id novo sem espécie: para com erro, não adivinha
D = json.loads(re.search(r'id="reserva-dados">(.*?)</script>', (RAIZ / 'rancho.html').read_text(encoding='utf-8'), re.S)[1])
moradores = {m['id']: morador(m['id']) for m in D['mons'] if not m.get('npc')}
def grava(d):
    d['moradores'] = moradores
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print({k: len(v) for k, v in d['habilidades'].items()}, 'de', len(d['conhecidas']), 'e', len(moradores), 'moradores fixos')
if len(sys.argv) < 2:
    grava(json.loads(SAIDA.read_text(encoding='utf-8'))); sys.exit()

PASTA = Path(sys.argv[1])
ler = lambda n: list(csv.DictReader(open(PASTA / (n + '.csv'), encoding='utf-8')))
CATALOGO = json.loads((RAIZ / 'expedicoes/catalogo.json').read_text(encoding='utf-8'))
GOLPES = {str(h['golpe']): h['id'] for h in (e['requisito']['habilidade'] for e in CATALOGO['expedicoes'])}
P = {r['id']: r for r in ler('pokemon')}; POR_NOME = {r['identifier']: i for i, r in P.items()}
PADRAO = {r['species_id']: i for i, r in P.items() if r['is_default'] == '1'}
MESMOS_GOLPES = {'armored', 'cloaked', 'femea'}   # só mudam o desenho
APELIDO = {'tauros-paldeacombat': 'tauros-paldea-combat-breed', 'darmanitan-galar': 'darmanitan-galar-standard'}
def pokemon(e):
    base = PADRAO[str(e[0])]
    if len(e) < 7 or e[6] in MESMOS_GOLPES: return base
    sufixo = e[4].split('-', 1)[1]; especie = P[base]['identifier'].replace('-standard', '')
    return POR_NOME[APELIDO.get(e[4], especie + '-' + sufixo)]   # forma sem correspondência: para com erro, não adivinha
aprende = {g: set() for g in GOLPES}
with open(PASTA / 'pokemon_moves.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        if r['move_id'] in aprende: aprende[r['move_id']].add(r['pokemon_id'])
saida = {'version': 1, 'fonte': 'PokeAPI, data/v2/csv (31/12/2026)', 'conhecidas': [chave(e) for e in ESPECIES],
         'habilidades': {GOLPES[g]: [chave(e) for e in ESPECIES if pokemon(e) in aprende[g]] for g in GOLPES}}
grava(saida)
