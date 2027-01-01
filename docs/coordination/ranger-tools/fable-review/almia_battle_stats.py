#!/usr/bin/env python3
"""Aggregate statistics of Almia battle scripts from a PRIVATE extraction (counts only, no script content)."""
import sys, os, collections, statistics
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import fsb_decode as F
root = sys.argv[1]
groups = collections.defaultdict(list); allw = collections.Counter(); nat = collections.Counter(); argc = {}; cond = collections.Counter()
for fn in sorted(os.listdir(root)):
    if not fn.endswith('.fsb'): continue
    s = F.load(os.path.join(root, fn))
    if not s: continue
    g = fn.split('__')[0] if '__' in fn else '(root)'
    w = F.waits(s['words']); allw.update(w)
    calls = list(F.native_calls(s['words']))
    for _, nid, a, args, c in calls:
        nat[nid] += 1; argc[nid] = a; cond[nid] += c
    groups[g].append((len(s['words']), len(s['recs']), len(w), len(calls)))
print('groups:')
for g, v in sorted(groups.items()):
    print(f'  {g:14s} files={len(v):4d} medianWords={int(statistics.median(x[0] for x in v)):6d} maxWords={max(x[0] for x in v):6d} medianRecs={int(statistics.median(x[1] for x in v)):3d} waits/file={sum(x[2] for x in v)/len(v):6.1f} nativeCalls/file={sum(x[3] for x in v)/len(v):7.1f}')
tot = sum(allw.values())
print('wait requests', tot, 'top durations (ticks: count):', allw.most_common(14))
ws = sorted(allw.elements()); print('wait ticks p10/median/p90/max', ws[len(ws)//10], ws[len(ws)//2], ws[9*len(ws)//10], ws[-1])
print('natives by use (id argc calls condition-share):')
for nid, c in nat.most_common(24): print(f'  {nid:#06x} mod={nid>>10} idx={nid&0x3ff:3d} argc={argc[nid]} calls={c:6d} usedAsCondition={cond[nid]/c:4.0%}')
print('distinct natives', len(nat), 'pure predicates (>=90% condition use, >=20 calls):', sorted(f'{n:#06x}' for n in nat if nat[n] >= 20 and cond[n]/nat[n] >= .9))
