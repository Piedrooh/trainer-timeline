#!/usr/bin/env python3
"""Corpus statistics about targeting, warnings, status checks and gauge thresholds in Almia battle Pokémon scripts
(PRIVATE extraction; prints counts only). usage: almia_pattern_stats.py <battle folder>"""
import sys, os, re, collections
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import fsb_disasm as D
root = sys.argv[1]
files = sorted(f for f in os.listdir(root) if f.startswith('pokemon__'))
N = len(files); use = collections.Counter(); warn_dur = collections.Counter(); warn_kind = collections.Counter(); thr = collections.Counter()
status = collections.Counter(); aim0 = 0; cases = []; blocks = collections.Counter(); prep = collections.Counter(); spawn_files = 0; warn_per = []
for fn in files:
    w, e, _ = D.load(os.path.join(root, fn)); ins = D.decode(w)
    ids = collections.Counter(x[3] for x in ins if x[1] == 1)
    for k in (0x0425, 0x043a, 0x0439, 0x0429, 0x042a, 0x0451, 0x041a, 0x0406, 0x041c, 0x0426):
        use[k] += ids[k] > 0
    spawn_files += ids[0x0406] > 0; warn_per.append(ids[0x041c])
    txt = D.listing(w, e, {})
    has_gauge = ids[0x0425] > 0
    acts = set()
    for ln in txt:
        m = re.search(r'N_041c\((.*), (\d+), (\d+)\)', ln)
        if m: warn_kind[int(m[2])] += 1; warn_dur[int(m[3])] += 1
        m = re.search(r'if \(!\(RES == (\d+)\)\)', ln)
        if m: status[int(m[1])] += 1
        if has_gauge:
            m = re.search(r'if \(!\(v\[-?\d+\] (<=|<) (\d+)\)\)', ln)
            if m and 1 <= int(m[2]) <= 100: thr[int(m[2])] += 1
        if re.search(r'N_042[78]\(0\)', ln): aim0 += 1
        m = re.search(r'if \(top == (\d+)\) goto', ln)
        if m: acts.add(int(m[1]))
    cases.append(len(acts))
    for b in {a // 20 for a in acts}: blocks[b] += 1
    blocks['files_with_block>=1'] += any(a >= 20 for a in acts)
print('pokemon scripts', N)
print('files using: gauge%(0x0425)', use[0x0425], '| enemy count (0x043a)', use[0x043a], '| lead-position (0x0429/2a)', use[0x0429], use[0x042a], '| atan2', use[0x0451], '| face_point', use[0x041a], '| spawn_effect', use[0x0406], '| warning marker', use[0x041c], '| status getter', use[0x0426])
print('position getters called with constant id 0 (player side):', aim0, 'call sites')
print('warning marker: kinds', dict(warn_kind), 'durations', dict(warn_dur.most_common(6)))
print('status comparisons after a native result (== k): ', dict(status.most_common(6)))
print('gauge threshold constants (files with 0x0425):', dict(sorted(thr.items())))
cs = sorted(cases); print('actions per script min/median/max', cs[0], cs[len(cs)//2], cs[-1], '| scripts with action ids >= 20 (variant blocks):', blocks['files_with_block>=1'])
wp = sorted(warn_per); print('warning calls per script min/median/max', wp[0], wp[len(wp)//2], wp[-1])
