#!/usr/bin/env python3
"""For a target function in a local NDS image, lists call sites with the constant loaded into an argument
register just before the call, and the RTTI class owning the calling virtual method (original tool)."""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image

def const_arg(img, site, reg, back=10):
    val = None
    window = []
    for b in range(back, 0, -1):          # shrink the window until it decodes cleanly up to the call site
        window = [i for i in img.disasm(site - 4 * b, b) if i.address < site]
        if window and window[-1].address == site - 4: break
    for ins in window:
        ops = ins.op_str.replace(' ', '').split(',')
        if ops and ops[0] == reg:
            if ins.mnemonic in ('mov', 'movs') and len(ops) == 2 and ops[1].startswith('#'): val = int(ops[1][1:], 0)
            elif ins.mnemonic == 'mvn' and len(ops) == 2 and ops[1].startswith('#'): val = ~int(ops[1][1:], 0)
            elif ins.mnemonic.startswith('ldr') and img.literal(ins) is not None: val = img.literal(ins)
            else: val = None
    return val

def upward(img, f, depth=2, seen=None):
    seen = seen if seen is not None else set()
    if f in seen: return []
    seen.add(f)
    if f in img.owners: return [(f, img.owners[f])]
    if depth == 0: return []
    out = []
    for c in img.call_idx.get(f, []): out += upward(img, img.func_of(c), depth - 1, seen)
    return out

if __name__ == '__main__':
    folder, ovs, target, reg = sys.argv[1], [int(x) for x in sys.argv[2].split(',') if x], int(sys.argv[3], 16), sys.argv[4]
    img = Image(folder, overlays=ovs); img.rtti(); img.build_call_index(); img.method_owner_index()
    for site in sorted(img.call_idx.get(target, [])):
        f = img.func_of(site); own = upward(img, f)
        names = sorted({f'{c}::v{s}' for _, o in own for c, s in o})
        print(img.where(site), 'in', img.where(f), reg, '=', const_arg(img, site, reg), names[:6])
