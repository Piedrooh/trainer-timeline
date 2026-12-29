"""Efeitos curtos do PokeRanch tirados dos pacotes CC0 da Kenney (Impact Sounds e Interface Sounds).
Golpes: impactPunch_medium_000..004 -> img/reserva/som/sfx/golpe-0..4.mp3.
Chamado dos humanos: question_002/003 -> oi-0/oi-1.mp3. Precisa dos zips abertos em /home/claude/kenney/."""
import os, subprocess, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = '/home/claude/kenney'
out = os.path.join(R, 'img/reserva/som/sfx'); os.makedirs(out, exist_ok=True)
def acha(n): return glob.glob(f'{K}/**/{n}.ogg', recursive=True)[0]
PARES = [(f'impactPunch_medium_00{i}', f'golpe-{i}') for i in range(5)] + [('question_002', 'oi-0'), ('question_003', 'oi-1')]
for src, dst in PARES:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', acha(src), '-ac', '1', '-b:a', '96k', os.path.join(out, dst + '.mp3')], check=True)
print(len(PARES), 'efeitos')
