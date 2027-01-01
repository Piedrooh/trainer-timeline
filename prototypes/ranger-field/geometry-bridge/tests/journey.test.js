/* Portas, escadas, água e toque com o círculo dentro do campo da FIELD-B (cópia com a proposta). */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DIR, THICKET, WATER, actor, box, bridgeOf, campo, casa, field, gap, hooked, motion, plain, round, run, walls} from './helpers.js';

const legacy = {kind: 'footprint'};
const ALL = [legacy, round(3), round(5), round(7)];
const label = (p) => p.kind + (p.radius ?? '');
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

/* ---- Portas ---- */

test('porta: ida e volta nos quatro perfis, com a mesma chegada e sem vaivém', () => {
  for (const p of ALL) {
    const f = field(p, {x: 56, y: 90});
    const go = run(f, 60, DIR.N);
    assert.deepEqual(go.filter((e) => e.type === 'map-changed').map((e) => [e.from, e.to, e.sequence]), [['campo-prova', 'casa-prova', 1]], label(p));
    assert.equal(f.snapshotView().mapId, 'casa-prova');
    run(f, 20, DIR.N);
    const back = run(f, 120, DIR.S);
    assert.deepEqual(back.filter((e) => e.type === 'map-changed').map((e) => e.to), ['campo-prova'], label(p));
    /* Continua empurrando para o sul: sai da porta andando e não volta. */
    assert.equal(f.snapshotView().mapId, 'campo-prova');
  }
});

test('porta fora do alcance do raio: a ponte avisa, e o campo recusa o mundo com o mesmo motivo', () => {
  const maps = [campo(), casa()];
  const b = bridgeOf(maps);
  for (const r of [3, 5, 7, 7.5]) {
    assert.deepEqual(b.validate(round(r)), []);
    assert.deepEqual(hooked.worldProblems(new Map(maps.map((m) => [m.id, hooked.compileMap(m)])), b.footprint(round(r))), []);
  }
  for (const r of [8, 10, 14, 30]) {
    const mine = b.validate(round(r)).filter((p) => p.code !== 'stair-too-narrow').map((p) => p.mapId + '/' + p.id).sort();
    const theirs = hooked.worldProblems(new Map(maps.map((m) => [m.id, hooked.compileMap(m)])), b.footprint(round(r))).map((t) => t.split(':')[0]).sort();
    assert.deepEqual(mine, theirs, 'raio ' + r);
    assert.throws(() => field(round(r)), {code: 'bad-world'});
  }
});

test('portão de habilidade e de missão seguem da FIELD-B: o raio não abre nada', () => {
  const maps = () => {
    const a = campo();
    a.doors[0].requiresSteps = ['etapa-um'];
    return [a, casa()];
  };
  for (const p of ALL) {
    let asked = 0;
    const shut = field(p, {maps: maps(), x: 56, y: 90, canPassQuestGate: () => { asked++; return false; }});
    assert.deepEqual(run(shut, 60, DIR.N).filter((e) => e.type === 'door-refused').map((e) => e.reason), ['steps']);
    assert.ok(asked > 0);
    const open = field(p, {maps: maps(), x: 56, y: 90, canPassQuestGate: () => true});
    run(open, 60, DIR.N);
    assert.equal(open.snapshotView().mapId, 'casa-prova');
  }
});

/* ---- Escadas ---- */

test('escada: sobe e desce sem degrau na altura, com a mesma troca de nível nos quatro perfis', () => {
  const traces = ALL.map((p) => {
    const f = field(p, {x: 288, y: 130});
    let z = 0;
    let most = 0;
    const each = (v) => {
      most = Math.max(most, Math.abs(v.actor.zOffset - z));
      z = v.actor.zOffset;
    };
    const up = run(f, 80, DIR.N, each);
    assert.equal(z, 16, label(p));
    const down = run(f, 100, DIR.S, each);
    assert.equal(z, 0, label(p));
    assert.ok(most < 1);
    return [...up, ...down].filter((e) => e.type === 'level-changed').map((e) => [e.from, e.to, e.stairId]);
  });
  for (const t of traces) assert.deepEqual(t, [[0, 1, 'escada-mirante'], [1, 0, 'escada-mirante']]);
});

test('penhasco e lateral de escada continuam fechados, por cima e por baixo', () => {
  const list = walls(campo());
  for (const r of [3, 5, 7, 7.5]) {
    /* Encosta na lateral da escada, pelo chão de baixo. */
    const side = field(round(r), {x: 260, y: 104});
    run(side, 60, DIR.E);
    near(actor(side).x, 272 - r, 1e-2);
    assert.equal(actor(side).level, 0);
    /* Em cima do platô, empurra contra a borda. */
    const top = field(round(r), {x: 240, y: 40});
    run(top, 60, DIR.W);
    near(actor(top).x, 224 + r, 1e-2);
    assert.equal(actor(top).level, 1);
    /* No meio da escada, tenta sair de lado. */
    const mid = field(round(r), {x: 288, y: 100});
    run(mid, 90, DIR.W, (v) => assert.ok(gap(list, v.actor.x, v.actor.y) >= r));
    near(actor(mid).x, 272 + r, 1e-2);
  }
});

test('escada de uma célula: passa até raio menor que 8, e a ponte avisa quando não passa', () => {
  const rows = (fn) => Array.from({length: 8}, (_, y) => Array.from({length: 8}, (_, x) => fn(x, y)).join(''));
  const map = plain(8, 8, {elevation: {levelHeight: 16, rows: rows((x, y) => (y < 3 ? '1' : '0')), stairs: [{id: 'degrau', up: 'N', from: 0, to: 1, cx: 3, cy: 3, cw: 1, ch: 2}]}});
  const b = bridgeOf([map]);
  for (const r of [3, 5, 7, 7.9]) {
    assert.deepEqual(b.validate(round(r)), []);
    const f = field(round(r), {maps: [map], x: 56, y: 100});
    run(f, 110, DIR.N);
    assert.equal(actor(f).level, 1, 'raio ' + r);
  }
  for (const r of [8.5, 10, 14]) {
    assert.deepEqual(b.validate(round(r)).map((p) => [p.code, p.id]), [['stair-too-narrow', 'degrau']]);
    const f = field(round(r), {maps: [map], x: 56, y: 100});
    run(f, 110, DIR.N);
    assert.equal(actor(f).level, 0);
  }
});

/* ---- Habilidades e volta segura ---- */

test('água funda e atalho: fechados sem habilidade, abertos com ela', () => {
  const list = walls(campo());
  for (const r of [3, 5, 7]) {
    const shut = field(round(r), {x: 264, y: 200});
    run(shut, 90, DIR.E, (v) => assert.ok(gap(list, v.actor.x, v.actor.y) >= r));
    near(actor(shut).x, 272 - r, 1e-2);
    const swim = field(round(r), {x: 264, y: 200, abilities: [WATER]});
    run(swim, 30, DIR.E);
    assert.equal(actor(swim).material, 'deepWater');
    assert.equal(actor(swim).animation, 'swim');
    const cut = (abilities) => {
      const f = field(round(r), {x: 80, y: 200, abilities});
      run(f, 90, DIR.E);
      return actor(f).x;
    };
    near(cut([]), 96 - r, 1e-2);
    assert.ok(cut([THICKET]) > 120);
  }
});

/* Perde a habilidade em vários pontos da água e volta a pé, pelo corredor que a FIELD-B abriu. */
test('perder a habilidade na água: a volta abre, trava interação, e termina em chão normal sem salto', () => {
  const list = walls(campo());
  for (const p of [round(3), round(5), round(7), round(7.5)]) {
    for (let steps = 14; steps <= 74; steps += 6) {
      const f = field(p, {x: 264, y: 200, abilities: [WATER], companion: {id: 'pal'}});
      run(f, steps, DIR.E);
      const wet = gap(list, actor(f).x, actor(f).y) < p.radius;
      const {returnPermit} = f.setAbilities([]);
      const near8 = {x: actor(f).x, y: actor(f).y, level: 0};
      if (!returnPermit.length) {
        assert.equal(wet, false, label(p) + ' ' + steps);
        continue;
      }
      const s = f.status();
      const q = {mapId: 'campo-prova', profile: p, at: near8, state: s};
      assert.equal(f.bridge.locks(q).interaction, false);
      assert.equal(f.bridge.locks(q).progress, false);
      assert.equal(f.bridge.locks(q).doors, false);
      /* No centro das células do corredor o raio cabe, e o motivo é a volta. */
      for (const c of s.returnPath) assert.equal(f.bridge.locks({...q, at: c}).reason, 'returning');
      assert.equal(f.clearInteractionPath({mapId: 'campo-prova', from: near8, to: near8, targetId: 'x'}), false);
      assert.equal(f.moveTo({x: 200, y: 200}).complete, true, label(p) + ' ' + steps);
      let last = actor(f);
      run(f, 400, DIR[0], (v) => {
        assert.ok(Math.hypot(v.actor.x - last.x, v.actor.y - last.y) < 1.5);
        last = v.actor;
      });
      assert.ok(Math.hypot(last.x - 200, last.y - 200) < 1e-6);
      assert.deepEqual(f.status().returnPermit, []);
      assert.ok(gap(list, last.x, last.y) >= p.radius);
      const pal = f.snapshotView().actors[0];
      assert.ok(gap(list, pal.x, pal.y) >= p.radius && !pal.waiting, 'companheiro em ' + pal.x + ',' + pal.y);
      /* Chegou: a água fecha de novo. */
      assert.equal(f.moveTo({x: 312, y: 200}).complete ?? false, false);
    }
  }
});

test('a volta não abre outra água nem deixa passar para a ilha', () => {
  const list = walls(campo());
  for (const r of [3, 5, 7]) {
    const f = field(round(r), {x: 264, y: 200, abilities: [WATER]});
    run(f, 24, DIR.E);
    f.setAbilities([]);
    assert.ok(f.status().returnPermit.length);
    run(f, 200, DIR.E);
    /* A ilha ocupa as células 19 e 20, linhas 12 e 13. */
    const {x, y} = actor(f);
    assert.ok(!(x > 304 && x < 336 && y > 192 && y < 224), x + ',' + y);
    assert.ok(gap(list.filter((w) => w.need === null), x, y) >= r);
  }
});

/* ---- Toque ---- */

test('toque: chega ao ponto com o corpo inteiro cabendo no caminho, e recusa por onde o raio não passa', () => {
  const list = walls(campo(), []);
  for (const r of [3, 5, 7]) {
    const f = field(round(r), {x: 184, y: 136});
    for (const to of [{x: 24, y: 24}, {x: 300, y: 40}, {x: 120, y: 90}, {x: 24, y: 240}, {x: 184, y: 136}]) {
      assert.equal(f.moveTo(to).complete, true, r + ' ' + JSON.stringify(to));
      const events = run(f, 900, DIR[0], (v) => assert.ok(gap(list, v.actor.x, v.actor.y) >= r - 1e-9));
      assert.equal(events.find((e) => e.type === 'path-ended').reason, 'arrived');
      near(actor(f).x, to.x, 1e-6);
      near(actor(f).y, to.y, 1e-6);
    }
  }
  /* Onde há espaço, o mesmo toque dá a trilha da base antiga, com a mesma duração e a menos de meio pixel em cada quadro
     (na virada de diagonal para reto, a FIELD-B mistura os dois no mesmo trecho de 1 px). */
  const trails = ALL.map((p) => {
    const f = field(p, {x: 120, y: 90});
    f.moveTo({x: 60, y: 22});
    const trail = [];
    while (f.status().route) run(f, 1, DIR[0], (v) => trail.push([v.actor.x, v.actor.y]));
    return trail;
  });
  for (const t of trails) {
    assert.equal(t.length, trails[0].length);
    t.forEach(([x, y], i) => assert.ok(Math.hypot(x - trails[0][i][0], y - trails[0][i][1]) < 0.5, 'quadro ' + i));
  }
  /* Uma porta de 12 px num muro: a base antiga atravessa pelo toque, o raio 7 não. */
  const wall = plain(10, 10, {objects: [box('a', 0, 72, 66, 16), box('b', 78, 72, 82, 16)]});
  const to = {x: 72, y: 130};
  assert.equal(field(legacy, {maps: [wall], x: 72, y: 30}).moveTo(to).complete, true);
  assert.equal(field(round(5), {maps: [wall], x: 72, y: 30}).moveTo(to).complete, true);
  assert.equal(field(round(7), {maps: [wall], x: 72, y: 30}).moveTo(to).complete, false);
});

test('toque na porta: entra sozinho nos quatro perfis', () => {
  for (const p of ALL) {
    const f = field(p);
    assert.equal(f.moveTo({doorId: 'porta-casa'}).complete, true);
    run(f, 400);
    assert.equal(f.snapshotView().mapId, 'casa-prova', label(p));
  }
});

/* ---- Companheiro ---- */

test('companheiro: cabe quem fica dentro do corpo do treinador, e a ponte diz quando não fica', () => {
  const b = bridgeOf([campo(), casa()]);
  const small = {kind: 'footprint', footprint: {left: 3, right: 3, up: 3, down: 2}};
  assert.equal(b.companionFits(), true);
  assert.equal(b.companionFits(round(7), round(7)), true);
  assert.equal(b.companionFits(round(5), round(7)), false);
  assert.equal(b.companionFits(round(7), legacy), true);
  /* A quina da base antiga fica a 6,4 px do pé. */
  assert.equal(b.companionFits(round(6), legacy), false);
  assert.equal(b.companionFits(round(5), small), true);
  assert.equal(b.companionFits(legacy, round(2)), true);
  assert.equal(b.companionFits(legacy, round(3)), false);
  assert.throws(() => field(round(5), {companion: {id: 'pal', footprint: b.footprint(round(7))}}), {code: 'bad-footprint'});
});

test('companheiro com o mesmo círculo acompanha em volta das quinas sem esperar nem entrar em parede', () => {
  const list = walls(campo());
  for (const r of [3, 5, 7]) {
    const f = field(round(r), {x: 184, y: 136, companion: {id: 'pal'}});
    let waited = 0;
    for (const to of [{x: 24, y: 80}, {x: 120, y: 40}, {x: 300, y: 40}, {x: 120, y: 200}, {x: 60, y: 220}]) {
      assert.equal(f.moveTo(to).complete, true);
      run(f, 600, DIR[0], (v) => {
        const pal = v.actors[0];
        waited += pal.waiting;
        assert.ok(gap(list, pal.x, pal.y) >= r - 1e-9);
      });
      const pal = f.snapshotView().actors[0];
      assert.ok(Math.hypot(pal.x - to.x, pal.y - to.y) <= 21, 'ficou a ' + Math.hypot(pal.x - to.x, pal.y - to.y));
    }
    assert.equal(waited, 0);
  }
});

test('a posição inicial precisa caber, e a FIELD-B recusa quando não cabe', () => {
  /* 5 px da parede: o lugar onde a base antiga encosta. */
  const at = {maps: [plain(11, 11, {objects: [box('bloco', 80, 80, 16, 16)]})], x: 75, y: 88};
  field(legacy, at);
  field(round(5), at);
  assert.throws(() => field(round(7), at), {code: 'bad-start'});
  assert.equal(motion.DEFAULT_FOOTPRINT.right, 5);
});
