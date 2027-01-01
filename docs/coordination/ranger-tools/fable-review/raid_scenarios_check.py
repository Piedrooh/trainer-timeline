#!/usr/bin/env python3
"""Reference checker for raid-scenarios.synthetic.json (FABLE-REVIEW-07).
Original and synthetic: a small deterministic model of the action-combat rules discussed in the review (every
attack is a warning followed by an active window, hit areas are the same shapes that are shown, a player who is
not exposed cannot be hit, body contact only interrupts, boss phases come from the remaining percentage, gates
stop the gauge and raise a guard, targets are drawn among the players in play, a mission timer with one-time
bonuses). It exists only to show that each scenario's expected values are coherent and reproducible. It is NOT a
prototype for the game and it has no damage formula: every damage number is an input of the scenario, to be
supplied by whatever rules module the game already uses.
usage: raid_scenarios_check.py raid-scenarios.synthetic.json [--metrics] [--control NAME]
controls (each one breaks a rule on purpose): noTelegraph, ignoreExposure, noGate, firstTarget, bonusRepeats, guardFull"""
import sys, json, math, hashlib


class Rng:                                  # small LCG so every run is identical
    def __init__(self, seed): self.s = seed & 0xffffffff
    def below(self, n): self.s = (self.s * 1664525 + 1013904223) & 0xffffffff; return (self.s >> 16) % n


def dist(a, b): return math.hypot(a[0] - b[0], a[1] - b[1])


def seg_dist(p, a, b):
    vx, vy = b[0] - a[0], b[1] - a[1]; L2 = vx * vx + vy * vy
    t = 0 if not L2 else max(0.0, min(1.0, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2))
    return dist(p, (a[0] + t * vx, a[1] + t * vy))


def reach(shape, origin, aim, into_active):
    """Geometry of an attack at `into_active` ticks of its active window: ('circle', centre, radius) or ('capsule', a, b, width)."""
    if shape['type'] == 'circle':
        return ('circle', aim, shape['appearRadius'] if into_active < shape.get('appearTicks', 0) else shape['radius'])
    d = dist(origin, aim) or 1.0; ux, uy = (aim[0] - origin[0]) / d, (aim[1] - origin[1]) / d
    return ('capsule', origin, (origin[0] + ux * shape['length'], origin[1] + uy * shape['length']), shape['width'])


def touches(geo, p, pr):
    if geo[0] == 'circle': return dist(p, geo[1]) <= geo[2] + pr
    return seg_dist(p, geo[1], geo[2]) <= geo[3] + pr


def run(sc, control=None, seed=None):
    rng = Rng(sc['seed'] if seed is None else seed); b = json.loads(json.dumps(sc['boss'])); rules = sc.get('rules', {})
    ps = [dict(json.loads(json.dumps(p)), hits=0, damage=0, contacts=0, interrupted=0, unexposed=0, first_offset=None, alive=True, targeted=0) for p in sc['players']]
    for p in ps: p['exposed'] = p.get('exposed', True); p['exposed0'] = p['exposed']; p['pos'] = list(p['pos'])
    gauge, gmax = b.get('gauge', b['max']), b['max']; gates = [] if control == 'noGate' else list(b.get('gates', []))
    gate_idx = 0; guard = 0; guarded_since = None; guard_ticks = []; gate_events = 0; gauge_at_gate = []; lost_guarded = 0
    idle = 0; rec = b.get('recover'); table = b.get('phaseTable', [95, 70, 50]); phase_seq = []; first_phase = {}; used0 = set()
    state, t, rest, cur, aim, origin, tele_tick, hit_set, counter = 'idle', 0, b.get('firstRest', 0), None, None, None, None, set(), 0
    telegraphs = targeted = untargeted = ineligible = 0; leads = []; log = []; outcome = 'running'; end_tick = sc['ticks']
    timer = rules.get('timer'); seen = set(); bonus_applied = 0

    def phase_of(g):
        pct = g * 100 // gmax
        return 0 if pct >= table[0] else 1 if pct >= table[1] else 2 if pct >= table[2] else 3

    for tick in range(sc['ticks']):
        # --- mission timer and one-time bonuses ---
        if timer is not None:
            for ev in rules.get('bonus', []):
                if ev['tick'] == tick and (control == 'bonusRepeats' or ev['id'] not in seen):
                    seen.add(ev['id']); timer += ev['seconds'] * 60; bonus_applied += 1; log.append(('bonus', tick, ev['id']))
            timer -= 1
            if timer <= 0: outcome = 'timeout'; end_tick = tick; break
        ph = phase_of(gauge)
        if not phase_seq or phase_seq[-1] != ph: phase_seq.append(ph); log.append(('phase', tick, ph))
        # --- boss: one command at a time (warning -> active -> rest) ---
        if state == 'idle':
            if rest > 0: rest -= 1
            else:
                names = b.get('phaseSkills', {}).get(str(ph)) or list(b['skills'])
                cur = names[counter % len(names)]; counter += 1; sk = b['skills'][cur]
                first_phase.setdefault(cur, ph); origin = tuple(b['pos'])
                if ph == 0: used0.add(cur)
                if sk.get('aim', 'player') == 'player':
                    elig = [p for p in ps if p['alive'] and (p['exposed'] or control == 'ignoreExposure')]
                    if elig:
                        tg = elig[0] if control == 'firstTarget' else elig[rng.below(len(elig))]
                        tg['targeted'] += 1; targeted += 1; aim = tuple(tg['pos'])
                        ineligible += not tg['exposed']
                    else: untargeted += 1; aim = tuple(sk.get('fallbackAt', (b['pos'][0] + 60, b['pos'][1])))
                else: aim = tuple(sk['aimAt'])
                state, t = 'warning', (0 if control == 'noTelegraph' else sk['warning']); tele_tick = tick; telegraphs += 1; hit_set = set()
                log.append(('warning', tick, cur, aim))
        if state == 'warning' and t == 0: state, t = 'active', b['skills'][cur]['active']
        if state == 'active':
            sk = b['skills'][cur]; into = sk['active'] - t; geo = reach(sk['shape'], origin, aim, into)
            for i, p in enumerate(ps):
                if p['alive'] and i not in hit_set and (p['exposed'] or control == 'ignoreExposure') and touches(geo, p['pos'], p.get('radius', 4)):
                    hit_set.add(i); p['hits'] += 1; p['damage'] += sk['damage']; p['energy'] -= sk['damage']; p['interrupted'] = sc.get('stun', 30)
                    leads.append(tick - tele_tick); log.append(('hit', tick, i, cur))
                    if p['first_offset'] is None: p['first_offset'] = into
                    if p['energy'] <= 0: p['alive'] = False; log.append(('down', tick, i))
            t -= 1
            if t == 0: state, rest = 'idle', sk.get('rest', 30)
        elif state == 'warning': t -= 1
        # --- players: exposure, movement, body contact, offence ---
        since = None if state == 'idle' else tick - tele_tick
        for i, p in enumerate(ps):
            if not p['alive']: continue
            pol = p.get('policy', 'stay'); react = p.get('react', 0)
            if pol == 'lift': p['exposed'] = not (since is not None and since >= react)
            if pol == 'flee' and since is not None and since >= react:
                sk = b['skills'][cur]; sh = sk['shape']; pr = p.get('radius', 4)
                if sh['type'] == 'circle':
                    d = dist(p['pos'], aim)
                    if d < max(sh['radius'], sh.get('appearRadius', 0)) + pr + 2:
                        ux, uy = ((p['pos'][0] - aim[0]) / d, (p['pos'][1] - aim[1]) / d) if d else (1.0, 0.0)
                        p['pos'][0] += ux * p['speed']; p['pos'][1] += uy * p['speed']
                else:
                    geo = reach(sh, origin, aim, 0)
                    if seg_dist(p['pos'], geo[1], geo[2]) < sh['width'] + pr + 2:
                        d = dist(geo[1], geo[2]) or 1.0; nx, ny = -(geo[2][1] - geo[1][1]) / d, (geo[2][0] - geo[1][0]) / d
                        side = 1 if (p['pos'][0] - geo[1][0]) * nx + (p['pos'][1] - geo[1][1]) * ny >= 0 else -1
                        p['pos'][0] += nx * side * p['speed']; p['pos'][1] += ny * side * p['speed']
            if not p['exposed']: p['unexposed'] += 1
            if p['exposed'] and p['interrupted'] == 0 and dist(p['pos'], b['pos']) <= b.get('bodyRadius', 16) + p.get('radius', 4):
                p['contacts'] += 1; p['interrupted'] = sc.get('stun', 30); log.append(('contact', tick, i))
            amounts = []
            if p['exposed'] and p['interrupted'] == 0 and p.get('dps', 0) and p.get('attackFrom', 0) <= tick < p.get('attackUntil', 10 ** 9): amounts.append((p['dps'], 'basic'))
            if tick in p.get('assistTicks', []): amounts.append((p['assistDamage'], 'assist'))
            for amount, kind in amounts:
                if gauge <= 0: break
                idle = -1
                if guard > 0:                                    # guarded: the gauge does not move, the guard does
                    guard -= amount if (kind == 'assist' or control == 'guardFull') else max(1, amount // 10)
                    if guard <= 0: guard = 0; guard_ticks.append(tick - guarded_since); log.append(('guardBroken', tick))
                    continue
                new = max(gauge - amount, 0); before, after = gauge * 100 // gmax, new * 100 // gmax
                gate = gates[gate_idx] if gate_idx < len(gates) else None
                if gate is not None and before >= gate > after:
                    gauge = gate * gmax // 100; gate_idx += 1; gate_events += 1; gauge_at_gate.append(gauge)
                    guard = b.get('guardMax', 0); guarded_since = tick; log.append(('gate', tick, gate))
                    if guard <= 0: guard_ticks.append(0)
                else: gauge = new
            if p['interrupted'] > 0: p['interrupted'] -= 1
        # --- recovery when nobody presses ---
        idle += 1
        if rec and guard == 0 and 0 < gauge < gmax and idle >= rec['delay'] and (idle - rec['delay']) % rec['every'] == 0:
            gauge = min(gmax, gauge + rec['step'])
        # --- end of fight ---
        if gauge <= 0: outcome = 'win'; end_tick = tick; log.append(('win', tick)); break
        down = [not p['alive'] for p in ps]
        if (rules.get('loseRule', 'any') == 'any' and any(down)) or (rules.get('loseRule') == 'all' and all(down)):
            outcome = 'lose'; end_tick = tick; log.append(('lose', tick)); break
    left = timer if timer is not None else None; rank = None
    if left is not None and rules.get('rankAt'): rank = next((k for k, v in enumerate(rules['rankAt']) if left >= v), len(rules['rankAt']))
    counts = [p['targeted'] for p in ps]; elig_counts = [p['targeted'] for p in ps if p['exposed0'] and p.get('policy') != 'lift']
    return dict(outcome=outcome, endTick=end_tick, telegraphs=telegraphs, targeted=targeted, untargeted=untargeted, targetedIneligible=ineligible,
                minLead=min(leads) if leads else None, hits=sum(p['hits'] for p in ps), hitFlags=[int(p['hits'] > 0) for p in ps], hitCounts=[p['hits'] for p in ps],
                damage=[p['damage'] for p in ps], contactFlags=[int(p['contacts'] > 0) for p in ps], firstHitOffset=[p['first_offset'] for p in ps],
                unexposedTicks=sum(p['unexposed'] for p in ps), phaseSeq=phase_seq, gateEvents=gate_events, gaugeAtGate=gauge_at_gate, guardTicks=guard_ticks,
                gaugeLeft=gauge, targets=counts, targetMin=min(elig_counts) if elig_counts else None, firstPhase=first_phase, usedInPhase0=sorted(used0),
                bonusApplied=bonus_applied, timeLeft=left, rank=rank, logHash=hashlib.sha256(repr(log).encode()).hexdigest()[:16])


def check(m, exp):
    bad = []
    for k, v in exp.items():
        name, op = k.rsplit('_', 1); g = m
        for part in name.split('.'): g = g.get(part) if isinstance(g, dict) else None
        if op == 'eq': ok = g == v
        elif g is None or g == []: ok = False
        elif op == 'max': ok = (max(g) if isinstance(g, list) else g) <= v
        else: ok = (min(g) if isinstance(g, list) else g) >= v
        if not ok: bad.append(f'{k}: got {g}, want {v}')
    return bad


def main():
    doc = json.load(open(sys.argv[1])); fails = 0
    control = sys.argv[sys.argv.index('--control') + 1] if '--control' in sys.argv else None
    for sc in doc['scenarios']:
        m = run(sc, control)
        m['replayEqual'] = int(run(sc, control)['logHash'] == m['logHash'])              # same inputs, same fight
        m['seedChanges'] = int(run(sc, control, sc['seed'] + 1)['logHash'] != m['logHash'])  # another seed, another fight
        bad = check(m, sc['expect']); fails += bool(bad)
        print(('ok  ' if not bad else 'FAIL'), sc['id'], '' if not bad else bad)
        if '--metrics' in sys.argv: print('     ', {k: m[k] for k in sorted(m) if m[k] not in (None, [], 0, {})})
    print(f"{len(doc['scenarios']) - fails}/{len(doc['scenarios'])} scenarios pass" + (f' (control: {control})' if control else '')); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
