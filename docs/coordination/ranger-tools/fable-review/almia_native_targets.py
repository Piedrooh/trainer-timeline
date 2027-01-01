#!/usr/bin/env python3
"""Groups the script natives of a locally unpacked Almia image by the game-state sub-object they reach.
Most natives are thin wrappers: they load the global context pointer, add a fixed offset and call one method.
For each native: module:index, handler, the context offset(s) it reads and the function(s) it calls.
Prints addresses, offsets and counts only.
usage: almia_native_targets.py <code-folder> <context pointer RAM hex> <module=tableRAMhex> [...] [--json out]"""
import sys, json, re, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image

def main():
    args = sys.argv[1:]; out = None
    if '--json' in args: i = args.index('--json'); out = args[i + 1]; del args[i:i + 2]
    img = Image(args[0], overlays=[0]); img.rtti(); img.build_call_index(); ctx = int(args[1], 16)
    res = []
    for spec in args[2:]:
        mod, tbl = spec.split('='); mod = int(mod); tbl = int(tbl, 16); idx = 0
        while True:
            h = img.u32(tbl + 4 * idx)
            if not img.is_code_ptr(h): break
            end = img.func_extent(h, 400); offs = []; calls = []; base = None; hi = {}
            for x in img.disasm(h, (end - h) // 4):
                op = x.op_str; v = img.literal(x)
                m = re.match(r'(\w+), (\w+), #0x1000$', op)
                if x.mnemonic == 'add' and m: hi[m.group(1)] = True
                m = re.match(r'(\w+), \[(\w+), #(0x[0-9a-f]+)\]$', op)
                if x.mnemonic == 'ldr' and m and hi.get(m.group(2)): offs.append(0x1000 + int(m.group(3), 16))
                if x.mnemonic in ('bl', 'b') and op.startswith('#'):
                    t = int(op[1:], 16)
                    if not (h <= t < end): calls.append(t)
                if x.mnemonic == 'ldr' and v is not None and img.is_code_ptr(v): calls.append(v)
            uses_ctx = any(img.literal(x) == ctx for x in img.disasm(h, (end - h) // 4))
            res.append(dict(id=f'0x{(mod << 10) | idx:04x}', module=mod, index=idx, handler=img.where(h), size=end - h,
                            ctx=uses_ctx, offsets=sorted(set(offs)), calls=[img.where(c) for c in calls])); idx += 1
        print('module', mod, 'natives', idx)
    by = collections.defaultdict(list)
    for r in res:
        for o in r['offsets']: by[o].append(r['id'])
    for o in sorted(by): print(f'context+0x{o:x}: {len(by[o])} natives', ' '.join(by[o][:40]))
    print('natives using the context pointer', sum(r['ctx'] for r in res), 'of', len(res))
    if out: json.dump(res, open(out, 'w'))

if __name__ == '__main__':
    main()
