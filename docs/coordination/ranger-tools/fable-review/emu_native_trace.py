#!/usr/bin/env python3
"""Private dynamic trace: logs every script native call made by the bytecode interpreter of a LOCAL copy running in
a private emulator session, from a private savestate. Hooks the interpreter's native-call instruction.
Output (private JSON, never to be committed): per call -> frame, vm object, native id, args; plus the run-time
module table and, per VM object, which script file it is executing (matched by bytes against a private folder).
usage: emu_native_trace.py <rom> <state> <callsite hex> <module table hex> <frames> <scripts folder> <out.json> [steps...]
       optional steps: touchline:x0,y0,x1,y1:frames  run:frames  (executed in order; default is run:<frames>)"""
import sys, os, json, struct, collections
from desmume.emulator import DeSmuME
rom, state, site, modtab, frames, folder, out = sys.argv[1], sys.argv[2], int(sys.argv[3], 16), int(sys.argv[4], 16), int(sys.argv[5]), sys.argv[6], sys.argv[7]
steps = sys.argv[8:] or [f'run:{frames}']
emu = DeSmuME(); emu.open(rom)
try: emu.volume_set(0)
except Exception: pass
emu.savestate.load_file(state)
mem = emu.memory
def u32(a): return mem.unsigned.read_long(a)
calls = []; vm_pc = {}; frame = [0]
def cb(addr, size):
    r = mem.register_arm9
    sb, sp, stack, argc = r.r9, r.sp, r.r0, r.r1
    word = u32(sp); nid = word >> 16
    args = [u32(stack + 4 * i) for i in range(min(argc, 8))]
    if sb not in vm_pc: vm_pc[sb] = u32(sb)
    calls.append((frame[0], sb, nid, args))
mem.register_exec(site, cb)
def cycle(n):
    for _ in range(n): emu.cycle(False); frame[0] += 1
for st in steps:
    op, _, rest = st.partition(':')
    if op == 'run': cycle(int(rest))
    elif op == 'touchline':
        xy, n = rest.split(':'); x0, y0, x1, y1 = (int(v) for v in xy.split(',')); n = int(n)
        for k in range(n):
            emu.input.touch_set_pos(int(x0 + (x1 - x0) * k / max(1, n - 1)), int(y0 + (y1 - y0) * k / max(1, n - 1))); cycle(1)
        emu.input.touch_release(); cycle(2)
    elif op == 'circle':                      # circle:cx,cy,radius:loops:framesPerLoop
        import math
        xy, loops, fpl = rest.split(':'); cx, cy, rad = (int(v) for v in xy.split(',')); loops, fpl = int(loops), int(fpl)
        for k in range(loops * fpl):
            a = 2 * math.pi * k / fpl
            emu.input.touch_set_pos(int(cx + rad * math.cos(a)), int(cy + rad * math.sin(a))); cycle(1)
        emu.input.touch_release(); cycle(2)
    elif op == 'shot': emu.screenshot().save(rest)
    elif op == 'save': emu.savestate.save_file(rest)
# identify scripts by bytes around each VM's program counter
corpus = {}
for root, _, files in os.walk(folder):
    for fn in files:
        if fn.endswith('.fsb'): corpus[os.path.relpath(os.path.join(root, fn), folder)] = open(os.path.join(root, fn), 'rb').read()
ident = {}
for sb, pc in vm_pc.items():
    key = bytes(mem.unsigned[pc - 8:pc + 24])
    hit = [(n, b.find(key)) for n, b in corpus.items() if b.find(key) >= 0]
    ident[hex(sb)] = hit[:3]
mods = {i: u32(modtab + 4 * i) for i in range(64) if u32(modtab + 4 * i)}
json.dump(dict(frames=frame[0], calls=calls, scripts=ident, module_tables={str(k): v for k, v in mods.items()}), open(out, 'w'))
print('frames', frame[0], 'native calls', len(calls), 'vm objects', len(vm_pc))
print('module tables at run time:', {k: hex(v) for k, v in mods.items()})
for sb, hit in ident.items():
    n = sum(1 for c in calls if hex(c[1]) == sb)
    print('  vm', sb, 'calls', n, 'script match', hit)
