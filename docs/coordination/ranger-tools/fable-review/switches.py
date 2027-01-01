#!/usr/bin/env python3
"""Finds ARM jump-table switches (cmp rX,#N ; addls pc,pc,rX,lsl #2) inside the virtual methods of chosen RTTI
classes and their direct local callees. Reports case counts and distinct targets only (original tool)."""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image

def switches(img, f):
    end = img.func_extent(f, 4000); prev = None; out = []
    ins_list = list(img.disasm(f, (end - f) // 4))
    for k, ins in enumerate(ins_list):
        if ins.address >= end: break
        if ins.mnemonic == 'addls' and ins.op_str.replace(' ', '').startswith('pc,pc,'):
            n = None
            for back in ins_list[max(0, k - 4):k][::-1]:
                if back.mnemonic == 'cmp' and '#' in back.op_str:
                    n = int(back.op_str.split('#')[1], 0); break
            if n is None: continue
            targets = []
            for j in range(n + 1):
                w = img.u32(ins.address + 8 + 4 * j)
                off = w & 0xffffff
                if off & 0x800000: off -= 0x1000000
                targets.append((ins.address + 8 + 4 * j + 8 + off * 4) & 0xffffffff)
            default = ins_list[k + 1] if k + 1 < len(ins_list) else None
            out.append((ins.address, n + 1, len(set(targets)), targets))
    return out

if __name__ == '__main__':
    folder, ovs = sys.argv[1], [int(x) for x in sys.argv[2].split(',') if x]
    img = Image(folder, overlays=ovs); img.rtti(); img.build_call_index(); img.method_owner_index()
    local = {s.name for s in img.segs if s.name != 'arm9'}
    for cls in sys.argv[3:]:
        ti = img.class_by_name[cls]; seen = set()
        print('##', cls, 'ancestry', img.ancestry(ti)[1:])
        for vt in img.tis[ti]['vtables']:
            for slot, fn in enumerate(vt['fns']):
                todo = [(fn & ~1, f'v{slot}')]
                for site, t in img.calls(fn & ~1, img.func_extent(fn & ~1, 4000)):
                    sg = img.seg(t)
                    if sg and sg.name in local and t not in img.owners: todo.append((t, f'v{slot}>callee'))
                for f, tag in todo:
                    if f in seen: continue
                    seen.add(f)
                    for site, ncase, ndist, targets in switches(img, f):
                        print(f'   {tag} func {img.where(f)} switch at {img.where(site)}: {ncase} cases, {ndist} distinct targets')
