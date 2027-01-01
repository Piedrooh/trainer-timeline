#!/usr/bin/env python3
"""Finds where script native-function modules are registered in a locally unpacked image and dumps, to a PRIVATE
json, each module's table address and handler addresses (original tool; addresses only).
usage: native_tables.py <code-folder> <module table RAM hex> <interpreter func hex> <out.json> [overlay ids...]"""
import sys, json, struct
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
from const_calls import const_arg
folder, tbl, interp, out = sys.argv[1], int(sys.argv[2], 16), int(sys.argv[3], 16), sys.argv[4]
ovs = [int(x) for x in sys.argv[5:]] or [None]
result = {}
for ov in ovs:
    img = Image(folder, overlays=[] if ov is None else [ov]); img.rtti(); img.build_call_index(); img.method_owner_index()
    regs = sorted({img.func_of(r) for r in img.words.get(tbl, [])} - {interp})
    for reg in regs:
        for site in sorted(img.call_idx.get(reg, [])):
            seg = img.seg(site).name
            if ov is not None and seg == 'arm9' and ov != ovs[0]: continue   # arm9 sites once
            mod = const_arg(img, site, 'r0', back=12); tab = const_arg(img, site, 'r1', back=12)
            if mod is None or tab is None or not img.seg(tab): continue
            fns = []; a = tab
            while True:
                v = img.u32(a)
                if v is None or not (v == 0 or img.is_code_ptr(v) and img.seg(v & ~1)): break
                if v and (v & 3): break
                fns.append(v); a += 4
                if len(fns) > 1024: break
            while fns and fns[-1] == 0: fns.pop()
            key = f'{mod}'
            if key not in result or len(fns) > len(result[key]['handlers']):
                result[key] = dict(module=mod, table=tab, table_where=img.where(tab), registered_at=img.where(site), overlay=ov, handlers=fns)
    print('overlay', ov, 'registration functions', [img.where(r) for r in regs])
for k, v in sorted(result.items(), key=lambda kv: int(kv[0])):
    print(f"module {v['module']:2d}: table {v['table_where']} ({len(v['handlers'])} slots, {sum(1 for h in v['handlers'] if h)} non-null) registered at {v['registered_at']} (overlay {v['overlay']})")
json.dump(result, open(out, 'w'), indent=1)
