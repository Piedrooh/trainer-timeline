#!/usr/bin/env python3
"""Unpacks ARM9 + overlays (decompressed) from a LOCAL NDS copy into a PRIVATE folder for static analysis.
Requires `ndspy`. The output is game code: keep it outside the checkout and never commit it.
usage: unpack_code.py <rom.nds> <private output folder>"""
import sys, os, json, ndspy.rom, ndspy.codeCompression as cc
rom_path, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
rom = ndspy.rom.NintendoDSRom.fromFile(rom_path)
arm9 = rom.arm9
try:
    dec = cc.decompress(arm9)
except Exception as e:
    dec = arm9; print('arm9 not compressed?', e)
open(os.path.join(out,'arm9.bin'),'wb').write(dec)
info = {'arm9': {'ram': rom.arm9RamAddress, 'entry': rom.arm9EntryAddress, 'packed': len(arm9), 'size': len(dec)}, 'overlays': []}
ovs = rom.loadArm9Overlays()
for i, ov in sorted(ovs.items()):
    d = ov.data
    open(os.path.join(out, f'ov{i:02d}.bin'),'wb').write(d)
    info['overlays'].append({'id': i, 'ram': ov.ramAddress, 'ramSize': ov.ramSize, 'bss': ov.bssSize, 'size': len(d), 'fileID': ov.fileID, 'compressed': ov.compressed, 'staticInit': [ov.staticInitStart, ov.staticInitEnd]})
json.dump(info, open(os.path.join(out,'layout.json'),'w'), indent=1)
print(json.dumps(info['arm9']))
for o in info['overlays']: print(o['id'], hex(o['ram']), hex(o['ramSize']), hex(o['bss']), o['size'], o['compressed'])
