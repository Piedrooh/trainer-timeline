#!/usr/bin/env python3
"""Summarise a private field-probe log: per mark, the first/last position of one actor class and the per-frame step.
usage: probe_summary.py <log.tsv> [class]"""
import sys, csv, collections
rows = list(csv.DictReader(open(sys.argv[1]), delimiter='\t')); cls = sys.argv[2] if len(sys.argv) > 2 else 'CFieldPlayer'
marks = collections.OrderedDict()
for r in rows:
    if r['class'] == cls: marks.setdefault((r['mark'], r['actor']), []).append(r)
for (m, a), v in marks.items():
    xs = [float(r['x']) for r in v]; ys = [float(r['y']) for r in v]
    steps = collections.Counter((round(xs[i+1]-xs[i], 4), round(ys[i+1]-ys[i], 4)) for i in range(len(v)-1))
    print(f"{m:14s} n={len(v):4d} from ({xs[0]:.2f},{ys[0]:.2f}) to ({xs[-1]:.2f},{ys[-1]:.2f}) group {sorted({r['group'] for r in v})} flags {sorted({r['flags'] for r in v})} steps {steps.most_common(4)}")
