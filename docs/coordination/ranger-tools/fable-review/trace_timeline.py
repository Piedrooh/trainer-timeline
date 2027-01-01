#!/usr/bin/env python3
"""Turns a PRIVATE native-call trace (emu_native_trace.py) into a compact timeline per script object: consecutive
polls of the same native are folded into one entry with its frame span. Prints ids, arguments and frame numbers.
usage: trace_timeline.py <trace.json> [names.json] [--vm hex] [--max N]"""
import sys, json
t = json.load(open(sys.argv[1])); names = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else {}
only = int(sys.argv[sys.argv.index('--vm') + 1], 16) if '--vm' in sys.argv else None
mx = int(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 80
def s32(v): return v - (1 << 32) if v & (1 << 31) else v
byvm = {}
for f, vm, nid, args in t['calls']: byvm.setdefault(vm, []).append((f, nid, [s32(a) for a in args]))
for vm, cs in byvm.items():
    if only is not None and vm != only: continue
    print(f'vm {vm:#x} script {t["scripts"].get(hex(vm), [])[:1]} calls {len(cs)}')
    out = []; i = 0
    while i < len(cs):
        f, nid, args = cs[i]; j = i
        while j + 1 < len(cs) and cs[j + 1][1] == nid and cs[j + 1][2] == args and cs[j + 1][0] - cs[j][0] <= 1: j += 1
        nm = names.get(f'{nid:#06x}', f'N_{nid:04x}')
        if nm in ('dbg', 'fxmul', 'cos', 'sin', 'fx2int'): i = j + 1; continue
        span = f'f{f}' if j == i else f'f{f}..f{cs[j][0]} ({cs[j][0] - f + 1} polls)'
        out.append(f'{span}: {nm}({", ".join(str(a) for a in args)})'); i = j + 1
    for line in out[:mx]: print('   ', line)
