#!/usr/bin/env python3
"""Reads, in a PRIVATE emulator session of a LOCAL Almia copy, the field-effect manager's id table
(manager pointer at 0x0210CA60, table at manager+0x5D8, 41 entries) and names each registered factory by the
RTTI class of its vtable. Prints ids and class names only.
usage: emu_effect_table.py <rom> <code-folder> <private savestate with the field loaded>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image
from desmume.emulator import DeSmuME

def main():
    rom, code, state = sys.argv[1:4]
    img = Image(code, overlays=[0]); vt = {v['addr']: d['name'] for d in img.rtti().values() for v in d['vtables']}
    emu = DeSmuME(); emu.open(rom)
    try: emu.volume_set(0)
    except Exception: pass
    emu.savestate.load_file(state)
    for _ in range(4): emu.cycle(False)
    rd = emu.memory.unsigned.read_long; mgr = rd(0x0210CA60)
    if not mgr: print('effect manager not created in this state'); return
    n = 0
    for i in range(41):
        p = rd(mgr + 0x5D8 + 4 * i)
        if p: n += 1; print(f'effect id {i:2d} -> {vt.get(rd(p), hex(rd(p)))}')
    print('registered', n, 'of 41')

if __name__ == '__main__':
    main()
