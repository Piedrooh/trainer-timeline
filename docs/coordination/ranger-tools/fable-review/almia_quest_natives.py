#!/usr/bin/env python3
"""Which native functions receive a quest script's own number as a constant argument? (PRIVATE extraction;
prints native ids and counts only). Also classifies field/event natives as predicates vs actions by usage."""
import sys, os, re, collections
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import fsb_decode as F
root = sys.argv[1]
own = collections.Counter(); files_with = collections.defaultdict(set); nq = 0; argpos = collections.defaultdict(collections.Counter)
for fn in sorted(os.listdir(os.path.join(root, 'quest'))):
    m = re.fullmatch(r'q(\d{3})\.fsb', fn)
    if not m: continue
    s = F.load(os.path.join(root, 'quest', fn)); qid = int(m[1]); nq += 1
    for _, nid, a, args, c in F.native_calls(s['words']):
        for pos, v in enumerate(args):
            if v == qid:
                own[nid] += 1; files_with[nid].add(qid); argpos[nid][pos] += 1
print('quest scripts', nq)
for nid, c in sorted(own.items(), key=lambda kv: -len(files_with[kv[0]]))[:8]:
    print(f'  native {nid:#06x} (mod {nid>>10} idx {nid&0x3ff}) gets the script\'s own quest number in {len(files_with[nid])}/{nq} scripts, {c} calls, arg position (from last) {dict(argpos[nid])}')
# predicate/action census over every category
nat = collections.Counter(); cond = collections.Counter(); argc = {}; cats = collections.defaultdict(set)
for cat in sorted(os.listdir(root)):
    d = os.path.join(root, cat)
    if not os.path.isdir(d): continue
    for fn in os.listdir(d):
        if not fn.endswith('.fsb'): continue
        s = F.load(os.path.join(d, fn))
        if not s: continue
        for _, nid, a, args, c in F.native_calls(s['words']):
            nat[nid] += 1; cond[nid] += c; argc[nid] = a; cats[nid].add(cat)
pred = [n for n in nat if nat[n] >= 20 and cond[n] / nat[n] >= .9]
act = [n for n in nat if nat[n] >= 20 and cond[n] / nat[n] <= .1]
print('all categories: distinct natives', len(nat), 'calls', sum(nat.values()))
print('  predicates (>=90% of calls feed a branch):', len(pred), ' actions (<=10%):', len(act), ' mixed/rare:', len(nat) - len(pred) - len(act))
bymod = collections.defaultdict(lambda: [0, 0, 0])
for n in nat:
    bymod[n >> 10][0] += 1; bymod[n >> 10][1] += nat[n]; bymod[n >> 10][2] += n in pred
print('  module -> (natives, calls, predicates):', {k: tuple(v) for k, v in sorted(bymod.items())})
print('  top predicates:', [(f'{n:#06x}', argc[n], nat[n], sorted(cats[n])) for n in sorted(pred, key=lambda n: -nat[n])[:8]])
