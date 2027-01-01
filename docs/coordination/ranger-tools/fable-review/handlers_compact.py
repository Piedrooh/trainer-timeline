#!/usr/bin/env python3
"""Private helper: prints chosen native handlers of a locally unpacked image in a compact one-line form so a
reviewer can read them locally. Output is game code: never commit or publish it.
usage: handlers_compact.py <code-folder> <overlay> <profile.json from native_profile.py> [max instructions]"""
import sys, json
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
code, ov, prof = sys.argv[1], int(sys.argv[2]), json.load(open(sys.argv[3])); maxn = int(sys.argv[4]) if len(sys.argv) > 4 else 60
img = Image(code, overlays=[ov]); tis = img.rtti(); img.build_call_index(); img.method_owner_index()
vt = {v['addr']: d['name'] for d in tis.values() for v in d['vtables']}
for r in prof:
    h = r['handler_ram']
    if not h: print(r['id'], 'no handler'); continue
    end = img.func_extent(h, maxn); parts = []
    for ins in img.disasm(h, (end - h) // 4):
        if ins.address >= end: break
        s = f'{ins.mnemonic} {ins.op_str}'.replace('  ', ' ')
        v = img.literal(ins)
        if v is not None: s = f"{ins.mnemonic} {ins.op_str.split(',')[0]},={vt.get(v, hex(v))}"
        if ins.mnemonic in ('bl', 'b') and ins.op_str.startswith('#'):
            t = int(ins.op_str[1:], 16); o = img.owners.get(t)
            s = f"{ins.mnemonic} {img.where(t)}" + (f'<{o[0][0]}::v{o[0][1]}>' if o else '') + f'[{img.func_extent(t, 3000) - t}b]' if img.seg(t) else s
        parts.append(s)
    print(f"{r['id']} argc={r['argc']} @{r['handler']}: " + ' | '.join(parts))
