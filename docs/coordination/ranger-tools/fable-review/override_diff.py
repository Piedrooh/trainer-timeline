#!/usr/bin/env python3
"""For RTTI classes whose name matches a prefix, reports how many virtual slots they override relative to their
direct base class (original tool; structure only). usage: override_diff.py <code-folder> <overlays> <prefix>"""
import sys
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ndsimg import Image
folder, ovs, prefix = sys.argv[1], [int(x) for x in sys.argv[2].split(',') if x], sys.argv[3]
img = Image(folder, overlays=ovs); img.rtti(); img.build_call_index(); img.method_owner_index()
for ti, d in sorted(img.tis.items(), key=lambda kv: kv[1]['name']):
    if not d['name'].startswith(prefix) or not d['vtables']: continue
    base = d['bases'][0] if d['bases'] else None
    if base is None or not img.tis[base]['vtables']:
        print(f"{d['name']}: root class, primary vtable slots >= {len(d['vtables'][0]['fns'])}"); continue
    b = img.tis[base]['vtables'][0]['fns']; m = d['vtables'][0]['fns']
    n = min(len(b), len(m)); ov = [k for k in range(n) if b[k] != m[k]]
    size = sum(img.func_extent(m[k] & ~1, 4000) - (m[k] & ~1) for k in ov)
    print(f"{d['name']} : {img.tis[base]['name']}  overrides {len(ov)}/{n} shared slots {ov[:12]}  override code bytes ~{size}")
