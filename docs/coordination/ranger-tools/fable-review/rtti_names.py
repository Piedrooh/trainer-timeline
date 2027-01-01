#!/usr/bin/env python3
"""Counts Itanium-ABI RTTI type-name strings per unpacked code blob (class names only; no code).
Writes rtti_names.json next to the blobs (private). usage: rtti_names.py <code-folder>"""
import sys, os, re, json, collections
d = sys.argv[1]
rx = re.compile(rb'(?<![\x20-\x7e])((?:N(?:\d+[A-Za-z_][A-Za-z0-9_]*)+E)|(?:\d{1,2}[A-Za-z_][A-Za-z0-9_]*))\x00')
def demangle(s):
    def parts(t):
        out=[];i=0
        while i<len(t):
            m=re.match(r'\d+',t[i:])
            if not m: return None
            n=int(m.group()); i+=len(m.group())
            if i+n>len(t): return None
            out.append(t[i:i+n]); i+=n
        return out
    if s.startswith('N') and s.endswith('E'):
        p=parts(s[1:-1]); return '::'.join(p) if p else None
    p=parts(s); return p[0] if p and len(p)==1 else None
res={}
for fn in sorted(os.listdir(d)):
    if not fn.endswith('.bin'): continue
    b=open(os.path.join(d,fn),'rb').read()
    names=[]
    for m in rx.finditer(b):
        dm=demangle(m.group(1).decode())
        if dm and len(dm)>=3: names.append((m.start(1),dm))
    res[fn]=names
    if names: print(fn, len(names))
json.dump(res, open(os.path.join(d,'rtti_names.json'),'w'))
