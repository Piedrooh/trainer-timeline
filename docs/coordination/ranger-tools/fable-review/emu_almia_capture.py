#!/usr/bin/env python3
"""Private helper for a LOCAL Almia copy in a private emulator session: draws stylus loops around the first
Pokémon of a capture, following its position read from memory, then keeps pressing A. Used only to get past the
opening capture and reach the field. Produces a private savestate and private screenshots.
usage: emu_almia_capture.py <rom> <state in> <state out> <png prefix> [cx cy radius]"""
import sys, math
from desmume.emulator import DeSmuME
from desmume.controls import Keys, keymask
rom, sin, sout, png = sys.argv[1:5]
cx0, cy0, rad = (int(v) for v in sys.argv[5:8]) if len(sys.argv) > 7 else (128, 96, 26)
emu = DeSmuME(); emu.open(rom)
try: emu.volume_set(0)
except Exception: pass
emu.savestate.load_file(sin); mem = emu.memory
actor = [0]
def cb(addr, size):
    r0 = mem.register_arm9.r0
    if r0: actor[0] = r0
mem.register_exec(0x212ae70, cb)          # right after the actor lookup inside the 'get x' native
def s32(v): return v - (1 << 32) if v & (1 << 31) else v
frame = 0
def pos():
    return s32(mem.unsigned.read_long(actor[0] + 0x20)) / 4096, s32(mem.unsigned.read_long(actor[0] + 0x24)) / 4096
for _ in range(120): emu.cycle(False); frame += 1
print('actor pointer', hex(actor[0]), 'position', pos() if actor[0] else None)
emu.screenshot().save(png + '_pos.png')
k = 0
def press_a(n):
    global frame
    for i in range(n):
        if i % 20 < 4: emu.input.keypad_add_key(keymask(Keys.KEY_A))
        else: emu.input.keypad_rm_key(keymask(Keys.KEY_A))
        emu.cycle(False); frame += 1
    emu.input.keypad_rm_key(keymask(Keys.KEY_A))
for rounds in range(8):
    press_a(80)
    for loop in range(10 * 24):
        x, y = pos() if actor[0] else (0, 0)
        a = 2 * math.pi * k / 24; k += 1
        emu.input.touch_set_pos(int(max(4, min(251, cx0 + x + rad * math.cos(a)))), int(max(4, min(187, cy0 + y + rad * math.sin(a)))))
        emu.cycle(False); frame += 1
    emu.input.touch_release()
    for _ in range(20): emu.cycle(False); frame += 1
    if rounds in (0, 3): emu.screenshot().save(png + f'_r{rounds}.png')
press_a(200)
emu.screenshot().save(png + '_after.png')
emu.savestate.save_file(sout)
print('done frames', frame, 'last position', pos() if actor[0] else None)
