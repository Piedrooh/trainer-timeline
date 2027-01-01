#!/usr/bin/env python3
"""Structural census of the Almia script containers in a PRIVATE local extraction: scripts per folder and per
file-name family, and how often each export (entry-point name hash) occurs per family. Counts and hashes only.
usage: almia_script_census.py <scripts root> [--top N]"""
import sys, os, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D

def family(cat, fn):
    if cat == 'field' and '__' in fn: return 'field/' + fn.split('__')[0]
    return cat + '/' + re.sub(r'\d+', '#', fn.rsplit('.', 1)[0])[:12]

def main():
    root = sys.argv[1]; top = int(sys.argv[sys.argv.index('--top') + 1]) if '--top' in sys.argv else 8
    fam = collections.Counter(); exp = collections.defaultdict(collections.Counter); nexp = collections.defaultdict(collections.Counter)
    for cat in sorted(os.listdir(root)):
        d = os.path.join(root, cat)
        if not os.path.isdir(d): continue
        for fn in sorted(os.listdir(d)):
            if not fn.endswith('.fsb'): continue
            try: words, exports, _ = D.load(os.path.join(d, fn))
            except Exception: continue
            f = family(cat, fn); fam[f] += 1; nexp[f][len(exports)] += 1
            for e in exports: exp[f][f'{e[1]:08x}'] += 1
    for f, n in sorted(fam.items(), key=lambda kv: -kv[1]):
        if n < 2 and not f.startswith(('quest', 'chapter', 'area', 'system')): continue
        print(f'{f:28s} scripts {n:5d} exports/script {dict(sorted(nexp[f].items())[:6])} top exports {exp[f].most_common(top)}')

if __name__ == '__main__':
    main()
