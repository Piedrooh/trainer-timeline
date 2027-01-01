#!/usr/bin/env python3
"""Reference checker for story-scenarios.synthetic.json (FABLE-REVIEW-04).
Everything here is original and synthetic: a ~100-line model of the rules recommended in the review, used only to
prove that each scenario's expected result is self-consistent and reproducible. It is NOT a prototype for the
game and is not meant to be imported by one; STORY-B / FIELD-C should port the scenarios, not this file.
usage: story_scenarios_check.py story-scenarios.synthetic.json"""
import sys, json, copy

def fresh(cat):
    return dict(progress=0, vars={}, scratch={}, quests={q: dict(state='locked', done=[]) for q in cat['quests']},
                mission=dict(id=None, phase='idle', lastCleared=None), ledger=[], actors={}, inside=[])

def req_ok(st, req):
    cleared = [q for q, v in st['quests'].items() if v['state'] == 'cleared']
    return (st['progress'] >= req.get('progressAtLeast', 0) and st['progress'] < req.get('progressBelow', 10 ** 9)
            and len(cleared) >= req.get('clearedCount', 0) and all(q in cleared for q in req.get('cleared', []))
            and all(st['vars'].get(k) == v for k, v in req.get('vars', {}).items()))

def actor_state(cat, st, m, a):
    rec = st['actors'].get(f'{m}:{a}')                       # persistent record wins over everything
    if rec: return rec, None
    spec = cat['maps'][m]['actors'][a]
    for rule in spec.get('rules', []):                        # first matching rule, recomputed on every entry
        if req_ok(st, rule['when']): return rule['state'], rule.get('at')
    return spec['default'], spec.get('at')

def apply(cat, st, ev, fx):
    t = ev['type']; q = st['quests'].get(ev.get('quest')); spec = cat['quests'].get(ev.get('quest'), {})
    def no(why): fx.append(f'rejected:{why}')
    if t == 'setProgress':
        if ev['value'] < st['progress']: return no('progress-not-monotonic')
        st['progress'] = ev['value']
    elif t == 'setVar': st['vars'][ev['name']] = ev['value']
    elif t == 'setScratch': st['scratch'][ev['name']] = ev['value']
    elif t == 'evaluateUnlocks':
        for k, s in cat['quests'].items():
            if st['quests'][k]['state'] == 'locked' and req_ok(st, s.get('requires', {})): st['quests'][k]['state'] = 'open'; fx.append(f'opened:{k}')
    elif t == 'accept':
        if q['state'] != 'open': return no('not-open')
        active = [k for k, v in st['quests'].items() if v['state'] == 'active']
        if len(active) >= cat.get('maxActiveSide', 1): return no('too-many-active')
        q['state'] = 'active'; q['done'] = []; st['scratch'] = {}
        for key in spec.get('onAccept', {}).get('show', []): st['actors'][key] = 'shown'
    elif t == 'objective':
        if q['state'] != 'active': return no('not-active')
        ob = spec['objectives']; item = ev['item']
        if item not in ob['items'] or item in q['done']: return no('unknown-or-repeated-objective')
        if ob['mode'] == 'sequence' and ob['items'][len(q['done'])] != item: return no('out-of-order')
        q['done'].append(item)
    elif t == 'actorCleared': st['actors'][f"{ev['map']}:{ev['actor']}"] = 'hidden'
    elif t == 'complete':
        if q['state'] != 'active': return no('not-active')
        ob = spec['objectives']; need = ob['items']
        got = q['done'] if 'actorGone' not in ob else [k for k in need if st['actors'].get(k) == 'hidden']
        if sorted(got) != sorted(need): return no('objectives-pending')
        q['state'] = 'cleared'                               # state first, then rewards through the ledger
        for r in spec.get('rewards', []):
            key = f"{ev['quest']}:{r}"
            if key not in st['ledger']: st['ledger'].append(key); fx.append(f'reward:{r}')
    elif t == 'cancel':
        if q['state'] != 'active': return no('not-active')
        q['state'] = 'open'; q['done'] = []
        for key in spec.get('onAccept', {}).get('show', []): st['actors'][key] = 'hidden'
    elif t == 'open':
        if q['state'] == 'cleared': return no('already-cleared')
        if q['state'] == 'locked': q['state'] = 'open'
    elif t == 'mission':
        m = st['mission']; op = ev['op']
        if op == 'start':
            if m['phase'] != 'idle': return no('mission-in-progress')
            m.update(id=ev['id'], phase='started')
        elif op == 'objectiveMet':
            if m['phase'] != 'started': return no('wrong-phase')
            m['phase'] = 'reporting'
        elif op == 'report':
            if m['phase'] != 'reporting': return no('wrong-phase')
            m.update(phase='idle', lastCleared=m['id'], id=None)
    elif t == 'enterMap':
        for a in sorted(cat['maps'][ev['map']]['actors']):
            s, at = actor_state(cat, st, ev['map'], a)
            if s == 'shown': fx.append(f'actor:{a}' + (f'@{at[0]},{at[1]}' if at else ''))
    elif t == 'talk':
        for v in cat['dialogue'][ev['npc']]:
            if req_ok(st, v.get('when', {})): fx.append(f"line:{v['line']}"); break
    elif t == 'rect':
        r = cat['rects'][ev['rect']]; ph = ev['phase']
        if ph == 'leave':
            if ev['rect'] in st['inside']: st['inside'].remove(ev['rect'])
        elif ph == 'enter' and ev['rect'] not in st['inside']:
            st['inside'].append(ev['rect'])
            if not r.get('needsIntent'): fire_rect(st, r, fx)
        elif ph == 'intent' and ev['rect'] in st['inside'] and r.get('needsIntent'): fire_rect(st, r, fx)
    elif t == 'saveReload':
        snap = json.loads(json.dumps(st)); st.clear(); st.update(snap); st['inside'] = []   # nothing is re-emitted
    else: raise ValueError(t)

def fire_rect(st, r, fx):
    fx.append(f"transition:{r['to']}" if req_ok(st, r.get('requires', {})) else f"deny:{r['deny']}")

def subset(want, got):
    if isinstance(want, dict): return isinstance(got, dict) and all(k in got and subset(v, got[k]) for k, v in want.items())
    return want == got

def main():
    doc = json.load(open(sys.argv[1])); cat = doc['catalog']; bad = 0
    for sc in doc['scenarios']:
        st = fresh(cat)
        for ev in sc.get('given', []): apply(cat, st, ev, [])
        fx = []
        for ev in sc['when']: apply(cat, st, ev, fx)
        ok = (fx == sc['then']['effects'] and subset(sc['then'].get('state', {}), st)
              and all(st[k] == v for k, v in sc['then'].get('exact', {}).items()))
        bad += not ok; print(('ok  ' if ok else 'FAIL'), sc['id'], '' if ok else f'\n     effects {fx}\n     state {json.dumps(st)[:400]}')
    print(f"{len(doc['scenarios']) - bad}/{len(doc['scenarios'])} scenarios pass")
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
