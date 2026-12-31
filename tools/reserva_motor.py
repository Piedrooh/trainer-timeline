#!/usr/bin/env python3
"""Motor da lancha do Lago (Bruno, 31/12): img/reserva/som/sfx/motor-lancha.mp3.
Arquivo pronto: motorboat_engine.ogg, do mod Motorboat de APercy (github.com/APercy/motorboat, licença MIT), que já é uma volta curta.
Só acerta a emenda, iguala o volume e repete a volta 3 vezes, para o jogo repetir um trecho do meio sem o silêncio que o mp3 põe nas pontas.
Uso: python3 tools/reserva_motor.py <clone do motorboat>. Imprime a duração da volta, usada em motorAudio (tt.js)."""
import subprocess, sys
import numpy as np
SR, XF = 44100, 3528
b = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1] + '/sounds/motorboat_engine.ogg', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
x = np.frombuffer(b, np.float32); P = len(x) - XF; y = x[:P].copy(); t = np.linspace(0, np.pi / 2, XF)
y[:XF] = x[:XF] * np.sin(t) + x[P:] * np.cos(t); y *= .1 / np.sqrt((y ** 2).mean()); assert abs(y).max() < 1
out = np.tile(y, 3).astype(np.float32).tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '128k', 'img/reserva/som/sfx/motor-lancha.mp3'], input=out, check=True)
print('volta', P / SR)
