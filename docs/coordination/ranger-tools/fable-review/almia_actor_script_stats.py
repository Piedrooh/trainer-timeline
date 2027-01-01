#!/usr/bin/env python3
"""Aggregate statistics of the Almia actor behaviour scripts (wild Pokémon, partner Pokémon, partner NPC) in a
PRIVATE local extraction: which actor-command operations and property ids they use, the squared-distance
thresholds they compare against, move speeds and random ranges. Counts and constants only; no script content.
usage: almia_actor_script_stats.py <field scripts folder>"""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D

def main():
    root = sys.argv[1]; fam = collections.Counter(); ops = collections.Counter(); props = collections.Counter()
    thr = collections.Counter(); speed = collections.Counter(); rnd = collections.Counter(); waits = collections.Counter(); opfiles = collections.Counter()
    per = {}
    for fn in sorted(os.listdir(root)):
        if not (fn.startswith('actor__') and fn.endswith('.fsb')): continue
        kind = re.sub(r'\d+', '', fn.split('__')[1].split('.')[0]); fam[kind] += 1
        words, exports, _ = D.load(os.path.join(root, fn)); lines = D.listing(words, exports); mine = set(); t = set()
        for ln in lines:
            for m in re.finditer(r'N_2c01\((\d+)', ln): ops[int(m.group(1))] += 1; mine.add(int(m.group(1)))
            for m in re.finditer(r'N_2801\((\d+)', ln): props[int(m.group(1))] += 1
            for m in re.finditer(r'N_2c01\(7, [^)]*?, (\d+)\)', ln): speed[int(m.group(1))] += 1
            for m in re.finditer(r'N_0024\((\d+)\)', ln): rnd[int(m.group(1))] += 1
            for m in re.finditer(r'\((?:v\[-?\d+\]|RES) (?:<|>|<=|>=) (\d+)\)', ln):
                k = int(m.group(1))
                if k >= 100: t.add(k)
            m = re.search(r'WAIT (\d+)$', ln)
            if m: waits[int(m.group(1))] += 1
        for o in mine: opfiles[o] += 1
        for k in t: thr[k] += 1
        per[fn] = (len(words), sorted(mine))
    n = sum(fam.values()); print('scripts', n, dict(fam))
    print('actor-command ops: calls', dict(sorted(ops.items()))); print('  scripts using each op', dict(sorted(opfiles.items())))
    print('property ids used', len(props), 'most used', props.most_common(12))
    print('thresholds (scripts comparing with the constant; sqrt in px):', [(k, round(k ** 0.5, 1), c) for k, c in sorted(thr.items(), key=lambda kv: -kv[1])[:16]])
    print('move-toward speeds (value/4096 px per tick):', [(k, round(k / 4096, 3), c) for k, c in speed.most_common(8)])
    print('random ranges', dict(rnd.most_common(8)), '| fixed waits', dict(waits.most_common(6)))

if __name__ == '__main__':
    main()
