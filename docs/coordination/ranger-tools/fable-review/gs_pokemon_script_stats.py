#!/usr/bin/env python3
"""Aggregate statistics of the two script families that drive Guardian Signs capture fights, read from a local
ROM copy: the Pokémon behaviour scripts (they call native module 8: Pokémon command 0x2000 and player query
0x2001) and the skill scripts (native module 9: skill/effect command 0x2400). Prints how many scripts there are,
how much code they share, which selector values they use, the percent-to-phase threshold tables, gate values and
target queries. Counts and constants only; no script content is printed or written.
usage: gs_pokemon_script_stats.py <rom.nds>"""
import sys, os, re, struct, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gs_acf, fsb_disasm as D


def parse(b):
    q, r, t, u = struct.unpack_from('<4I', b)
    if not (q == 32 <= r <= t <= u <= len(b)): return None
    words = struct.unpack_from(f'<{(r - 32) // 4}I', b, 32)
    exports = [struct.unpack_from('<3I', b, r + 12 * k) for k in range((t - r) // 12)]
    return words, exports


def split_args(s):
    parts = []; depth = 0; cur = ''
    for ch in s:
        if ch in '([': depth += 1
        if ch in ')]': depth -= 1
        if ch == ',' and depth == 0: parts.append(cur.strip()); cur = ''
        else: cur += ch
    parts.append(cur.strip()); return parts


def common_prefix(ws):
    """(words identical from the start in every script, same count after dropping the few that differ earliest, how many were dropped)"""
    def pref(group):
        n = 0; m = min(map(len, group))
        while n < m and all(w[n] == group[0][n] for w in group): n += 1
        return n
    ref = collections.Counter(tuple(w[:64]) for w in ws).most_common(1)[0][0]
    main = [w for w in ws if tuple(w[:64]) == ref]
    return pref(ws), pref(main), len(ws) - len(main)


def main():
    f, base, toc, count = gs_acf.open_archive(sys.argv[1]); fam = collections.defaultdict(list)
    for i in range(count):
        off, dec, comp = struct.unpack_from('<III', toc, i * 12)
        if off == 0xffffffff or not (dec or comp): continue
        f.seek(base + off)
        if comp and f.read(1) != b'\x10': continue
        data, _ = gs_acf.member(f, base, toc, i)
        if not data or data[:4] != b'\x20\x00\x00\x00': continue
        p = parse(data)
        if not p: continue
        mods = {x[3] >> 10 for x in D.decode(p[0]) if x[1] == 0x01}
        if 8 in mods: fam['behaviour'].append((i, p))
        elif 9 in mods: fam['skill'].append((i, p))
    for name, nat in (('behaviour', '2000'), ('skill', '2400')):
        items = fam[name]; ids = [i for i, _ in items]; ws = [p[0] for _, p in items]
        print(f'{name} scripts: {len(items)} (members {min(ids)}..{max(ids)}), words min/median/max {min(map(len, ws))}/{sorted(map(len, ws))[len(ws) // 2]}/{max(map(len, ws))}')
        allp, mainp, dropped = common_prefix(ws)
        print(f'   identical opening: {allp} words in all {len(ws)} scripts; {mainp} words in {len(ws) - dropped} scripts that start alike')
        print('   export sets', collections.Counter(len(p[1]) for _, p in items).most_common(3))
        ops = collections.Counter(); files = collections.Counter(); q = collections.Counter(); qf = collections.Counter(); own = collections.Counter(); ownf = collections.Counter()
        tables = collections.Counter(); gates = collections.Counter(); status = collections.Counter(); direct = collections.Counter(); handlers = collections.Counter(); acting = 0; with_table = 0
        for i, (words, exports) in items:
            L = D.listing(words, exports); mine = set(); mq = set(); mo = set(); idx = {}; at = None
            for k, ln in enumerate(L):
                m = re.match(r'\s+(\d+)\s', ln)
                if m: idx[int(m.group(1))] = k
            phase_subs = set(); in_handler = False; handler_acts = False; codes = set()
            for k, ln in enumerate(L):
                if ln.strip().startswith('sub_'): in_handler = 'export#53ff8e00' in ln
                m = re.search(r'N_' + nat + r'\((.*)\)\s*$', ln)
                if m:
                    a = split_args(m.group(1)); ops[a[0]] += 1; mine.add(a[0])
                    if in_handler: handler_acts = True
                    if name == 'behaviour' and a[0] == '45' and len(a) >= 4 and a[3].isdigit(): gates[int(a[3])] += 1
                    if name == 'behaviour' and a[0] == '32':
                        for nx in L[k + 1:k + 4]:
                            mm = re.search(r'call sub_(\d+)\((?:RES|v\[-?\d+\])', nx)
                            if mm: phase_subs.add(int(mm.group(1))); break
                            mm = re.search(r'\((?:RES|v\[-?\d+\]) (?:<=|<|>=|>) (\d+)\)', nx)
                            if mm and int(mm.group(1)) >= 10: direct[int(mm.group(1))] += 1; break
                    if name == 'behaviour' and a[0] == '33':
                        mm = re.search(r'\(RES (?:==|!=) (\d+)\)', L[k + 1] if k + 1 < len(L) else '')
                        if mm: status[int(mm.group(1))] += 1
                mo_ = re.match(r'\s+(\d+)\s', ln)
                if mo_: at = int(mo_.group(1))
                m = re.search(r'N_2001\((\d+)', ln)
                if m and name == 'behaviour':
                    q[int(m.group(1))] += 1; mq.add(int(m.group(1)))
                    if at is not None and at >= allp: own[int(m.group(1))] += 1; mo.add(int(m.group(1)))
                if in_handler:
                    for mm in re.finditer(r'top == (\d+)', ln): codes.add(int(mm.group(1)))
            for o in mine: files[o] += 1
            for o in mq: qf[o] += 1
            for o in mo: ownf[o] += 1
            for c in codes: handlers[c] += 1
            acting += handler_acts
            mine_t = set()
            for s in phase_subs:
                ks = [idx[o] for o in range(s, s + 12) if o in idx]
                vals = {}
                for ln in (L[ks[0]:ks[0] + 8] if ks else []):
                    mm = re.search(r'v\[(-[234])\] = (\d+)$', ln)
                    if mm: vals[mm.group(1)] = int(mm.group(2))
                if len(vals) == 3: mine_t.add((vals['-2'], vals['-3'], vals['-4']))
            for tt in mine_t: tables[tt] += 1
            with_table += bool(mine_t)
        order = sorted(ops, key=lambda o: (0, int(o)) if o.isdigit() else (1, 0))
        print('   selector value: calls/scripts  ' + '  '.join(f'{o}:{ops[o]}/{files[o]}' for o in order))
        if name == 'behaviour':
            print('   player queries (id: calls/scripts)', {k: f'{q[k]}/{qf[k]}' for k in sorted(q)})
            print('   player queries outside the shared opening (id: calls/scripts)', {k: f'{own[k]}/{ownf[k]}' for k in sorted(own)})
            print('   percent-to-phase tables (phase 1, 2, 3 start below): scripts', sorted(tables.items(), key=lambda kv: -kv[1]), '| scripts using at least one:', with_table)
            print('   percent compared directly with a constant (value: sites)', dict(sorted(direct.items())))
            print('   gate values set by selector 45 (percent: sites)', dict(sorted(gates.items())))
            print('   status compared right after selector 33 (value: sites)', dict(sorted(status.items())))
            print('   event entry point: codes handled (code: scripts)', dict(sorted(handlers.items())), '| scripts that act inside it', acting)


if __name__ == '__main__':
    main()
