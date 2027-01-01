#!/usr/bin/env python3
"""How Guardian Signs' scripts read and write story state (PRIVATE local extraction; counts only).
Native roles were read from their handlers (see FABLE-REVIEW-04.md). Also prints how many scripts expose how
many entry points and the most common entry-point hashes.
usage: gs_story_stats.py <scripts folder>"""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D

ROLES = collections.OrderedDict([
    ('reads progress', {0x0cb9}), ('reads chapter', {0x0cc6}), ('reads mode bit', {0x0cbd}), ('reads variable', {0x0c40}),
    ('reads slot table', {0x0c42}), ('reads byte flag', {0x0c46}), ('reads quest state', {0x103d, 0x103e, 0x103f}),
    ('sets progress', {0x0cb7, 0x0cb8}), ('sets variable', {0x0c41}), ('sets slot table', {0x0c43}), ('sets byte flag', {0x0c47}),
    ('sets quest bit', {0x1040, 0x1041})])

def main():
    root = sys.argv[1]; n = 0; use = collections.Counter(); calls = collections.Counter(); consts = set(); ops = collections.Counter()
    nexp = collections.Counter(); exp = collections.Counter(); setc = set()
    for fn in sorted(os.listdir(root)):
        if not fn.endswith('.bin'): continue
        try: words, exports, _ = D.load(os.path.join(root, fn))
        except Exception: continue
        n += 1; nexp[len(exports)] += 1
        for e in exports: exp[f'{e[1]:08x}'] += 1
        ids = collections.Counter(hi for i, op, b1, hi, imm, ln in D.decode(words) if op == 0x01)
        for role, s in ROLES.items():
            c = sum(ids[x] for x in s)
            if c: use[role] += 1; calls[role] += c
        if 0x0cb9 in ids or 0x0cb7 in ids or 0x0cb8 in ids:
            pend = 0
            for ln in D.listing(words, exports):
                m = re.search(r'N_0cb[78]\((.*)\)', ln)
                if m:
                    for v in re.findall(r'-?\d+', m.group(1)): setc.add(int(v))
                if 'N_0cb9()' in ln: pend = 14; continue
                if pend:
                    pend -= 1
                    m = re.search(r'\(RES (==|!=|<=|>=|<|>) (-?\d+)\)', ln)
                    if m: ops[m.group(1)] += 1; consts.add(int(m.group(2))); pend = 0; continue
                    m = re.search(r'if \(top == (\d+)\)', ln)
                    if m: ops['case'] += 1; consts.add(int(m.group(1))); pend = 14; continue
                    if 'RES = ' in ln: pend = 0
    print('scripts', n, '| entry points per script', dict(sorted(nexp.items())[:8]), '| top entry hashes', exp.most_common(6))
    for role in ROLES: print(f'{role:18s} {use[role]:5d} scripts {calls[role]:6d} calls')
    print('progress comparisons:', dict(ops), '| distinct constants', len(consts), 'range', (min(consts), max(consts)) if consts else None)
    print('constants passed to the progress setters: count', len(setc), 'range', (min(setc), max(setc)) if setc else None)

if __name__ == '__main__':
    main()
