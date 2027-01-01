/* Recuperação de posição em que o círculo não cabe: sai andando até um ponto seguro de verdade, ou recusa. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRecovery} from '../src/recovery.js';
import {DIR, THICKET, WATER, actor, box, bridgeOf, campo, casa, encosta, field, gap, geometry, hooked, motion, plain, random, round, run, walls} from './helpers.js';

const SAFE = {safePoints: [{x: 24, y: 24}]};
const PX = 80 / 60;
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

/* Anda a recuperação inteira conferindo cada passo. */
function follow(rec, list, radius, start, abilities = []) {
  let last = start;
  let space = gap(list, start.x, start.y, abilities);
  for (let i = 0; i < 2000 && rec.view().status === 'recovering'; i++) {
    const v = rec.step(PX);
    assert.ok(Math.hypot(v.at.x - last.x, v.at.y - last.y) <= PX + 1e-9, 'salto');
    const d = gap(list, v.at.x, v.at.y, abilities);
    assert.ok(d >= Math.min(space, radius) - 1e-6, 'entrou mais na parede: ' + space + ' → ' + d);
    assert.equal(v.released, v.status === 'done', 'liberou antes do fim');
    assert.ok(!v.released || d >= radius);
    assert.deepEqual(v.locks, {doors: v.released, interaction: v.released, progress: v.released});
    space = d;
    last = v.at;
  }
  return rec.view();
}

test('save encostado na parede com a base antiga: sai andando, e só destrava no ponto seguro', () => {
  const map = plain(12, 12, {objects: [box('bloco', 80, 80, 32, 32)], ...SAFE});
  const b = bridgeOf([map]);
  const list = walls(map);
  for (const radius of [7, 7.5, 10]) for (const at of [{x: 75, y: 90}, {x: 117, y: 90}, {x: 90, y: 78}, {x: 90, y: 116}, {x: 5, y: 60}, {x: 187, y: 190}]) {
    assert.equal(b.locks({mapId: 'liso', at}).fits, true);
    assert.deepEqual(b.locks({mapId: 'liso', profile: round(radius), at}), {fits: false, doors: false, interaction: false, progress: false, returnDoorId: null, reason: 'does-not-fit'});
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

test('as travas ficam até o fim, mesmo depois de o raio caber; no fim, o host abre o campo ali', () => {
  const b = bridgeOf([campo(), casa()]);
  const at = {x: 27, y: 50};
  const rec = b.recovery({mapId: 'campo-prova', profile: round(7), at});
  let early = 0;
  while (rec.view().status === 'recovering') {
    const v = rec.step(PX);
    if (v.status === 'recovering' && b.locks({mapId: 'campo-prova', profile: round(7), at: v.at}).fits) {
      early++;
      assert.deepEqual(v.locks, {doors: false, interaction: false, progress: false});
    }
  }
  assert.ok(early > 20);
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
  const map = plain(12, 12, {objects: [box('muro', 47, 0, 1, 192)], safePoints: [{x: 39, y: 40}]});
  const b = bridgeOf([map]);
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at: {x: 53, y: 60}}).view().reason, 'no-short-exit');
  assert.equal(b.recovery({mapId: 'liso', profile: round(7), at: {x: 42, y: 60}}).view().status, 'recovering');
  /* Um ponto seguro com a distância exata do raio, sem a folga da FIELD-D, não serve de chegada. */
  const tight = bridgeOf([{...map, safePoints: [{x: 40, y: 40}]}]);
  assert.equal(tight.recovery({mapId: 'liso', profile: round(7), at: {x: 42, y: 60}}).view().reason, 'no-safe-point');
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

/* ---- R1: revisão do Dot ---- */

/* Contraprova dele, girada e espelhada: o plano conferia diagonal e reto, e o passo ia pela reta direta. */
test('R1: o percurso andado é o conferido, nas 8 orientações e em qualquer passo', () => {
  for (let turn = 0; turn < 8; turn++) {
    const put = (x, y) => {
      let p = [x - 64, y - 64];
      if (turn >= 4) p = [-p[0], p[1]];
      for (let i = 0; i < turn % 4; i++) p = [-p[1], p[0]];
      return {x: p[0] + 64, y: p[1] + 64};
    };
    const solid = (id, x, y, w, h) => {
      const a = put(x, y);
      const c = put(x + w, y + h);
      return box(id, Math.min(a.x, c.x), Math.min(a.y, c.y), w === h || turn % 2 === 0 ? w : h, w === h || turn % 2 === 0 ? h : w);
    };
    const map = plain(8, 8, {objects: [solid('a', 41, 50, 12, 8), solid('b', 14, 43, 3, 4)], safePoints: [put(15, 34)]});
    const at = put(5, 85);
    const list = walls(map);
    for (const px of [0.3, PX, 2, 5, 16]) {
      const rec = bridgeOf([map]).recovery({mapId: 'liso', profile: round(7), at});
      const plan = [at, ...rec.view().path];
      for (let i = 2; i < plan.length; i++) {
        const dx = Math.abs(plan[i].x - plan[i - 1].x);
        const dy = Math.abs(plan[i].y - plan[i - 1].y);
        assert.ok(dx === 0 || dy === 0 || Math.abs(dx - dy) < 1e-9, 'trecho que não é diagonal nem reto');
      }
      let steps = 0;
      while (rec.view().status === 'recovering' && steps++ < 2000) {
        const {at: now} = rec.step(px);
        const off = Math.min(...plan.slice(1).map((b, i) => {
          const a = plan[i];
          const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          const t = Math.min(1, Math.max(0, ((now.x - a.x) * (b.x - a.x) + (now.y - a.y) * (b.y - a.y)) / l));
          return Math.hypot(now.x - a.x - t * (b.x - a.x), now.y - a.y - t * (b.y - a.y));
        }));
        assert.ok(off < 1e-6, 'saiu do percurso por ' + off);
      }
      assert.equal(rec.view().status, 'done', `orientação ${turn} passo ${px}`);
      assert.ok(gap(list, rec.view().at.x, rec.view().at.y) >= 7);
    }
  }
});

/* Mapas apertados sorteados, com medidas inteiras: é onde aparece distância exatamente igual ao raio. */
test('R1: em 6000 mapas sorteados, toda recuperação aceita termina, e todo toque completo chega', () => {
  const count = {done: 0, refused: 0, touch: 0};
  for (let seed = 1; seed <= 6000; seed++) {
    const rnd = random(seed);
    const int = (n) => Math.floor(rnd() * n);
    const radius = [3, 5, 7, 8, 10][seed % 5];
    const objects = Array.from({length: 2 + int(6)}, (_, i) => box('o' + i, int(110), int(110), 3 + int(15), 3 + int(15)));
    const map = plain(8, 8, {objects, safePoints: [{x: 8 + int(112), y: 8 + int(112)}]});
    const at = {x: 5 + int(118), y: 4 + int(121)};
    const b = bridgeOf([map]);
    if (!b.locks({mapId: 'liso', at}).fits) continue;
    const list = walls(map);
    const rec = b.recovery({mapId: 'liso', profile: round(radius), at});
    if (rec.view().status === 'recovering') {
      for (const p of rec.view().path) assert.ok(gap(list, p.x, p.y) > radius + geometry.SKIN - 2e-6, `semente ${seed}: parada sem folga`);
      for (let i = 0; i < 1000 && rec.view().status === 'recovering'; i++) rec.step([0.7, PX, 2, 5][seed % 4]);
      assert.equal(rec.view().status, 'done', `semente ${seed} raio ${radius} em ${JSON.stringify(rec.view().at)}`);
      count.done++;
    } else if (rec.view().status === 'refused') count.refused++;
    else if (seed % 2) {
      const f = hooked.createField({maps: [{...map, safePoints: []}], start: {mapId: 'liso', ...at}, player: {footprint: b.footprint(round(radius))}, companion: null});
      if (!f.moveTo({x: int(128), y: int(128)}).complete) continue;
      let end = null;
      for (let i = 0; i < 900 && !end; i++) end = f.tick(1 / 60, {}).events.find((e) => e.type === 'path-ended');
      assert.equal(end.reason, 'arrived', `semente ${seed} raio ${radius}`);
      count.touch++;
    }
  }
  assert.ok(count.done > 300 && count.refused > 100 && count.touch > 500, JSON.stringify(count));
});

/* Achado na mesma procura: quem partia colado na borda virava a exatos 5 px do bloco, e o toque parava no meio. */
test('R1: toque que só sairia por uma quina a exatos um raio é recusado na hora, sem parar no meio', () => {
  const map = plain(8, 8, {objects: [box('a', 77, 10, 7, 3), box('b', 86, 12, 3, 14)]});
  const go = (x) => {
    const f = hooked.createField({maps: [map], start: {mapId: 'liso', x, y: 5}, player: {footprint: bridgeOf([map]).footprint(round(5))}, companion: null});
    const r = f.moveTo({x: 29, y: 99});
    let end = null;
    for (let i = 0; i < 600 && !end; i++) end = f.tick(1 / 60, {}).events.find((e) => e.type === 'path-ended');
    return {ok: r.ok, end: end?.reason ?? null, at: actor(f)};
  };
  const shut = go(89);
  assert.deepEqual([shut.ok, shut.end, shut.at.x, shut.at.y], [false, null, 89, 5]);
  const open = go(100);
  assert.deepEqual([open.ok, open.end], [true, 'arrived']);
  assert.ok(Math.hypot(open.at.x - 29, open.at.y - 99) < 1e-6);
});

test('R1: parede no caminho durante a execução vira recusa, e não espera sem fim', () => {
  const map = motion.compileMap(plain(8, 8));
  const world = geometry.createWorld({width: 128, height: 128, shapes: [{id: 'nova', segment: [{x: 60, y: 0}, {x: 60, y: 128}]}]});
  const rec = createRecovery({status: 'recover', reason: null, path: [{x: 100, y: 40}], safePoint: {x: 100, y: 40}},
    {geometry, radius: 7, at: {x: 20, y: 40}, describe: (p) => ({...p, ...map.ground(p.x, p.y)}), bodyWith: () => ({world, body: {extra: []}})});
  for (let i = 0; i < 100; i++) rec.step(2);
  assert.deepEqual([rec.view().status, rec.view().reason, rec.view().released], ['refused', 'path-blocked', false]);
  const stop = rec.view();
  assert.ok(stop.at.x <= 53);
  assert.deepEqual(rec.step(2), stop);
});

test('R1: alguém parado em cima do ponto seguro segura as travas até sair', () => {
  const rec = bridgeOf([plain(12, 12, SAFE)]).recovery({mapId: 'liso', profile: round(7), at: {x: 5, y: 60}});
  const npc = [{x: 20, y: 20, w: 8, h: 8}];
  for (let i = 0; i < 300; i++) rec.step(PX, npc);
  assert.deepEqual([rec.view().status, rec.view().blocked, rec.view().released], ['recovering', true, false]);
  for (let i = 0; i < 300; i++) rec.step(PX, []);
  assert.deepEqual([rec.view().status, rec.view().released], ['done', true]);
});

/* Segunda contraprova dele: uma volta pela água não abre o atalho. */
test('R1: a permissão de volta só abre as células anunciadas e cobertas por ela', () => {
  const map = plain(8, 8, {objects: [box('moita', 48, 48, 32, 32, {requiresAbility: THICKET})], materials: {rows: Array(8).fill('ccccccff'), legend: {c: 'ground', f: 'deepWater'}}});
  const b = bridgeOf([map]);
  const shut = {fits: false, doors: false, interaction: false, progress: false, returnDoorId: null, reason: 'does-not-fit'};
  const both = (at, state) => {
    const r = b.move({mapId: 'liso', profile: round(7), from: at, intent: {dx: 1, dy: 0}, distance: 0, state});
    const l = b.locks({mapId: 'liso', profile: round(7), at, state});
    assert.equal(l.fits, r.ok, 'locks e move discordam');
    return l;
  };
  assert.deepEqual(both({x: 64, y: 64}, {returnPermit: [WATER]}), shut);
  assert.deepEqual(both({x: 64, y: 64}, {returnPermit: []}), shut);
  assert.deepEqual(both({x: 64, y: 64}, {returnPermit: [WATER], returnPath: [{x: 104, y: 40}]}), shut);
  const wet = {x: 104, y: 40};
  assert.deepEqual(both(wet, {returnPermit: [WATER]}), shut);
  assert.deepEqual(both(wet, {returnPermit: [THICKET], returnPath: [wet]}), shut);
  assert.deepEqual(both(wet, {returnPermit: [], returnPath: [wet]}), shut);
  assert.deepEqual(both(wet, {returnPermit: [WATER], returnPath: [wet]}), {...shut, fits: true, reason: 'returning'});
});

test('R1: durante a volta, só a porta que a FIELD-B garantiu é citada', () => {
  const b = bridgeOf([campo(), casa()]);
  const ask = (state) => b.locks({mapId: 'casa-prova', profile: round(5), at: {x: 72, y: 90}, state});
  assert.deepEqual(ask({returnPermit: ['chave'], returnDoorId: 'porta-saida'}), {fits: true, doors: false, interaction: false, progress: false, returnDoorId: 'porta-saida', reason: 'returning'});
  assert.equal(ask({returnPermit: ['chave']}).returnDoorId, null);
  assert.equal(ask({returnPermit: ['chave'], returnDoorId: 'nada'}).reason, 'bad-return-door');
  assert.deepEqual(ask({returnPermit: [], returnDoorId: 'porta-saida'}), {fits: true, doors: true, interaction: true, progress: true, returnDoorId: null, reason: null});
});

/* ---- R2: revisão do Dot ---- */

/* Contraprova dele: a folga era conferida com um corpo maior, e o raio 64 passava do máximo da FIELD-D. */
test('R2: o maior raio que a FIELD-D aceita também recupera e anda por toque', () => {
  const map = plain(32, 32, {safePoints: [{x: 256, y: 256}]});
  const top = geometry.MAX_RADIUS;
  for (const radius of [63.9, top - geometry.SKIN, top - 1 / 1048576, top]) {
    const b = bridgeOf([map]);
    assert.deepEqual(b.validate(round(radius)), []);
    const at = {x: radius - 1, y: 240};
    const rec = b.recovery({mapId: 'liso', profile: round(radius), at});
    assert.equal(rec.view().status, 'recovering', 'raio ' + radius);
    for (let i = 0; i < 500 && rec.view().status === 'recovering'; i++) {
      assert.deepEqual(rec.view().locks, {doors: false, interaction: false, progress: false});
      rec.step(2);
    }
    const end = rec.view();
    assert.deepEqual([end.status, end.released, end.at.x, end.at.y], ['done', true, 256, 256]);

    const f = hooked.createField({maps: [map], start: {mapId: 'liso', x: 256, y: 256}, player: {footprint: b.footprint(round(radius))}, companion: null});
    assert.equal(f.moveTo({x: 300, y: 300}).ok, true);
    let stop = null;
    for (let i = 0; i < 300 && !stop; i++) stop = f.tick(1 / 60, {}).events.find((e) => e.type === 'path-ended');
    assert.equal(stop.reason, 'arrived');
    assert.ok(Math.hypot(actor(f).x - 300, actor(f).y - 300) < 1e-6);
  }
  assert.throws(() => bridgeOf([map]).footprint(round(top + geometry.SKIN)), {code: 'bad-radius'});
});

/* O maior raio continua sujeito à folga: a exatos 64 px da parede não há chegada. */
test('R2: no raio máximo, a folga no ponto de chegada continua valendo', () => {
  const ask = (x) => bridgeOf([plain(32, 32, {safePoints: [{x, y: 256}]})]).recovery({mapId: 'liso', profile: round(geometry.MAX_RADIUS), at: {x: 63, y: 240}}).view();
  assert.deepEqual([ask(64).status, ask(64).reason], ['refused', 'no-safe-point']);
  assert.equal(ask(65).status, 'recovering');
});
