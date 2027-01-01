#!/usr/bin/env python3
"""For a small 'map a code to a value' routine in a locally unpacked image, prints which constant each case of
its jump table returns (original tool; prints case numbers and constants only).
usage: switch_returns.py <code-folder> <overlay|-> <function hex> [...]"""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
from switches import switches
from const_calls import upward
code, ov = sys.argv[1], sys.argv[2]
img = Image(code, overlays=[] if ov == '-' else [int(ov)]); img.rtti(); img.build_call_index(); img.method_owner_index()
for a in sys.argv[3:]:
    f = int(a, 16)
    callers = sorted({img.where(img.func_of(c)) for c in img.call_idx.get(f, [])})
    own = sorted({f'{c}::v{s}' for c0 in img.call_idx.get(f, []) for _, o in upward(img, img.func_of(c0), depth=2) for c, s in o})[:6]
    print(f'{img.where(f)} callers {callers[:6]} owners-of-callers {own}')
    for site, ncase, ndist, targets in switches(img, f):
        vals = []
        for t in targets:
            v = None
            for ins in img.disasm(t, 6):
                ops = ins.op_str.replace(' ', '').split(',')
                if ins.mnemonic == 'mov' and ops[0] == 'r0' and ops[1].startswith('#'): v = int(ops[1][1:], 0)
                if ins.mnemonic == 'mvn' and ops[0] == 'r0' and ops[1].startswith('#'): v = ~int(ops[1][1:], 0)
                if ins.mnemonic in ('bx', 'pop', 'b') or ins.mnemonic.startswith('ldm'): break
            vals.append(v)
        print(f'   {ncase} cases -> returned constants by case: {vals}')
