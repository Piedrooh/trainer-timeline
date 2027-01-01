#!/usr/bin/env python3
"""Recovers 'who constructs whom' among RTTI classes of a local NDS image (original tool, no game data).

For each class Y in a family (name prefix or common base), finds every place where Y's vtable pointer is
installed (= construction site), resolves the enclosing function and, when that function is a virtual
method of class X, reports an edge X -> Y.  This is evidence of *construction*, which for state objects
is the transition mechanism; it does not by itself prove the run-time condition of the transition.

usage: state_graph.py <code-folder> <overlay ids, comma> <base class name> [--json out.json]
"""
import sys, json, collections
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image


def family(img, base):
    out = []
    for ti, d in img.tis.items():
        if base in img.ancestry(ti): out.append(ti)
    return out


def construction_sites(img, ti):
    """Functions that install this class's vtable and are not its own virtual methods (destructors)."""
    d = img.tis[ti]; own = {f & ~1 for vt in d['vtables'] for f in vt['fns']}
    sites = []
    for vt in d['vtables']:
        for ref in img.words.get(vt['addr'], []):
            f = img.func_of(ref)
            if f is None or f in own: continue
            sites.append((ref, f))
    return sites


def owners_upward(img, f, depth=3, seen=None):
    """Virtual-method owners of f, or of its (transitive, bounded) callers when f is a plain helper/ctor."""
    seen = seen or set()
    if f in seen: return []
    seen.add(f)
    if f in img.owners: return [(f, img.owners[f])]
    if depth == 0: return []
    res = []
    for c in img.call_idx.get(f, []):
        res += owners_upward(img, img.func_of(c), depth - 1, seen)
    return res


def main():
    folder, ovs, base = sys.argv[1], [int(x) for x in sys.argv[2].split(',') if x], sys.argv[3]
    img = Image(folder, overlays=ovs); img.rtti(); img.build_call_index(); img.method_owner_index()
    fam = family(img, base)
    famnames = {img.tis[t]['name'] for t in fam}
    edges = collections.defaultdict(set)
    report = []
    for ti in sorted(fam, key=lambda t: img.tis[t]['name']):
        y = img.tis[ti]['name']
        for ref, f in construction_sites(img, ti):
            for of, owns in owners_upward(img, f):
                for cls, slot in owns:
                    edges[(cls, y)].add((img.where(of), slot, img.where(ref)))
    # Second mechanism: states that are static singletons are switched to by passing the object's address.
    sing = img.singletons()
    fam_objs = {a: c for a, c in sing.items() if c in famnames}
    for obj, y in fam_objs.items():
        for ref in img.words.get(obj, []):
            f = img.func_of(ref)
            if f is None: continue
            for of, owns in owners_upward(img, f, depth=2):
                for cls, slot in owns:
                    if cls == y: continue
                    edges[(cls, y)].add((img.where(of), slot, img.where(ref)))
    print('singleton state objects:', {hex(a): c for a, c in sorted(fam_objs.items())})
    for (x, y), sites in sorted(edges.items()):
        report.append(dict(src=x, dst=y, src_in_family=x in famnames, sites=sorted(sites)))
    for r in report:
        tag = '' if r['src_in_family'] else '  (outside family)'
        print(f"{r['src']} -> {r['dst']}{tag}   sites={len(r['sites'])} e.g. {r['sites'][0]}")
    print('classes in family:', len(fam), sorted(famnames))
    if '--json' in sys.argv:
        json.dump(report, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)


if __name__ == '__main__':
    main()
