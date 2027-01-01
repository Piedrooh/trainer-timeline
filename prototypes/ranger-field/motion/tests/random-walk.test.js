import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP} from '../index.js';
import {DIR, THICKET, WATER, campo, casa, field, problemAt, random} from './helpers.js';

const DIRS = Object.values(DIR);
const maps = {'campo-prova': campo(), 'casa-prova': casa()};

/* Passeio ao acaso com quadros irregulares, toques, obstáculos e habilidades que vão e voltam.
   A cada quadro: ninguém dentro de sólido, ninguém salta, nível só muda na escada e sempre há saída. */
function walk(seed, frames, log) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const f = field({abilities: rnd() < 0.5 ? [WATER, THICKET] : []});
  let input = DIR[0];
  let last = f.snapshotView();
  let seen = {doors: 0, levels: 0, permits: 0, swims: 0};
  for (let i = 0; i < frames; i++) {
    if (rnd() < 0.06) input = pick(DIRS);
    if (rnd() < 0.02) {
      input = DIR[0];
      f.moveTo(rnd() < 0.2 ? {doorId: last.mapId === 'campo-prova' ? 'porta-casa' : 'porta-saida'} : {x: rnd() * last.width, y: rnd() * last.height});
    }
    if (rnd() < 0.01) f.setAbilities([WATER, THICKET].filter(() => rnd() < 0.5));
    if (rnd() < 0.02) f.setBlocker('npc-' + pick(['a', 'b']), rnd() < 0.4 ? null : {x: rnd() * 360, y: rnd() * 240, w: 4 + rnd() * 20, h: 4 + rnd() * 20});
    const dt = pick([STEP, STEP, 1 / 144, 1 / 30, 0.1, 2]);
    const r = f.tick(dt, input);
    const s = f.snapshotView();
    const st = f.status();
    const open = [...st.abilities, ...st.returnPermit];
    const where = 'semente ' + seed + ', quadro ' + i;
    const hero = problemAt(maps[s.mapId], s.actor, open);
    assert.equal(hero, null, where);
    assert.equal(problemAt(maps[s.mapId], s.actors[0], [...open, ...st.companionPermit]), null, where + ' (companheiro)');
    const changed = r.events.some((e) => e.type === 'map-changed');
    assert.equal(changed, s.mapId !== last.mapId, where);
    if (!changed) {
      assert.ok(Math.hypot(s.actor.x - last.actor.x, s.actor.y - last.actor.y) <= r.steps * 80 / 60 + 1e-6, where);
      assert.ok(Math.hypot(s.actors[0].x - last.actors[0].x, s.actors[0].y - last.actors[0].y) <= r.steps * 80 / 60 * 1.25 + 1e-6, where);
      const levels = r.events.filter((e) => e.type === 'level-changed');
      assert.equal(levels.length % 2 === 1, s.actor.level !== last.actor.level, where);
      for (const e of levels) assert.equal(e.stairId, 'escada-mirante', where);
      seen.levels += levels.length;
    } else seen.doors++;
    seen.permits += st.returnPermit.length ? 1 : 0;
    seen.swims += s.actor.animation === 'swim' ? 1 : 0;
    if (log) log.push([s.mapId, s.actor.x, s.actor.y, s.actors[0].x, s.actors[0].y, r.events.length]);
    last = s;
  }
  return seen;
}

test('60 passeios sorteados respeitam todas as regras a cada quadro', () => {
  const total = {doors: 0, levels: 0, permits: 0, swims: 0};
  for (let seed = 1; seed <= 60; seed++) for (const [k, v] of Object.entries(walk(seed, 1500))) total[k] += v;
  /* Sem isto o teste passaria mesmo que ninguém chegasse à escada, à porta ou à água. */
  for (const [k, v] of Object.entries(total)) assert.ok(v > 20, k + ': ' + v);
});

test('a mesma semente repete o mesmo passeio, número por número', () => {
  const a = [];
  const b = [];
  walk(99, 1500, a);
  walk(99, 1500, b);
  assert.deepEqual(a, b);
});

test('de qualquer ponto em que o passeio para, sem habilidade nenhuma, dá para chegar à porta', () => {
  for (let seed = 200; seed < 230; seed++) {
    const rnd = random(seed);
    const f = field({abilities: [WATER, THICKET]});
    for (let i = 0; i < 500; i++) f.tick(0.1, DIRS[Math.floor(rnd() * DIRS.length)]);
    f.setAbilities([]);
    const start = f.snapshotView().mapId;
    f.moveTo({doorId: start === 'campo-prova' ? 'porta-casa' : 'porta-saida'});
    let left = false;
    for (let i = 0; i < 1500 && !left; i++) left = f.tick(STEP).events.some((e) => e.type === 'map-changed');
    assert.ok(left, 'semente ' + seed);
  }
});
