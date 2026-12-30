"""Baixa o grito de cada morador do rancho (PokeAPI/cries no GitHub, os mesmos do Showdown) e prepara o arquivo.
Saída: img/reserva/som/gritos/<nome>.mp3 e tools/reserva_gritos.json (nome -> número na PokeAPI).
Preparo (Bruno, 29/12: gritos "mais profundos, mais baixos"): abafa com passa-baixa e iguala o volume de todos.
O passa-baixa é 1500 Hz; quem quase não tem som abaixo disso (Thwackey, que ficava mudo) usa 4000 Hz.
Cache dos originais em /home/claude/sons/cries_raw."""
import json, csv, os, time, urllib.request, sys, subprocess
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/sons/pokemon.csv'
RAW = '/home/claude/sons/cries_raw'; os.makedirs(RAW, exist_ok=True)
ids = {r['identifier']: int(r['id']) for r in csv.DictReader(open(CSV))}
TROCA = {'aegislash': 'aegislash-shield', 'darmanitan': 'darmanitan-standard', 'meowstic-f': 'meowstic-female',
         'porygonz': 'porygon-z', 'wishiwashi': 'wishiwashi-school', 'gimmighoul-roaming': 'gimmighoul-roaming'}
mons = dict(json.load(open(os.path.join(R, 'tools/reserva_anim.json')))['mons'])
for extra in ('tools/reserva_formas.json', 'tools/reserva_ranger.json', 'tools/reserva_avulsas.json'):   # formas e Ranger (Gyarados, Sharpedo...)
    mons.update(json.load(open(os.path.join(R, extra))))
AVES = ['pidgey', 'spearow', 'natu', 'taillow', 'starly', 'pidove', 'fletchling', 'pikipek', 'rookidee']   # piados no ambiente, no lugar dos passarinhos
for a in AVES: mons['_' + a] = 1
out = os.path.join(R, 'img/reserva/som/gritos'); os.makedirs(out, exist_ok=True)

def baixa(n):
    p = os.path.join(RAW, '%d.src' % n)
    if os.path.exists(p) and os.path.getsize(p) > 500: return p
    for t in range(5):
        try:
            open(p, 'wb').write(urllib.request.urlopen('https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/%d.ogg' % n, timeout=30).read()); return p
        except Exception as e:
            print('tentando de novo', n, e); time.sleep(3 + 3 * t)

def grave_db(p):   # nível do som abaixo de 1500 Hz
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', '22050', '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(float) / 32768; X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / 22050)
    return 20 * np.log10(np.sqrt((np.abs(X[fr < 1500]) ** 2).sum() / max(1, len(x))) + 1e-9)

mapa = {}
for k in mons:
    b = k[1:] if k.startswith('_') else (k[:-2] if k.endswith('-s') else k)
    b = TROCA.get(b, b)
    if b not in ids: print('sem número:', k); continue
    n = ids[b]; mapa[k] = n
    src = baixa(n)
    if k.startswith('_'):   # pássaros: o piado é abafado e baixado na hora, no jogo
        af = 'loudnorm=I=-18:TP=-2'
    else:
        corte = 1500 if grave_db(src) >= 18 else 4000
        af = 'lowpass=f=%d,loudnorm=I=-18:TP=-2' % corte
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '44100', '-af', af, '-b:a', '96k', '-f', 'mp3', os.path.join(out, k + '.mp3')], check=True)
json.dump(mapa, open(os.path.join(R, 'tools/reserva_gritos.json'), 'w'), indent=0, sort_keys=True)
print(len(mapa), 'gritos')
