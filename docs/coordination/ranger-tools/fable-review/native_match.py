#!/usr/bin/env python3
"""Matches native handlers between two locally unpacked images by the shape of their code (mnemonics and
immediate operands, ignoring addresses), so labels established in one game can be carried to the other.
Prints ids and similarity only (original tool). usage: native_match.py <profileA.json> <codeA> <ovA> <profileB.json> <codeB> <ovB> <tablesA json of all handlers>"""
import sys, json, re
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image

def shape(img, h, depth=1):
    if not h or not img.seg(h): return ()
    end = img.func_extent(h, 200); out = []
    for ins in img.disasm(h, (end - h) // 4):
        if ins.address >= end: break
        ops = re.sub(r'#0x2[0-9a-f]{6}', '#ADDR', ins.op_str)
        if ins.mnemonic in ('bl', 'b', 'blx') and ins.op_str.startswith('#'):
            t = int(ins.op_str[1:], 16)
            inner = shape(img, t, depth - 1) if depth > 0 and img.seg(t) and not (h <= t < end) else ()
            out.append((ins.mnemonic, 'CALL', len(inner)))
        elif 'pc' in ops and ins.mnemonic.startswith('ldr'): out.append((ins.mnemonic, ops.split(',')[0], 'LIT'))
        else: out.append((ins.mnemonic, ops))
    return tuple(out)

def sim(a, b):
    if not a or not b: return 0.0
    import difflib
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()

if __name__ == '__main__':
    pa, ca, oa, pb, cb, ob = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5], int(sys.argv[6])
    A = json.load(open(pa)); B = json.load(open(pb))
    ia = Image(ca, overlays=[oa]); ia.rtti(); ia.build_call_index()
    ib = Image(cb, overlays=[ob]); ib.rtti(); ib.build_call_index()
    sa = {r['id']: (shape(ia, r['handler_ram']), r['argc']) for r in A}
    for r in B:
        sb = shape(ib, r['handler_ram'])
        best = sorted(((sim(sb, s), k) for k, (s, argc) in sa.items() if argc == r['argc']), reverse=True)[:1]
        tag = f'{best[0][1]} sim={best[0][0]:.2f}' if best else '-'
        print(f"{r['id']} argc={r['argc']} calls={r['calls']} handler={r['handler']} size={r['size']} best-match-in-A: {tag}")
