#!/usr/bin/env python3
"""Headless driver for a LOCAL copy running in a PRIVATE emulator session (py-desmume). Counts how often chosen
code addresses execute per video frame, feeds simple scripted input, and can save private screenshots/savestates.
Nothing it produces (screens, states) may be committed or shared. Run with SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy.

usage: emu_drive.py <rom> [--hook name=hexaddr ...] step [step ...]
steps:  load:<file>  save:<file>  run:<frames>  a:<frames>|b:|start:|up:|down:|left:|right: (hold key that long)
        mash:<key>:<frames>:<period>   touch:<x>,<y>:<frames>   shot:<png>   stat:<label>   reset-stat
"""
import sys, collections
from desmume.emulator import DeSmuME
from desmume.controls import Keys, keymask

KEYS = dict(a=Keys.KEY_A, b=Keys.KEY_B, start=Keys.KEY_START, select=Keys.KEY_SELECT, up=Keys.KEY_UP, down=Keys.KEY_DOWN,
            left=Keys.KEY_LEFT, right=Keys.KEY_RIGHT, x=Keys.KEY_X, y=Keys.KEY_Y, l=Keys.KEY_L, r=Keys.KEY_R)

def main():
    args = sys.argv[1:]; rom = args.pop(0)
    emu = DeSmuME(); emu.open(rom)
    try: emu.volume_set(0)
    except Exception: pass
    hits = collections.Counter(); per_frame = []; first_r0 = collections.defaultdict(collections.Counter)
    hooks = []
    while args and args[0] == '--hook':
        name, a = args[1].split('='); args = args[2:]
        def cb(addr, size, name=name):
            hits[name] += 1
            first_r0[name][emu.memory.register_arm9.r0] += 1
        hooks.append(cb); emu.memory.register_exec(int(a, 16), cb)
    frame = [0]
    def cycle(n=1):
        for _ in range(n):
            before = dict(hits); emu.cycle(False); frame[0] += 1
            per_frame.append({k: hits[k] - before.get(k, 0) for k in hits if hits[k] - before.get(k, 0)})
    mark = [0]
    for step in args:
        op, _, rest = step.partition(':')
        if op == 'load': emu.savestate.load_file(rest)
        elif op == 'save': emu.savestate.save_file(rest)
        elif op == 'run': cycle(int(rest))
        elif op in KEYS:
            emu.input.keypad_add_key(keymask(KEYS[op])); cycle(int(rest)); emu.input.keypad_rm_key(keymask(KEYS[op])); cycle(6)
        elif op == 'mash':
            key, total, period = rest.split(':'); total, period = int(total), int(period)
            for f in range(0, total, period):
                emu.input.keypad_add_key(keymask(KEYS[key])); cycle(4); emu.input.keypad_rm_key(keymask(KEYS[key])); cycle(period - 4)
        elif op == 'touch':
            xy, n = rest.split(':'); x, y = (int(v) for v in xy.split(','))
            emu.input.touch_set_pos(x, y); cycle(int(n)); emu.input.touch_release(); cycle(6)
        elif op == 'shot': emu.screenshot().save(rest)
        elif op == 'reset-stat': mark[0] = len(per_frame); first_r0.clear()
        elif op == 'stat':
            window = per_frame[mark[0]:]
            print(f'[{rest}] frames in window: {len(window)} (total frame {frame[0]})')
            names = sorted({k for p in window for k in p})
            for k in names:
                c = collections.Counter(p.get(k, 0) for p in window)
                print(f'   {k}: calls/frame histogram {dict(sorted(c.items()))}; distinct first-argument objects {len(first_r0[k])}')
                if first_r0[k]:
                    per_obj = sorted(first_r0[k].values(), reverse=True)[:6]
                    print(f'      calls per object over the window (top): {per_obj}')
            if not names: print('   (no hooked address executed)')
        else: raise SystemExit('unknown step ' + step)

if __name__ == '__main__': main()
