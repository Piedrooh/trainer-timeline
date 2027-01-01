#!/usr/bin/env python3
"""Who asks the Guardian Signs placement data for each layer type (accessor G:arm9+0x3FDD8(group, type)) in a
locally unpacked image. Prints layer type numbers, call-site counts and the RTTI classes that own the callers.
usage: gs_layer_users.py <code-folder>"""
import sys, os, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image
from const_calls import upward, const_arg
TYPES = {1: 'Enemy', 2: 'Npc', 3: 'Object', 4: 'EventRect', 5: 'StartPoint', 6: 'RunawayPoint', 8: 'FloorAttribute', 9: 'WallAttribute', 10: 'Shadow'}

def main():
    tot = collections.defaultdict(set)
    for ov in (2, 3):
        img = Image(sys.argv[1], overlays=[ov]); img.rtti(); img.build_call_index(); img.method_owner_index()
        for c in img.call_idx.get(0x0203FDD8, []):
            if ov == 3 and c < 0x020D0000: continue
            try: v = const_arg(img, c, 'r1')
            except Exception: v = None
            own = tuple(sorted({a for _, o in upward(img, img.func_of(c), depth=2) for a, b in o})[:3])
            tot[v].add((f'ov{ov:02d}', img.where(img.func_of(c)), own))
    for v, sites in sorted(tot.items(), key=lambda kv: (kv[0] is None, kv[0])):
        print(f'type {v} {TYPES.get(v, "?"):14s} call sites {len(sites)}:', sorted(sites)[:5])

if __name__ == '__main__':
    main()
