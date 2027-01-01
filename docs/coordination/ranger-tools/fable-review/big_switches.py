#!/usr/bin/env python3
"""Lists the largest ARM jump-table switches in a local NDS image (location, case count, owner class if any)."""
import sys, struct
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
from const_calls import upward
folder, ovs, minc = sys.argv[1], [int(x) for x in sys.argv[2].split(',') if x], int(sys.argv[3])
img = Image(folder, overlays=ovs); img.rtti(); img.build_call_index(); img.method_owner_index()
res = []
for s in img.segs:
    n = len(s.data) // 4; vals = struct.unpack_from(f'<{n}I', s.data)
    for i, w in enumerate(vals):
        # addls pc, pc, rX, lsl #2  == 0x908ff10X
        if (w & 0xfffffff0) == 0x908ff100:
            cnt = None
            for j in range(1, 5):
                c = vals[i - j]
                if (c & 0xfff0f000) == 0xe3500000:  # cmp rN, #imm
                    imm = c & 0xff; rot = (c >> 8) & 0xf
                    cnt = ((imm >> (2 * rot)) | (imm << (32 - 2 * rot))) & 0xffffffff if rot else imm
                    break
            if cnt is not None and cnt + 1 >= minc:
                a = s.base + 4 * i
                tg = set()
                for j in range(cnt + 1):
                    ww = vals[i + 2 + j]; off = ww & 0xffffff
                    if off & 0x800000: off -= 0x1000000
                    tg.add((a + 8 + 4 * j + 8 + off * 4) & 0xffffffff)
                res.append((cnt + 1, len(tg), a))
for ncase, ndist, a in sorted(res, reverse=True)[:int(sys.argv[4]) if len(sys.argv) > 4 else 25]:
    f = img.func_of(a); own = upward(img, f, depth=3)
    names = sorted({f'{c}::v{sl}' for _, o in own for c, sl in o})
    print(f'{ncase:4d} cases {ndist:4d} distinct  at {img.where(a)}  func {img.where(f)} size {img.func_extent(f,6000)-f}  owners {names[:4]}')
