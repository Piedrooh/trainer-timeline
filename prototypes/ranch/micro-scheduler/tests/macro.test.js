/* O motor de rotinas de verdade (tools/ranch-v3-engine.js, só lido) rodando com e sem a fila ao lado.
   Viagens, Natures, quantidade de sorteios e save precisam sair idênticos, letra por letra. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {actor, drain, frameInput, random, scene, walk} from './helpers.js';

const root = new URL('../../../../', import.meta.url);
const engine = readFileSync(new URL('tools/ranch-v3-engine.js', root), 'utf8');
const tt = readFileSync(new URL('tools/tt.js', root), 'utf8');
const reserva = JSON.parse(readFileSync(new URL('tools/reserva.json', root), 'utf8'));
const cut = (from, to) => tt.slice(tt.indexOf(from), tt.indexOf(to));
const profiles = new Function(cut('var PERFIS =', '  var worldGraph=') + ';return PERFIS;')();
const build = new Function(engine + ';return RanchV3')();
const world = Object.fromEntries(Object.entries(reserva.cenas).map(([a, c]) => [a, Object.values(c.saidas).map((s) => s[0])]));
const homes = Object.keys(world);
const natures = Object.keys(profiles);

function live(n, micro) {
  const saved = Math.random;
  let draws = 0;
  const rnd = random(91823);
  Math.random = () => { draws++; return rnd(); };
  try {
    let t = 1e9;
    const sim = build(profiles, {world, now: () => t, random: Math.random});
    const mons = Array.from({length: n}, (_, i) => ({id: 'm' + i, a: homes[i % 13], nature: natures[i % 25]}));
    mons.forEach((m) => sim.state(m));
    const s = scene();
    const place = random(4);
    if (micro) mons.forEach((m) => s.upsert(actor(m.id, place() * 1500, place() * 540)));
    const trace = createHash('sha256');
    let trips = 0;
    let served = 0;
    for (let j = 0; j < 120; j++) {
      t += 30000;
      const hour = (6 + j / 6) % 24;
      if (micro) for (let f = 0; f < 4; f++) served += drain(s, frameInput({budget: {ops: 300}, companionId: 'm2'}), walk()).grants.length;
      for (const m of mons) {
        const r = sim.state(m);
        sim.tick(m, {activity: sim.routine(m, hour), hour});
        const to = sim.trip(m, hour >= 21, hour);
        if (to) {
          assert.ok(sim.arrive(m, to));
          trips++;
          trace.update(j + '|' + m.id + '|' + to + '\n');
          if (micro) s.upsert(actor(m.id, place() * 1500, place() * 540, {intentVersion: j + 1}));
        }
        trace.update(r.mood + '|' + r.routine);
      }
    }
    return {out: {trips, draws, trace: trace.digest('hex'), save: createHash('sha256').update(JSON.stringify(sim.snapshot())).digest('hex')}, served};
  } finally {
    Math.random = saved;
  }
}

assert.equal(homes.length, 13);
assert.equal(natures.length, 25);

for (const n of [100, 500, 501, 900, 1200]) {
  test(n + ' moradores: rotina, Natures, sorteios e save iguais com e sem a fila', () => {
    const alone = live(n, false);
    const both = live(n, true);
    assert.deepEqual(both.out, alone.out);
    assert.ok(both.served > 0 && alone.out.trips > 0 && alone.out.draws > 0);
  });
}

test('nenhum arquivo do módulo chama sorteio, relógio, rede, tela ou armazenamento', () => {
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(src)) {
    const code = readFileSync(new URL(f, src), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Math\.random|Date\b|performance|setTimeout|setInterval|requestAnimationFrame|fetch|document|window|localStorage|crypto/, f);
  }
});

test('o número próprio de cada vez é repetível, entre 0 e 1 e espalhado', () => {
  const run = (seed) => {
    const s = scene({seed});
    for (let i = 0; i < 40; i++) s.upsert(actor('m' + i, 20 + i * 30, 200));
    const out = [];
    for (let f = 0; f < 200; f++) drain(s, frameInput()).grants.forEach((g) => out.push(g.roll));
    return out;
  };
  const a = run(1);
  assert.deepEqual(a, run(1));
  assert.notDeepEqual(a, run(2));
  assert.ok(a.every((v) => v >= 0 && v < 1));
  const bins = new Array(10).fill(0);
  a.forEach((v) => bins[Math.floor(v * 10)]++);
  assert.ok(Math.min(...bins) > a.length / 10 * 0.75 && Math.max(...bins) < a.length / 10 * 1.25, String(bins));
});
