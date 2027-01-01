#!/usr/bin/env python3
"""Ranks the native functions used by a set of FSB scripts (PRIVATE extraction) and profiles how they are called:
argument count, constant-argument ranges, how often the result feeds a branch, and the handler address taken
from the module tables of the locally unpacked code (original tool; prints ids, counts and addresses only).
usage: native_profile.py <scripts folder> <code-folder> <overlay> <top N> <module=tableRAMhex> [...] [--json out]"""
import sys, os, json, struct, collections
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import fsb_disasm as D
from ndsimg import Image
folder, code, ov, top = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
tables = {int(a.split('=')[0]): int(a.split('=')[1], 16) for a in sys.argv[5:] if '=' in a and not a.startswith('--')}
img = Image(code, overlays=[ov]); img.rtti(); img.build_call_index(); img.method_owner_index()
calls = collections.Counter(); argc = {}; files = collections.defaultdict(set); cond = collections.Counter(); used = collections.Counter()
consts = collections.defaultdict(lambda: collections.defaultdict(collections.Counter)); nonconst = collections.defaultdict(collections.Counter)
nfiles = 0
for root, _, fs in os.walk(folder):
    for fn in sorted(fs):
        if not fn.endswith(('.fsb', '.bin')): continue
        try: words, exports, _ = D.load(os.path.join(root, fn))
        except Exception: continue
        nfiles += 1
        ins = D.decode(words)
        for k, (i, op, b1, hi, imm, ln) in enumerate(ins):
            if op != 0x01: continue
            calls[hi] += 1; argc[hi] = b1; files[hi].add(fn)
            nx = [x[1] for x in ins[k + 1:k + 3]]
            if nx[:1] == [0x12]: used[hi] += 1
            if nx == [0x12, 0x08]: cond[hi] += 1
            j = k - 1
            for pos in range(b1):                       # pos 0 = top of stack = last pushed
                if j < 0: break
                o = ins[j]
                if o[1] == 0x10: consts[hi][pos][D.s16(o[3])] += 1
                elif o[1] == 0x11: consts[hi][pos][D.s32(o[4])] += 1
                else: nonconst[hi][pos] += 1; break        # expression: stop, positions below are unknown
                j -= 1
rows = []
for nid, c in calls.most_common(top):
    mod, idx = nid >> 10, nid & 0x3ff
    h = img.u32(tables[mod] + 4 * idx) if mod in tables else None
    size = (img.func_extent(h, 3000) - h) if h and img.seg(h) else None
    ncallee = len(img.calls(h, h + size)) if size else None
    prof = []
    for pos in range(argc[nid]):
        cc = consts[nid][pos]
        if cc:
            vals = sorted(cc); prof.append(f'a{pos}: {len(cc)} consts [{vals[0]}..{vals[-1]}] top {[v for v, _ in cc.most_common(4)]}')
        else: prof.append(f'a{pos}: expr')
    rows.append(dict(id=f'{nid:#06x}', module=mod, index=idx, argc=argc[nid], calls=c, files=len(files[nid]), result_used=round(used[nid] / c, 2), condition=round(cond[nid] / c, 2), handler=img.where(h) if h else None, handler_ram=h, size=size, callees=ncallee, args=prof))
print('scripts', nfiles, 'distinct natives', len(calls), 'calls', sum(calls.values()))
for r in rows:
    print(f"{r['id']} m{r['module']}:{r['index']:<3d} argc={r['argc']} calls={r['calls']:6d} files={r['files']:4d} res={r['result_used']:.2f} cond={r['condition']:.2f} handler={r['handler']} size={r['size']} callees={r['callees']} | " + ' ; '.join(r['args']))
if '--json' in sys.argv: json.dump(rows, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
