#!/usr/bin/env python3
"""Structural reader for the field-map containers of a LOCAL Shadows of Almia copy.
Container (LZ10) = NARC [MPIF, TXIF, LYR, CTA]; LYR = NARC of groups; group = NARC of layer records (u32 type first).
Prints statistics and structure only; nothing is written to disk.

usage: almia_field_layers.py <rom.nds> census              layer types, order relative to the character marker, grid codes
       almia_field_layers.py <rom.nds> layers <map id>     layer order and record sizes of one map
       almia_field_layers.py <rom.nds> find <dump.json>    which map has the collision grid saved by the private probe
       almia_field_layers.py <rom.nds> cells <map id> <collision|attribute> <code>   cells holding one code (private use)
       almia_field_layers.py <rom.nds> ascii <map id> <collision|attribute>         grid as text (private use)
"""
import sys, struct, collections, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from catalog_maps import read_fs
from guardian_map import lz10
import pathlib

NAMES = {1: 'CharacterPriority', 2: 'NormalView', 3: 'Collision', 4: 'Object', 5: 'Static', 6: 'Attribute', 7: 'EventRect',
         8: 'Npc', 9: 'Enemy', 10: 'MultiScroll', 11: 'UVScroll', 12: 'ColorAnime', 13: 'Static(13)', 14: 'CharaTrans'}
VIEW = {2, 5, 10, 11, 12, 13, 14}

def narc(b):
    if b[:4] != b'NARC': raise ValueError('not a NARC')
    off = 16; _, size, count = struct.unpack_from('<4sIH', b, off)
    ents = [struct.unpack_from('<II', b, off + 12 + 8 * i) for i in range(count)]
    off += size; off += struct.unpack_from('<I', b, off + 4)[0]; base = off + 8
    return [b[base + s: base + e] for s, e in ents]

def maps(rom):
    _, code, files = read_fs(pathlib.Path(rom))
    with open(rom, 'rb') as f:
        for n, s, e in files:
            if n.startswith('data/field/map/') and n.endswith('.map.dat.lz'):
                f.seek(s); yield n.split('/')[-1].split('.')[0], lz10(f.read(e - s))

def parse(d):
    out = dict(groups=[])
    for sec in narc(d):
        if sec[:4] == b'MPIF': out['width'], out['height'] = struct.unpack_from('<II', sec, 4)
        elif sec[:3] == b'LYR':
            for g in narc(sec[4:]):
                out['groups'].append([(struct.unpack_from('<I', r)[0], r) for r in narc(g)])
    return out

def grid(rec):
    """Collision / Attribute record: type, cell, count, width, height, then u16 per cell."""
    t, cell, n, w, h = struct.unpack_from('<5I', rec)
    return dict(cell=cell, width=w, height=h, codes=list(struct.unpack_from(f'<{n}H', rec, 20)))

def main():
    rom, cmd = sys.argv[1], sys.argv[2]
    if cmd == 'census':
        nmaps = 0; gcount = collections.Counter(); types = collections.Counter(); before = collections.Counter(); after = collections.Counter()
        marker = collections.Counter(); hist = {3: collections.Counter(), 6: collections.Counter()}; cells = collections.Counter()
        for name, d in maps(rom):
            m = parse(d); nmaps += 1; gcount[len(m['groups'])] += 1
            for g in m['groups']:
                ts = [t for t, _ in g]; marker[ts.count(1)] += 1
                for i, (t, rec) in enumerate(g):
                    types[t] += 1
                    if t in VIEW and 1 in ts: (before if i < ts.index(1) else after)[t] += 1
                    if t in hist:
                        gr = grid(rec); hist[t].update(gr['codes']); cells[(t, gr['cell'])] += 1
        print('maps', nmaps, 'groups per map', dict(gcount)); print('marker layers per group', dict(marker))
        print('layers by type', {NAMES.get(t, t): c for t, c in sorted(types.items())})
        print('view layers before marker', {NAMES[t]: c for t, c in sorted(before.items())})
        print('view layers after marker ', {NAMES[t]: c for t, c in sorted(after.items())})
        print('grid cell sizes', {f'{NAMES[t]}:{c}': n for (t, c), n in sorted(cells.items())})
        for t in (3, 6): print(NAMES[t], 'codes', dict(sorted(hist[t].items())))
        return
    if cmd == 'find':
        want = json.load(open(sys.argv[3])); want = want.get('groups', [dict(collision=want)])[0]['collision']
        for name, d in maps(rom):
            for gi, g in enumerate(parse(d)['groups']):
                for t, rec in g:
                    if t == 3:
                        gr = grid(rec)
                        if (gr['width'], gr['height']) == (want['width'], want['height']) and gr['codes'] == want['codes']: print('match', name, 'group', gi)
        return
    name = sys.argv[3]
    for n, d in maps(rom):
        if n != name: continue
        m = parse(d)
        if cmd == 'layers':
            print(name, m['width'], 'x', m['height'], 'px')
            for gi, g in enumerate(m['groups']):
                print(' group', gi, [f"{NAMES.get(t, t)}:{len(r)}" for t, r in g])
        else:
            t = 3 if sys.argv[4] == 'collision' else 6
            for gi, g in enumerate(m['groups']):
                for tt, rec in g:
                    if tt != t: continue
                    gr = grid(rec); w = gr['width']
                    if cmd == 'cells':
                        code = int(sys.argv[5]); print(' group', gi, [(i % w, i // w) for i, c in enumerate(gr['codes']) if c == code][:400])
                    else:
                        sym = '.#23456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+-*/=<>'
                        print(' group', gi, 'legend: index in', repr(sym))
                        for y in range(gr['height']): print(''.join(sym[min(c, len(sym) - 1)] for c in gr['codes'][y * w:(y + 1) * w]))

if __name__ == '__main__':
    main()
