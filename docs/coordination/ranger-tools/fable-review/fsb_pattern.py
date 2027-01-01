#!/usr/bin/env python3
"""Condenses the 'action table' of a battle Pokémon script (PRIVATE extraction) into one line per action:
key natives, waits and the condensed body of the routines it calls. Private reading aid: its output describes a
game script and must not be committed. usage: fsb_pattern.py <file.fsb> <names.json> [--depth 1]"""
import sys, re, json
sys.path.append(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import fsb_disasm as D
path, names = sys.argv[1], json.load(open(sys.argv[2]))
words, exports, _ = D.load(path)
lines = D.listing(words, exports, names)
subs = {}; cur = None
for ln in lines:
    m = re.match(r'sub_(\d+):', ln.strip())
    if m: cur = int(m[1]); subs[cur] = []; continue
    if cur is not None and ln.strip() and '(stack)' not in ln: subs[cur].append(ln.strip())
KEEP = re.compile(r'WAIT|YIELD|set_anim|spawn_effect|move_to|move_dir|turn_to|face_point|timed_fx|tween|snd_|N_04|get_18c|call sub_|deactivate|return|if \(')
def brief(body, depth, seen=()):
    out = []
    for s in body:
        s2 = re.sub(r'^\d+\s+', '', s)
        if s2.startswith('L') and s2.endswith(':'): continue
        if 'dbg(' in s2 or not KEEP.search(s2): continue
        s2 = s2.replace('RES = ', '')
        m = re.search(r'call sub_(\d+)\((.*)\)', s2)
        if m and depth > 0 and int(m[1]) in subs and int(m[1]) not in seen:
            inner = brief(subs[int(m[1])], depth - 1, seen + (int(m[1]),))
            s2 = f'sub_{m[1]}[' + ' ; '.join(inner)[:420] + ']'
        if 'YIELD; goto' in s2: s2 = 'wait-until-done'
        if s2.startswith('return'): continue
        if s2.startswith('if (') and 'goto' in s2 and 'get_18c' not in s2 and 'RES ==' not in s2: continue
        out.append(s2)
    return out
# action routine: the one with the most "if (top ==" lines
act = max(subs, key=lambda k: sum('if (top ==' in s for s in subs[k]))
print('routines', len(subs), 'action routine sub_%d with %d cases' % (act, sum('if (top ==' in s for s in subs[act])))
depth = int(sys.argv[sys.argv.index('--depth') + 1]) if '--depth' in sys.argv else 1
case = None; bucket = {}
targets = {}
for s in subs[act]:
    m = re.search(r'if \(top == (\d+)\) goto L(\d+)', s)
    if m: targets[int(m[2])] = int(m[1])
cur = None
for s in subs[act]:
    m = re.match(r'L(\d+):', s)
    if m: cur = targets.get(int(m[1]), cur if int(m[1]) not in targets else None); continue
    if cur is not None: bucket.setdefault(cur, []).append(s)
for k in sorted(bucket): print(f'  action {k}: ' + ' ; '.join(brief(bucket[k], depth))[:900])
