#!/usr/bin/env python3
"""Copies the .fsb script containers of a local Shadows of Almia ROM into a PRIVATE folder, one sub-folder per
script category, for structural statistics. Nothing here is meant to leave the private workspace."""
import sys, os, pathlib
sys.path.append(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..'))
from catalog_maps import read_fs
rom, out = pathlib.Path(sys.argv[1]), sys.argv[2]
_, code, files = read_fs(rom)
n = 0
with rom.open('rb') as f:
    for name, s, e in files:
        if name.startswith('data/Script/') and name.endswith('.fsb'):
            parts = name.split('/'); cat = parts[2]
            sub = parts[3] if cat == 'battle' and len(parts) > 4 else ''
            d = os.path.join(out, cat); os.makedirs(d, exist_ok=True)
            f.seek(s); open(os.path.join(d, '__'.join(parts[3:])), 'wb').write(f.read(e - s)); n += 1
print('fsb files', n, 'game', code)
