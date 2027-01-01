#!/usr/bin/env python3
"""Field probe for a LOCAL copy of Almia in a PRIVATE emulator session (py-desmume, headless).
Hooks the routine that queues field actors for drawing and logs, per video frame, every queued actor:
class (from RTTI of the local copy), flags, draw group and the position words of its draw node.
Outputs (log, screenshots, savestates) are private and must never be committed or shared.

usage: emu_field_probe.py <rom> <code-folder> <log.tsv> step [step ...]
steps: load:<file> save:<file> run:<n> <keys>:<n> (keys joined by '+', e.g. up+right:60) mash:<key>:<n>:<period>
       touch:<x>,<y>:<n>  shot:<png>  log:on  log:off  mark:<text>
       place:<x>,<y>  (writes the player's field position in the private session, to test draw priority)
       grids:<json>  (private dump of the live collision/attribute grids of the player's scene, plus the
                      update-rate halfword at A:arm9+0x8D58C)
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image
from desmume.emulator import DeSmuME
from desmume.controls import Keys, keymask

QUEUE = 0x0203C590        # A:arm9+0x3C590, r0 = actor
KEYS = dict(a=Keys.KEY_A, b=Keys.KEY_B, start=Keys.KEY_START, select=Keys.KEY_SELECT, up=Keys.KEY_UP, down=Keys.KEY_DOWN,
            left=Keys.KEY_LEFT, right=Keys.KEY_RIGHT, x=Keys.KEY_X, y=Keys.KEY_Y, l=Keys.KEY_L, r=Keys.KEY_R)

def s32(v): return v - (1 << 32) if v & (1 << 31) else v

def main():
    rom, code, logp = sys.argv[1:4]; steps = sys.argv[4:]
    img = Image(code, overlays=[0]); vt = {v['addr']: d['name'] for d in img.rtti().values() for v in d['vtables']}
    emu = DeSmuME(); emu.open(rom)
    try: emu.volume_set(0)
    except Exception: pass
    mem = emu.memory; seen = []
    def cb(addr, size):
        a = mem.register_arm9.r0
        if a and a not in seen: seen.append(a)
    mem.register_exec(QUEUE, cb)
    rd = mem.unsigned.read_long
    out = open(logp, 'w'); out.write('frame\tmark\tclass\tactor\tflags\tgroup\tx\ty\tprev_x\tprev_y\tw1a0\tw1d8\n')
    st = dict(frame=0, log=False, mark='')
    def frame():
        seen.clear(); emu.cycle(False); st['frame'] += 1
        if not st['log']: return
        for a in seen:
            try:
                node = rd(a + 8); pos = rd(node + 0xC) if node else 0
                if not pos: continue
                name = vt.get(rd(a), hex(rd(a)))
                out.write(f"{st['frame']}\t{st['mark']}\t{name}\t{a:x}\t{rd(a+4):x}\t{rd(a+0x14)}\t"
                          f"{s32(rd(pos+0x20))/4096:.4f}\t{s32(rd(pos+0x24))/4096:.4f}\t{s32(rd(pos+0x28))/4096:.4f}\t{s32(rd(pos+0x2c))/4096:.4f}\t{rd(pos+0x1a0):x}\t{rd(pos+0x1d8):x}\n")
            except Exception:
                pass
    for step in steps:
        op, _, arg = step.partition(':')
        if op == 'load': emu.savestate.load_file(arg)
        elif op == 'save': emu.savestate.save_file(arg)
        elif op == 'run':
            for _ in range(int(arg)): frame()
        elif op == 'shot': emu.screenshot().save(arg)
        elif op == 'log': st['log'] = (arg == 'on')
        elif op == 'mark': st['mark'] = arg
        elif op == 'place':
            x, y = (int(float(v) * 4096) for v in arg.split(','))
            for _ in range(2):
                pl = [a for a in seen if vt.get(rd(a)) == 'CFieldPlayer']
                if pl: break
                frame()
            if not pl: print('no player'); continue
            pos = rd(rd(pl[0] + 8) + 0xC)
            for o, v in ((0x20, x), (0x24, y), (0x28, x), (0x2C, y)): mem.write_long(pos + o, v & 0xffffffff)
        elif op == 'grids':
            import json
            pl = [a for a in seen if vt.get(rd(a)) == 'CFieldPlayer']
            if not pl:
                frame(); pl = [a for a in seen if vt.get(rd(a)) == 'CFieldPlayer']
            if not pl: print('no player queued in the last two frames'); continue
            a = pl[0]; scene = rd(a + 0x6C); ng = rd(scene + 0x24); res = dict(rate=mem.unsigned.read_short(0x0208D58C), groups=[])
            def grid(L):
                if not L: return None
                n, w, h, cell, ptr = (rd(L + o) for o in (0xC, 0x10, 0x14, 0x18, 0x1C))
                if not (0 < n < 400000 and w * h == n): return dict(bad=[n, w, h, cell])
                return dict(width=w, height=h, cell=cell, codes=[mem.unsigned.read_short(ptr + 2 * i) for i in range(n)])
            for g in range(min(ng, 8)):
                res['groups'].append(dict(marker=s32(rd(rd(scene + 0x28) + 4 * g)), collision=grid(rd(rd(scene + 0x2C) + 4 * g)),
                                          attribute=grid(rd(rd(scene + 0x30) + 4 * g))))
            json.dump(res, open(arg, 'w')); print('groups', ng, 'rate', res['rate'], 'player group', rd(a + 0x14))
        elif op == 'mash':
            k, n, per = arg.split(':'); n = int(n); per = int(per)
            for i in range(n):
                (emu.input.keypad_add_key if i % per < per // 2 else emu.input.keypad_rm_key)(keymask(KEYS[k])); frame()
            emu.input.keypad_rm_key(keymask(KEYS[k]))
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
