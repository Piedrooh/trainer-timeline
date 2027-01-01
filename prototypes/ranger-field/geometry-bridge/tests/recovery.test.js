/* Recuperação de posição em que o círculo não cabe: sai andando até um ponto seguro de verdade, ou recusa. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DIR, WATER, actor, box, bridgeOf, campo, casa, encosta, field, gap, motion, plain, random, round, run, walls} from './helpers.js';

const SAFE = {safePoints: [{x: 24, y: 24}]};
const PX = 80 / 60;
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

/* Anda a recuperação inteira conferindo cada passo. */
function follow(rec, list, radius, start, abilities = []) {
  let last = start;
  let space = gap(list, start.x, start.y, abilities);
  for (let i = 0; i < 2000 && rec.view().status === 'recovering'; i++) {
    const was = rec.view().released;
    const v = rec.step(PX);
    assert.ok(Math.hypot(v.at.x - last.x, v.at.y - last.y) <= PX + 1e-9, 'salto');
    const d = gap(list, v.at.x, v.at.y, abilities);
    assert.ok(d >= Math.min(space, radius) - 1e-6, 'entrou mais na parede: ' + space + ' → ' + d);
    assert.equal(v.released, was || d >= radius, 'liberou com ' + d);
    assert.deepEqual(v.locks, {doors: v.released, interaction: v.released, progress: v.released});
    space = d;
    last = v.at;
  }
  return rec.view();
}

test('save encostado na parede com a base antiga: sai andando, e só libera quando o raio cabe', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)], ...SAFE});
  const b = bridgeOf([map]);
  const list = walls(map);
  for (const radius of [7, 7.5, 10]) for (const at of [{x: 75, y: 90}, {x: 117, y: 90}, {x: 90, y: 78}, {x: 90, y: 116}, {x: 5, y: 60}, {x: 187, y: 190}]) {
    assert.equal(b.locks({mapId: 'liso', at}).fits, true);
    assert.deepEqual(b.locks({mapId: 'liso', profile: round(radius), at}), {fits: false, doors: false, interaction: false, progress: false, reason: 'does-not-fit'});
    const rec = b.recovery({mapId: 'liso', profile: round(radius), at});
    assert.equal(rec.view().released, false);
    /* A saída é a mais curta, não qualquer uma. */
    const [first] = rec.view().path;
    assert.ok(Math.hypot(first.x - at.x, first.y - at.y) < 32, JSON.stringify([radius, at, first]));
    const end = follow(rec, list, radius, at);
    assert.equal(end.status, 'done');
    assert.equal(end.released, true);
    near(end.at.x, 24);
    near(end.at.y, 24);
    assert.equal(end.safePoint.kind, 'safe-point');
    field(round(radius), {maps: [map], x: end.at.x, y: end.at.y});
  }
});

test('assim que libera, o host já pode abrir o campo naquele ponto e andar com o círculo', () => {
  const b = bridgeOf([campo(), casa()]);
  const at = {x: 27, y: 50};
  const rec = b.recovery({mapId: 'campo-prova', profile: round(7), at});
  while (!rec.view().released) rec.step(PX);
  const {x, y} = rec.view().at;
  const f = field(round(7), {x, y});
  run(f, 30, DIR.S);
  assert.ok(actor(f).y > y + 30);
  /* Sem ponto declarado, vale a chegada de uma porta sem requisito. */
  assert.deepEqual([rec.view().safePoint.kind, rec.view().safePoint.id], ['arrival', 'porta-casa']);
});

test('quem já cabe não é mexido', () => {
  const rec = bridgeOf([campo(), casa()]).recovery({mapId: 'campo-prova', profile: round(7), at: {x: 184, y: 136}});
  assert.equal(rec.view().status, 'done');
  assert.equal(rec.view().released, true);
  rec.step(10);
  near(rec.view().at.x, 184);
});

test('recusas: nunca move, nunca libera, e diz o motivo', () => {
  const base = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)], ...SAFE});
  const ask = (map, at, state, radius = 7) => bridgeOf([map]).recovery({mapId: map.id, profile: round(radius), at, state});
  const closet = [box('n', 96, 96, 48, 4), box('s', 96, 110, 48, 4), box('o', 92, 96, 4, 18), box('l', 144, 96, 4, 18)];
  /* Túnel de 12 px com a saída em linha reta, mas 108 px adiante. */
  const tunnel = [box('cima', 0, 62, 160, 20), box('baixo', 0, 94, 160, 20), box('fim', 0, 82, 8, 12)];
  for (const [why, map, at, state] of [
    ['inside-wall', base, {x: 90, y: 90}], ['no-safe-point', {...base, safePoints: []}, {x: 75, y: 90}],
    ['no-safe-point', {...base, safePoints: [{x: 4, y: 4}]}, {x: 75, y: 90}],
    ['no-short-exit', {...base, objects: closet}, {x: 120, y: 105}], ['no-short-exit', {...base, objects: tunnel}, {x: 60, y: 88}],
    ['returning', base, {x: 75, y: 90}, {returnPermit: [WATER]}], ['bad-position', base, {x: NaN, y: 1}], ['bad-position', base, {x: 192, y: 20}],
    ['level-mismatch', base, {x: 75, y: 90, level: 1}], ['bad-blockers', base, {x: 75, y: 90}, {blockers: [{x: 1}]}]
  ]) {
    const rec = ask(map, at, state);
    const before = rec.view();
    assert.equal(before.reason, why);
    assert.equal(before.status, 'refused');
    for (let i = 0; i < 5; i++) assert.deepEqual(rec.step(PX), before);
    assert.deepEqual(before.locks, {doors: false, interaction: false, progress: false});
    assert.equal(before.at, null);
  }
  assert.equal(ask(base, {x: 75, y: 90}).view().status, 'recovering');
  assert.throws(() => bridgeOf([base]).recovery({mapId: 'liso', profile: {kind: 'footprint'}, at: {x: 75, y: 90}}), {code: 'bad-profile'});
});

test('ilha e água fechada não viram atalho: o ponto seguro precisa estar ligado a pé', () => {
  const rows = (fn) => Array.from({length: 12}, (_, y) => Array.from({length: 12}, (_, x) => fn(x, y)).join(''));
  const map = plain(12, 12, {materials: {rows: rows((x) => (x === 6 ? 'f' : 'c')), legend: {c: 'ground', f: 'deepWater'}}, objects: [box('pedra', 144, 80, 16, 32)], ...SAFE});
  const b = bridgeOf([map]);
  const at = {x: 139, y: 90};
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at}).view().reason, 'no-short-exit');
  const open = b.recovery({mapId: 'liso', profile: round(7), at, state: {abilities: [WATER]}});
  assert.equal(follow(open, walls(map), 7, at, [WATER]).status, 'done');
  /* Pé na água sem habilidade é caso do retorno seguro da FIELD-B. */
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at: {x: 93, y: 40}}).view().reason, 'gated-ground');
});

test('obstáculo móvel no caminho é contornado no plano', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)], ...SAFE});
  const b = bridgeOf([map]);
  const npc = {x: 56, y: 76, w: 12, h: 28};
  const list = [...walls(map), {p: [[56, 76], [68, 76], [68, 104], [56, 104]], need: null}];
  const at = {x: 75, y: 90};
  const rec = b.recovery({mapId: 'liso', profile: round(5.5), at, state: {blockers: [npc]}});
  assert.equal(rec.view().status, 'recovering');
  assert.equal(follow(rec, list, 5.5, at).status, 'done');
});

test('passo ruim não anda', () => {
  const rec = bridgeOf([plain(12, 12, SAFE)]).recovery({mapId: 'liso', profile: round(7), at: {x: 5, y: 60}});
  const before = rec.view();
  for (const d of [NaN, -1, 0, '3', Infinity, undefined]) assert.deepEqual(rec.step(d), before);
});

test('todo lugar onde a base antiga cabe: a recuperação termina num ponto seguro, ou recusa sem andar', () => {
  const cases = [[[campo(), casa()], undefined, 'campo-prova'], [[campo(), casa()], undefined, 'casa-prova'], [[encosta().map], {'encosta-prova': encosta().refine}, 'encosta-prova']];
  const count = {done: 0, refused: 0};
  for (const [maps, refine, mapId] of cases) {
    const b = bridgeOf(maps, refine);
    const source = maps.find((m) => m.id === mapId);
    const list = walls(source, refine?.[mapId]);
    const rnd = random(12);
    for (let i = 0; i < 700; i++) {
      /* Parado onde a base antiga encostaria de verdade: anda numa direção até bater. */
      const free = {x: rnd() * source.width, y: rnd() * source.height};
      const k = motion.DIRECTIONS[i % 8];
      const r = b.move({mapId, from: free, intent: {dx: k.x, dy: k.y}, distance: 60});
      if (!r.ok) continue;
      const at = {x: r.x, y: r.y};
      const rec = b.recovery({mapId, profile: round(7), at});
      if (rec.view().status === 'refused') {
        assert.ok(['no-short-exit', 'gated-ground', 'inside-wall'].includes(rec.view().reason), rec.view().reason);
        count.refused++;
      } else if (rec.view().status === 'recovering') {
        assert.equal(follow(rec, list, 7, at).status, 'done');
        count.done++;
      }
    }
  }
  assert.ok(count.done > 400, JSON.stringify(count));
  assert.ok(count.refused < count.done / 10, JSON.stringify(count));
});

test('parede fina ao lado do ponto seguro: quem está do outro lado não vale', () => {
  const map = plain(12, 12, {objects: [box('muro', 47, 0, 1, 192)], safePoints: [{x: 40, y: 40}]});
  const b = bridgeOf([map]);
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at: {x: 53, y: 60}}).view().reason, 'no-short-exit');
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at: {x: 42, y: 60}}).view().status, 'recovering');
});

test('chegada de porta com requisito não conta como ponto seguro', () => {
  for (const gate of [{requiresSteps: ['etapa-um']}, {requiresAbility: 'abrir'}]) {
    const map = campo();
    Object.assign(map.doors[0], gate);
    assert.equal(bridgeOf([map, casa()]).recovery({mapId: 'campo-prova', profile: round(7), at: {x: 27, y: 50}}).view().reason, 'no-safe-point');
  }
});

test('alguém no caminho faz esperar, e a recuperação continua quando ele sai', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)], ...SAFE});
  const rec = bridgeOf([map]).recovery({mapId: 'liso', profile: round(7), at: {x: 75, y: 90}});
  const next = rec.view().path[2];
  const npc = [{x: next.x - 3, y: next.y - 3, w: 6, h: 6}];
  for (let i = 0; i < 60; i++) rec.step(PX, npc);
  assert.equal(rec.view().blocked, true);
  assert.equal(rec.view().status, 'recovering');
  const wait = rec.view().at;
  const away = Math.hypot(Math.max(0, Math.abs(wait.x - next.x) - 3), Math.max(0, Math.abs(wait.y - next.y) - 3));
  assert.ok(away >= 7 && away < 9, 'parou a ' + away);
  assert.deepEqual(rec.step(PX, 'lista ruim').at, wait);
  assert.deepEqual(rec.step(PX, [{x: 1}]).at, wait);
  assert.equal(rec.step(PX, []).blocked, false);
  while (rec.view().status === 'recovering') rec.step(PX, []);
  near(rec.view().at.x, 24);
});

test('um quadro atrasado anda no máximo uma célula', () => {
  const rec = bridgeOf([plain(12, 12, SAFE)]).recovery({mapId: 'liso', profile: round(7), at: {x: 187, y: 186}});
  let last = rec.view().at;
  for (let i = 0; i < 5; i++) {
    const {at} = rec.step(1e6);
    assert.ok(Math.hypot(at.x - last.x, at.y - last.y) <= 16 + 1e-9);
    last = at;
  }
});

test('com vários pontos seguros, cada lado vai para o seu', () => {
  const map = plain(12, 12, {objects: [box('muro', 90, 0, 10, 192)], safePoints: [{x: 24, y: 24}, {x: 168, y: 168}]});
  const b = bridgeOf([map]);
  for (const [at, want] of [[{x: 85, y: 100}, 24], [{x: 105, y: 100}, 168]]) {
    const end = follow(b.recovery({mapId: 'liso', profile: round(7), at}), walls(map), 7, at);
    assert.equal(end.status, 'done');
    near(end.at.x, want);
    near(end.safePoint.x, want);
  }
});
