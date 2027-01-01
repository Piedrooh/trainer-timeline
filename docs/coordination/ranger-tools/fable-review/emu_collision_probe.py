#!/usr/bin/env python3
"""Collision-query probe for a LOCAL copy of Almia in a PRIVATE emulator session (py-desmume, headless).
Hooks the two collision-query wrappers (coarse A:ov00+0xB928, fine A:ov00+0xD9C0) and logs each call:
frame, which wrapper, return address, movement segment, third argument and family mask.
With --grid <file> it also saves the live collision grid (private) the first time a layer pointer is seen.
Outputs are private and must never be committed or shared.

usage: emu_collision_probe.py <rom> <log.tsv> [--grid out.json] step [step ...]   (steps as in emu_field_probe.py)
"""
import sys, json
from desmume.emulator import DeSmuME
from desmume.controls import Keys, keymask
OV0 = 0x0211C9E0
HOOKS = {OV0 + 0xB928: 'coarse', OV0 + 0xD9C0: 'fine'}
KEYS = dict(a=Keys.KEY_A, b=Keys.KEY_B, start=Keys.KEY_START, select=Keys.KEY_SELECT, up=Keys.KEY_UP, down=Keys.KEY_DOWN,
            left=Keys.KEY_LEFT, right=Keys.KEY_RIGHT, x=Keys.KEY_X, y=Keys.KEY_Y, l=Keys.KEY_L, r=Keys.KEY_R)
def s32(v): return v - (1 << 32) if v & (1 << 31) else v

def main():
    args = sys.argv[1:]; rom = args.pop(0); logp = args.pop(0); gridp = None
    if args and args[0] == '--grid': gridp = args[1]; args = args[2:]
    emu = DeSmuME(); emu.open(rom)
    try: emu.volume_set(0)
    except Exception: pass
    mem = emu.memory; rd = mem.unsigned.read_long; st = dict(frame=0, log=False, mark='', grid=False)
    out = open(logp, 'w'); out.write('frame\tmark\tkind\tcaller\tx1\ty1\tx2\ty2\targ2\tmask\tlayer\n')
    def mk(kind):
        def cb(addr, size):
            if not st['log']: return
            r = mem.register_arm9; seg = [s32(rd(r.r1 + 4 * i)) / 4096 for i in range(4)]
            out.write(f"{st['frame']}\t{st['mark']}\t{kind}\t{r.lr:x}\t" + '\t'.join(f'{v:.4f}' for v in seg) + f"\t{r.r2:x}\t{rd(r.sp):x}\t{r.r0:x}\n")
            if gridp and not st['grid']:
                L = r.r0; n, w, h, cell, ptr = (rd(L + o) for o in (0xC, 0x10, 0x14, 0x18, 0x1C))
                if 0 < n < 200000 and w * h == n:
                    codes = [mem.unsigned.read_short(ptr + 2 * i) for i in range(n)]
                    json.dump(dict(width=w, height=h, cell=cell, codes=codes), open(gridp, 'w')); st['grid'] = True
        return cb
    for a, kind in HOOKS.items(): mem.register_exec(a, mk(kind))
    def frame(): emu.cycle(False); st['frame'] += 1
    for step in args:
        op, _, arg = step.partition(':')
        if op == 'load': emu.savestate.load_file(arg)
        elif op == 'save': emu.savestate.save_file(arg)
        elif op == 'run':
            for _ in range(int(arg)): frame()
        elif op == 'shot': emu.screenshot().save(arg)
        elif op == 'log': st['log'] = (arg == 'on')
        elif op == 'mark': st['mark'] = arg
        elif op == 'touch':
            xy, n = arg.split(':'); x, y = (int(v) for v in xy.split(','))
            for _ in range(int(n)): emu.input.touch_set_pos(x, y); frame()
            emu.input.touch_release()
        else:
            ks = [KEYS[k] for k in op.split('+')]
            for k in ks: emu.input.keypad_add_key(keymask(k))
            for _ in range(int(arg)): frame()
            for k in ks: emu.input.keypad_rm_key(keymask(k))
    out.close(); print('frames', st['frame'])

if __name__ == '__main__':
    main()
