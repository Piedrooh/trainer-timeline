"""Sons de ambiente do PokeRanch, tirados do Moodist (github.com/remvze/moodist; sons CC0 e Pixabay Content License).
Reencoda em mp3 mono 64 kbps para img/reserva/som/amb/. Precisa do clone em /home/claude/remvze/moodist."""
import os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/remvze/moodist/public/sounds'
SONS = {'grilos': 'animals/crickets', 'sapos': 'animals/frog',
        'vento': 'nature/wind', 'vento-forte': 'nature/howling-wind', 'vento-arvores': 'nature/wind-in-trees',
        'rio': 'nature/river', 'fogueira': 'nature/campfire', 'gotas': 'nature/droplets',
        'sinos': 'things/wind-chimes', 'chuva': 'rain/light-rain', 'chuva-forte': 'rain/heavy-rain', 'trovao': 'rain/thunder',
        'zumbido': 'places/laboratory'}
out = os.path.join(R, 'img/reserva/som/amb'); os.makedirs(out, exist_ok=True)
# vento nas árvores: o original é chiado nos agudos e "estourava" (Bruno, 29/12): corta acima de 4,5 kHz, baixa 4 dB e grava em 128 kbps
FILTRO = {'vento-arvores': (['-af', 'lowpass=f=4500,volume=-4dB'], '128k')}
for k, v in SONS.items():
    af, br = FILTRO.get(k, ([], '64k'))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(SRC, v + '.mp3'), '-ac', '1', '-ar', '44100'] + af + ['-b:a', br, os.path.join(out, k + '.mp3')], check=True)
print(len(SONS), 'sons')
