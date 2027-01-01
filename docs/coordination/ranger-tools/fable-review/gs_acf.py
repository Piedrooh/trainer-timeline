#!/usr/bin/env python3
"""Reader for the members of data/data_game_us.acf in a local Guardian Signs copy (original tool, no game data).

Each directory entry is (offset, decompressed size, compressed size). A compressed size of 0 means the member is
stored raw with the decompressed size; earlier study tools treated those members as empty and so never saw the
tables CPOK, PAST, PSKL and PSAF. Run as a script it prints a census by member tag, marking stored members, and
the header (tag, record size, record count) of every table-like member. Structure only.
usage: gs_acf.py <rom.nds>"""
import sys, os, struct, collections, pathlib
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from guardian_map import lz10
from catalog_maps import read_fs

ARCHIVE = 'data/data_game_us.acf'


def open_archive(rom):
    _, _, entries = read_fs(pathlib.Path(rom))
    for name, start, end in entries:
        if name == ARCHIVE:
            f = open(rom, 'rb'); f.seek(start); magic, table, base, count = struct.unpack_from('<4sIII', f.read(32))
            f.seek(start + table); toc = f.read(count * 12)
            return f, start + base, toc, count
    raise SystemExit('archive not found')


def member(f, base, toc, i):
    """Decompressed bytes of member i, (data, stored) or (None, False) when absent."""
    off, dec, comp = struct.unpack_from('<III', toc, i * 12)
    if off == 0xffffffff or not (dec or comp): return None, False
    f.seek(base + off); raw = f.read(comp or dec)
    if not comp: return raw, True
    try: return (lz10(raw) if raw[:1] == b'\x10' else raw), False
    except Exception: return raw, False


def tag(data):
    t = data[:4]
    return t.decode('latin1') if len(t) == 4 and all(65 <= c <= 90 for c in t) else 'other'


def table(data):
    """(tag, record size, count, records) for members shaped as tag + record size + count + zero + records."""
    if len(data) < 16: return None
    t, rs, n, z = struct.unpack_from('<4sIII', data, 0)
    if tag(data) == 'other' or z or not (0 < rs <= 4096) or not (0 < n <= 100000): return None
    if abs(16 + rs * n - len(data)) > rs: return None
    n = min(n, (len(data) - 16) // rs)
    return t.decode(), rs, n, [data[16 + k * rs:16 + (k + 1) * rs] for k in range(n)]


def find_tables(rom, wanted):
    """{tag: [(member id, record size, records)]} for the wanted tags."""
    f, base, toc, count = open_archive(rom); out = collections.defaultdict(list)
    for i in range(count):
        off, dec, comp = struct.unpack_from('<III', toc, i * 12)
        if off == 0xffffffff or not (dec or comp): continue
        f.seek(base + off); head = f.read(4 if not comp else 12)
        # tags are visible in the raw bytes only for stored members; compressed ones are decoded in full
        if not comp and head[:4].decode('latin1') not in wanted: continue
        data, stored = member(f, base, toc, i)
        t = table(data) if data else None
        if t and t[0] in wanted: out[t[0]].append((i, t[1], t[3]))
    return out


def main():
    f, base, toc, count = open_archive(sys.argv[1]); tags = collections.Counter(); stored = collections.Counter(); tabs = collections.defaultdict(list)
    for i in range(count):
        data, st = member(f, base, toc, i)
        if data is None: tags['(absent)'] += 1; continue
        t = table(data); k = t[0] if t else ('script' if data[:4] == b'\x20\x00\x00\x00' else tag(data))
        tags[k] += 1; stored[k] += st
        if t: tabs[t[0]].append((i, t[1], t[2]))
    print('members', count, '| stored raw (compressed size 0):', sum(stored.values()))
    for k, v in tags.most_common(): print(f'   {k:10s} {v:5d}' + (f'   stored raw {stored[k]}' if stored[k] else ''))
    print('table-like members (tag: count, ids, record size, records):')
    for k, v in sorted(tabs.items(), key=lambda kv: kv[1][0][0]):
        ids = [x[0] for x in v]; rs = sorted({x[1] for x in v}); ns = [x[2] for x in v]
        print(f'   {k}: {len(v)} member(s), ids {min(ids)}..{max(ids)}, record size {rs}, records {min(ns)}..{max(ns)}')


if __name__ == '__main__':
    main()
