#!/usr/bin/env python3
"""Checks a private field-probe log against the static collision grid of a LOCAL Almia copy: for every logged
player sample it computes the distance from the foot point to the nearest wall segment (shapes from the private
table written by almia_collision_shapes.py --json). Prints statistics only.

usage: almia_collision_check.py <rom.nds> <map id> <shapes.json> <probe log.tsv> [mask]   mask: 1 = codes 1-25, 2 = 26-50, 4 = 63 (default 3)
"""
import sys, json, csv, math, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from almia_field_layers import maps, parse, grid

def solid(code, mask):
    return (mask & 1 and 1 <= code <= 25) or (mask & 2 and 26 <= code <= 50) or (mask & 4 and code == 63)

def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - x1) * dx + (py - y1) * dy) / L))
    return math.hypot(px - x1 - t * dx, py - y1 - t * dy)

def main():
    rom, name, shp, logp = sys.argv[1:5]; mask = int(sys.argv[5]) if len(sys.argv) > 5 else 3
    shapes = json.load(open(shp))
    for n, d in maps(rom):
        if n == name:
            g = [grid(r) for t, r in parse(d)['groups'][0] if t == 3][0]; break
    w, h, cell = g['width'], g['height'], g['cell']; segs = collections.defaultdict(list)
    for i, c in enumerate(g['codes']):
        if solid(c, mask):
            cx, cy = (i % w) * cell, (i // w) * cell
            for side in shapes[str(c)].values():
                for x1, y1, x2, y2 in side: segs[(i % w, i // w)].append((cx + x1, cy + y1, cx + x2, cy + y2))
    rows = [r for r in csv.DictReader(open(logp), delimiter='\t') if r['class'] == 'CFieldPlayer']
    out = collections.OrderedDict(); prev = None
    for r in rows:
        x, y = float(r['x']), float(r['y']); cxi, cyi = int(x // cell), int(y // cell); best = 1e9
        for gx in range(cxi - 2, cxi + 3):
            for gy in range(cyi - 2, cyi + 3):
                for s in segs.get((gx, gy), ()): best = min(best, seg_dist(x, y, *s))
        step = math.hypot(x - prev[0], y - prev[1]) if prev else 0; prev = (x, y)
        out.setdefault(r['mark'], []).append((best, step, x, y))
    for m, v in out.items():
        ds = [b for b, s, x, y in v]; blocked = [b for b, s, x, y in v[1:] if s < 3.5]
        print(f"{m:12s} samples {len(v):3d} min distance {min(ds):.3f} blocked/sliding samples {len(blocked):3d}"
              + (f" distance there min {min(blocked):.3f} max {max(blocked):.3f}" if blocked else '') + f" end ({v[-1][2]:.2f},{v[-1][3]:.2f})")

if __name__ == '__main__':
    main()
