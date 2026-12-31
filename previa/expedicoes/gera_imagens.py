"""Recortes usados pela aba Expedições. Só peças prontas; nada é desenhado aqui.
- img/perola.png: pérola da folha "Pokémon Mystery Dungeon 2 Complete Items Sheet" (Null e redblueyellow), 3 quadros de 16x16;
- img/lago-entrada.webp: pedaço do Lago atual, com a ponta do deque.
As outras imagens não saem daqui: gruta-chegada, gruta-carta e gruta-carta-aberta são recortes do mapa da Gruta em produção
na branch duet/expeditions-maps, e devem ser refeitas quando o mapa fechar; fx-mergulho, fx-bolha e fx-brilho são folhas
prontas do PMDCollab/RawAsset (Explorers of Sky)."""
from pathlib import Path
from PIL import Image
AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent.parent
F = Image.open(RAIZ / 'tools/fx_src/itens.png').convert('RGBA')
o = Image.new('RGBA', (48, 16))
for i, (x, y) in enumerate([(388, 138), (405, 136), (423, 137)]):
    o.paste(F.crop((x, y, x + 16, y + 16)), (16 * i, 0))
p = o.load()
for y in range(16):
    for x in range(48):
        if p[x, y][:3] == (0, 128, 128): p[x, y] = (0, 0, 0, 0)
(AQUI / 'img').mkdir(exist_ok=True)
o.save(AQUI / 'img/perola.png')
L = Image.open(RAIZ / 'img/reserva/cena/lago-ff3a8f1b.webp').convert('RGB')
L.crop((976, 104, 1376, 284)).save(AQUI / 'img/lago-entrada.webp', lossless=True)
