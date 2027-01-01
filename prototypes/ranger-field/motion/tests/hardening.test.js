import test from 'node:test';
import assert from 'node:assert/strict';
import {createField} from '../index.js';
import {DIR, THICKET, WATER, campo, casa, field, on, plain, run} from './helpers.js';

const gated = () => {
  const a = campo();
  a.doors[0].requiresSteps = ['ler-diario'];
  return [a, casa()];
};
const atGate = (canPassQuestGate) => createField({maps: gated(), start: {mapId: 'campo-prova', x: 56, y: 70}, companion: null, canPassQuestGate});

/* ---- Portão ocupado ---- */

test('de dentro da resposta do portão não dá para pôr, mover nem tirar obstáculo, em mapa nenhum', () => {
  let f;
  const got = [];
  f = atGate(() => {
    got.push(f.setBlocker('pedra', null), f.setBlocker('pedra', {x: 300, y: 20, w: 8, h: 8}), f.setBlocker('outra', {x: 300, y: 20, w: 8, h: 8}),
      f.setBlocker('caixa', null, 'casa-prova'), f.setBlocker('pedra', undefined));
    return false;
  });
  f.setBlocker('pedra', {x: 180, y: 130, w: 8, h: 8});
  f.setBlocker('caixa', {x: 30, y: 60, w: 8, h: 8}, 'casa-prova');
  run(f, 2, DIR.N);
  assert.deepEqual(got, Array(5).fill({ok: false, reason: 'busy'}));
  /* A pedra continua no lugar, e fora da resposta volta a poder sair. */
  const path = {mapId: 'campo-prova', from: {x: 170, y: 134, level: 0}, to: {x: 200, y: 134, level: 0}, targetId: 'alvo'};
  assert.equal(f.clearInteractionPath(path), false);
  assert.deepEqual(f.setBlocker('pedra', null), {ok: true});
  assert.equal(f.clearInteractionPath(path), true);
  assert.deepEqual(f.setBlocker('caixa', null, 'casa-prova'), {ok: true});
});

test('a trava também vale quando quem pergunta pelo portão é a consulta de interação, e se solta depois de erro', () => {
  const map = plain(8, 3, {id: 'rua', doors: [{id: 'portao', trigger: {x: 64, y: 16, w: 8, h: 16}, enter: 'E', arrival: {x: 40, y: 24}, to: {mapId: 'rua', doorId: 'portao'}, requiresSteps: ['ler-diario']}]});
  let f;
  const got = [];
  f = on(map, 24, 24, {canPassQuestGate: () => {
    got.push(f.setBlocker('pedra', null).reason);
    throw new Error('conta trocada');
  }});
  f.setBlocker('pedra', {x: 100, y: 4, w: 8, h: 8});
  assert.equal(f.clearInteractionPath({mapId: 'rua', from: {x: 56, y: 24, level: 0}, to: {x: 84, y: 24, level: 0}, targetId: 'alvo'}), false);
  assert.deepEqual(got, ['busy']);
  assert.deepEqual(f.setBlocker('pedra', null), {ok: true});
});

/* ---- Promessa ---- */

test('promessa rejeitada no portão não vira erro solto, e o portão fica fechado', async () => {
  const loose = [];
  const catcher = (e) => loose.push(e);
  process.on('unhandledRejection', catcher);
  try {
    let asked = 0;
    const answers = [() => Promise.reject(new Error('sem rede')), async () => { throw new Error('conta trocada'); }, () => Promise.resolve(true),
      () => new Promise((_, no) => setTimeout(() => no(new Error('tarde')), 5)), () => ({then(_, no) { no(new Error('imitação')); }}),
      () => ({then() { throw new Error('quebrada'); }}), () => ({get then() { throw new Error('armadilha'); }})];
    for (const answer of answers) {
      const f = atGate(() => {
        asked++;
        return answer();
      });
      const events = run(f, 70, DIR.N);
      await new Promise((ok) => setTimeout(ok, 15));
      events.push(...run(f, 40, DIR.N));
      assert.equal(f.snapshotView().mapId, 'campo-prova');
      assert.deepEqual(events.filter((e) => e.type === 'door-refused').map((e) => e.reason), ['steps']);
    }
    assert.ok(asked >= answers.length * 3);
    assert.deepEqual(loose, []);
  } finally {
    process.off('unhandledRejection', catcher);
  }
});

/* ---- Pontos seguros ---- */

const withPoint = (p, change = () => {}) => {
  const a = campo();
  a.safePoints = [p];
  const maps = [a, casa()];
  change(...maps);
  return () => field({maps, companion: null});
};
const refused = (make, why) => assert.throws(make, (e) => e.code === 'bad-world' && why.test(e.message), String(why));

test('ponto seguro em chão aberto é aceito, no nível de baixo, no platô e dentro da casa', () => {
  for (const p of [{x: 184, y: 136}, {x: 300, y: 40}, {x: 288, y: 96}, {x: 130, y: 180}, {x: 240, y: 160}]) withPoint(p)();
  const room = casa();
  room.safePoints = [{x: 40, y: 60}];
  field({maps: [campo(), room]});
});

test('ponto seguro na parede, no tronco, na borda ou sem espaço para a base é recusado', () => {
  const noRoom = /a base não cabe/;
  for (const p of [{x: 104, y: 150}, {x: 64, y: 48}, {x: 160, y: 103}, {x: 2, y: 136}, {x: 184, y: 255}, {x: 148, y: 103}, {x: 222, y: 40}]) refused(withPoint(p), noRoom);
  /* O ponto é livre, mas a base de quem joga é maior. */
  const a = plain(5, 5);
  a.collision.rows[2] = '##.##';
  a.safePoints = [{x: 38, y: 40}];
  on(a, 8, 8, {player: {footprint: {left: 5, right: 5, up: 4, down: 2}}});
  refused(() => on(a, 8, 8, {player: {footprint: {left: 7, right: 7, up: 4, down: 2}}}), noRoom);
});

test('ponto seguro que depende de habilidade é recusado: água funda, atalho fechado e ilha', () => {
  refused(withPoint({x: 290, y: 200}), /a base não cabe/);
  refused(withPoint({x: 104, y: 200}), /a base não cabe/);
  refused(withPoint({x: 320, y: 208}), /fica numa ilha/);
  /* Ter a habilidade no começo não muda o mapa. */
  const a = campo();
  a.safePoints = [{x: 320, y: 208}];
  refused(() => field({maps: [a, casa()], abilities: [WATER, THICKET]}), /fica numa ilha/);
});

test('ponto seguro num trecho isolado só vale com uma porta livre', () => {
  const split = (door) => {
    const a = plain(12, 3, {id: 'vale', collision: {rows: ['...#........', '...#........', '...#........']}, safePoints: [{x: 24, y: 40}]});
    const b = plain(4, 3, {id: 'cabana'});
    if (door) {
      a.doors = [{id: 'entrada', trigger: {x: 16, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 24, y: 24}, to: {mapId: 'cabana', doorId: 'saida'}, ...door}];
      b.doors = [{id: 'saida', trigger: {x: 16, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 24, y: 24}, to: {mapId: 'vale', doorId: 'entrada'}}];
    }
    return () => createField({maps: [a, b], start: {mapId: 'vale', x: 100, y: 24}, companion: null});
  };
  refused(split(null), /trecho isolado/);
  refused(split({requiresAbility: 'chave'}), /trecho isolado/);
  refused(split({requiresSteps: ['ler-diario']}), /trecho isolado/);
  split({})();
});

test('num mapa sem portas, a margem declarada vale mesmo sendo a menor, e é para ela que se volta', () => {
  const river = plain(12, 5, {materials: {rows: Array(5).fill('cccffccccccc'), legend: {c: 'ground', f: 'deepWater'}}, safePoints: [{x: 24, y: 40}]});
  const f = on(river, 150, 40, {});
  assert.deepEqual(f.status().returnPermit, []);
  const g = createField({maps: [river], start: {mapId: 'liso', x: 150, y: 40, restored: true}, companion: null});
  assert.deepEqual(g.status().returnPermit, [WATER]);
  assert.equal(g.moveTo({x: 24, y: 40}).complete, true);
  run(g, 400);
  assert.deepEqual(g.status().returnPermit, []);
});

test('se a única porta livre fica do outro lado da água, a margem sem porta não é segura', () => {
  const river = (x) => {
    const a = plain(12, 5, {id: 'rio', materials: {rows: Array(5).fill('cccffccccccc'), legend: {c: 'ground', f: 'deepWater'}}, safePoints: [{x, y: 40}]});
    const b = plain(4, 3, {id: 'cabana'});
    a.doors = [{id: 'entrada', trigger: {x: 144, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 152, y: 24}, to: {mapId: 'cabana', doorId: 'saida'}}];
    b.doors = [{id: 'saida', trigger: {x: 16, y: 0, w: 16, h: 8}, enter: 'N', arrival: {x: 24, y: 24}, to: {mapId: 'rio', doorId: 'entrada'}}];
    return () => createField({maps: [a, b], start: {mapId: 'rio', x: 150, y: 40}, companion: null});
  };
  refused(river(24), /trecho isolado/);
  river(120)();
});

test('se a terra cercada de água é o próprio chão principal, o ponto nela vale', () => {
  const rows = ['ffffffff', 'fccccccf', 'fccccccf', 'fccccccf', 'ffffffff'];
  const isle = plain(8, 5, {materials: {rows, legend: {c: 'ground', f: 'deepWater'}}, safePoints: [{x: 60, y: 40}]});
  assert.deepEqual(on(isle, 60, 40).status().returnPermit, []);
});
