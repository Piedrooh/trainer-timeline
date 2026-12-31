"""Times dos trainer cards para o encontro de equipes (Fase 7, 31/12). Chamado por redesign.py; não precisa rodar à mão.
Lê os próprios cards já gerados (regiao/*.html) e escreve equipes.json: para cada card, o nome do time e quem do card mora no rancho,
na ordem do card, com o slug do rótulo (para casar com as edições do lápis) e o tipo principal (cor da goma).
Card novo entra sozinho. Os Pokémon postos pelo [+] não vêm daqui: o rancho lê do Firestore pela região do card."""
import glob, html, json, os, re, unicodedata
ALIAS = {'carvanha': 'sharpedo', 'tirtouga': 'carracosta'}   # evoluíram no rancho; o mesmo de tt.js
def sl(t): return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip('-')
def rotulos(h):
    c = re.search(r'id="card".*?</section>', h, re.S); r = []
    for b in re.split(r'(?=<div style="width:136px;display:flex;flex-direction:column)', c.group(0) if c else '')[1:]:
        t = [html.unescape(x).strip() for x in re.findall(r'>([^<>]+)<', b) if x.strip()]
        if t and not t[0].startswith('?'): r.append(t[0])
    return r
def gera(caps, out='.'):
    h = open(os.path.join(out, 'rancho.html'), encoding='utf-8').read()
    mons = [m for m in json.loads(re.search(r'id="reserva-dados"[^>]*>(.*?)</script>', h, re.S).group(1))['mons'] if m.get('id') and m.get('eq')]
    esp = json.load(open('especies.json', encoding='utf-8')); tipo = {sl(e[1]): e[2][0] for e in reversed(esp)}; sid = {e[4]: e[2][0] for e in reversed(esp)}
    ran = json.load(open('tools/rancho.json', encoding='utf-8'))
    def tp(m):
        i = re.sub(r'-s$', '', m['id']); n = sl(m['r'].split(' · ')[-1])
        for k in (i, n, sl(ran.get(m['id'], {}).get('esp', '')), i.split('-')[0]):
            if k in sid or k in tipo: return sid.get(k) or tipo.get(k)
        raise SystemExit('equipes.py: sem tipo para ' + m['id'])
    def acha(rot, slug):   # primeiro quem é deste card; depois quem veio de outra jornada (Champions, GO)
        o = sl(rot); o2 = ALIAS.get(o, o)
        for lst in ([m for m in mons if m['eq'] == slug], mons):
            for m in lst:
                for p in m['r'].split(' · ')[0].split(' e '):
                    t = sl(p)
                    if t in (o, o2) or t.startswith(o + '-'): return m
    base = [c['name'] for c in caps]; T = {}
    for c in caps:
        f = os.path.join(out, 'regiao', c['slug'] + '.html')
        if not os.path.exists(f): continue
        l = []; ja = set()
        for rot in rotulos(open(f, encoding='utf-8').read()):
            m = acha(rot, c['slug'])
            if m and m['id'] not in ja: ja.add(m['id']); l.append([m['id'], sl(rot), tp(m)])
        l += [[m['id'], sl(m['r'].split(' · ')[0]), tp(m)] for m in mons if m['eq'] == c['slug'] and m['id'] not in ja]
        if not l: continue
        jogo = re.sub(r'\s*\+.*$', '', c['game']); repete = sum(n == c['name'] for n in base) > 1
        T[c['slug']] = {'n': jogo if c['name'] == 'World' else f"{c['name']} {jogo}" if repete and c['name'] not in jogo else c['name'], 'm': l}
        if c['name'] == 'World': T[c['slug']]['f'] = 'Time ' + jogo
    json.dump(T, open(os.path.join(out, 'equipes.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return T
