import test from 'node:test';
import assert from 'node:assert/strict';
import {createField, STEP} from '../index.js';
import {DIR, THICKET, WATER, campo, casa, field, on, plain, pos, problemAt, random, run} from './helpers.js';

/* Mapa a partir de um desenho: . chão, ~ água funda, # parede. */
function draw(id, rows, extra = {}) {
  const pick = (f) => rows.map((r) => [...r].map(f).join(''));
  return plain(rows[0].length, rows.length, {id, collision: {rows: pick((c) => (c === '#' ? '#' : '.'))},
    materials: {rows: pick((c) => (c === '~' ? 'f' : 'c')), legend: {c: 'ground', f: 'deepWater'}}, ...extra});
}
const at = (cx, cy) => ({x: cx * 16 + 8, y: cy * 16 + 8});
const cellOf = (f) => [Math.floor(pos(f).x / 16), Math.floor(pos(f).y / 16)];
const permit = (f) => f.status().returnPermit;
const open = (maps, start, opts = {}) => createField({maps, start, companion: null, ...opts});

const LAKE = [
  '....................',
  '....................',
  '..~~~~~~~~~~~~~~~~..',
  '..~~~~~~~~~~~~~~~~..',
  '..~~~..~~~~~~..~~~..',
  '..~~~..~~~~~~..~~~..',
  '..~~~~~~~~~~~~~~~~..',
  '..~~~~~~~~~~~~~~~~..',
  '....................',
  '....................'];
const ISLE_A = at(5, 4);
const ISLE_B = at(13, 4);

/* Leva até o ponto com a habilidade na mão. */
function swimTo(f, p) {
  assert.equal(f.moveTo(p).complete, true);
  run(f, 900);
  assert.ok(Math.hypot(pos(f).x - p.x, pos(f).y - p.y) < 1e-5);
}

test('mapa sem portas: perder a habilidade na ilhota abre a volta até a margem, sem transporte', () => {
  const m = draw('lago', LAKE);
  for (const begin of [at(0, 0), ISLE_A]) {
    const f = on(m, begin.x, begin.y, {abilities: [WATER]});
    swimTo(f, ISLE_A);
    const before = pos(f);
    assert.deepEqual(f.setAbilities([]).returnPermit, [WATER]);
    assert.deepEqual(pos(f), before);
    assert.equal(f.moveTo(at(0, 9)).complete, true);
    let last = before;
    run(f, 900, DIR[0], (s) => {
      assert.ok(Math.hypot(s.actor.x - last.x, s.actor.y - last.y) <= 80 / 60 + 1e-6);
      last = s.actor;
    });
    assert.ok(Math.hypot(pos(f).x - 8, pos(f).y - 152) < 1e-5);
    assert.deepEqual(permit(f), []);
    assert.equal(f.moveTo(ISLE_A).complete, false);
  }
});

test('save aberto na ilhota de um mapa sem portas também tem volta', () => {
  const f = on(draw('lago', LAKE), ISLE_A.x, ISLE_A.y);
  assert.deepEqual(permit(f), [WATER]);
  assert.deepEqual(f.status().abilities, []);
  assert.equal(f.moveTo(at(0, 0)).complete, true);
});

test('quem nunca teve a habilidade não atravessa: rio, lago e mapa só com porta fechada', () => {
  const river = draw('rio', ['....~~....', '....~~....', '....~~....', '....~~....', '....~~....']);
  for (const [cx, d] of [[1, 'E'], [8, 'W']]) {
    const f = on(river, at(cx, 2).x, at(cx, 2).y);
    assert.deepEqual(permit(f), []);
    for (const list of [[], ['outra-coisa'], []]) f.setAbilities(list);
    run(f, 200, DIR[d]);
    assert.ok(d === 'E' ? pos(f).x < 64 : pos(f).x > 96);
    assert.deepEqual(permit(f), []);
  }
  /* Única porta do campo pede habilidade: chão normal continua sendo chão normal. */
  const shut = campo();
  shut.doors[0].requiresAbility = THICKET;
  const g = open([shut, casa()], {mapId: 'campo-prova', x: 56, y: 100});
  assert.deepEqual(permit(g), []);
  const events = run(g, 90, DIR.N);
  assert.equal(g.snapshotView().mapId, 'campo-prova');
  assert.deepEqual(events.filter((e) => e.type === 'door-refused').map((e) => [e.reason, e.requiresAbility]), [['ability', THICKET]]);
});

test('o corredor de volta não serve para nadar à vontade nem para chegar a outra ilha', () => {
  const m = draw('lago', LAKE);
  for (const from of [ISLE_A, at(8, 4), at(10, 6)]) {
    for (let seed = 1; seed <= 25; seed++) {
      const rnd = random(seed);
      const f = on(m, 8, 8, {abilities: [WATER]});
      swimTo(f, from);
      f.setAbilities([]);
      assert.equal(f.moveTo(ISLE_B).complete, false);
      const dirs = Object.values(DIR);
      let input = DIR.E;
      for (let i = 0; i < 1500; i++) {
        if (rnd() < 0.05) input = dirs[Math.floor(rnd() * dirs.length)];
        if (rnd() < 0.01) f.setAbilities([]);
        f.tick(STEP, input);
        const [cx, cy] = cellOf(f);
        assert.equal(cy >= 4 && cy <= 5 && cx >= 13 && cx <= 14, false, 'chegou à outra ilha, semente ' + seed);
      }
    }
  }
});

test('ilha no meio do caminho: o corredor dá a volta e não deixa subir nela', () => {
  const m = draw('estreito', ['..~~~~~~~##', '..~~.~~.~##', '..~~~~~~~##', '###########']);
  for (let seed = 1; seed <= 40; seed++) {
    const rnd = random(seed);
    const f = on(m, 8, 24, {abilities: [WATER]});
    swimTo(f, at(7, 1));
    f.setAbilities([]);
    const dirs = Object.values(DIR);
    let input = DIR.W;
    for (let i = 0; i < 900; i++) {
      if (rnd() < 0.08) input = rnd() < 0.5 ? DIR.W : dirs[Math.floor(rnd() * dirs.length)];
      f.tick(STEP, input);
      const p = pos(f);
      assert.equal(p.x + 5 > 64 && p.x - 5 < 80 && p.y + 2 > 16 && p.y - 4 < 32, false, 'subiu na ilha do meio, semente ' + seed);
    }
    f.moveTo(at(0, 1));
    run(f, 500);
    assert.deepEqual(permit(f), []);
  }
});

test('porta livre numa ilha que só está no caminho da volta fica fechada durante a volta', () => {
  const lake = draw('lago', ['.....~~...~~...', '.....~~...~~...'], {doors: [
    {id: 'desvio', trigger: {x: 128, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 136, y: 24}, to: {mapId: 'gruta', doorId: 'fundo'}}]});
  const cave = draw('gruta', ['....', '....', '....'], {doors: [
    {id: 'fundo', trigger: {x: 16, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 24, y: 24}, to: {mapId: 'lago', doorId: 'desvio'}}]});
  const begin = () => open([lake, cave], {mapId: 'lago', ...at(0, 0)}, {abilities: [WATER]});
  const f = begin();
  swimTo(f, at(13, 1));
  f.setAbilities([]);
  f.moveTo({doorId: 'desvio'});
  const events = run(f, 300);
  assert.equal(f.snapshotView().mapId, 'lago');
  assert.deepEqual(events.filter((e) => e.type === 'door-refused').map((e) => e.reason), ['returning']);
  swimTo(f, at(0, 0));
  assert.deepEqual(permit(f), []);
  const g = begin();
  assert.equal(through(g, 'desvio'), 'gruta');
});

test('repetir a mesma lista no meio da volta não desenha outro corredor', () => {
  const f = on(draw('lago', LAKE), 8, 8, {abilities: [WATER]});
  swimTo(f, ISLE_A);
  f.setAbilities([]);
  const path = f.status().returnPath;
  f.moveTo(at(0, 4));
  run(f, 15);
  assert.deepEqual(permit(f), [WATER]);
  f.setAbilities([]);
  assert.deepEqual(f.status().returnPath, path);
});

test('porta da ilha que levaria para casa, mas está fechada, não conta como saída', () => {
  for (const gate of [{requiresAbility: 'chave'}, {requiresSteps: ['abrir-farol']}]) {
    const lake = draw('lago', LAKE, {doors: [
      {id: 'farol', trigger: {x: 80, y: 64, w: 16, h: 6}, enter: 'N', arrival: {x: 88, y: 76}, to: {mapId: 'tunel', doorId: 'ponta-a'}, ...gate},
      {id: 'cais', trigger: {x: 0, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 8, y: 24}, to: {mapId: 'tunel', doorId: 'ponta-b'}}]});
    const tunnel = draw('tunel', ['........', '........', '........'], {doors: [
      {id: 'ponta-a', trigger: {x: 16, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 24, y: 24}, to: {mapId: 'lago', doorId: 'farol'}},
      {id: 'ponta-b', trigger: {x: 80, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 88, y: 24}, to: {mapId: 'lago', doorId: 'cais'}}]});
    const f = open([lake, tunnel], {mapId: 'lago', ...at(0, 9)}, {abilities: [WATER], canPassQuestGate: () => false});
    swimTo(f, at(5, 5));
    f.setAbilities([]);
    assert.deepEqual(permit(f), [WATER]);
    assert.equal(through(f, 'farol'), null);
    swimTo(f, at(0, 9));
    assert.deepEqual(permit(f), []);
  }
});

test('no meio do lago, dá para sair pela margem mais perto e também por onde entrou', () => {
  const m = draw('canal', ['....~~~~~~....', '....~~~~~~....', '....~~~~~~....', '..............', '##############']);
  for (const [dir, far] of [['W', (x) => x < 64], ['E', (x) => x > 160]]) {
    const f = on(m, at(1, 0).x, at(1, 0).y, {abilities: [WATER]});
    run(f, 110, DIR.E);
    assert.ok(pos(f).x > 115);
    f.setAbilities([]);
    run(f, 120, DIR[dir]);
    assert.ok(far(pos(f).x), dir + ' parou em ' + pos(f).x);
    assert.deepEqual(permit(f), []);
  }
});

test('ilha com porta que dá numa gruta sem outra saída não conta como lugar seguro', () => {
  const lake = draw('lago', LAKE, {doors: [{id: 'boca', trigger: {x: 80, y: 64, w: 16, h: 6}, enter: 'N', arrival: {x: 88, y: 76}, to: {mapId: 'gruta', doorId: 'fundo'}}]});
  const cave = draw('gruta', ['......', '......', '......', '......'],
    {doors: [{id: 'fundo', trigger: {x: 32, y: 52, w: 16, h: 12}, enter: 'S', arrival: {x: 40, y: 36}, to: {mapId: 'lago', doorId: 'boca'}}]});
  const f = open([lake, cave], {mapId: 'lago', ...at(0, 0)}, {abilities: [WATER]});
  swimTo(f, at(5, 5));
  run(f, 60, DIR.N);
  assert.equal(f.snapshotView().mapId, 'gruta');
  f.setAbilities([]);
  assert.deepEqual(permit(f), []);
  run(f, 5);
  run(f, 60, DIR.S);
  assert.equal(f.snapshotView().mapId, 'lago');
  assert.deepEqual(permit(f), [WATER]);
  assert.equal(f.moveTo(at(0, 0)).complete, true);
  /* Sem ter perdido nada, quem está na ilha por engano do save também volta. */
  const g = open([lake, cave], {mapId: 'lago', ...at(5, 5), restored: true});
  assert.deepEqual(permit(g), [WATER]);
});

/* Centro com três portas: a de entrada pede "chave"; outra também pede "chave"; a terceira é livre e não leva a nada. */
function hub() {
  const door = (id, x, to, extra) => ({id, trigger: {x, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: x + 8, y: 24}, to, ...extra});
  const room = (id, back) => draw(id, ['......', '......', '......'], {doors: [door(id + '-sai', 32, back)]});
  return [
    draw('patio', ['......', '......', '......'], {doors: [door('patio-centro', 32, {mapId: 'centro', doorId: 'centro-patio'}, {requiresAbility: 'chave'})]}),
    draw('centro', ['............', '............', '............'], {doors: [
      door('centro-patio', 16, {mapId: 'patio', doorId: 'patio-centro'}, {requiresAbility: 'chave'}),
      door('centro-cofre', 80, {mapId: 'cofre', doorId: 'cofre-sai'}, {requiresAbility: 'chave'}),
      door('centro-sala', 144, {mapId: 'sala', doorId: 'sala-sai'})]}),
    room('cofre', {mapId: 'centro', doorId: 'centro-cofre'}),
    room('sala', {mapId: 'centro', doorId: 'centro-sala'})];
}
const through = (f, doorId) => {
  f.moveTo({doorId});
  const events = run(f, 400);
  return events.filter((e) => e.type === 'map-changed').map((e) => e.to)[0] ?? null;
};

test('perdeu a chave depois de entrar: só a porta por onde veio abre, a outra porta igual não', () => {
  const f = open(hub(), {mapId: 'patio', x: 40, y: 40}, {abilities: ['chave']});
  assert.equal(through(f, 'patio-centro'), 'centro');
  f.setAbilities([]);
  assert.equal(f.status().returnDoorId, 'centro-patio');
  assert.equal(through(f, 'centro-cofre'), null);
  /* Passar por uma sala sem saída não apaga o caminho de casa. */
  assert.equal(through(f, 'centro-sala'), 'sala');
  assert.equal(through(f, 'sala-sai'), 'centro');
  assert.equal(through(f, 'centro-cofre'), null);
  assert.equal(through(f, 'centro-patio'), 'patio');
  /* De volta ao começo, a porta pede a chave de novo. */
  assert.equal(through(f, 'patio-centro'), null);
  assert.deepEqual(permit(f), []);
});

test('sair por uma porta livre não abre a entrada fechada do outro lado', () => {
  const maps = hub();
  delete maps[1].doors[0].requiresAbility;
  const f = open(maps, {mapId: 'centro', x: 100, y: 40});
  assert.equal(through(f, 'centro-patio'), 'patio');
  assert.equal(through(f, 'patio-centro'), null);
});

test('save restaurado: a volta informada abre uma vez e não abre a entrada de novo', () => {
  const f = open(hub(), {mapId: 'centro', x: 100, y: 40, returnDoorId: 'centro-patio'});
  assert.deepEqual(permit(f), ['chave']);
  assert.equal(through(f, 'centro-cofre'), null);
  assert.equal(through(f, 'centro-patio'), 'patio');
  assert.equal(through(f, 'patio-centro'), null);
  const g = open(hub(), {mapId: 'centro', x: 100, y: 40});
  assert.deepEqual(permit(g), []);
  assert.equal(through(g, 'centro-patio'), null);
});

test('recuperar a habilidade encerra a permissão e devolve o nado livre', () => {
  const f = on(draw('lago', LAKE), 8, 8, {abilities: [WATER]});
  swimTo(f, ISLE_A);
  f.setAbilities([]);
  f.setAbilities([WATER]);
  assert.deepEqual(permit(f), []);
  swimTo(f, ISLE_B);
});

test('o companheiro deixado na ilha acha a própria volta, sem transporte', () => {
  const m = draw('lago', LAKE);
  for (const gap of [20, 60, 96]) {
    const f = on(m, 8, 8, {abilities: [WATER], companion: {gap}});
    swimTo(f, ISLE_A);
    f.moveTo(at(0, 4));
    while (pos(f).x > 24) run(f, 1);
    f.setAbilities([]);
    let last = f.snapshotView().actors[0];
    run(f, 900, DIR[0], (s) => {
      const p = s.actors[0];
      assert.ok(Math.hypot(p.x - last.x, p.y - last.y) <= 80 / 60 * 1.25 + 1e-6);
      last = p;
    });
    assert.equal(problemAt(m, last), null, 'folga ' + gap);
    assert.deepEqual(f.status().companionPermit, []);
  }
});

test('40 lagos sorteados: quem perde a habilidade volta ao começo, e quem nunca teve não sai do chão', () => {
  let stuck = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const rnd = random(seed);
    const rows = Array.from({length: 11}, (_, y) => Array.from({length: 16}, (_, x) => (x < 2 || y < 1 ? '.' : rnd() < 0.55 ? '~' : rnd() < 0.15 ? '#' : '.')).join(''));
    const m = draw('sorteio', rows);
    const f = on(m, 8, 8, {abilities: [WATER], companion: {gap: 20 + Math.floor(rnd() * 70)}});
    for (let n = 0; n < 4; n++) {
      f.setAbilities([WATER]);
      f.moveTo({x: rnd() * 256, y: rnd() * 176});
      run(f, 40 + Math.floor(rnd() * 250));
      f.setAbilities([]);
      stuck += permit(f).length;
      assert.equal(f.moveTo({x: 8, y: 8}).complete, true, 'semente ' + seed + ' preso em ' + JSON.stringify(pos(f)));
      run(f, 1500);
      assert.ok(Math.hypot(pos(f).x - 8, pos(f).y - 8) < 1e-5, 'semente ' + seed);
      assert.deepEqual(permit(f), [], 'semente ' + seed);
      const pal = f.snapshotView().actors[0];
      assert.equal(pal.waiting, false, 'companheiro ficou para trás, semente ' + seed);
      assert.equal(problemAt(m, pal), null, 'companheiro na água, semente ' + seed);
    }
    const never = on(m, 8, 8);
    for (let i = 0; i < 800; i++) {
      if (i % 20 === 0) never.moveTo({x: rnd() * 256, y: rnd() * 176});
      never.tick(STEP);
      assert.equal(problemAt(m, pos(never)), null, 'semente ' + seed);
    }
  }
  assert.ok(stuck > 40, 'quase ninguém ficou preso: ' + stuck);
});

test('a ilha do campo de prova continua com volta, e o campo com a única porta fechada também', () => {
  const shut = campo();
  shut.doors[0].requiresAbility = THICKET;
  const f = open([shut, casa()], {mapId: 'campo-prova', x: 184, y: 136}, {abilities: [WATER]});
  swimTo(f, {x: 320, y: 208});
  assert.deepEqual(f.setAbilities([]).returnPermit, [WATER]);
  swimTo(f, {x: 184, y: 136});
  assert.deepEqual(permit(f), []);
  assert.equal(field({x: 320, y: 208}).status().returnPermit[0], WATER);
});
