"""Sons de ambiente do PokeRanch, tirados do Moodist (github.com/remvze/moodist; sons CC0 e Pixabay Content License).
Reencoda em mp3 mono 64 kbps para img/reserva/som/amb/. Precisa do clone em /home/claude/remvze/moodist."""
import os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/remvze/moodist/public/sounds'
SONS = {'passaros': 'animals/birds', 'grilos': 'animals/crickets', 'sapos': 'animals/frog',
        'vento': 'nature/wind', 'vento-forte': 'nature/howling-wind', 'vento-arvores': 'nature/wind-in-trees',
        'rio': 'nature/river', 'fogueira': 'nature/campfire', 'gotas': 'nature/droplets',
        'chuva': 'rain/light-rain', 'chuva-forte': 'rain/heavy-rain', 'trovao': 'rain/thunder',
        'sinos': 'things/wind-chimes', 'zumbido': 'places/laboratory'}
out = os.path.join(R, 'img/reserva/som/amb'); os.makedirs(out, exist_ok=True)
for k, v in SONS.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(SRC, v + '.mp3'), '-ac', '1', '-ar', '44100', '-b:a', '64k', os.path.join(out, k + '.mp3')], check=True)
print(len(SONS), 'sons')
