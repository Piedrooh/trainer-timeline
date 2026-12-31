"""Leva os mapas aprovados para o PokeRanch. A fonte é esta pasta; o rancho recebe cópias geradas, que não se editam à mão.
Gera expedicoes/explorar.js e .css e img/expedicoes/mapas/. Uso: python3 publica.py   (depois: python3 tools/pwa.py)"""
import os, json, hashlib, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); REPO = os.path.abspath(R + '/../..'); D = R + '/dados/'; S = REPO + '/img/expedicoes/mapas'
E = json.load(open(R + '/expedicoes.json'))['expedicoes']; FX = ('mergulho', 'cava', 'corte', 'folhas', 'bolha', 'brilho', 'perola', 'agua', 'baloes', 'luz')
mapas = [m for e in E for m in e['mapas']]; usa = [f'fx-{k}.png' for k in FX]
for m in mapas: d = json.load(open(f'{D}{m}.json')); usa += [m + '.json', d['chao']] + ([d['luz']] if d['luz'] else []) + [f[0] for f in d['fl']] + [c['img'] for c in d.get('coberturas', [])]
# o que aparece no próprio rancho: o monte de terra, o buraco que fica e a moita
from PIL import Image
marcas = {}
for casa, n in (('vale', 'monte-barro'), ('vale', 'buraco'), ('floresta', 'cerca_viva')):
    d = json.load(open(f'{D}{casa}.json')); x, y, w, h = d['sp'][n]; marcas[f'marca-{n.replace("_", "-")}.png'] = Image.open(D + d['fl'][0][0]).convert('RGBA').crop((x, y, x + w, y + h))
os.makedirs(S, exist_ok=True)
for f in os.listdir(S):
    if f not in usa and f not in marcas: os.remove(f'{S}/{f}')
h = hashlib.sha256()
for f in sorted(set(usa)): h.update(f.encode()); h.update(open(D + f, 'rb').read()); shutil.copyfile(D + f, f'{S}/{f}')
for f, im in marcas.items(): im.save(f'{S}/{f}', optimize=True); print(f, im.size)
# as figuras da aba: o pedaço do rancho com a entrada, a chegada de cada mapa e o que se acha lá
import sys, tempfile
if '--aba' in sys.argv:
    sys.path.insert(0, R + '/ferramentas'); from exporta import foto; from habitat import habitat; I = REPO + '/img/expedicoes/'; tmp = tempfile.mkdtemp()
    for casa, x in (('vale', 72), ('floresta', 116)): habitat(casa)[0].convert('RGB').crop((x, 0, x + 400, 180)).save(f'{I}{casa}-entrada.webp', quality=88, method=6)
    for tmx, n, x, y in (('galerias-dos-fosseis/galerias', 'galerias', 520, 60), ('bosque-escondido/bosque', 'bosque', 40, 690)): foto(f'{R}/mapas/{tmx}.tmx', tmp)[0].convert('RGB').crop((x, y, x + 400, y + 210)).save(f'{I}{n}-chegada.webp', quality=88, method=6)
    for m, n, f in (('galerias', 'amonite', 'amonite'), ('bosque', 'folha-dourada', 'folha')):
        d = json.load(open(f'{D}{m}.json')); x, y, w, h_ = d['sp'][n]; o = Image.new('RGBA', (16, 16)); o.paste(Image.open(D + d['fl'][0][0]).convert('RGBA').crop((x, y, x + w, y + h_)), ((16 - w) // 2, (16 - h_) // 2)); o.save(f'{I}{f}.png', optimize=True)
dados = {'v': h.hexdigest()[:8], 'expedicoes': {e['id']: {'id': e['id'], 'nome': e['nome'], 'habilidade': e['habilidade'], 'meio': e['meio'], 'entrada': e['entrada'], 'mapa': e['mapa'], 'mapas': list(e['mapas']), 'textos': e['textos']} for e in E}}
js = '/* Gerado por previa/expedicoes-mapas/ferramentas/publica.py. Não editar aqui: a fonte está em previa/expedicoes-mapas. */\n' + 'window.EXPLORAR_DADOS=' + json.dumps(dados, ensure_ascii=False, separators=(',', ':')) + ';\n' + '\n'.join(open(f'{R}/motor/{n}.js').read() for n in ('expedicao', 'desenho', 'tela'))
open(REPO + '/expedicoes/explorar.js', 'w').write(js); shutil.copyfile(R + '/motor/tela.css', REPO + '/expedicoes/explorar.css')
print(len(set(usa)) + len(marcas), 'arquivos', sum(os.path.getsize(f'{S}/{f}') for f in os.listdir(S)) // 1024, 'KB; explorar.js', len(js) // 1024, 'KB; versão', dados['v'])
