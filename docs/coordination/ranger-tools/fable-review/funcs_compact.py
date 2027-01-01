#!/usr/bin/env python3
"""Private helper: compact one-line listing of arbitrary functions (by RAM address) of a locally unpacked image.
Output is game code: never commit or publish it. usage: funcs_compact.py <code-folder> <overlay|-> <max ins> <hex addr>..."""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
code, ov, maxn = sys.argv[1], sys.argv[2], int(sys.argv[3])
img = Image(code, overlays=[] if ov == '-' else [int(ov)]); tis = img.rtti(); img.build_call_index(); img.method_owner_index()
vt = {v['addr']: d['name'] for d in tis.values() for v in d['vtables']}
for a in sys.argv[4:]:
    h = int(a, 16); end = min(img.func_extent(h, maxn), h + 4 * maxn); parts = []
    for ins in img.disasm(h, (end - h) // 4):
        if ins.address >= end: break
        s = f'{ins.mnemonic} {ins.op_str}'
        v = img.literal(ins)
        if v is not None: s = f"{ins.mnemonic} {ins.op_str.split(',')[0]},={vt.get(v, hex(v))}"
        if ins.mnemonic in ('bl', 'b') and ins.op_str.startswith('#'):
            t = int(ins.op_str[1:], 16)
            if img.seg(t) and not (h <= t < end):
                o = img.owners.get(t); s = f"{ins.mnemonic} {img.where(t)}" + (f'<{o[0][0]}::v{o[0][1]}>' if o else '')
        parts.append(s)
    print(f"{img.where(h)} owners={img.owners.get(h)}: " + ' | '.join(parts))
