#!/usr/bin/env python3
"""Opcode-level statistics for FSB-like script containers (local private copies). Tests the hypothesis that the
code section is a stream of 32-bit words with the opcode in the low byte. Prints aggregate counts only.
usage: fsb_vm_stats.py <folder with *.bin or *.fsb> [--imm32 0x11]"""
import sys, os, struct, collections, json
folder = sys.argv[1]
files = sorted(f for f in os.listdir(folder) if f.endswith(('.bin', '.fsb')))
ops = collections.Counter(); natives = collections.Counter(); argc = collections.defaultdict(collections.Counter)
branch_ok = branch_bad = 0; words_total = 0; nfiles = 0; rec_f2 = collections.Counter(); f2_lt_words = 0; nrec = 0
prev_at_entry = collections.Counter(); op_b1 = collections.defaultdict(collections.Counter)
for fn in files:
    b = open(os.path.join(folder, fn), 'rb').read()
    if len(b) < 32: continue
    q, r, t, u = struct.unpack_from('<4I', b)
    if not (q == 32 <= r <= t <= u <= len(b) and (t - r) % 12 == 0): continue
    nfiles += 1
    w = struct.unpack_from(f'<{(r - 32) // 4}I', b, 32); n = len(w); words_total += n
    i = 0; starts = set()
    while i < n:
        x = w[i]; op = x & 0xff; b1 = (x >> 8) & 0xff; hi = x >> 16
        ops[op] += 1; op_b1[op][b1] += 1; starts.add(i)
        if op == 0x01: natives[hi] += 1; argc[hi][b1] += 1
        if op == 0x08:
            tgt = i + (hi - 0x10000 if hi & 0x8000 else hi)
            if 0 <= tgt <= n: branch_ok += 1
            else: branch_bad += 1
        if op == 0x11: i += 1
        i += 1
    for k in range((t - r) // 12):
        h0, h1, f2 = struct.unpack_from('<3I', b, r + 12 * k); nrec += 1
        rec_f2[f2] += 1
        if f2 < n:
            f2_lt_words += 1
            prev_at_entry[(w[f2 - 1] & 0xff) if f2 else -1] += 1
print('containers', nfiles, 'code words', words_total)
print('opcode (low byte) histogram:', {f'{k:#04x}': v for k, v in sorted(ops.items())})
print('distinct opcodes', len(ops))
print('op 0x08 relative targets inside code:', branch_ok, 'outside:', branch_bad)
print('native ids: distinct', len(natives), 'calls', sum(natives.values()))
mods = collections.Counter(); modids = collections.defaultdict(set)
for k, v in natives.items(): mods[k >> 8] += v; modids[k >> 8].add(k)
print('native id high byte -> (distinct ids, calls):', {f'{k:#04x}': (len(modids[k]), v) for k, v in sorted(mods.items())})
incons = sum(1 for k, c in argc.items() if len(c) > 1)
print('native ids with a single fixed argc:', len(natives) - incons, 'with varying argc:', incons)
print('records', nrec, 'field2 < code words:', f2_lt_words, 'opcode just before word[field2]:', {(f'{k:#04x}' if k >= 0 else 'start'): v for k, v in prev_at_entry.most_common(6)})
print('byte1 variety per opcode:', {f'{k:#04x}': len(v) for k, v in sorted(op_b1.items())})
json.dump({'natives': {f'{k:#06x}': v for k, v in natives.items()}, 'argc': {f'{k:#06x}': dict(c) for k, c in argc.items()}}, open(os.path.join(folder, '_native_hist.json'), 'w'))
