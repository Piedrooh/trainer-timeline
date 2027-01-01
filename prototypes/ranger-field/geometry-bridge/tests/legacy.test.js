/* O perfil antigo continua sendo a FIELD-B-R2, byte por byte no resultado, e a proposta não muda nada para ele. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {PATCH} from '../tools/deps.mjs';
import {DIR, STEP, THICKET, WATER, bridgeOf, campo, casa, deps, hooked, motion, random, round} from './helpers.js';

const maps = () => [campo(), casa()];

test('a proposta só toca collision.js e index.js, e quase não tira linha', () => {
  const text = readFileSync(PATCH, 'utf8');
  assert.deepEqual([...text.matchAll(/^\+\+\+ b\/(.*)$/gm)].map((m) => m[1]), ['prototypes/ranger-field/motion/index.js', 'prototypes/ranger-field/motion/src/collision.js']);
  assert.equal([...text.matchAll(/^\+(?!\+\+)/gm)].length, 7);
  assert.equal([...text.matchAll(/^-(?!--)/gm)].length, 1);
});

test('os 127 testes da FIELD-B-R2 passam na cópia com a proposta', () => {
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/*.test.js'], {cwd: deps.dirs.hooked, env, encoding: 'utf8', maxBuffer: 1 << 26});
  assert.match(out, /^# tests 127$/m);
  assert.match(out, /^# pass 127$/m);
  assert.match(out, /^# fail 0$/m);
});

test('sem pedir o círculo, a ponte devolve a base da FIELD-B e nada além dela', () => {
  const b = bridgeOf(maps());
  assert.equal(b.footprint(), hooked.DEFAULT_FOOTPRINT);
  assert.equal(b.footprint({kind: 'footprint'}), hooked.DEFAULT_FOOTPRINT);
  assert.deepEqual(hooked.DEFAULT_FOOTPRINT, motion.DEFAULT_FOOTPRINT);
  const own = {left: 4, right: 4, up: 3, down: 2};
  assert.equal(b.footprint({kind: 'footprint', footprint: own}), own);
  assert.deepEqual(b.validate(), []);
});

/* Uma sessão sorteada com tudo que o host pode chamar. Devolve cada quadro em texto. */
function session(kit, seed, player) {
  const rnd = random(seed);
  const f = kit.createField({maps: maps(), start: {mapId: 'campo-prova', x: 184, y: 136}, player, companion: {id: 'pal'}});
  const keys = Object.values(DIR);
  const log = [];
  let input = DIR[0];
  for (let i = 0; i < 900; i++) {
    const k = rnd();
    if (k < 0.05) input = keys[Math.floor(rnd() * keys.length)];
    if (k > 0.99) log.push(f.setAbilities([WATER, THICKET].filter(() => rnd() < 0.5)));
    if (k > 0.97 && k < 0.98) { input = DIR[0]; log.push(f.moveTo({x: rnd() * 384, y: rnd() * 256})); }
    if (k > 0.96 && k < 0.97) { input = DIR[0]; log.push(f.moveTo({doorId: f.snapshotView().mapId === 'campo-prova' ? 'porta-casa' : 'porta-saida'})); }
    if (k > 0.95 && k < 0.96) log.push(f.setBlocker('npc', rnd() < 0.3 ? null : {x: rnd() * 300, y: rnd() * 200, w: 14, h: 10}));
    log.push(f.tick(rnd() < 0.9 ? STEP : rnd() * 0.1, input), f.snapshotView(), f.status());
  }
  return JSON.stringify(log);
}

test('40 sessões sorteadas: FIELD-B original, cópia com a proposta e perfil padrão da ponte dão o mesmo quadro a quadro', () => {
  const b = bridgeOf(maps());
  for (let seed = 1; seed <= 40; seed++) {
    const original = session(motion, seed, {});
    assert.equal(session(hooked, seed, {}), original, 'semente ' + seed);
    assert.equal(session(hooked, seed, {footprint: b.footprint()}), original, 'semente ' + seed);
  }
});

test('a FIELD-B sem a proposta recusa o círculo, em vez de andar com um quadrado', () => {
  const b = bridgeOf(maps(), undefined, motion);
  for (const r of [3, 5, 7, 7.5]) {
    assert.throws(() => motion.createField({maps: maps(), start: {mapId: 'campo-prova', x: 184, y: 136}, player: {footprint: b.footprint(round(r))}}), {code: 'bad-footprint'});
  }
});

test('move() no perfil antigo dá a posição exata da FIELD-B', () => {
  const b = bridgeOf(maps(), undefined, motion);
  const map = motion.compileMap(campo());
  const rnd = random(9);
  let moved = 0;
  for (let i = 0; i < 4000; i++) {
    const from = {x: rnd() * 384, y: rnd() * 256};
    const abilities = [WATER, THICKET].filter(() => rnd() < 0.5);
    const space = {map, pass: new Set(abilities), blockers: []};
    const k = motion.DIRECTIONS[Math.floor(rnd() * 8)];
    const distance = rnd() * 20;
    const r = b.move({mapId: 'campo-prova', from, intent: {dx: k.x, dy: k.y}, distance, state: {abilities}});
    if (motion.overlapsSolid(space, motion.DEFAULT_FOOTPRINT, from.x, from.y)) {
      assert.equal(r.reason, 'does-not-fit');
      continue;
    }
    const p = motion.moveBody(space, motion.DEFAULT_FOOTPRINT, from, k.x * distance, k.y * distance);
    assert.ok(Math.abs(r.x - p.x) < 1e-9 && Math.abs(r.y - p.y) < 1e-9);
    moved++;
  }
  assert.ok(moved > 2000);
});
