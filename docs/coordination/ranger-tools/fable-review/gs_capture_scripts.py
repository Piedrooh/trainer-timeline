#!/usr/bin/env python3
"""Copies, inside a PRIVATE folder, the Guardian Signs script containers (from gs_scripts.py) that call a given
native module, and prints how many there are. Module 7 is the capture module (original tool; counts only).
usage: gs_capture_scripts.py <Guardian-Scripts folder> <output folder> [module=7]"""
import sys, os, shutil
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D
src, dst = sys.argv[1], sys.argv[2]; module = int(sys.argv[3]) if len(sys.argv) > 3 else 7
os.makedirs(dst, exist_ok=True); total = hits = 0; ids = []
for fn in sorted(os.listdir(src)):
    if not fn.endswith('.bin'): continue
    try: words, exports, _ = D.load(os.path.join(src, fn))
    except Exception: continue
    total += 1
    if any(x[1] == 0x01 and (x[3] >> 10) == module for x in D.decode(words)):
        hits += 1; ids.append(int(fn[:5])); shutil.copy(os.path.join(src, fn), os.path.join(dst, fn))
print('scripts', total, f'calling module {module}:', hits, 'id range', (min(ids), max(ids)) if ids else None)
