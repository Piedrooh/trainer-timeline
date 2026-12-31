"""Monta os quadros gravados pelo grava.cjs. Uso: python3 filme.py quadros.jsonl saida.mp4 [quadros soltos para conferir]"""
import sys, os, json, subprocess, textwrap
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/dados/'; FT = os.environ['FONTE']; VW, VH, Z = 480, 288, 2; I = {}; F = {}
def img(n):
    if n not in I: I[n] = Image.open(D + n).convert('RGBA')
    return I[n]
def fonte(p, w=800):
    if (p, w) not in F: F[(p, w)] = ImageFont.truetype(FT % w, p)
    return F[(p, w)]
def peca(q):
    s = img(q[0]).crop((round(q[1]), round(q[2]), round(q[1] + q[3]), round(q[2] + q[4]))); t = (max(1, round(q[7])), max(1, round(q[8])))
    if s.size != t: s = s.resize(t, 0)
    if q[10]: s = s.transpose(0)
    if q[9] < 1: a = np.array(s); a[..., 3] = a[..., 3] * q[9]; s = Image.fromarray(a)
    return s
def cola(o, s, x, y):
    cx, cy = max(0, -x), max(0, -y)
    if cx < s.width and cy < s.height and x < VW and y < VH: o.alpha_composite(s.crop((cx, cy, s.width, s.height)), (max(0, x), max(0, y)))
def quadro(lin):
    j = json.loads(lin); o = Image.new('RGBA', (VW, VH), '#04101f'); lz = None
    for q in j['o']:
        if lz is not None and q[11] != 'screen': o = tela(o, lz); lz = None
        if q[0][0] == '#': o.alpha_composite(Image.new('RGBA', (VW, VH), tuple(int(q[0][i:i + 2], 16) for i in (1, 3, 5)) + (round(q[9] * 255),))); continue
        if q[11] == 'multiply':
            s = img(q[0]).convert('RGB').transform((VW, VH), Image.EXTENT, (q[1], q[2], q[1] + q[3], q[2] + q[4]), Image.BILINEAR); o = Image.fromarray((np.array(o.convert('RGB')).astype(np.uint16) * np.array(s) // 255).astype(np.uint8)).convert('RGBA'); continue
        x, y = round(q[5]), round(q[6])
        if q[11] == 'screen':
            if lz is None: lz = np.zeros((VH + 48, VW + 48, 3), np.float32); base = q[0]
            s = np.array(peca(q[:9] + [1] + q[10:])).astype(np.float32); X, Y = x + 24, y + 24
            if 0 <= X <= VW + 24 and 0 <= Y <= VH + 24: lz[Y:Y + 24, X:X + 24] += (s[..., :3] * s[..., 3:] / 255)[:VH + 48 - Y, :VW + 48 - X] * q[9]
            continue
        if lz is not None: o = tela(o, lz); lz = None
        cola(o, peca(q), x, y)
    if lz is not None: o = tela(o, lz)
    g = o.convert('RGB').resize((VW * Z, VH * Z), 0); d = ImageDraw.Draw(g)
    def caixa(t, cx, base, f, cor, fundo, bord, larg=60):
        l = textwrap.wrap(t, larg); w = max(d.textlength(a, font=f) for a in l); hh = f.size * 1.3; h = hh * len(l); d.rounded_rectangle([cx - w / 2 - 16, base - h - 20, cx + w / 2 + 16, base], 14, fill=fundo, outline=bord, width=2)
        for i, a in enumerate(l): d.text((cx, base - h - 10 + hh * (i + .5)), a, font=f, fill=cor, anchor='mm')
        return base - h - 30
    if j['g']: caixa(j['g'], VW * Z / 2, 56, fonte(19), '#ffffff', '#0b2136', '#2e5d7d', 80)
    if j['f']: caixa(j['f'], VW * Z / 2, VH * Z - 26, fonte(19, 700), '#214e4b', '#fffef5', '#cfe5da', 52)
    elif j['a']: caixa(j['a'], VW * Z / 2, VH * Z - 26, fonte(20), '#ffffff', '#137f76', '#ffffff')
    return g.tobytes()
def tela(o, lz): a = np.array(o.convert('RGB')).astype(np.float32); return Image.fromarray(np.clip(255 - (255 - a) * (255 - lz[24:-24, 24:-24]) / 255, 0, 255).astype(np.uint8)).convert('RGBA')
if __name__ == '__main__':
    L = open(sys.argv[1]).read().splitlines(); soltos = [int(v) for v in sys.argv[3:]]
    if soltos:
        for i in soltos: Image.frombytes('RGB', (VW * Z, VH * Z), quadro(L[min(i, len(L) - 1)])).save(f'{sys.argv[2]}-{i}.png')
        sys.exit()
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{VW * Z}x{VH * Z}', '-r', '15', '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sys.argv[2]], stdin=subprocess.PIPE)
    with ProcessPoolExecutor(min(8, os.cpu_count())) as ex:
        for b in ex.map(quadro, L, chunksize=8): p.stdin.write(b)
    p.stdin.close(); print('ok', p.wait(), len(L))
