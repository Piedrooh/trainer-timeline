import test from 'node:test';
import assert from 'node:assert/strict';
import {compileMap, createField, MAX_STEPS_PER_TICK, STEP} from '../index.js';
import {DIR, THICKET, campo, casa, field, on, plain, pos, run} from './helpers.js';

const STEPS = ['acender-lampada', 'ler-diario'];
const gated = (extra = {}, back = {}) => {
  const a = campo();
  const b = casa();
  Object.assign(a.doors[0], extra);
  Object.assign(b.doors[0], back);
  return [a, b];
};
const enter = (maps, opts = {}, steps = 60) => {
  const f = createField({maps, start: {mapId: 'campo-prova', x: 56, y: 90}, companion: null, ...opts});
  return {f, events: run(f, steps, DIR.N)};
};
const mapOf = (f) => f.snapshotView().mapId;

test('portão de missão pergunta ao host na hora, com mapa, porta e etapas', () => {
  const asked = [];
  let ready = false;
  const canPassQuestGate = (q) => {
    asked.push(q);
    return ready;
  };
  const {f, events} = enter(gated({requiresSteps: STEPS}), {canPassQuestGate});
  assert.equal(mapOf(f), 'campo-prova');
  assert.deepEqual(asked[0], {mapId: 'campo-prova', doorId: 'porta-casa', requiresSteps: STEPS});
  assert.ok(asked.length <= 3, 'perguntou ' + asked.length + ' vezes em um segundo');
  assert.deepEqual(events.filter((e) => e.type === 'door-refused').map((e) => [e.reason, e.requiresSteps]), [['steps', STEPS]]);
  /* A resposta não fica guardada: a etapa concluída vale na próxima pergunta. */
  ready = true;
  run(f, 40, DIR.N);
  assert.equal(mapOf(f), 'casa-prova');
});

test('sem callback, com erro, promessa ou resposta que não é true, o portão fica fechado', () => {
  const answers = [undefined, () => undefined, () => 1, () => 'true', () => ({ok: true}), () => Promise.resolve(true), () => { throw new Error('conta trocada'); }];
  for (const canPassQuestGate of answers) assert.equal(mapOf(enter(gated({requiresSteps: STEPS}), {canPassQuestGate}).f), 'campo-prova');
  assert.throws(() => enter(gated(), {canPassQuestGate: true}), (e) => e.code === 'bad-gate-callback');
});

test('habilidade não abre portão de etapa, e etapa não abre porta de habilidade', () => {
  const yes = () => true;
  assert.equal(mapOf(enter(gated({requiresSteps: STEPS}), {abilities: [THICKET, ...STEPS]}).f), 'campo-prova');
  assert.equal(mapOf(enter(gated({requiresAbility: THICKET}), {canPassQuestGate: yes}).f), 'campo-prova');
  const both = {requiresAbility: THICKET, requiresSteps: STEPS};
  assert.equal(mapOf(enter(gated(both), {abilities: [THICKET]}).f), 'campo-prova');
  assert.equal(mapOf(enter(gated(both), {canPassQuestGate: yes}).f), 'campo-prova');
  assert.equal(mapOf(enter(gated(both), {abilities: [THICKET], canPassQuestGate: yes}).f), 'casa-prova');
});

test('a saída não herda o requisito da entrada, nem depois de abandonar a missão', () => {
  for (const back of [{}, {requiresSteps: STEPS}, {requiresAbility: THICKET}]) {
    let active = true;
    const {f} = enter(gated({requiresSteps: STEPS}, back), {canPassQuestGate: () => active});
    assert.equal(mapOf(f), 'casa-prova');
    active = false;
    run(f, 90, DIR.S);
    assert.equal(mapOf(f), 'campo-prova');
    run(f, 5);
    run(f, 90, DIR.N);
    assert.equal(mapOf(f), 'campo-prova', 'a entrada abriu sem a etapa');
  }
});

test('porta sem requisito não pergunta nada ao host', () => {
  const {f} = enter(gated({requiresSteps: []}), {canPassQuestGate: () => assert.fail('perguntou')});
  assert.equal(mapOf(f), 'casa-prova');
});

test('o host não consegue mexer no campo de dentro da resposta', () => {
  let f;
  const inside = [];
  const canPassQuestGate = () => {
    inside.push(f.tick(1, DIR.N).ignored, f.moveTo({x: 20, y: 20}).reason, f.setAbilities([THICKET]).reason, f.setBlocker('npc', {x: 1, y: 1, w: 2, h: 2}).reason, f.regroupCompanion().reason);
    return false;
  };
  f = createField({maps: gated({requiresSteps: STEPS}), start: {mapId: 'campo-prova', x: 56, y: 70}, canPassQuestGate});
  run(f, 3, DIR.N);
  assert.deepEqual(inside, [true, 'busy', 'busy', 'busy', 'busy']);
  assert.deepEqual(f.status().abilities, []);
});

test('requisito mal escrito é recusado na leitura do mapa', () => {
  for (const bad of [{requires: STEPS}, {requires: THICKET, requiresAbility: THICKET}, {requiresAbility: STEPS}, {requiresAbility: ''}, {requiresSteps: 'ler-diario'},
    {requiresSteps: ['ler-diario', 'ler-diario']}, {requiresSteps: [7]}, {requiresSteps: null}, {requiresAbility: null}]) {
    assert.throws(() => compileMap(gated(bad)[0]), (e) => ['bad-requires', 'bad-id'].includes(e.code), JSON.stringify(bad));
  }
});

/* ---- Escadas ---- */

const stairMap = (ids) => {
  const m = plain(6, 7);
  m.elevation = {levelHeight: 16, rows: ['222222', '222222', '111111', '111111', '000000', '000000', '000000'],
    stairs: [{id: ids[0], up: 'N', from: 0, to: 1, cx: 1, cy: 3, cw: 1, ch: 1}, {id: ids[1], up: 'N', from: 1, to: 2, cx: 2, cy: 2, cw: 1, ch: 1},
      {id: ids[2], up: 'N', from: 0, to: 1, cx: 2, cy: 3, cw: 1, ch: 1}]};
  return m;
};

test('IDs de escada repetidos são recusados, e um ID não se repete entre escada, objeto e porta', () => {
  assert.throws(() => compileMap(stairMap(['escada', 'lance', 'escada'])), (e) => e.code === 'duplicate-id');
  compileMap(stairMap(['escada-a', 'lance', 'escada-b']));
  const m = campo();
  m.elevation.stairs[0].id = 'casa';
  assert.throws(() => compileMap(m), (e) => e.code === 'duplicate-id');
});

test('escadas encostadas com IDs diferentes não deixam passar pela lateral', () => {
  const f = on(stairMap(['escada-a', 'lance', 'escada-b']), 24, 56);
  let z = f.snapshotView().actor.zOffset;
  run(f, 120, DIR.E, (s) => {
    assert.ok(Math.abs(s.actor.zOffset - z) <= 1);
    z = s.actor.zOffset;
  });
  assert.equal(pos(f).x, 27);
});

/* ---- Entradas ---- */

test('tick inválido não cancela a rota, não anda e não perde eventos', () => {
  const f = field({companion: null});
  f.moveTo({x: 20, y: 136});
  run(f, 5);
  const before = {...pos(f), route: f.status().route};
  for (const dt of [NaN, Infinity, -Infinity, -0.01, '0.1', null, undefined, {}]) {
    assert.deepEqual(f.tick(dt, DIR.E), {steps: 0, droppedTime: 0, ignored: true, events: []});
  }
  assert.deepEqual({...pos(f), route: f.status().route}, before);
  for (const input of [{dx: NaN, dy: 0}, {dx: Infinity, dy: 1}, {dx: '1', dy: 0}, null]) f.tick(STEP, input);
  assert.ok(f.status().route, 'entrada inválida cancelou a rota');
  f.cancelMove();
  f.tick(NaN);
  assert.ok(f.tick(0).events.some((e) => e.type === 'path-ended'));
});

test('destino inválido, inalcançável ou gigante não troca a rota por lixo', () => {
  const shut = plain(9, 9);
  shut.collision.rows = ['.........', '.........', '..#####..', '..#...#..', '..#...#..', '..#...#..', '..#####..', '.........', '.........'];
  const f = on(shut, 72, 72);
  f.moveTo({x: 72, y: 88});
  const before = f.status().route;
  for (const bad of [{x: NaN, y: 1}, {x: 1, y: Infinity}, {x: '9', y: 9}, {doorId: 'toString'}, {doorId: null}, 7, 'x', null]) assert.equal(f.moveTo(bad).ok, false);
  assert.deepEqual(f.status().route, before);
  const g = on(shut, 72, 88);
  g.moveTo({x: 72, y: 72});
  const kept = g.status().route;
  assert.deepEqual(g.moveTo({x: 72, y: 136}), {ok: false, reason: 'unreachable'});
  assert.deepEqual(g.status().route, kept);
  run(g, 1);
  for (const far of [{x: Number.MAX_VALUE, y: -Number.MAX_VALUE}, {x: 1e300, y: 72}]) {
    const r = g.moveTo(far);
    assert.equal(r.complete ?? false, false);
    for (const p of r.points ?? []) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
});

test('dt finito enorme não estoura: 15 passos, sobra finita e nada guardado para depois', () => {
  for (const dt of [1e9, 1e20, 1e300, Number.MAX_VALUE]) {
    const f = on(plain(40, 20), 40, 40);
    const r = f.tick(dt, DIR.E);
    assert.equal(r.steps, MAX_STEPS_PER_TICK);
    assert.ok(Number.isFinite(r.droppedTime) && r.droppedTime > 0);
    assert.equal(f.tick(STEP, DIR.E).steps, 1);
    assert.ok(Math.abs(pos(f).x - 40 - 16 * 80 / 60) < 1e-6);
  }
});

test('direção inicial precisa ser inteiro de 0 a 7, e o resto do início também é conferido', () => {
  const start = (extra) => () => createField({maps: [plain(9, 9)], start: {mapId: 'liso', x: 40, y: 40, ...extra}, companion: null});
  for (const direction of [-1, 8, 1.5, NaN, '0', 'toString', 'length', null, {}, [0]]) assert.throws(start({direction}), (e) => e.code === 'bad-start', String(direction));
  for (let direction = 0; direction < 8; direction++) assert.equal(start({direction})().snapshotView().actor.direction, direction);
  for (const bad of [{x: NaN}, {y: Infinity}, {x: '40'}, {x: Number.MAX_VALUE}, {restored: 1}, {returnDoorId: 'nenhuma'}]) assert.throws(start(bad), (e) => e.code === 'bad-start', JSON.stringify(bad));
  for (const side of ['toString', 'constructor', 'NE', null]) {
    const a = campo();
    a.doors[0].enter = side;
    assert.throws(() => compileMap(a), (e) => e.code === 'bad-door');
    const b = campo();
    b.elevation.stairs[0].up = side;
    assert.throws(() => compileMap(b), (e) => e.code === 'bad-stair');
  }
  const f = on(plain(9, 9), 40, 40);
  for (const rect of [{x: 1e308, y: 0, w: 1e308, h: 1}, {x: 0, y: 0, w: Infinity, h: 1}, undefined, 7]) assert.equal(f.setBlocker('npc', rect).ok, false);
});
