#!/usr/bin/env python3
"""Private helper: prints an annotated ARM listing of ONE function from a locally unpacked image so that a
reviewer can read it on their own machine. Its output is game code: never commit, paste or publish it.
usage: private_listing.py <code-folder> <overlay ids, comma or empty> <address hex> [max instructions]"""
import sys; sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
folder=sys.argv[1]; ovs=[int(x) for x in sys.argv[2].split(',') if x!='']; addr=int(sys.argv[3],16); maxn=int(sys.argv[4]) if len(sys.argv)>4 else 400
img=Image(folder, overlays=ovs)
tis=img.rtti(); img.build_call_index(); img.method_owner_index()
vt={v['addr']:d['name'] for d in tis.values() for v in d['vtables']}
end=img.func_extent(addr, maxn)
print(f'func {addr:08x}..{end:08x} ({(end-addr)//4} ins) owners={img.owners.get(addr)} callers={len(img.call_idx.get(addr,[]))}')
for ins in img.disasm(addr,(end-addr)//4):
    if ins.address>=end: break
    note=''
    v=img.literal(ins)
    if v is not None:
        note=f' ; ={v:#x}'
        if v in vt: note+=f' vtable<{vt[v]}>'
        elif v in tis: note+=f' typeinfo<{tis[v]["name"]}>'
        else:
            s=img.cstr(v) if img.seg(v) else None
            if s and len(s)>=4 and all(32<=ord(c)<127 for c in s): note+=f' "{s[:40]}"'
    if ins.mnemonic in('bl','blx') and ins.op_str.startswith('#'):
        t=int(ins.op_str[1:],16)
        o=img.owners.get(t)
        if o: note+=f' ; {o[0][0]}::v{o[0][1]}'
    print(f'{ins.address:08x}  {ins.mnemonic:7s} {ins.op_str}{note}')
