#!/usr/bin/env python3
"""Statistics of the type-6 ('RunawayPoint') layers exported by guardian_gameplay_analysis.py (local files only).
Prints aggregate numbers: sizes, degrees, reciprocity, components, co-occurrence with enemy layers."""
import sys, json, csv, collections, math
d = sys.argv[1]
nav = json.load(open(f'{d}/navigation-graphs.json'))
sizes = [len(g['nodes']) for g in nav]
deg = collections.Counter(); comp_counts = collections.Counter(); oneway = 0; edges = 0; lens = []
iso = 0; dangling = 0
for g in nav:
    byid = {n['id']: n for n in g['nodes']}
    und = collections.defaultdict(set)
    for n in g['nodes']:
        deg[len(n['neighbors'])] += 1
        if not n['neighbors']: iso += 1
        for m in n['neighbors']:
            edges += 1
            if n['id'] not in byid[m]['neighbors']: oneway += 1
            und[n['id']].add(m); und[m].add(n['id'])
            lens.append(math.hypot(n['x'] - byid[m]['x'], n['y'] - byid[m]['y']))
    seen = set(); c = 0
    for n in byid:
        if n in seen: continue
        c += 1; st = [n]
        while st:
            x = st.pop()
            if x in seen: continue
            seen.add(x); st += list(und[x] - seen)
    comp_counts[c] += 1
lens.sort()
print('graphs', len(nav), 'nodes', sum(sizes), 'directed edges', edges, 'one-way', oneway)
print('nodes per graph min/median/max', min(sizes), sorted(sizes)[len(sizes)//2], max(sizes))
print('out-degree histogram', dict(sorted(deg.items())), 'isolated nodes', iso)
print('weakly connected components per graph', dict(sorted(comp_counts.items())))
print('edge length px p10/median/p90/max', round(lens[len(lens)//10]), round(lens[len(lens)//2]), round(lens[9*len(lens)//10]), round(lens[-1]))
# co-occurrence with enemy (type 1) placements per layout
rows = list(csv.DictReader(open(f'{d}/placements.csv')))
by = collections.defaultdict(collections.Counter)
for r in rows: by[r['acfId']][int(r['type'])] += 1
with6 = [k for k, c in by.items() if c[6]]
print('layouts with placements', len(by), 'with runaway layer', len(with6), 'of those with enemy layer', sum(1 for k in with6 if by[k][1]), 'layouts with enemies but no runaway layer', sum(1 for k, c in by.items() if c[1] and not c[6]))
ids_ok = sum(1 for g in nav if sorted(n['id'] for n in g['nodes']) == list(range(len(g['nodes']))))
print('graphs whose node ids are exactly 0..n-1', ids_ok)
