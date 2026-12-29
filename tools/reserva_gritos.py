"""Baixa o grito de cada morador do rancho (PokeAPI/cries no GitHub, os mesmos do Showdown).
Saída: img/reserva/som/gritos/<nome>.mp3 e tools/reserva_gritos.json (nome -> número na PokeAPI)."""
import json, csv, os, time, urllib.request, sys, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/sons/pokemon.csv'
ids = {r['identifier']: int(r['id']) for r in csv.DictReader(open(CSV))}
TROCA = {'aegislash': 'aegislash-shield', 'darmanitan': 'darmanitan-standard', 'meowstic-f': 'meowstic-female',
         'porygonz': 'porygon-z', 'wishiwashi': 'wishiwashi-school', 'gimmighoul-roaming': 'gimmighoul-roaming'}
mons = dict(json.load(open(os.path.join(R, 'tools/reserva_anim.json')))['mons'])
for extra in ('tools/reserva_formas.json', 'tools/reserva_ranger.json'):   # formas e Ranger (Gyarados, Sharpedo...)
    mons.update(json.load(open(os.path.join(R, extra))))
AVES = ['pidgey', 'spearow', 'natu', 'taillow', 'starly', 'pidove', 'fletchling', 'pikipek', 'rookidee']   # piados no ambiente, no lugar dos passarinhos
for a in AVES: mons['_' + a] = 1
out = os.path.join(R, 'img/reserva/som/gritos'); os.makedirs(out, exist_ok=True)
mapa = {}
for k in mons:
    b = k[1:] if k.startswith('_') else (k[:-2] if k.endswith('-s') else k)
    b = TROCA.get(b, b)
    if b not in ids: print('sem número:', k); continue
    n = ids[b]; mapa[k] = n
    dst = os.path.join(out, k + '.mp3')
    if os.path.exists(dst) and os.path.getsize(dst) > 500: continue
    for t in range(5):
        try:
            d = urllib.request.urlopen('https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/%d.ogg' % n, timeout=30).read()
            tmp = dst + '.src'; open(tmp, 'wb').write(d)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ac', '1', '-b:a', '96k', '-f', 'mp3', dst], check=True); os.remove(tmp); break   # vem em Ogg com nome .ogg: vira mp3 de verdade
        except Exception as e:
            print('tentando de novo', k, e); time.sleep(3 + 3 * t)
json.dump(mapa, open(os.path.join(R, 'tools/reserva_gritos.json'), 'w'), indent=0, sort_keys=True)
print(len(mapa), 'gritos')
