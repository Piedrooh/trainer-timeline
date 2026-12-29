"""Folhas de nado submersas que o Bruno fez no Gemini (29/12) a partir das folhas de andar do PMD.
Reduz cada uma para o tamanho original (amostra o centro de cada pixel), limpa a transparência
e grava tools/submerso_src/<nome>.png, que o reserva_formas.py usa como Walk."""
import numpy as np
from PIL import Image
ALVO = {'gyarados-s': (352, 1024), 'sharpedo': (256, 448), 'wishiwashi': (1344, 1024)}
for nome, (W, H) in ALVO.items():
    a = np.array(Image.open(f'tools/submerso_src/{nome}-gemini.png').convert('RGBA')).astype(float)
    sy = a.shape[0] / H; sx = a.shape[1] / W
    ys = ((np.arange(H) + .5) * sy).astype(int); xs = ((np.arange(W) + .5) * sx).astype(int)
    o = a[ys][:, xs].copy()
    o[..., 3] = np.where(o[..., 3] >= 128, 255, 0); o[o[..., 3] == 0, :3] = 0
    Image.fromarray(o.astype('uint8')).save(f'tools/submerso_src/{nome}.png', optimize=True)
    print(nome, a.shape, '->', (H, W), 'escala', round(sx, 3), round(sy, 3))
