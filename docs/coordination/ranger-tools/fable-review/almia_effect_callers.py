#!/usr/bin/env python3
"""Which code creates each field effect in Shadows of Almia: call sites of the effect-creation routine
(A:ov00+0x2658C) grouped by the constant effect id they pass. Prints ids, addresses and owning classes only.
usage: almia_effect_callers.py <code-folder> [id ...]"""
import sys, os, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image
from const_calls import upward, const_arg

def main():
    img = Image(sys.argv[1], overlays=[0]); img.rtti(); img.build_call_index(); img.method_owner_index()
    want = [int(x, 0) for x in sys.argv[2:]]; by = collections.defaultdict(list)
    for c in img.call_idx.get(0x0211C9E0 + 0x2658C, []):
        try: v = const_arg(img, c, 'r1')
        except Exception: v = None
        own = sorted({f'{a}' for _, o in upward(img, img.func_of(c), depth=2) for a, b in o})[:3]
        by[v].append((img.where(c), img.where(img.func_of(c)), own))
    print('call sites', sum(len(v) for v in by.values()), '| per id', {k: len(v) for k, v in sorted(by.items(), key=lambda kv: (kv[0] is None, kv[0]))})
    for k in want:
        for x in by.get(k, []): print(' id', k, x)

if __name__ == '__main__':
    main()
