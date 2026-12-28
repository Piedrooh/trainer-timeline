"""Pesquisadores e treinadores da Reserva (sprites de Pokémon Ranger, extraídas por Ragey).
Lê a folha de NPCs (set 5) e gera um atlas por personagem no mesmo formato dos Pokémon:
andar em 8 direções (quadro parado + um quadro 1 px mais alto, para o passo) e parado de frente."""
import json, numpy as np
from PIL import Image, ImageOps
SRC = '/home/claude/ranger/npc5.gif'; Q = json.load(open('/home/claude/ranger/npc5q.json'))
im = Image.open(SRC).convert('RGBA')
# linha da folha, área, nome no balão
NPCS = [(6, 'centro', 'Pesquisador da Reserva'), (7, 'centro', 'Pesquisador da Reserva'), (10, 'centro', 'Visitante'),
        (0, 'dojo', 'Red'), (1, 'jardim', 'Leaf'), (2, 'floresta', 'May'), (3, 'montanha', 'Brock'), (4, 'lago', 'Misty'),
        (5, 'campo', 'Treinador'), (8, 'vale', 'Lance'), (9, 'usina', 'Steven'), (11, 'escura', 'Guarda-florestal')]
def limpa(b):
    f = im.crop(tuple(b)); a = np.array(f); cor = a[0, 0, :3].copy()
    for c in [cor, (255, 0, 255), (0, 232, 248), (216, 248, 248)]:
        a[(a[..., :3] == np.array(c)).all(-1), 3] = 0
    return Image.fromarray(a)
def pe(img, fh):
    al = np.array(img)[..., 3] > 0; r = []
    for y in range(img.height // fh):
        ys = np.where(al[y * fh:(y + 1) * fh].any(1))[0]; r.append(int(fh - ys[-1] - 1) if len(ys) else 0)
    return r
out = []
for k, (row, area, nome) in enumerate(NPCS):
    fr = [limpa(Q[row][i]) for i in range(5)]; FW, FH = 16, max(f.height for f in fr)
    def q(f):
        c = Image.new('RGBA', (FW, FH)); c.alpha_composite(f, ((FW - f.width) // 2, FH - f.height)); return c
    fr = [q(f) for f in fr]; esp = ImageOps.mirror
    dirs = [fr[0], esp(fr[1]), esp(fr[2]), esp(fr[3]), fr[4], fr[3], fr[2], fr[1]]   # baixo, baixo-dir., dir., ..., baixo-esq.
    walk = Image.new('RGBA', (FW * 2, FH * 8))
    for r, f in enumerate(dirs):
        walk.alpha_composite(f, (0, r * FH)); walk.alpha_composite(f, (FW, r * FH - 1))
    idle = Image.new('RGBA', (FW * 2, FH * 2))
    for r in range(2):
        for c in range(2): idle.alpha_composite(fr[0], (c * FW, r * FH))
    at = Image.new('RGBA', (FW * 2, FH * 10)); at.alpha_composite(walk, (0, 0)); at.alpha_composite(idle, (0, FH * 8))
    fn = f'img/reserva/a/atlas/npc-{k}.png'; at.save(fn, optimize=True)
    bb = fr[0].getbbox()
    out.append({'a': area, 'r': nome, 'x': [], 'npc': 1, 'at': [fn, at.width, at.height],
                'w': [FW, FH, 2, [12, 12], pe(walk, FH), 0], 'i': [FW, FH, 2, [90, 90], pe(idle, FH), FH * 8],
                'k': 1.15, 'lw': bb[2] - bb[0], 'ch': bb[3] - bb[1]})
json.dump(out, open('tools/reserva_npc.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), [o['r'] for o in out])
