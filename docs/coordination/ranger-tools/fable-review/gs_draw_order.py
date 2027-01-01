#!/usr/bin/env python3
"""Draw-order facts of the Guardian Signs field, read from a locally unpacked image (addresses and constants only):
 1. the sort key each map layer gets in the map constructor (G:arm9+0x13EE8);
 2. which overlay flag bit of a map block feeds which object layer (block loader G:arm9+0x14FB0);
 3. the draw-list insert routine (G:arm9+0xCE9C) and the default actor key method (G:arm9+0x106E8).
usage: gs_draw_order.py <code-folder>"""
import sys, re, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image

def s32(v): return v - (1 << 32) if v & (1 << 31) else v

def main():
    img = Image(sys.argv[1], overlays=[2]); img.rtti(); img.build_call_index()
    ctor = 0x02013EE8; end = img.func_extent(ctor, 400); reg = {}; keys = {}
    for x in img.disasm(ctor, (end - ctor) // 4):
        t = f'{x.mnemonic} {x.op_str}'; v = img.literal(x)
        m = re.match(r'mov (\w+), #(0x[0-9a-f]+|\d+)$', t)
        if m: reg[m.group(1)] = int(m.group(2), 0); continue
        if x.mnemonic == 'ldr' and v is not None: reg[x.op_str.split(',')[0]] = v; continue
        m = re.match(r'str (\w+), \[r4, #(0x[0-9a-f]+)\]$', t)
        if m and m.group(1) in reg and int(m.group(2), 16) in (0x5C, 0x14C, 0x178, 0x1A4, 0x1D0): keys[int(m.group(2), 16)] = reg[m.group(1)]
    names = {0x5C: 'Plane', 0x14C: 'Objects[0]', 0x178: 'Objects[1]', 0x1A4: 'Objects[2]', 0x1D0: 'Objects[3]'}
    print('layer sort keys (signed), ascending = drawn first = farthest:')
    for off, k in sorted(keys.items(), key=lambda kv: s32(kv[1])): print(f'  {names[off]:11s} key {k:#010x} ({s32(k)})')
    ld = 0x02014FB0; end = img.func_extent(ld, 1200); ins = [f'{x.mnemonic} {x.op_str}' for x in img.disasm(ld, (end - ld) // 4)]
    bit = [i for i, t in enumerate(ins) if re.match(r'add r0, r6, #4$', t)]; store = [i for i, t in enumerate(ins) if re.match(r'str r6, \[r1, #0x14\]$', t)]
    copy = [t for t in ins if re.match(r'mov r\d, #0x200$', t)]
    print('block loader: flag bit tested = layer counter + 4:', bool(bit), '| layer index stored in slot+0x14:', bool(store), '| 0x200-byte texture copies:', len(copy))
    print('  so overlay flag 0x10 -> Objects[0], 0x20 -> Objects[1], 0x40 -> Objects[2], 0x80 -> Objects[3]')
    ins = [f'{x.mnemonic} {x.op_str}' for x in img.disasm(0x0200CE9C, 18)]
    print('insert routine compares node+4 keys and stops at the first greater one (signed):', any(t.startswith('bgt') for t in ins), '| callers', len(img.call_idx.get(0x0200CE9C, [])))
    ins = [f'{x.mnemonic} {x.op_str}' for x in img.disasm(0x020106E8, 14)]
    print('default actor key = fixed override if set, else offset + (y >> 12):', any('asr #12' in t for t in ins) and any('#0x130' in t for t in ins))

if __name__ == '__main__':
    main()
