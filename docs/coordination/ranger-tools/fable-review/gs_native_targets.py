#!/usr/bin/env python3
"""Groups Guardian Signs script natives (locally unpacked image) by the global object their handler references,
and joins each with its usage profile from native_profile.py. Prints addresses, ids and counts only.
usage: gs_native_targets.py <code-folder> <natives.json from native_tables.py> <profile.json> [--min-natives 3]"""
import sys, json, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ndsimg import Image

def main():
    code, tables, prof = sys.argv[1:4]; mn = int(sys.argv[sys.argv.index('--min-natives') + 1]) if '--min-natives' in sys.argv else 3
    t = json.load(open(tables)); p = {r['id']: r for r in json.load(open(prof))}
    imgs = {2: Image(code, overlays=[2]), 3: Image(code, overlays=[3])}
    for im in imgs.values(): im.rtti(); im.build_call_index()
    by = collections.defaultdict(list)
    for mod, info in t.items():
        ov = info.get('overlay') or 2; im = imgs[3 if ov == 3 else 2]
        for idx, h in enumerate(info['handlers']):
            nid = f'0x{(int(mod) << 10) | idx:04x}'
            try: end = im.func_extent(h, 300)
            except Exception: continue
            lits = set(); calls = []
            for x in im.disasm(h, (end - h) // 4):
                v = im.literal(x)
                if v is not None and 0x020A0000 <= v < 0x02140000 and not im.is_code_ptr(v): lits.add(v)
                if x.mnemonic in ('bl', 'b') and x.op_str.startswith('#'):
                    c = int(x.op_str[1:], 16)
                    if not (h <= c < end): calls.append(im.where(c))
            for v in lits: by[v].append((nid, end - h, calls[:2]))
    for v, lst in sorted(by.items(), key=lambda kv: -len(kv[1])):
        if len(lst) < mn: continue
        used = [(n, p[n]['argc'], p[n]['calls'], p[n]['files'], p[n]['result_used']) for n, _, _ in lst if n in p]
        print(f'global {v:#x}: {len(lst)} natives, {len(used)} used; calls {sum(u[2] for u in used)}')
        print('   ', sorted(used, key=lambda u: -u[2])[:9])

if __name__ == '__main__':
    main()
