"""Confere que world.json e cena.json saem dos .tmx atuais, que o mundo do Tiled encaixa (chegada e saída na mesma divisa) e que
nenhuma peça vem de fora da lista permitida. Uso: python3 prototypes/ilha/world/testes/sincronia.py"""
import json, os, shutil, sys, tempfile
import xml.etree.ElementTree as ET
AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(AQUI + '/..'); sys.path.insert(0, R + '/ferramentas'); sys.dont_write_bytecode = True
import exporta as X
antes = [open(R + f).read() for f in ('/world.json', '/preview/cena.json')]; d = tempfile.mkdtemp(); os.makedirs(d + '/preview'); raiz, X.RAIZ = X.RAIZ, d; out, sys.stdout = sys.stdout, open(os.devnull, 'w')
X.main(); sys.stdout = out; depois = [open(d + f).read() for f in ('/world.json', '/preview/cena.json')]; shutil.rmtree(d); assert antes == depois, 'rode ferramentas/exporta.py: o mapa do Tiled mudou'; print('ok   world.json e cena.json batem com os .tmx')
W = json.loads(antes[0]); S = {m['fileName'][:-4]: (m['x'], m['y']) for m in json.load(open(R + '/tiled/ilha-das-mares.world'))['maps']}; n = 0
for m in W['maps']:
    for p in m['doors']:
        if m['id'] in S and p['toMapId'] in S: a, b = S[m['id']], S[p['toMapId']]; dx, dy = a[0] + p['x'] - b[0] - p['toEntry']['x'], a[1] + p['y'] - b[1] - p['toEntry']['y']; assert abs(dx) + abs(dy) <= 90 and min(abs(dx), abs(dy)) == 0, p['id']; n += 1
print(f'ok   {n} portas continuam em linha reta do outro lado da divisa')
ok = ('../../../../img/reserva/o/', '../../../../previa/expedicoes-mapas/mapas/bosque-escondido/pecas/', 'pecas/'); src = {i.get('source') for i in ET.parse(R + '/tiled/pecas-ilha.tsx').getroot().iter('image')}; assert all(s.startswith(ok) for s in src); assert sorted(os.listdir(R + '/tiled/pecas')) == ['barco.png', 'farol.png']
assert not [s for s in src if 'tronco' in s]; print(f'ok   {len(src)} imagens de peça, nenhuma copiada do rancho e nenhum tronco')
