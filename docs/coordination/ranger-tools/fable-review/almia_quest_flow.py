#!/usr/bin/env python3
"""Order of operations around the 'quest cleared' / 'quest accepted' / 'quest cancelled' natives in the Almia quest
and area scripts of a PRIVATE local extraction. Prints native ids and counts only (no script content).
usage: almia_quest_flow.py <scripts root> [--around 0x08c8] [--window 10]"""
import sys, os, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fsb_disasm as D

def calls(words):
    return [(i, hi) for i, op, b1, hi, imm, ln in D.decode(words) if op == 0x01]

def main():
    root = sys.argv[1]; key = int(sys.argv[sys.argv.index('--around') + 1], 16) if '--around' in sys.argv else 0x08c8
    win = int(sys.argv[sys.argv.index('--window') + 1]) if '--window' in sys.argv else 10
    before = collections.Counter(); after = collections.Counter(); files = 0; sites = 0; exp = collections.Counter()
    for cat in ('quest', 'area', 'chapter', 'field'):
        d = os.path.join(root, cat)
        for fn in sorted(os.listdir(d)):
            if not fn.endswith('.fsb'): continue
            try: words, exports, _ = D.load(os.path.join(d, fn))
            except Exception: continue
            cs = calls(words); idx = [k for k, (i, h) in enumerate(cs) if h == key]
            if not idx: continue
            files += 1; starts = sorted(e[2] - 8 for e in exports)
            for k in idx:
                sites += 1; pos = cs[k][0]
                own = max([s for s in starts if s <= pos], default=None)
                name = next((f'{e[1]:08x}' for e in exports if e[2] - 8 == own), 'local'); exp[(cat, name)] += 1
                before.update({h for i, h in cs[max(0, k - win):k]}); after.update({h for i, h in cs[k + 1:k + 1 + win]})
    print(f'native {key:#06x}: files {files} call sites {sites}; in export {exp.most_common(6)}')
    print('before (sites having the native in the window):', [(f'{h:#06x}', n) for h, n in before.most_common(16)])
    print('after :', [(f'{h:#06x}', n) for h, n in after.most_common(12)])

if __name__ == '__main__':
    main()
