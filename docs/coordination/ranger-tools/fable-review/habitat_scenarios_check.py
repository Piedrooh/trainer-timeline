#!/usr/bin/env python3
"""Reference checker for habitat-scenarios.synthetic.json (FABLE-REVIEW-06).
Original and synthetic: a small deterministic model of the movement rules recommended in the review (straight
steering with a collision probe, redirect when blocked, breadcrumb retreat, home leash with a shared distance
field for the way home, follower chain, slots
around points of interest, staggered updates and a parked mode far from the camera). It exists only to show that
each scenario's expected bounds are coherent and reproducible. It is NOT a prototype for the game; it knows nothing
about Natures or routines beyond the 'activity' and 'pace' it is handed and never changes them.
usage: habitat_scenarios_check.py habitat-scenarios.synthetic.json"""
import sys, json, math

class Rng:                                  # small LCG so every run is identical
    def __init__(self, seed): self.s = seed & 0xffffffff
    def next(self): self.s = (self.s * 1664525 + 1013904223) & 0xffffffff; return self.s / 2 ** 32

def solid(w, x, y):
    if not (0 <= x < w['width'] and 0 <= y < w['height']): return True
    return any(a <= x < a + c and b <= y < b + d for a, b, c, d in w['walls'])

def cell(x, y): return (int(x) // 16, int(y) // 16)

def field(world, hx, hy, cache={}):
    """Distance field to a home cell on a 16-px grid (one breadth-first pass per home, cached and shared)."""
    key = (id(world), int(hx) // 16, int(hy) // 16)
    if key not in cache:
        W, H = world['width'] // 16, world['height'] // 16; dist = {key[1:]: 0}; q = [key[1:]]
        for cx, cy in q:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (cx + dx, cy + dy)
                if 0 <= n[0] < W and 0 <= n[1] < H and n not in dist and not solid(world, n[0] * 16 + 8, n[1] * 16 + 8): dist[n] = dist[(cx, cy)] + 1; q.append(n)
        cache[key] = dist
    return cache[key]

def run(world, sc):
    rng = Rng(sc.get('seed', 1)); N = sc['residents']; B = sc.get('buckets', 1); cam = sc.get('camera'); R = sc.get('activeRadius', 10 ** 9)
    spots = sc.get('spawn', [[world['width'] / 2, world['height'] / 2]]); cap = sc.get('cellSoftCap', 10 ** 9)
    res = []
    for i in range(N):
        sx, sy = spots[i % len(spots)]
        ox, oy = sc.get('startOffset', [0, 0])
        res.append(dict(i=i, x=sx + ox + (i % 7) * 0.5, y=sy + oy + (i % 5) * 0.5, hx=sx, hy=sy, got=0, st=sc.get('state', 'wander'), ang=rng.next() * 6.283,
                        blocked=0, crumbs=[], stuck=0, slot=None, moved=0.0, fine=0, pace=sc.get('pace', 1.0) * (sc.get('paces') or [1.0])[i % len(sc.get('paces') or [1.0])]))
    occ = {}
    for r in res: occ[cell(r['x'], r['y'])] = occ.get(cell(r['x'], r['y']), 0) + 1
    poi = sc.get('poi'); slots = {}; leader = dict(x=spots[0][0], y=spots[0][1], hx=1.0, hy=0.0); path = sc.get('leaderPath', [])
    m = dict(inWall=0, maxCell=0, maxProbes=0, maxUpdates=0, slotShare=0, maxStuck=0, orderOk=True, maxGap=0.0, minGap=1e9, home=0, parkedMoved=0.0, jumps=0.0)
    def try_move(r, nx, ny, probes):
        probes[0] += 1
        c0, c1 = cell(r['x'], r['y']), cell(nx, ny)
        if solid(world, nx, ny) or (c1 != c0 and occ.get(c1, 0) >= cap): return False
        occ[c0] -= 1; occ[c1] = occ.get(c1, 0) + 1
        r['moved'] += math.hypot(nx - r['x'], ny - r['y']); r['x'], r['y'] = nx, ny; return True
    def steer(r, tx, ty, speed, probes):
        d = math.hypot(tx - r['x'], ty - r['y'])
        if d < 1e-6: return True
        s = min(speed, d); ok = try_move(r, r['x'] + (tx - r['x']) / d * s, r['y'] + (ty - r['y']) / d * s, probes)
        if ok:
            r['blocked'] = 0
            if not r['crumbs'] or math.hypot(r['x'] - r['crumbs'][-1][0], r['y'] - r['crumbs'][-1][1]) >= 8: r['crumbs'] = (r['crumbs'] + [(r['x'], r['y'])])[-12:]
        else: r['blocked'] += 1
        return ok
    for t in range(sc['ticks']):
        probes = [0]; updates = 0
        if path:
            tx, ty = path[min(t * len(path) // sc['ticks'], len(path) - 1)]; d = math.hypot(tx - leader['x'], ty - leader['y'])
            if d > 1e-6:
                s = min(sc.get('leaderSpeed', 2.0), d); leader['hx'], leader['hy'] = (tx - leader['x']) / d, (ty - leader['y']) / d
                leader['x'] += leader['hx'] * s; leader['y'] += leader['hy'] * s
        for r in res:
            if r['i'] % B != t % B: continue                      # staggered: one bucket per tick
            far = cam and math.hypot(r['x'] - cam[0], r['y'] - cam[1]) > R
            if far: continue                                        # parked: no probes, no movement
            updates += 1; r['fine'] += 1; st = r['st']; speed = r['pace'] * B
            if st == 'sleep': continue
            if st == 'follow':
                lead = leader if r['i'] == 0 else res[r['i'] - 1]; d = math.hypot(lead['x'] - r['x'], lead['y'] - r['y'])
                if d > sc['comfort']: steer(r, lead['x'], lead['y'], (sc['catchUp'] if d > sc['farGap'] else 1.0) * speed * sc.get('followSpeed', 2.0), probes)
                continue
            if st == 'slot':
                if r['slot'] is None:
                    k = 0
                    while k in slots: k += 1
                    slots[k] = r['i']; r['slot'] = k
                k = r['slot']; ring = 0 if k == 0 else 1 + (k - 1) // 8; a = ((k - 1) % 8) * math.pi / 4 + ring * 0.2
                steer(r, poi[0] + math.cos(a) * ring * sc['slotSpacing'], poi[1] + math.sin(a) * ring * sc['slotSpacing'], speed, probes); continue
            if st == 'wander' and math.hypot(r['x'] - r['hx'], r['y'] - r['hy']) > sc.get('leash', 10 ** 9): r['st'] = st = 'return'
            if st == 'return':
                if math.hypot(r['x'] - r['hx'], r['y'] - r['hy']) <= 10: r['st'] = 'wander'; m['home'] += 1; r['got'] = 1; continue
                tx, ty = r['hx'], r['hy']
                if sc.get('returnField', True):                     # follow the shared distance field one cell at a time
                    f = field(world, r['hx'], r['hy']); c = cell(r['x'], r['y']); best = min(((f.get((c[0] + dx, c[1] + dy), 10 ** 9), (c[0] + dx, c[1] + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))), key=lambda v: v[0])
                    if best[0] < f.get(c, 10 ** 9): tx, ty = best[1][0] * 16 + 8, best[1][1] * 16 + 8
                if not steer(r, tx, ty, speed, probes) and r['blocked'] >= 3: r['ang'] = rng.next() * 6.283; r['st'] = 'detour'; r['detour'] = 20
                continue
            if st == 'detour':
                r['detour'] -= 1
                if r['detour'] <= 0: r['st'] = 'return'
            ok = steer(r, r['x'] + math.cos(r['ang']) * 100, r['y'] + math.sin(r['ang']) * 100, speed, probes)
            if not ok:
                if r['blocked'] >= 3 and r['crumbs']:               # breadcrumb retreat: step back along own free trail
                    bx, by = r['crumbs'].pop(); try_move(r, bx, by, probes); r['blocked'] = 0
                r['ang'] = rng.next() * 6.283
            r['stuck'] = r['stuck'] + 1 if not ok else 0; m['maxStuck'] = max(m['maxStuck'], r['stuck'])
        m['maxProbes'] = max(m['maxProbes'], probes[0]); m['maxUpdates'] = max(m['maxUpdates'], updates)
        m['maxCell'] = max(m['maxCell'], max(occ.values()))
        m['inWall'] += sum(1 for r in res if solid(world, r['x'], r['y']))
        if sc.get('state') == 'follow' and t > sc['ticks'] // 2:
            chain = [leader] + res
            for a, b in zip(chain, chain[1:]):
                g = math.hypot(a['x'] - b['x'], a['y'] - b['y']); m['maxGap'] = max(m['maxGap'], g); m['minGap'] = min(m['minGap'], g)
    m['endMaxCell'] = max(occ.values()); chain = [leader] + res; m['reachedHome'] = sum(r['got'] for r in res)
    m['endMaxGap'] = round(max(math.hypot(a['x'] - b['x'], a['y'] - b['y']) for a, b in zip(chain, chain[1:])), 1) if sc.get('state') == 'follow' else None
    m['slotShare'] = len([r for r in res if r['slot'] is not None]) - len({r['slot'] for r in res if r['slot'] is not None})
    if poi: m['atSlot'] = sum(1 for r in res if r['slot'] is not None and math.hypot(r['x'] - poi[0], r['y'] - poi[1]) <= (1 + (max(r['slot'], 1) - 1) // 8) * sc['slotSpacing'] + 2)
    m['moved'] = round(sum(r['moved'] for r in res), 1); m['movers'] = sum(1 for r in res if r['moved'] > 0); m['fineMax'] = max(r['fine'] for r in res); m['fineMin'] = min(r['fine'] for r in res)
    if cam: m['parkedMoved'] = round(sum(r['moved'] for r in res if math.hypot(r['hx'] - cam[0], r['hy'] - cam[1]) > R + sc.get('leash', 0)), 1)
    m['accepted'] = len(res); m['maxGap'] = round(m['maxGap'], 1); m['minGap'] = round(m['minGap'], 1) if m['minGap'] < 1e9 else None
    m['distByPace'] = [round(sum(r['moved'] for r in res if abs(r['pace'] - p * sc.get('pace', 1.0)) < 1e-9), 1) for p in (sc.get('paces') or [])]
    return m

def check(m, exp):
    bad = []
    for k, v in exp.items():
        name, op = k.rsplit('_', 1)
        g = m[name]
        if op == 'eq': ok = g == v
        elif op == 'max': ok = g is not None and g <= v
        elif op == 'min': ok = g is not None and g >= v
        else: ok = len(g) > 1 and all(a < b for a, b in zip(g, g[1:]))
        if not ok: bad.append(f'{k}: got {m[name]}, want {v}')
    return bad

def main():
    doc = json.load(open(sys.argv[1])); fails = 0
    for sc in doc['scenarios']:
        m = run(doc['worlds'][sc['world']], sc); bad = check(m, sc['expect']); fails += bool(bad)
        print(('ok  ' if not bad else 'FAIL'), sc['id'], '' if not bad else bad)
        if '--metrics' in sys.argv: print('     ', {k: m[k] for k in sorted(m) if m[k] not in (None, [], 0, 0.0)})
    print(f"{len(doc['scenarios']) - fails}/{len(doc['scenarios'])} scenarios pass"); sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
