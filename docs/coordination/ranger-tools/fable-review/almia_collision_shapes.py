#!/usr/bin/env python3
"""Derives, for every collision code, the wall segments that Shadows of Almia's own shape routines produce for one
16-px cell. It executes ONLY those small routines of a locally unpacked copy inside a CPU emulator (unicorn),
with a synthetic one-cell layer: no game data is needed and nothing is written besides this printed table.
usage: almia_collision_shapes.py <code-folder> [--json out.json]"""
import sys, os, json, struct
from unicorn import Uc, UC_ARCH_ARM, UC_MODE_ARM
from unicorn.arm_const import *
code_dir = sys.argv[1]
lay = json.load(open(os.path.join(code_dir, 'layout.json')))
arm9 = open(os.path.join(code_dir, 'arm9.bin'), 'rb').read()
ov0 = open(os.path.join(code_dir, 'ov00.bin'), 'rb').read()
OV0 = [o for o in lay['overlays'] if o['id'] == 0][0]['ram']
SEG = {'left?': OV0 + 0xc820, 'B': OV0 + 0xcc4c, 'C': OV0 + 0xd0c4, 'D': OV0 + 0xd50c}
QUICK = {'a': OV0 + 0xb178, 'b': OV0 + 0xb358, 'c': OV0 + 0xb54c, 'd': OV0 + 0xb728}
def page(n): return (n + 0xfff) & ~0xfff
def run(func, codeval, cell=16):
    mu = Uc(UC_ARCH_ARM, UC_MODE_ARM)
    mu.mem_map(0x02000000, page(len(arm9))); mu.mem_write(0x02000000, arm9)
    mu.mem_map(OV0 & ~0xfff, page(len(ov0) + (OV0 & 0xfff))); mu.mem_write(OV0, ov0)
    mu.mem_map(0x03000000, 0x10000)
    LAYER, CODES, OUT, STACK, RET = 0x03000000, 0x03001000, 0x03002000, 0x0300f000, 0x03003000
    mu.mem_write(LAYER, struct.pack('<8I', 0, 0, 0, 1, 1, 1, cell, CODES))      # +0xc count, +0x10 width, +0x14 height, +0x18 cell, +0x1c codes
    mu.mem_write(CODES, struct.pack('<H', codeval & 0xffff))
    mu.mem_write(RET, b'\xfe\xff\xff\xea')                                         # b .
    mu.reg_write(UC_ARM_REG_R0, LAYER); mu.reg_write(UC_ARM_REG_R1, 0); mu.reg_write(UC_ARM_REG_R2, OUT)
    mu.reg_write(UC_ARM_REG_SP, STACK); mu.reg_write(UC_ARM_REG_LR, RET)
    try: mu.emu_start(func, RET, count=20000)
    except Exception as e: return None, str(e)
    n = mu.reg_read(UC_ARM_REG_R0)
    vals = struct.unpack('<8i', bytes(mu.mem_read(OUT, 32)))
    return n, [v / 4096 for v in vals]
table = {}
for codeval in list(range(0, 66)):
    row = {}
    for name, f in SEG.items():
        n, v = run(f, codeval)
        if n is None or n > 2: row[name] = 'err'; continue
        row[name] = [tuple(int(x) for x in v[4 * k:4 * k + 4]) for k in range(n)]
    table[codeval] = row
sig = {}
for c, row in table.items(): sig.setdefault(json.dumps(row, sort_keys=True), []).append(c)
print('distinct shapes:', len(sig))
for s, codes in sorted(sig.items(), key=lambda kv: kv[1][0]):
    row = json.loads(s)
    print(f'codes {codes}: ' + ' ; '.join(f'{k}={v}' for k, v in row.items()))
if '--json' in sys.argv: json.dump(table, open(sys.argv[sys.argv.index('--json') + 1], 'w'))
