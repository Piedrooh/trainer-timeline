#!/usr/bin/env python3
"""Private dynamic probe: samples one byte reached through a pointer chain every frame while feeding scripted
stylus input, and reports when it changes (used to time hits on the player's energy). Private session only.
usage: emu_energy.py <rom> <state> <base hex> <off1 hex> ... <final byte off hex> -- step [step...]
steps: hold:x,y:frames  circle:cx,cy,r:loops:framesPerLoop  run:frames  shot:file"""
import sys, math
from desmume.emulator import DeSmuME
a = sys.argv[1:]; rom, state = a[0], a[1]; i = a.index('--'); chain = [int(x, 16) for x in a[2:i]]; steps = a[i + 1:]
emu = DeSmuME(); emu.open(rom)
try: emu.volume_set(0)
except Exception: pass
emu.savestate.load_file(state); mem = emu.memory
def value():
    p = mem.unsigned.read_long(chain[0])
    for off in chain[1:-1]: p = mem.unsigned.read_long(p + off)
    return mem.unsigned.read_byte(p + chain[-1])
frame = 0; log = []; last = value(); print('initial value', last)
def tick():
    global frame, last
    emu.cycle(False); frame += 1; v = value()
    if v != last: log.append((frame, last, v)); last = v
for st in steps:
    op, _, rest = st.partition(':')
    if op == 'run':
        for _ in range(int(rest)): tick()
    elif op == 'hold':
        xy, n = rest.split(':'); x, y = (int(v) for v in xy.split(','))
        for _ in range(int(n)): emu.input.touch_set_pos(x, y); tick()
        emu.input.touch_release(); tick()
    elif op == 'circle':
        xy, loops, fpl = rest.split(':'); cx, cy, r = (int(v) for v in xy.split(',')); loops, fpl = int(loops), int(fpl)
        for k in range(loops * fpl):
            ang = 2 * math.pi * k / fpl; emu.input.touch_set_pos(int(cx + r * math.cos(ang)), int(cy + r * math.sin(ang))); tick()
        emu.input.touch_release(); tick()
    elif op == 'shot': emu.screenshot().save(rest)
print('frames', frame, 'changes (frame, before, after):', log)
gaps = [b[0] - a[0] for a, b in zip(log, log[1:])]
print('gaps between consecutive changes:', gaps)
