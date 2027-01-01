#!/usr/bin/env python3
"""Decodes the wild-Pokémon behaviour dispatcher of Shadows of Almia (A:ov00+0x36124) in a locally unpacked image:
which routine each behaviour id runs, each routine's size and sub-state count, and which movement-pattern
routine each locomotion type selects (A:ov00+0x3A150). Prints ids, addresses and sizes only.
usage: almia_behaviour_table.py <code-folder>"""
import sys, re, os, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image
BASE = 0x0211C9E0

def table(img, f):
    end = img.func_extent(f, 4000); ins = list(img.disasm(f, (end - f) // 4)); t = [f'{x.mnemonic} {x.op_str}' for x in ins]
    i = next(k for k, s in enumerate(t) if s.startswith('addls pc, pc')); n = int(t[i - 1].split('#')[1], 0) + 1
    tg = [int(t[i + 2 + k].split('#')[1], 16) for k in range(n)]; order = sorted(set(tg)) + [end]; res = []
    for a in tg:
        nxt = min(x for x in order if x > a); call = None
        for x in img.disasm(a, min((nxt - a) // 4, 12)):
            if x.mnemonic == 'bl' and x.op_str.startswith('#'): call = int(x.op_str[1:], 16); break
        res.append(call)
    return res

def substates(img, f):
    end = img.func_extent(f, 4000); t = [f'{x.mnemonic} {x.op_str}' for x in img.disasm(f, (end - f) // 4)]
    sw = [int(t[i - 1].split('#')[1], 0) + 1 for i in range(1, len(t)) if t[i].startswith('addls pc, pc')]
    return end - f, sw

def main():
    img = Image(sys.argv[1], overlays=[0]); img.rtti(); img.build_call_index()
    beh = table(img, BASE + 0x36124); by = collections.defaultdict(list)
    for i, c in enumerate(beh): by[c].append(i)
    print('behaviour ids', len(beh), '-> distinct routines', len([c for c in by if c]))
    for c, ids in sorted(by.items(), key=lambda kv: kv[1][0]):
        if c is None: print('  ids', ids, '-> no routine'); continue
        size, sw = substates(img, c); print(f'  ids {ids} -> {img.where(c)} size {size} sub-state switches {sw}')
    loc = table(img, BASE + 0x3A150); by = collections.defaultdict(list)
    for i, c in enumerate(loc): by[c].append(i)
    print('locomotion types', len(loc), '-> distinct step routines', len(by))
    for c, ids in sorted(by.items(), key=lambda kv: kv[1][0]): print(f'  types {ids} -> {img.where(c) if c else None}')

if __name__ == '__main__':
    main()
