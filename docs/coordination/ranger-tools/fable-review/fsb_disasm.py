#!/usr/bin/env python3
"""Readable listing of one FSB script container from a PRIVATE local extraction (original tool).

Opcode meanings were read from the interpreter (see FABLE-REVIEW-02.md). The output is a description of a game
script: keep it private, never commit or publish it.

usage: fsb_disasm.py <file.fsb> [--names natives.json] [--only <entry word>] [--summary]
"""
import sys, struct, json, collections

BIN = {0: '+', 1: '-', 2: '*', 3: '/', 4: '%', 5: '&', 6: '|', 7: '^'}
UN = {8: '~', 9: '!', 10: '-'}
CMP = {11: '==', 12: '!=', 13: '>', 14: '<', 15: '>=', 16: '<='}
SHIFT = {0: '<<', 1: '>>', 2: '>>>'}


def s16(v): return v - 0x10000 if v & 0x8000 else v
def s24(v): return v - 0x1000000 if v & 0x800000 else v
def s32(v): return v - (1 << 32) if v & (1 << 31) else v


def load(path):
    b = open(path, 'rb').read()
    q, r, t, u = struct.unpack_from('<4I', b)
    assert q == 32 <= r <= t <= u <= len(b)
    words = struct.unpack_from(f'<{(r - 32) // 4}I', b, 32)
    exports = [struct.unpack_from('<3I', b, r + 12 * k) for k in range((t - r) // 12)]
    return words, exports, b


def decode(words):
    """[(index, op, byte1, hi16, inline word or None, length)]"""
    out = []; i = 0; n = len(words)
    while i < n:
        x = words[i]; op = x & 0xff; b1 = (x >> 8) & 0xff; hi = x >> 16
        ln = 2 if op in (0x11, 0x04) and i + 1 < n else 1
        out.append((i, op, b1, hi, words[i + 1] if ln == 2 else None, ln)); i += ln
    return out


def analyse(words, exports):
    ins = decode(words); by = {i[0]: i for i in ins}
    labels = set(); subs = {e[2] - 8 for e in exports if 0 <= e[2] - 8 < len(words)}
    for i, op, b1, hi, imm, ln in ins:
        nxt = i + ln
        if op in (0x08, 0x0a): labels.add(nxt + s16(hi))
        if op == 0x03: subs.add(nxt + s16(hi))
        if op == 0x04 and imm is not None: subs.add(nxt + s32(imm))
    return ins, labels, subs


def listing(words, exports, names=None, only=None):
    names = names or {}
    ins, labels, subs = analyse(words, exports)
    exp = {e[2] - 8: e[1] for e in exports}
    st = []; lines = []; active = only is None

    def pop(): return st.pop() if st else '?'
    def flush():
        while st: lines.append(f'        (stack) {st.pop(0)}')

    for i, op, b1, hi, imm, ln in ins:
        nxt = i + ln
        if i in subs:
            flush()
            if only is not None: active = (i == only) or (active and False)
            tag = f' export#{exp[i]:08x}' if i in exp else ''
            if active or only is None: lines.append(f'\nsub_{i}:{tag}')
        if only is not None and i in subs: active = i == only
        if not active:
            st.clear(); continue
        if i in labels and i not in subs:
            flush(); lines.append(f'  L{i}:')
        pre = f'    {i:5d}  '
        if op == 0x10: st.append(str(s16(hi)))
        elif op == 0x11: st.append(str(s32(imm)) if abs(s32(imm)) < 100000 else f'{imm:#x}')
        elif op == 0x0b: st.append(f'v[{s16(hi)}]')
        elif op == 0x0d: st.append(f'pick[{s16(hi)}]')
        elif op == 0x12: st.append('RES')
        elif op == 0x13: st.append(f'&g[{s24(((hi << 8) | b1))}]')
        elif op == 0x19: st.append(f'&data@{nxt + s24(((hi << 8) | b1))}')
        elif op == 0x14:
            k = s16(hi)
            if k in BIN: b = pop(); a = pop(); st.append(f'({a} {BIN[k]} {b})')
            elif k in UN: a = pop(); st.append(f'{UN[k]}{a}')
            else: st.append(f'op14_{k}')
        elif op == 0x16:
            b = pop(); a = pop(); st.append(f'({a} {CMP.get(s16(hi), "cmp" + str(s16(hi)))} {b})')
        elif op == 0x18:
            b = pop(); a = pop(); st.append(f'({a} {SHIFT.get(s16(hi), "sh")} {b})')
        elif op == 0x1a:
            size = s16(hi); idx = pop() if b1 & 0x10 else None; base = pop()
            st.append(f'*{size}({base}' + (f'[{idx}]' if idx is not None else '') + ')')
        elif op == 0x1b:
            size = s16(hi); idx = pop() if b1 & 0x10 else None; base = pop(); val = pop()
            how = {0: '=', 1: '+=', 2: '-='}.get(b1 & 0xf, '?=')
            lines.append(pre + f'*{size}({base}' + (f'[{idx}]' if idx is not None else '') + f') {how} {val}')
        elif op == 0x0c:
            how = {0: '=', 1: '+=', 2: '-='}.get(b1, '?=')
            lines.append(pre + f'v[{s16(hi)}] {how} {pop()}')
        elif op == 0x01:
            args = [pop() for _ in range(b1)]
            nm = names.get(f'{hi:#06x}', f'N_{hi:04x}')
            lines.append(pre + f'RES = {nm}({", ".join(args)})')
        elif op == 0x02:
            if b1 == 0: lines.append(pre + f'WAIT {s16(hi)}')
            elif b1 == 1: lines.append(pre + 'YIELD')
            elif b1 == 2: lines.append(pre + 'STOP')
            elif b1 == 3: lines.append(pre + f'WAIT {pop()}')
            elif b1 == 4: c = pop(); n = pop(); lines.append(pre + f'if ({c}) WAIT ({n} - 1)')
        elif op == 0x08:
            tgt = nxt + s16(hi); d = f'L{tgt}'
            if b1 == 0: lines.append(pre + f'goto {d}')
            elif b1 == 1: lines.append(pre + f'if ({pop()}) goto {d}')
            elif b1 == 2: lines.append(pre + f'if (!{pop()}) goto {d}')
            elif b1 == 3: lines.append(pre + f'if ({pop()}) {{ YIELD; goto {d} }}')
            elif b1 == 4: lines.append(pre + f'if (!{pop()}) {{ YIELD; goto {d} }}')
            elif b1 == 5: lines.append(pre + f'if ({pop()}) {{ push 1; goto {d} }}')
            elif b1 == 6: lines.append(pre + f'if (!{pop()}) {{ push 0; goto {d} }}')
            elif b1 == 7: b = pop(); lines.append(pre + f'case {b}: goto {d}   (compares with value under it)')
        elif op == 0x0a: lines.append(pre + f'if (top == {b1}) goto L{nxt + s16(hi)}')
        elif op == 0x03:
            lines.append(pre + f'RES = call sub_{nxt + s16(hi)}({", ".join(reversed(st[-4:]))} ...)')
        elif op == 0x04: lines.append(pre + f'RES = call sub_{nxt + s32(imm)}(...)')
        elif op == 0x05: lines.append(pre + f'RES = call import#{s16(hi)}(...)')
        elif op == 0x06:
            if b1: lines.append(pre + f'return {pop()}   (pops {s16(hi)} args)')
            else: lines.append(pre + f'return   (pops {s16(hi)} args)')
            st.clear()
        elif op == 0x07: lines.append(pre + f'locals {s16(hi)}')
        elif op == 0x0f:
            for _ in range(min(s16(hi), len(st))): st.pop()
        elif op == 0x00: pass
        else: lines.append(pre + f'op{op:02x} b1={b1} hi={hi}')
    return lines


def summary(words, exports):
    ins, labels, subs = analyse(words, exports)
    order = sorted(subs) + [len(words)]
    exp = {e[2] - 8: e[1] for e in exports}
    rows = []
    for a, b in zip(order, order[1:]):
        body = [x for x in ins if a <= x[0] < b]
        nat = collections.Counter(x[3] for x in body if x[1] == 0x01)
        waits = sum(1 for x in body if x[1] == 0x02 or (x[1] == 0x08 and x[2] in (3, 4)))
        calls = sorted({x[0] + x[5] + s16(x[3]) for x in body if x[1] == 0x03})
        rows.append(dict(entry=a, words=b - a, export=f'{exp[a]:08x}' if a in exp else '', natives=sum(nat.values()), distinct=len(nat), waits=waits, calls=calls))
    return rows


if __name__ == '__main__':
    path = sys.argv[1]; words, exports, raw = load(path)
    names = json.load(open(sys.argv[sys.argv.index('--names') + 1])) if '--names' in sys.argv else {}
    only = int(sys.argv[sys.argv.index('--only') + 1]) if '--only' in sys.argv else None
    if '--summary' in sys.argv:
        for r in summary(words, exports):
            print(f"sub_{r['entry']:<5d} words={r['words']:5d} export={r['export']:8s} natives={r['natives']:4d}/{r['distinct']:3d} waits={r['waits']:3d} calls={r['calls'][:10]}")
    else:
        print('\n'.join(listing(words, exports, names, only)))
