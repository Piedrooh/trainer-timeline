#!/usr/bin/env python3
"""Static-analysis helpers for a locally unpacked NDS ARM9 image (original tool, no game data embedded).

Works on the private folder produced by unpack_code.py (arm9.bin, ovNN.bin, layout.json).
Everything here reads bytes and reports addresses/structure; nothing is executed.
"""
import json, os, re, struct, bisect, collections
from capstone import Cs, CS_ARCH_ARM, CS_MODE_ARM, CS_MODE_THUMB
from capstone.arm import ARM_OP_IMM, ARM_OP_MEM, ARM_OP_REG, ARM_REG_PC, ARM_CC_AL, ARM_CC_INVALID

RX_NAME = re.compile(rb'(?<![\x20-\x7e])((?:N(?:\d+[A-Za-z_][A-Za-z0-9_]*)+E)|(?:\d{1,2}[A-Za-z_][A-Za-z0-9_]*))\x00')


def demangle(s):
    def parts(t):
        out = []; i = 0
        while i < len(t):
            m = re.match(r'\d+', t[i:])
            if not m: return None
            n = int(m.group()); i += len(m.group())
            if n == 0 or i + n > len(t): return None
            out.append(t[i:i + n]); i += n
        return out
    if s.startswith('N') and s.endswith('E'):
        p = parts(s[1:-1]); return '::'.join(p) if p else None
    p = parts(s); return p[0] if p and len(p) == 1 else None


class Segment:
    def __init__(self, name, base, data):
        self.name, self.base, self.data = name, base, data
        self.end = base + len(data)

    def has(self, a): return self.base <= a < self.end
    def u32(self, a): return struct.unpack_from('<I', self.data, a - self.base)[0]


class Image:
    """ARM9 static segment plus an optional set of overlays mapped at their RAM addresses."""

    def __init__(self, folder, overlays=()):
        self.folder = folder
        self.layout = json.load(open(os.path.join(folder, 'layout.json')))
        self.segs = [Segment('arm9', self.layout['arm9']['ram'], open(os.path.join(folder, 'arm9.bin'), 'rb').read())]
        self.ovinfo = {o['id']: o for o in self.layout['overlays']}
        for i in overlays:
            o = self.ovinfo[i]
            self.segs.append(Segment(f'ov{i:02d}', o['ram'], open(os.path.join(folder, f'ov{i:02d}.bin'), 'rb').read()))
        self.md_arm = Cs(CS_ARCH_ARM, CS_MODE_ARM); self.md_arm.detail = True
        self.md_thumb = Cs(CS_ARCH_ARM, CS_MODE_THUMB); self.md_thumb.detail = True

    def seg(self, a):
        # overlays take precedence over arm9 when ranges overlap (they never overlap arm9 code in practice)
        for s in reversed(self.segs):
            if s.has(a): return s
        return None

    def u32(self, a):
        s = self.seg(a)
        return s.u32(a) if s and a + 4 <= s.end else None

    def bytes(self, a, n):
        s = self.seg(a)
        return s.data[a - s.base:a - s.base + n] if s else b''

    def cstr(self, a, maxlen=96):
        b = self.bytes(a, maxlen); i = b.find(b'\0')
        return b[:i].decode('ascii', 'replace') if i >= 0 else None

    def where(self, a):
        s = self.seg(a)
        return f'{s.name}+0x{a - s.base:x}' if s else f'?0x{a:08x}'

    # ---------- RTTI ----------
    def rtti(self):
        """Returns {typeinfo_addr: dict(name, bases[], vtables[])} for every type-name string with a typeinfo object."""
        names = {}
        for s in self.segs:
            for m in RX_NAME.finditer(s.data):
                dm = demangle(m.group(1).decode())
                if dm and len(dm) >= 3: names[s.base + m.start(1)] = dm
        words = collections.defaultdict(list)  # value -> [addresses holding it]
        for s in self.segs:
            n = len(s.data) // 4
            vals = struct.unpack_from(f'<{n}I', s.data)
            for i, v in enumerate(vals):
                if 0x02000000 <= v < 0x02400000: words[v].append(s.base + 4 * i)
        self.words = words
        tis = {}
        for saddr, nm in names.items():
            for p in words.get(saddr, []):
                ti = p - 4
                tis[ti] = dict(name=nm, bases=[], vtables=[], name_addr=saddr)
        for ti, d in tis.items():
            b = self.u32(ti + 8)
            if b in tis: d['bases'].append(b)           # __si_class_type_info
            else:
                flags, cnt = self.u32(ti + 8), self.u32(ti + 12)  # __vmi_class_type_info candidates
                if cnt is not None and 0 < cnt < 8:
                    for k in range(cnt):
                        bb = self.u32(ti + 16 + 8 * k)
                        if bb in tis: d['bases'].append(bb)
            for p in words.get(ti, []):
                if self.u32(p - 4) is not None and (self.u32(p - 4) == 0 or self.u32(p - 4) >= 0xfffff000):
                    fns = []; a = p + 4
                    while True:
                        v = self.u32(a)
                        if v is None or not self.is_code_ptr(v): break
                        fns.append(v); a += 4
                    if fns: d['vtables'].append(dict(addr=p + 4, offset_to_top=self.u32(p - 4), fns=fns))
        self.tis = tis
        self.class_by_name = {d['name']: ti for ti, d in tis.items()}
        return tis

    def is_code_ptr(self, v):
        s = self.seg(v & ~1)
        if not s: return False
        if s.name == 'arm9': return (v & ~1) < s.base + 0x200000
        return True

    def ancestry(self, ti):
        out = []; cur = ti; seen = set()
        while cur in self.tis and cur not in seen:
            seen.add(cur); out.append(self.tis[cur]['name'])
            b = self.tis[cur]['bases']
            cur = b[0] if b else None
        return out

    # ---------- disassembly ----------
    def disasm(self, a, n_ins=400, thumb=False):
        md = self.md_thumb if thumb else self.md_arm
        s = self.seg(a)
        if not s: return
        code = s.data[a - s.base:a - s.base + n_ins * 4]
        yield from md.disasm(code, a)

    def func_extent(self, a, max_ins=3000):
        """Linear sweep from a function start to its last return, following forward branches (ARM mode)."""
        far = a; last = a
        for ins in self.disasm(a, max_ins):
            last = ins.address
            m = ins.mnemonic
            if m.startswith('b') and not m.startswith('bl') and not m.startswith('bic') and m != 'bx' and ins.operands and ins.operands[0].type == ARM_OP_IMM:
                t = ins.operands[0].imm & 0xffffffff
                if t > far and t - a < max_ins * 4: far = t
            uncond = ins.cc in (ARM_CC_AL, ARM_CC_INVALID)
            is_ret = uncond and ((m == 'bx' and ins.op_str == 'lr') or (m.startswith('pop') and 'pc' in ins.op_str) or (m.startswith('ldm') and 'pc' in ins.op_str) or (m == 'b' and ins.operands and (ins.operands[0].imm & 0xffffffff) < a))
            if is_ret and ins.address >= far: break
        return last + 4

    def literal(self, ins):
        """Value loaded by `ldr rX, [pc, #imm]` (literal pool), else None."""
        if ins.mnemonic.startswith('ldr') and len(ins.operands) == 2 and ins.operands[1].type == ARM_OP_MEM and ins.operands[1].mem.base == ARM_REG_PC and ins.operands[1].mem.index == 0:
            return self.u32(ins.address + 8 + ins.operands[1].mem.disp)
        return None

    def calls(self, a, end=None):
        end = end or self.func_extent(a)
        out = []
        for ins in self.disasm(a, (end - a) // 4):
            if ins.address >= end: break
            if ins.mnemonic in ('bl', 'blx') and ins.operands and ins.operands[0].type == ARM_OP_IMM:
                out.append((ins.address, ins.operands[0].imm & 0xffffffff))
        return out

    def literals(self, a, end=None):
        end = end or self.func_extent(a)
        out = []
        for ins in self.disasm(a, (end - a) // 4):
            if ins.address >= end: break
            v = self.literal(ins)
            if v is not None: out.append((ins.address, v))
        return out

    def build_call_index(self):
        """Scans every segment for ARM `bl` instructions -> {target: [call sites]} and function starts."""
        idx = collections.defaultdict(list)
        for s in self.segs:
            n = len(s.data) // 4
            vals = struct.unpack_from(f'<{n}I', s.data)
            for i, w in enumerate(vals):
                if (w & 0x0f000000) == 0x0b000000 and (w >> 28) != 0xf:
                    off = w & 0xffffff
                    if off & 0x800000: off -= 0x1000000
                    t = (s.base + 4 * i + 8 + off * 4) & 0xffffffff
                    if self.seg(t): idx[t].append(s.base + 4 * i)
        self.call_idx = idx
        starts = set(idx) | {f & ~1 for d in getattr(self, 'tis', {}).values() for vt in d['vtables'] for f in vt['fns']}
        for s in self.segs:
            n = len(s.data) // 4
            vals = struct.unpack_from(f'<{n}I', s.data)
            for i, w in enumerate(vals):
                # `push {..., lr}` prologue, or the word right after an unconditional `bx lr`
                if (w & 0xffff4000) == 0xe92d4000: starts.add(s.base + 4 * i)
                elif i and vals[i - 1] == 0xe12fff1e and (w >> 28) == 0xe: starts.add(s.base + 4 * i)
        for o in self.layout['overlays']:
            if any(sg.name == f"ov{o['id']:02d}" for sg in self.segs):
                for a in range(o['staticInit'][0], o['staticInit'][1], 4):
                    f = self.u32(a)
                    if f: starts.add(f)
        self.func_starts = sorted(starts)
        return idx

    def singletons(self):
        """{object_addr: class} for objects built by the loaded overlays' static initialisers."""
        vt = {v['addr']: d['name'] for d in self.tis.values() for v in d['vtables']}
        depth = {d['name']: len(self.ancestry(ti)) for ti, d in self.tis.items()}
        def ctor_class(f, lvl=0):
            best = None
            end = self.func_extent(f, 200)
            for ins in self.disasm(f, (end - f) // 4):
                if ins.address >= end: break
                v = self.literal(ins)
                if v in vt and (best is None or depth[vt[v]] >= depth[best]): best = vt[v]
            return best
        out = {}
        for o in self.layout['overlays']:
            if not any(sg.name == f"ov{o['id']:02d}" for sg in self.segs): continue
            for a in range(o['staticInit'][0], o['staticInit'][1], 4):
                f = self.u32(a)
                if not f: continue
                lits = []
                end = self.func_extent(f, 120)
                seq = []
                for ins in self.disasm(f, (end - f) // 4 + 2):
                    if ins.address >= end + 8: break
                    v = self.literal(ins)
                    if v is not None: seq.append(('lit', v))
                    elif ins.mnemonic == 'bl' and ins.operands: seq.append(('bl', ins.operands[0].imm & 0xffffffff))
                    elif ins.mnemonic == 'bx': seq.append(('bx', 0))
                # pattern: lit(obj) then bl ctor   |   lit(ctor), lit(obj), bx ip   |   inline vtable store
                for k, (kind, v) in enumerate(seq):
                    if kind == 'bl' and k and seq[k - 1][0] == 'lit' and not self.is_code_ptr(seq[k - 1][1]) or (kind == 'bl' and k and seq[k - 1][0] == 'lit' and self.seg(seq[k - 1][1]) is None):
                        c = ctor_class(v)
                        if c: out[seq[k - 1][1]] = c
                    if kind == 'bx' and k >= 2 and seq[k - 1][0] == 'lit' and seq[k - 2][0] == 'lit':
                        for ctor, obj in ((seq[k - 2][1], seq[k - 1][1]), (seq[k - 1][1], seq[k - 2][1])):
                            if self.seg(ctor) and self.seg(obj) is None or (self.seg(ctor) and self.seg(ctor).name != 'arm9' and ctor < obj):
                                c = ctor_class(ctor)
                                if c: out[obj] = c; break
                    if kind == 'lit' and v in vt and k + 1 < len(seq) and seq[k + 1][0] == 'lit' and self.seg(seq[k + 1][1]) is None:
                        out.setdefault(seq[k + 1][1], vt[v])
        return out

    def func_of(self, a):
        """Nearest known function start at or before address (needs build_call_index)."""
        i = bisect.bisect_right(self.func_starts, a) - 1
        return self.func_starts[i] if i >= 0 else None

    def method_owner_index(self):
        """{function_addr: [(class, vtable slot)]} for every virtual method."""
        own = collections.defaultdict(list)
        for ti, d in self.tis.items():
            for vt in d['vtables']:
                for k, f in enumerate(vt['fns']):
                    own[f & ~1].append((d['name'], k))
        self.owners = own
        return own
