#!/usr/bin/env python3
"""Aggregate profile of the Guardian Signs tables that drive capture fights, read from a local ROM copy:
CPOK (one record per capture Pokémon), PSKL (one record per skill), PSAF (effect definition of a skill) and QSTD
(co-op missions). Field meanings were read from the code that consumes them (see FABLE-REVIEW-07.md); this tool
prints counts, ranges and most common values only, never a record.
usage: gs_capture_tables.py <rom.nds>"""
import sys, os, struct, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gs_acf


def u16(r, o): return struct.unpack_from('<H', r, o)[0]
def top(values, n=6): return collections.Counter(values).most_common(n)
def share(values, pred): return f'{100 * sum(1 for v in values if pred(v)) / max(1, len(values)):.0f}%'


def main():
    t = gs_acf.find_tables(sys.argv[1], {'CPOK', 'PSKL', 'PSAF', 'QSTD', 'CTPD'})
    cpok = t['CPOK'][0][2]; print('CPOK: records', len(cpok), 'record size', t['CPOK'][0][1])
    slots = [(u16(r, 0x18 + 2 * k), u16(r, 0x10 + 2 * k), u16(r, 0x20 + 2 * k), u16(r, 0x28 + 2 * k), r[0x40 + k]) for r in cpok for k in range(4)]
    used = [s for s in slots if s[0]]
    per = collections.Counter(sum(1 for k in range(4) if u16(r, 0x18 + 2 * k)) for r in cpok)
    print('  skill slots in use', len(used), 'of', len(slots), '| skills per Pokémon', dict(sorted(per.items())))
    prep = [s[2] for s in used]; act = [s[3] for s in used]; pw = [s[1] for s in used]; ty = [s[4] for s in used]
    print('  preparation frames: min', min(prep), 'max', max(prep), 'most common', top(prep), '| 30/60/90 together', share(prep, lambda v: v in (30, 60, 90)))
    print('  active frames:      min', min(act), 'max', max(act), 'most common', top(act))
    print('  per-slot power:     min', min(pw), 'max', max(pw), 'most common', top(pw))
    print('  slot animation type: distinct', len(set(ty)), 'most common', top(ty, 4))
    print('  distinct skill ids referenced', len({s[0] for s in used}), 'highest', max(s[0] for s in used))
    gmax = [u16(r, 0x0e) for r in cpok]; guard = [u16(r, 0x3e) for r in cpok]
    print('  gauge maximum: min', min(gmax), 'max', max(gmax), '| guard value equals 60% of the maximum (rounded down) in', share(list(zip(gmax, guard)), lambda p: p[1] == p[0] * 6 // 10))
    print('  gate flag (bit 2 of the first field) set in', sum(1 for r in cpok if u16(r, 0) & 4), 'records')
    print('  recovery: idle frames before it starts', top([u16(r, 0x38) for r in cpok], 3), '| frames per step', top([u16(r, 0x3a) for r in cpok], 2), '| step min/max', min(u16(r, 0x36) for r in cpok), max(u16(r, 0x36) for r in cpok))
    print('  body size (diameter px): min', min(r[0x44] for r in cpok), 'max', max(r[0x44] for r in cpok), 'most common', top([r[0x44] for r in cpok], 4))
    for i, rs, recs in t['PSKL']:
        scripts = {r[0x17] for r in recs}
        print(f'PSKL member {i}: records {len(recs)} record size {rs} | distinct script indexes {len(scripts)} | distinct effect definitions {len({u16(r, 6) for r in recs})}')
    psaf = t['PSAF'][0][2]; ra = [r[0x14] for r in psaf]; rb = [r[0x15] for r in psaf]
    print('PSAF: records', len(psaf), '| hit radius while appearing: min', min(ra), 'max', max(ra), 'most common', top(ra, 4))
    print('  hit radius once established: min', min(rb), 'max', max(rb), 'most common', top(rb, 4), '| records where the two differ', sum(1 for a, b in zip(ra, rb) if a != b), '| records with no radius at all', sum(1 for a, b in zip(ra, rb) if not a and not b))
    print('  appear style (1 = scale, else fade)', dict(top([r[0x20] for r in psaf], 3)), '| vanish style', dict(top([r[0x21] for r in psaf], 3)))
    q = t['QSTD'][0][2]; times = [u16(r, 6) for r in q]
    print('QSTD: records', len(q), 'record size', t['QSTD'][0][1], '| time field: all values have (value % 100) < 60:', all(v % 100 < 60 for v in times),
          '| shortest', f'{min(times) // 100}:{min(times) % 100:02d}', 'longest', f'{max(times) // 100}:{max(times) % 100:02d}')
    ranks = [[u16(r, 0x0e + 2 * k) for k in range(4)] for r in q]
    print('  four reward values strictly descending in', sum(1 for v in ranks if v[0] > v[1] > v[2] > v[3]), 'of', len(q), 'records | level field min/max', min(u16(r, 0x0a) for r in q), max(u16(r, 0x0a) for r in q))
    print('CTPD: records', len(t['CTPD'][0][2]), 'record size', t['CTPD'][0][1], '| all-zero records', sum(1 for r in t['CTPD'][0][2] if not any(r)))


if __name__ == '__main__':
    main()
