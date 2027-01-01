/* Passeios sorteados no campo de verdade, com o fiscal conferindo cada quadro. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DIR, STEP, THICKET, WATER, campo, casa, encosta, field, gap, random, round, walls} from './helpers.js';

const worlds = {
  prova: {maps: () => [campo(), casa()], start: {x: 184, y: 136}},
  encosta: {maps: () => [encosta().map], refine: {'encosta-prova': encosta().refine}, start: {x: 136, y: 136}}
};

for (const [name, w] of Object.entries(worlds)) for (const radius of name === 'prova' ? [3, 5, 7, 7.5] : [3, 7, 10, 14]) {
  test(`${name}, raio ${radius}: 12 passeios de 1500 quadros sem entrar em parede, saltar nem trocar de nível fora da escada`, () => {
    const maps = w.maps();
    const lists = new Map(maps.map((m) => [m.id, walls(m, w.refine?.[m.id])]));
    let doors = 0;
    let travelled = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = random(seed * 101 + radius);
      /* A cada passeio, outra velocidade: devagar, normal e muito rápido. */
      const speed = [40, 80, 400][seed % 3];
      const f = field(round(radius), {maps: w.maps(), refine: w.refine, ...w.start, companion: {id: 'pal'}, player: {speed}, abilities: seed % 2 ? [WATER, THICKET] : []});
      const able = seed % 2 ? [WATER, THICKET] : [];
      const keys = Object.values(DIR);
      let input = DIR[0];
      let last = f.snapshotView();
      for (let i = 0; i < 1500; i++) {
        const k = rnd();
        if (k < 0.06) input = keys[Math.floor(rnd() * keys.length)];
        else if (k < 0.07) {
          input = DIR[0];
          f.moveTo({x: rnd() * last.width, y: rnd() * last.height});
        }
        const {events} = f.tick(STEP, input);
        const v = f.snapshotView();
        for (const a of [v.actor, ...v.actors]) {
          const d = gap(lists.get(v.mapId), a.x, a.y, able);
          assert.ok(d >= radius - 1e-6, `semente ${seed} quadro ${i} ${a.id}: ${d} px da parede`);
        }
        if (events.some((e) => e.type === 'map-changed')) doors++;
        else {
          const went = Math.hypot(v.actor.x - last.actor.x, v.actor.y - last.actor.y);
          assert.ok(went <= speed * STEP + 1e-6, 'salto de ' + went);
          assert.ok(Math.abs(v.actor.zOffset - last.actor.zOffset) <= went + 1e-6);
          if (v.actor.level !== last.actor.level) assert.ok(v.actor.zOffset % 16 !== 0 || speed > 80);
          travelled += went;
        }
        last = v;
      }
    }
    assert.ok(travelled > 10000, 'andou só ' + travelled);
    if (name === 'prova') assert.ok(doors > 0);
  });
}

test('habilidade que vai e vem no meio do passeio: nunca entra em parede fixa, e sempre consegue voltar para casa', () => {
  const fixed = new Map([campo(), casa()].map((m) => [m.id, walls(m).filter((w) => w.need === null)]));
  let returns = 0;
  for (const radius of [3, 5, 7]) for (let seed = 1; seed <= 12; seed++) {
    const rnd = random(seed * 7 + radius);
    const f = field(round(radius), {x: 264, y: 200, companion: {id: 'pal'}, abilities: [WATER]});
    const keys = Object.values(DIR);
    let input = DIR.E;
    for (let i = 0; i < 1200; i++) {
      if (rnd() < 0.05) input = keys[Math.floor(rnd() * keys.length)];
      if (rnd() < 0.02) f.setAbilities(rnd() < 0.5 ? [WATER] : []);
      if (f.status().returnPermit.length) returns++;
      f.tick(STEP, input);
      const v = f.snapshotView();
      for (const a of [v.actor, ...v.actors]) assert.ok(gap(fixed.get(v.mapId), a.x, a.y) >= radius - 1e-6, `raio ${radius} semente ${seed} quadro ${i} ${a.id}`);
    }
    f.setAbilities([]);
    const indoors = f.snapshotView().mapId === 'casa-prova';
    const home = indoors ? {x: 72, y: 90} : {x: 200, y: 200};
    assert.equal(f.moveTo(home).complete, true, `raio ${radius} semente ${seed} preso em ${JSON.stringify(f.snapshotView().actor)}`);
    for (let i = 0; i < 600; i++) f.tick(STEP, DIR[0]);
    const {actor} = f.snapshotView();
    assert.ok(Math.hypot(actor.x - home.x, actor.y - home.y) < 1e-6);
    assert.deepEqual(f.status().returnPermit, []);
  }
  assert.ok(returns > 500, String(returns));
});
