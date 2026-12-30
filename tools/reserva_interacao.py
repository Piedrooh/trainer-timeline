"""Peças da Fase 4 (chamar, seguir e brincar; Bruno, 30/12), todas prontas:
- img/reserva/fx/itens.png: bola, coração, nota e laço, células de 16x16 recortadas da folha
  "Pokémon Mystery Dungeon Explorers of Time/Darkness - Items" (ripada por Null e redblueyellow) que o Bruno subiu no Drive (tools/fx_src/itens.png);
- img/reserva/som/sfx/bola-*.mp3: Impact Sounds da Kenney (CC0), zip aberto em /home/claude/kenney/imp."""
import os, subprocess
from PIL import Image
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = Image.open('tools/fx_src/itens.png').convert('RGBA'); FUNDO = (0, 128, 128)
PECAS = [(45, 292, 58, 305), (146, 311, 159, 322), (87, 24, 97, 37), (256, 366, 271, 380)]   # bola, coração, nota, laço
o = Image.new('RGBA', (16 * len(PECAS), 16))
for i, (a, b, c, d) in enumerate(PECAS):
    p = F.crop((a, b, c + 1, d + 1)); q = p.load()
    for y in range(p.height):
        for x in range(p.width):
            if q[x, y][:3] == FUNDO: q[x, y] = (0, 0, 0, 0)
    o.paste(p, (16 * i + (16 - p.width) // 2, (16 - p.height) // 2))
o.save('img/reserva/fx/itens.png')
K = '/home/claude/kenney/imp/Audio/'
for src, dst in [('impactGeneric_light_000', 'bola-quica'), ('impactSoft_medium_000', 'bola-pega')]:
    if os.path.exists(K + src + '.ogg'):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', K + src + '.ogg', '-ac', '1', '-b:a', '96k', f'img/reserva/som/sfx/{dst}.mp3'], check=True)
