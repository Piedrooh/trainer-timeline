#!/usr/bin/env python3
"""Decodes a 'create object by type id' routine of a locally unpacked image: for each case of its jump table,
reports which RTTI class gets constructed (vtable stored inline or through a constructor). Original tool; prints
case numbers, class names and allocation sizes only.
usage: factory_map.py <code-folder> <overlay> <function hex>"""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
from switches import switches
code, ov, f = sys.argv[1], int(sys.argv[2]), int(sys.argv[3], 16)
img = Image(code, overlays=[ov]); tis = img.rtti(); img.build_call_index(); img.method_owner_index()
vt = {v['addr']: d['name'] for d in tis.values() for v in d['vtables']}
depth = {d['name']: len(img.ancestry(ti)) for ti, d in tis.items()}
def ctor_class(a):
    best = None; end = img.func_extent(a, 120)
    for ins in img.disasm(a, (end - a) // 4):
        if ins.address >= end: break
        v = img.literal(ins)
        if v in vt and (best is None or depth[vt[v]] >= depth[best]): best = vt[v]
    return best
for site, ncase, ndist, targets in switches(img, f):
    print(f'switch at {img.where(site)}: {ncase} cases')
    order = sorted(set(targets))
    for k, t in enumerate(targets):
        nxt = min([x for x in order if x > t] + [img.func_extent(f, 4000)])
        cls = None; alloc = None
        for ins in img.disasm(t, (nxt - t) // 4):
            if ins.address >= nxt: break
            v = img.literal(ins)
            if v in vt and (cls is None or depth[vt[v]] >= depth.get(cls, 0)): cls = vt[v]
            if ins.mnemonic == 'mov' and ins.op_str.startswith('r0, #') and alloc is None: alloc = int(ins.op_str.split('#')[1], 0)
            if ins.mnemonic == 'bl' and ins.op_str.startswith('#'):
                c = ctor_class(int(ins.op_str[1:], 16))
                if c and (cls is None or depth[c] >= depth.get(cls, 0)): cls = c
        print(f'   type {k:2d} -> {cls}  (alloc {alloc})')
