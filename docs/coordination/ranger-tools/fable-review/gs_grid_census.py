#!/usr/bin/env python3
"""Census of the Guardian Signs attribute grids (layer types 8 FloorAttribute, 9 WallAttribute, 10 Shadow) from the
per-grid CSVs that the repo tool guardian_gameplay.py writes to a PRIVATE folder. Prints counts only.
usage: gs_grid_census.py <private Guardian-Gameplay folder>"""
import sys, csv, collections, os
root = sys.argv[1]; hist = collections.defaultdict(collections.Counter); n = collections.Counter(); cells = collections.Counter()
for r in csv.DictReader(open(os.path.join(root, 'grid-catalog.csv'))):
    t = int(r['type']); n[t] += 1; cells[(t, int(r['cellSize']))] += 1
    with open(os.path.join(root, 'grids', r['path'])) as f:
        for row in csv.reader(f):
            hist[t].update(int(v) for v in row if v.strip().lstrip('-').isdigit())
print('grids by type', dict(n)); print('cell sizes', {f'{t}:{c}': k for (t, c), k in sorted(cells.items())})
for t in sorted(hist): print('type', t, 'codes', dict(sorted(hist[t].items())))
