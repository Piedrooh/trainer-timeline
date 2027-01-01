#!/usr/bin/env python3
"""Structure of the script natives and command paths that drive Guardian Signs capture fights, in a locally
unpacked image (overlay 3 loaded at 0x020D00C0):
  0x2000  Pokémon command      G:ov03+0x2D6A8   selector in argument 0, Pokémon object in argument 1
  0x2001  player query         G:ov03+0x2DD7C   query id in argument 0
  0x2400  skill/effect command G:arm9+0x570EC   selector in argument 0, skill object in argument 1
  command executor of the Pokémon   G:ov03+0x22634 (switch at +0x22668)
  command executor of the player    G:ov03+0x137B4
For every selector it prints the routine reached and, for Pokémon commands, the command code that routine writes
into the packet handed to the command manager. Addresses and counts only; no game code or data is printed.
usage: gs_capture_ops.py <code-folder>"""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image

OV3 = 0x020D00C0
NATIVES = [('0x2000 Pokémon command', OV3 + 0x2D6A8), ('0x2001 player query', OV3 + 0x2DD7C), ('0x2400 skill/effect command', 0x02000000 + 0x570EC)]


def switch_at(img, f, end, start=0):
    """First `addls pc, pc, rX, lsl #2` at or after instruction index `start`: (index, [targets], default branch)."""
    ins = list(img.disasm(f, (end - f) // 4)); t = [f'{x.mnemonic} {x.op_str}' for x in ins]
    for i in range(max(start, 1), len(t)):
        if t[i].startswith('addls pc, pc'):
            k = i - 1
            while k >= 0 and not t[k].startswith('cmp'): k -= 1
            n = int(t[k].split('#')[1], 0) + 1
            return i, [int(t[i + 2 + j].split('#')[1], 16) for j in range(n)], ins[i + 1]
    return None, [], None


def first_call(img, a, stop):
    n = 0
    for x in img.disasm(a, max(1, min((stop - a) // 4, 40))):
        n += 1
        if x.mnemonic == 'bl' and x.op_str.startswith('#'): return int(x.op_str[1:], 16)
        if x.mnemonic.startswith('pop') and 'pc' in x.op_str: break
        if x.mnemonic == 'b' and x.op_str.startswith('#') and n > 1: break
    return None


def packet_codes(img, call):
    """Constants stored in byte 1 of a packet that the routine submits (packet base = `add r1, sp, #N`)."""
    e = img.func_extent(call, 800); t = [f'{x.mnemonic} {x.op_str}' for x in img.disasm(call, (e - call) // 4)]
    bases = {int(m.group(1), 0) for s in t for m in [re.match(r'add r1, sp, #(0x[0-9a-f]+|\d+)', s)] if m}
    reg = {}; codes = set()
    for s in t:
        m = re.match(r'mov(?:ne|eq)? (\w+), #(0x[0-9a-f]+|\d+)$', s)
        if m: reg[m.group(1)] = int(m.group(2), 0)
        m = re.match(r'strb(?:ne|eq)? (\w+), \[sp, #(0x[0-9a-f]+|\d+)\]', s)
        if m and (int(m.group(2), 0) - 1) in bases and m.group(1) in reg: codes.add(reg[m.group(1)])
    return sorted(codes)


def main():
    img = Image(sys.argv[1], overlays=[3]); img.rtti(); img.build_call_index()
    for label, f in NATIVES:
        end = img.func_extent(f, 6000); i, tg, dflt = switch_at(img, f, end)
        default = int(dflt.op_str[1:], 16); order = sorted(set(tg) | {end})
        live = [k for k, a in enumerate(tg) if a != default]; routines = collections.Counter(); by_code = collections.defaultdict(list)
        print(f'{label}: {img.where(f)} size {end - f}, selector values 0..{len(tg) - 1}, handled {len(live)}')
        for k in live:
            nxt = min(x for x in order if x > tg[k]); call = first_call(img, tg[k], nxt); routines[call] += 1; extra = ''
            if label.startswith('0x2000') and call and img.seg(call) and img.seg(call).name == 'ov03':
                codes = packet_codes(img, call)
                if codes: extra = f' -> packet command code {codes}'
                for c in codes: by_code[c].append(k)
            print(f'   {k:3d} -> {img.where(call) if call else "inline (reads or writes a field)"}{extra}')
        print(f'   distinct routines {len([c for c in routines if c])}, inline cases {routines[None]}')
        if by_code: print('   command code <- selector values', {c: v for c, v in sorted(by_code.items())})
        j, tg2, _ = switch_at(img, f, end, (i or 0) + len(tg) + 2)
        if tg2: print(f'   second selector on the per-player path: values 0..{len(tg2) - 1}, distinct targets {len(set(tg2))}')
    ex = OV3 + 0x22634; end = img.func_extent(ex, 3000); i, tg, dflt = switch_at(img, ex, end); default = int(dflt.op_str[1:], 16)
    print(f'Pokémon command executor {img.where(ex)}: codes 0..{len(tg) - 1}, with a case of their own {[k for k, a in enumerate(tg) if a != default]}')
    ex = OV3 + 0x137B4; end = img.func_extent(ex, 3000); i, tg, dflt = switch_at(img, ex, end); default = int(dflt.op_str[1:], 16)
    print(f'player command executor {img.where(ex)}: codes 0x81..{0x81 + len(tg) - 1:#x}, with a case of their own {[hex(0x81 + k) for k, a in enumerate(tg) if a != default]}')


if __name__ == '__main__':
    main()
