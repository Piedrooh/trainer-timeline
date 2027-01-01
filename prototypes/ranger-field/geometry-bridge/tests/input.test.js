/* Entrada ruim não lança e não anda; nada do que entra é alterado; a mesma pergunta dá a mesma resposta. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {THICKET, WATER, bridgeOf, campo, casa, deepFreeze, encosta, field, gap, random, round, run, walls, DIR} from './helpers.js';

const b = bridgeOf([campo(), casa()]);
const good = {mapId: 'campo-prova', profile: round(7), from: {x: 184, y: 136}, intent: {dx: 1, dy: 0}, distance: 2};

test('move: cada campo ruim é recusado com motivo, nos dois perfis', () => {
  const bomb = {get x() { throw new Error('bum'); }, y: 1};
  for (const profile of [round(7), undefined]) {
    assert.equal(b.move({...good, profile}).ok, true);
    for (const [reason, change] of [
      ['unknown-map', {mapId: 'nada'}], ['unknown-map', {mapId: undefined}], ['bad-position', {from: {x: NaN, y: 1}}], ['bad-position', {from: {x: -1, y: 1}}],
      ['bad-position', {from: {x: 384, y: 1}}], ['bad-position', {from: {x: 1, y: -1}}], ['bad-position', {from: {x: 1, y: 1e6}}], ['bad-position', {from: undefined}], ['bad-position', {from: null}], ['bad-position', {from: {x: '5', y: 5}}],
      ['level-mismatch', {from: {x: 184, y: 136, level: 1}}], ['bad-intent', {intent: undefined}], ['bad-intent', {intent: {dx: NaN, dy: 0}}], ['bad-intent', {intent: {dx: Infinity, dy: 0}}],
      ['bad-distance', {distance: -1}], ['bad-distance', {distance: NaN}], ['bad-distance', {distance: 1e9}], ['bad-distance', {distance: undefined}],
      ['bad-abilities', {state: {abilities: 'x'}}], ['bad-abilities', {state: {abilities: new Array(1)}}], ['bad-blockers', {state: {blockers: [{x: 0, y: 0, w: 0, h: 1}]}}],
      ['bad-blockers', {state: {blockers: new Array(2)}}], ['bad-return-path', {state: {returnPath: [null]}}], ['bad-input', {state: {get abilities() { throw new Error('bum'); }}}],
      ['does-not-fit', {from: {x: 40, y: 40}}]
    ]) {
      const r = b.move({...good, profile, ...change});
      assert.deepEqual([r.ok, r.reason, r.fits, r.moved], [false, reason, false, {x: 0, y: 0}], reason);
      assert.ok(r.x === null || Number.isFinite(r.x));
    }
  }
  assert.equal(b.locks({...good, at: bomb}).reason, 'bad-input');
  assert.equal(b.locks().fits, false);
});

test('perfil impossível é erro de montagem', () => {
  for (const radius of [0, -1, NaN, 65, '7', undefined]) assert.throws(() => b.footprint(round(radius)), {code: 'bad-radius'});
  for (const p of [null, {}, {kind: 'quadrado'}]) assert.throws(() => b.footprint(p), {code: 'bad-profile'});
});

test('parado, livre, deslizando e barrado: o estado diz o que houve, com nível, altura e material do mapa', () => {
  assert.equal(b.move({...good, distance: 0}).status, 'still');
  assert.equal(b.move({...good, intent: {dx: 0, dy: 0}}).status, 'still');
  const free = b.move(good);
  assert.deepEqual([free.status, free.x, free.level, free.zOffset, free.stairId, free.material], ['free', 186, 0, 0, null, 'shortGrass']);
  const stair = b.move({...good, from: {x: 288, y: 100, level: 0}, intent: {dx: 0, dy: -3}, distance: 8});
  assert.deepEqual([stair.y, stair.level, stair.zOffset, stair.stairId, stair.material], [92, 1, 10, 'escada-mirante', 'stairs']);
});

test('entrada congelada funciona, e a ponte não guarda nada de uma consulta para a outra', () => {
  const maps = [campo(), casa(), encosta().map];
  const refine = {'encosta-prova': encosta().refine};
  deepFreeze(maps);
  deepFreeze(refine);
  const frozen = bridgeOf(maps, refine);
  const rnd = random(77);
  const asks = Array.from({length: 600}, () => deepFreeze({mapId: maps[Math.floor(rnd() * 3)].id, profile: [round(3), round(7), {kind: 'footprint'}][Math.floor(rnd() * 3)],
    from: {x: rnd() * 280, y: rnd() * 220}, intent: {dx: rnd() * 2 - 1, dy: rnd() * 2 - 1}, distance: rnd() * 40,
    state: {abilities: [WATER, THICKET].filter(() => rnd() < 0.5), blockers: [{x: rnd() * 200, y: rnd() * 200, w: 10, h: 10}], returnPath: [], returnPermit: []}}));
  const first = asks.map((q) => JSON.stringify(frozen.move(q)));
  const again = [...asks].reverse().map((q) => JSON.stringify(frozen.move(q))).reverse();
  assert.deepEqual(again, first);
  assert.ok(first.filter((t) => t.includes('"ok":true')).length > 200);
});

test('move() dá o mesmo passo que o campo de verdade, consulta a consulta', () => {
  const rnd = random(5);
  const keys = ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'];
  for (const profile of [round(3), round(5), round(7), {kind: 'footprint'}]) {
    const f = field(profile, {x: 200, y: 120, terrain: {shortGrass: 1, tallGrass: 1, shallowWater: 1, deepWater: 1, stone: 1, stairs: 1, ground: 1}});
    let key = 'N';
    for (let i = 0; i < 1500; i++) {
      if (rnd() < 0.05) key = keys[Math.floor(rnd() * 8)];
      const from = f.snapshotView();
      const mine = f.bridge.move({mapId: from.mapId, profile, from: from.actor, intent: DIR[key], distance: 80 / 60});
      const events = run(f, 1, DIR[key]);
      if (events.some((e) => e.type === 'map-changed')) break;
      const now = f.snapshotView().actor;
      assert.ok(Math.hypot(mine.x - now.x, mine.y - now.y) < 1e-9);
      assert.deepEqual([mine.level, mine.zOffset, mine.material], [now.level, now.zOffset, now.material]);
    }
  }
});

test('move() durante a volta: só anda nas células do corredor que o campo anunciou', () => {
  const f = field(round(7), {x: 264, y: 200, abilities: [WATER]});
  run(f, 60, DIR.E);
  f.setAbilities([]);
  const s = f.status();
  assert.ok(s.returnPath.length > 1);
  const list = walls(campo());
  const c = s.returnPath.find((p) => gap(list, p.x, p.y) === 0);
  const ask = (state) => f.bridge.move({mapId: 'campo-prova', profile: round(7), from: c, intent: {dx: 1, dy: 0}, distance: 0.5, state});
  const shut = ask({...s, returnPath: []});
  assert.equal(shut.reason, 'does-not-fit');
  assert.equal(ask(s).ok, true);
});
