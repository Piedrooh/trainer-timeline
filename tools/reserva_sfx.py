"""Efeitos curtos do PokeRanch de pacotes CC0 prontos.
Golpes: "37 hits/punches" de qubodup (OpenGameArt, CC0; cópia em github.com/Mcamento8/open-game-sfx-index) -> golpe-0..4.mp3
(os socos da Kenney ficaram abafados demais, Bruno 29/12).
Chamado dos humanos: question_002/003 -> oi-0/oi-1.mp3. Precisa dos zips abertos em /home/claude/kenney/."""
import os, subprocess, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = '/home/claude/kenney'
out = os.path.join(R, 'img/reserva/som/sfx'); os.makedirs(out, exist_ok=True)
def acha(n):
    if n.startswith('hit'): return f'/home/claude/sfxidx/audio/oga-hits-punches/hits/{n}.mp3.flac'
    return glob.glob(f'{K}/**/{n}.ogg', recursive=True)[0]
PARES = [(h, f'golpe-{i}') for i, h in enumerate(['hit09', 'hit12', 'hit18', 'hit31', 'hit23'])] + [('question_002', 'oi-0'), ('question_003', 'oi-1')]
for src, dst in PARES:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', acha(src), '-ac', '1', '-b:a', '96k', os.path.join(out, dst + '.mp3')], check=True)
print(len(PARES), 'efeitos')
