"""Pesquisadores e treinadores da Reserva (sprites de Pokémon Ranger, extraídas por Ragey).
Lê a folha de NPCs (set 5) e gera um atlas por personagem no mesmo formato dos Pokémon:
andar em 8 direções (quadro parado + um quadro 1 px mais alto, para o passo) e parado de frente."""
import json, numpy as np
from PIL import Image, ImageOps
SRC = '/home/claude/ranger/npc5.gif'; Q = json.load(open('/home/claude/ranger/npc5q.json'))
im = Image.open(SRC).convert('RGBA')
# linha da folha, área, nome no balão
NPCS = [('menino', 'centro', 'Visitante'), (5, 'campo', 'Treinador'), (11, 'floresta', 'Guarda-florestal'), (11, 'escura', 'Guarda-florestal')]
# Bruno, 28/12: só personagens genéricos (saíram Red, Leaf, May, Brock, Misty, Lance, Steven e os professores Carvalho e Birch)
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
    if row == 'menino':
        sh = Image.open('img/reserva/treinador/menino.png').convert('RGBA'); FW, FH = 24, 32
        lin = lambda r: [sh.crop((c * FW, r * FH, (c + 1) * FW, (r + 1) * FH)) for c in range(4)]
        dn, lf, rt, upw = lin(0), lin(1), lin(2), lin(3)
        rows8 = [dn, rt, rt, rt, upw, lf, lf, lf]
        walk = Image.new('RGBA', (FW * 4, FH * 8))
        for r, fs in enumerate(rows8):
            for c, f in enumerate(fs): walk.alpha_composite(f, (c * FW, r * FH))
        idle = Image.new('RGBA', (FW * 2, FH * 2))
        for r in range(2):
            for c in range(2): idle.alpha_composite(dn[1], (c * FW, r * FH))
        at = Image.new('RGBA', (FW * 4, FH * 10)); at.alpha_composite(walk, (0, 0)); at.alpha_composite(idle, (0, FH * 8))
        import hashlib; hs = hashlib.md5(at.tobytes()).hexdigest()[:8]
        fn = f'img/reserva/a/atlas/npc-{k}-{hs}.png'; at.save(fn, optimize=True); bb = dn[1].getbbox()
        out.append({'a': area, 'r': nome, 'x': [], 'npc': 1, 'at': [fn, at.width, at.height],
                    'w': [FW, FH, 4, [9, 9, 9, 9], pe(walk, FH), 0], 'i': [FW, FH, 2, [90, 90], pe(idle, FH), FH * 8],
                    'k': 1.15, 'lw': bb[2] - bb[0], 'ch': bb[3] - bb[1]})
        continue
    fr = [limpa(Q[row][i]) for i in range(5)]; FW, FH = 16, max(f.height for f in fr)
    def q(f):
        c = Image.new('RGBA', (FW, FH)); c.alpha_composite(f, ((FW - f.width) // 2, FH - f.height)); return c
    fr = [q(f) for f in fr]; esp = ImageOps.mirror
    # passos: quadros de andar da folha quando ela tem (pesquisador loiro); senão as pernas se alternam a partir do quadro parado
    REAL = {6: {0: 8, 2: 10, 4: 12}}
    def pernas(f, lado, dx):
        a = np.array(f); H = a.shape[0]; bb = f.getbbox(); y0 = bb[1] + int((bb[3] - bb[1]) * .7); cx = (bb[0] + bb[2]) // 2
        o = a.copy(); o[y0:] = 0; perna = a[y0:].copy()
        if dx:   # de lado: passo para a frente e para trás
            esq = perna.copy(); esq[:, cx:] = 0; dir_ = perna.copy(); dir_[:, :cx] = 0
            o[y0:] = np.roll(esq, -dx, 1) | 0; m = dir_[..., 3] > 0; o[y0:][m] = np.roll(dir_, dx, 1)[m] if False else dir_[m]
            o[y0:][np.roll(dir_, dx, 1)[..., 3] > 0] = np.roll(dir_, dx, 1)[np.roll(dir_, dx, 1)[..., 3] > 0]
        else:    # de frente ou de costas: uma perna sobe 2 px
            fica = perna.copy(); sobe = perna.copy()
            if lado: fica[:, :cx] = 0; sobe[:, cx:] = 0
            else: fica[:, cx:] = 0; sobe[:, :cx] = 0
            o[y0:] = fica; up = np.zeros_like(a); up[y0 - 2:H - 2] = sobe
            mk = up[..., 3] > 0; o[mk] = up[mk]
        return Image.fromarray(o)
    def ciclo(d):
        st = fr[d]; real = REAL.get(row, {}).get(d)
        if real is not None:
            w = q(limpa(Q[row][real])); return [w, st, esp(w) if d in (0, 4) else w, st]
        if d in (0, 4): return [pernas(st, 0, 0), st, pernas(st, 1, 0), st]
        if d == 2: return [pernas(st, 0, 1), st, pernas(st, 0, -1), st]
        return [pernas(st, 0, 0), st, pernas(st, 1, 0), st]
    cic = {d: ciclo(d) for d in range(5)}
    rows8 = [cic[0], [esp(f) for f in cic[1]], [esp(f) for f in cic[2]], [esp(f) for f in cic[3]], cic[4], cic[3], cic[2], cic[1]]
    walk = Image.new('RGBA', (FW * 4, FH * 8))
    for r, fs in enumerate(rows8):
        for c, f in enumerate(fs): walk.alpha_composite(f, (c * FW, r * FH))
    idle = Image.new('RGBA', (FW * 2, FH * 2))
    for r in range(2):
        for c in range(2): idle.alpha_composite(fr[0], (c * FW, r * FH))
    at = Image.new('RGBA', (FW * 4, FH * 10)); at.alpha_composite(walk, (0, 0)); at.alpha_composite(idle, (0, FH * 8))
    import hashlib; hs = hashlib.md5(at.tobytes()).hexdigest()[:8]
    fn = f'img/reserva/a/atlas/npc-{k}-{hs}.png'; at.save(fn, optimize=True)
    bb = fr[0].getbbox()
    out.append({'a': area, 'r': nome, 'x': [], 'npc': 1, 'at': [fn, at.width, at.height],
                'w': [FW, FH, 4, [9, 9, 9, 9], pe(walk, FH), 0], 'i': [FW, FH, 2, [90, 90], pe(idle, FH), FH * 8],
                'k': 1.15, 'lw': bb[2] - bb[0], 'ch': bb[3] - bb[1]})
json.dump(out, open('tools/reserva_npc.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), [o['r'] for o in out])
