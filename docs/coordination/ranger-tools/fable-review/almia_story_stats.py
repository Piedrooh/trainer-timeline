#!/usr/bin/env python3
"""How Almia's scripts read and write story state, per script family (PRIVATE local extraction; counts only).
For each family: how many scripts call each state native, and which constants the story-progress number is
compared with. Native roles were read from their handlers (see FABLE-REVIEW-04.md).
usage: almia_story_stats.py <scripts root>"""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D

ROLES = collections.OrderedDict([
    ('reads progress', {0x089b}), ('reads variable', {0x0883, 0x0885, 0x091d}), ('reads small flag', {0x093d, 0x0940}),
    ('reads quest state', {0x089f, 0x0936}), ('reads actor record', {0x089c}),
    ('sets progress', {0x0881}), ('sets mission', {0x087a, 0x0918, 0x0963, 0x091f}), ('sets variable', {0x0884, 0x0886, 0x091e}),
    ('sets small flag', {0x093e, 0x0941, 0x093c, 0x093f}), ('opens quest', {0x0935}), ('accepts quest', {0x087f}),
    ('clears quest', {0x08c8}), ('cancels quest', {0x08a7}), ('shows actor', {0x0837}), ('hides actor', {0x0836}),
    ('places actor', {0x0840}), ('reward window', {0x08fc}), ('save', {0x0867, 0x0977})])

def family(cat, fn):
    return 'field/' + fn.split('__')[0] if cat == 'field' and '__' in fn else cat

def main():
    root = sys.argv[1]; n = collections.Counter(); use = collections.defaultdict(collections.Counter); calls = collections.defaultdict(collections.Counter)
    consts = collections.defaultdict(set); ops = collections.Counter(); cases = 0
    for cat in sorted(os.listdir(root)):
        d = os.path.join(root, cat)
        if not os.path.isdir(d) or cat == 'battle': continue
        for fn in sorted(os.listdir(d)):
            if not fn.endswith('.fsb'): continue
            try: words, exports, _ = D.load(os.path.join(d, fn))
            except Exception: continue
            f = family(cat, fn); n[f] += 1
            ids = collections.Counter(hi for i, op, b1, hi, imm, ln in D.decode(words) if op == 0x01)
            for role, s in ROLES.items():
                c = sum(ids[x] for x in s)
                if c: use[f][role] += 1; calls[f][role] += c
            if 0x089b in ids:
                lines = D.listing(words, exports); pend = 0
                for ln in lines:
                    if 'N_089b()' in ln: pend = 14; continue
                    if pend:
                        pend -= 1
                        m = re.search(r'\(RES (==|!=|<=|>=|<|>) (-?\d+)\)', ln)
                        if m: ops[m.group(1)] += 1; consts[f].add(int(m.group(2))); pend = 0; continue
                        m = re.search(r'if \(top == (\d+)\)', ln)
                        if m: ops['case'] += 1; consts[f].add(int(m.group(1))); cases += 1; pend = 14; continue
                        if 'RES = ' in ln: pend = 0
    print('scripts per family:', dict(n.most_common()))
    for role in ROLES:
        row = {f: (use[f][role], calls[f][role]) for f in n if use[f][role]}
        print(f'{role:18s}', {f: f'{a} scripts/{b} calls' for f, (a, b) in sorted(row.items(), key=lambda kv: -kv[1][1])})
    allc = set().union(*consts.values()) if consts else set()
    print('progress comparisons:', dict(ops), '| distinct constants', len(allc), 'range', (min(allc), max(allc)) if allc else None)
    print('distinct constants per family:', {f: len(s) for f, s in consts.items()})

if __name__ == '__main__':
    main()
