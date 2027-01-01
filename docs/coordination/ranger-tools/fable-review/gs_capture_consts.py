#!/usr/bin/env python3
"""Constants that the Guardian Signs capture code compares against, read from a locally unpacked image so that
the figures quoted in FABLE-REVIEW-07.md can be re-checked: the defence table used when an attack hits, the pen
radius of the hit test, the energy alarm fractions, the co-op rank thresholds and the time-bonus unit.
Prints numbers and addresses only.
usage: gs_capture_consts.py <code-folder>"""
import sys, os, re, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image

OV3 = 0x020D00C0


def immediates(img, f, maxn=700):
    end = img.func_extent(f, maxn); out = []
    for x in img.disasm(f, (end - f) // 4):
        v = img.literal(x)
        if v is not None: out.append(v); continue
        for m in re.finditer(r'#(0x[0-9a-f]+|\d+)', x.op_str):
            if x.mnemonic[:3] in ('mov', 'cmp', 'add', 'rsb', 'sub') and not x.op_str.startswith('sp'): out.append(int(m.group(1), 0))
    return out


def main():
    img = Image(sys.argv[1], overlays=[3]); img.rtti(); img.build_call_index()
    dmg = OV3 + 0x128E8; lits = [v for v in immediates(img, dmg) if img.seg(v) and img.seg(v).name == 'ov03']
    tab = [img.u32(lits[0] + 4 * k) for k in range(4)] if lits else None
    print(f'damage routine {img.where(dmg)}: percent table at {img.where(lits[0]) if lits else None} = {tab}; other multipliers seen {sorted({v for v in immediates(img, dmg) if v in (10, 25, 100)})}')
    pen = OV3 + 0x119B8; print(f'pen test {img.where(pen)}: radius added to the attack radius = {[v / 4096 for v in immediates(img, pen) if v >= 0x1000 and v % 0x1000 == 0]} px')
    hit = OV3 + 0x11BB4; im = immediates(img, hit)
    cmps = sorted({int(m.group(1), 0) for x in img.disasm(hit, (img.func_extent(hit, 700) - hit) // 4) if x.mnemonic == 'cmp' for m in [re.search(r'#(0x[0-9a-f]+|\d+)$', x.op_str)] if m})
    print(f'attack check {img.where(hit)}: packet codes written {[hex(v) for v in sorted(set(im)) if 0x80 <= v <= 0x8f]}, compare constants {cmps} (6 = skill slots scanned, 7 = segment shape, 0x14000 = 20 px), actor stride {[hex(v) for v in set(im) if v == 0x274]}')
    body = OV3 + 0x11A74; print(f'body contact {img.where(body)}: packet codes written {[hex(v) for v in sorted(set(immediates(img, body))) if 0x80 <= v <= 0x8f]}')
    ex = OV3 + 0x137B4; im = immediates(img, ex); print(f'player command executor {img.where(ex)}: energy alarm fractions (of 4096) {[v for v in sorted(set(im)) if v in (0x333, 0x666)]}')
    res = 0x02046F1C; im = immediates(img, res); print(f'co-op result {img.where(res)}: frame thresholds {[v for v in sorted(set(im)) if v in (0x4650, 0x2a30)]} (and half of the smaller one)')
    bon = 0x02046510; im = immediates(img, bon, 1400); print(f'time bonus {img.where(bon)}: events scanned {[v for v in set(im) if v == 0x30]}, seconds per unit {[v for v in set(im) if v == 0x1e]}')
    tset = 0x0204416C; print(f'timer set {img.where(tset)}: frames per minute and per second {[v for v in immediates(img, tset, 20) if v in (0xe10, 0x3c)]}')
    gate = OV3 + 0x21CD4; print(f'gate check {img.where(gate)}: highest gate index + 1 = {[v for v in immediates(img, gate) if v == 8]}')
    rec = OV3 + 0x22140; print(f'gauge reduction {img.where(rec)}: guard divisor constant present {0x66666667 in immediates(img, rec)} (signed divide by 10)')


if __name__ == '__main__':
    main()
