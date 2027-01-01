#!/usr/bin/env python3
"""Minimal instruction-level reader for the FSB word-stream bytecode (original tool; reads local private files).
Framing confirmed against the interpreter: 32-bit words, opcode = low byte, 0x11 carries one inline word,
0x01 = native call (argc = byte 1, id = high 16 bits -> module = id >> 10, index = id & 0x3ff),
0x02 = yield family (sub-op byte 1: 0 wait inline, 1 yield, 3 wait popped value), 0x08 = relative branch."""
import struct, collections

def load(path):
    b = open(path, 'rb').read()
    if len(b) < 32: return None
    q, r, t, u = struct.unpack_from('<4I', b)
    if not (q == 32 <= r <= t <= u <= len(b) and (t - r) % 12 == 0): return None
    words = struct.unpack_from(f'<{(r - 32) // 4}I', b, 32)
    recs = [struct.unpack_from('<3I', b, r + 12 * k) for k in range((t - r) // 12)]
    tail = [s.decode('latin1') for s in b[u:].split(b'\0') if s]
    return dict(words=words, recs=recs, tail=tail, size=len(b))

def instructions(words):
    i = 0; n = len(words)
    while i < n:
        x = words[i]; op = x & 0xff; b1 = (x >> 8) & 0xff; hi = x >> 16
        imm = None
        if op == 0x11 and i + 1 < n: imm = words[i + 1]
        yield i, op, b1, hi, imm
        i += 2 if op == 0x11 else 1

def waits(words):
    """Durations requested via 'push N ; yield(sub 3)' or the inline form yield(sub 0, N)."""
    out = []; prev = None
    for i, op, b1, hi, imm in instructions(words):
        if op == 0x02 and b1 == 0: out.append(hi - 0x10000 if hi & 0x8000 else hi)
        elif op == 0x02 and b1 == 3 and prev is not None: out.append(prev)
        prev = (hi if op == 0x10 else imm if op == 0x11 else None)
    return out

def native_calls(words):
    """Yields (index, native id, argc, [constant args or None], used_as_condition)."""
    ins = list(instructions(words))
    for k, (i, op, b1, hi, imm) in enumerate(ins):
        if op != 0x01: continue
        args = []
        j = k - 1
        while j >= 0 and len(args) < b1:
            _, o2, _, h2, im2 = ins[j]
            if o2 == 0x10: args.append(h2)
            elif o2 == 0x11: args.append(im2)
            else: args.append(None)
            j -= 1
        cond = k + 2 < len(ins) and ins[k + 1][1] == 0x12 and ins[k + 2][1] == 0x08
        yield i, hi, b1, args, cond
