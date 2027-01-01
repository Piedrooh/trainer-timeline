import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {exportHost, exportMotion, exportRender, loadWorld, LoadError, questsFrom, validateWorld} from '../index.js';
import {codesMarkdown} from '../src/report.js';
import {main} from '../cli.js';
import {WORLD, entityOf, freeze, fresh, mapOf} from './helpers.js';

const dirs = [];
test.after(() => dirs.forEach((d) => rmSync(d, {recursive: true, force: true})));
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'pokeranch-map-tools-')); dirs.push(d); return d; };
const run = async (...argv) => { const lines = []; const code = await main(argv, (s) => lines.push(s)); return {code, text: lines.join('\n')}; };

test('as três saídas falam do mesmo mapa, sem mudar a fonte', () => {
  const b = freeze(fresh());
  const [a, m, h] = [exportRender(b), exportMotion(b), exportHost(b)];
  b.maps.forEach((map, i) => { for (const out of [a, m, h]) assert.deepEqual([out.maps[i].id, out.maps[i].width, out.maps[i].height], [map.id, map.width, map.height]); });
  /* O dado exportado é cópia: mexer nele não volta para o mapa. */
  a.maps[0].materials.legend.g = 'outro'; m.maps[0].doors[0].arrival.x = 1; h.maps[0].doors[1].requiresSteps.push('x');
  assert.equal(b.maps[0].doors[0].arrival.x, 88);
});

test('FIELD-A: planos sem marcador, animação, rampa em px e linhas de apoio', () => {
  const {maps: [vale], sprites, issues} = exportRender(fresh());
  assert.deepEqual(vale.layers.map((l) => l.role), ['ground', 'ground', 'ground', 'strips', 'face', 'surface', 'surface', 'foreground']);
  const water = vale.layers.find((l) => l.id === 'agua');
  assert.equal(water.frameMs, 320);
  assert.deepEqual(water.frames.map((f) => f[13 * 30 + 20]), [6, 7]);
  assert.deepEqual(vale.elevation, {levels: {0: 0, 1: 32}, zPerLevel: 16, ramps: [{id: 'escada-mirante', axis: 'y', fromLevel: 0, toLevel: 1, x: 336, y: 96, w: 32, h: 48}]});
  assert.deepEqual(vale.layers.filter((l) => l.role === 'surface').map((l) => [l.id, l.frontY, l.ramp]), [['degraus', 144, 'escada-mirante'], ['tampo', 144, undefined]]);
  assert.equal(vale.materials.levels[1][4], '..................ggggggggg...');
  assert.deepEqual(sprites, {guia: 'pessoa'});
  assert.deepEqual(issues.map((i) => i.code), ['no-step-effects', 'no-actor-shade']);
});

test('FIELD-B: atalho pede habilidade, alvo não; NPC vai como corpo móvel', () => {
  const m = exportMotion(fresh());
  const objects = m.maps[0].objects;
  assert.equal(objects.find((o) => o.id === 'moita').requiresAbility, 'corte');
  assert.equal(objects.some((o) => o.id === 'concha-funda' || o.id === 'guia'), false);
  assert.deepEqual(m.blockers, [{mapId: 'vale-prova', id: 'guia', rect: {x: 163, y: 132, w: 10, h: 6}}]);
  assert.deepEqual(m.start, {mapId: 'vale-prova', x: 200, y: 152, direction: 0});
  assert.deepEqual(m.maps[0].doors[1].requiresSteps, ['achar-concha']);
  assert.equal('level' in m.maps[0].doors[1], false);
});

test('FIELD-B recebe só a velocidade: sombra, cobertura, efeito e faixa não mudam a física', () => {
  const plain = exportMotion(fresh());
  assert.deepEqual(plain.terrain, {shortGrass: 1, tallGrass: 0.85, shallowWater: 0.7, deepWater: 0.8, stone: 1, stairs: 0.8, ground: 1});
  const b = fresh();
  for (const m of b.maps) { m.actorShade = {rows: m.grids.collision.map((l) => 's'.repeat(l.length))}; m.shades = []; for (const e of m.entities) delete e.shade; for (const p of m.planeGroups[0].planes) if (p.role === 'ground') p.band = 'detail-high'; }
  Object.assign(b.art.sprites['sombra-pe'], {w: 64, h: 40, anchor: [32, 20]});
  for (const t of Object.values(b.world.terrain)) { t.cover = 'none'; delete t.stepEffect; }
  assert.deepEqual(exportMotion(b), plain);
  b.world.terrain.tallGrass.speed = 0.5;
  assert.equal(exportMotion(b).terrain.tallGrass, 0.5);
});

test('FIELD-C: alvos, pessoas, papéis e estado inicial das peças', () => {
  const h = exportHost(fresh());
  assert.deepEqual(h.maps[0].objects.find((o) => o.id === 'concha-funda'), {id: 'concha-funda', x: 376, y: 232, level: 0, requiresAbility: 'mergulho'});
  assert.equal(h.maps[0].objects.some((o) => o.id === 'moita'), false);
  assert.deepEqual(h.maps[0].actors.map((a) => a.id), ['guia']);
  assert.deepEqual(h.maps[0].objectStates, {portao: {state: 'fechado'}});
  assert.deepEqual(h.roles['gruta-prova'], {mecanismo: ['inspect', 'interact']});
  assert.deepEqual(h.issues.map((i) => i.code), ['one-button']);
});

test('o que não cabe é dito, e não aproximado', () => {
  const codes = (make, change) => { const b = fresh(); for (const t of Object.values(b.world.terrain)) delete t.stepEffect; delete mapOf(b).actorShade; change(b); return make(b).issues.map((i) => i.code); };
  assert.deepEqual(codes(exportRender, () => {}), []);
  assert.deepEqual(codes(exportRender, (b) => { b.world.terrain.stone.stepEffect = 'poeira'; }), ['no-step-effects']);
  assert.deepEqual(codes(exportRender, (b) => { Object.assign(b.world.terrain.tallGrass, {cover: 'foot-effect', coverEffect: 'moita-no-pe'}); }), ['no-foot-effect']);
  assert.deepEqual(codes(exportRender, (b) => { entityOf(b, 'guia').drawAs = 'above-over'; }), ['no-draw-override']);
  assert.deepEqual(codes(exportRender, (b) => { b.world.terrain.shallowWater.cover = 'none'; }), ['fixed-waterline']);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).actorShade = {rows: mapOf(b).grids.collision.map((l) => 's'.repeat(l.length))}; }), ['no-actor-shade']);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).actorShade = {rows: mapOf(b).grids.collision.map((l) => '.'.repeat(l.length))}; }), []);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).stairs[0].up = 'E'; }), ['stair-side']);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).levels[1].rise = 49; }), ['stair-steep']);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).levels.push({level: 2, rise: 80}); }), ['uneven-rise']);
  assert.deepEqual(codes(exportRender, (b) => { const g = mapOf(b).planeGroups; g.push({id: 'outro', levels: [1], planes: [{id: 'mais-atores', role: 'actors'}]}); }), ['one-queue']);
  assert.deepEqual(codes(exportRender, (b) => { b.art.tiles['agua-funda'].frameMs = 100; }), ['mixed-frames']);
  assert.deepEqual(codes(exportRender, (b) => { b.art.tiles.copa.frames = [12, 13]; b.art.tiles.copa.frameMs = 200; }), ['still-plane']);
  assert.deepEqual(codes(exportRender, (b) => { mapOf(b).levels[1].rise = 250; }).sort(), ['front-off-map', 'stair-steep']);
  assert.deepEqual(codes(exportMotion, (b) => { mapOf(b).collisionShapes = [{id: 'cunha', level: 0, points: [[32, 0], [48, 0], [32, 16]]}]; }), ['shapes-unread']);
});

test('missões: D01, catálogo V2 e lista viram a mesma coisa', () => {
  const q = fresh().world.quests[0];
  const d01 = {...q, schemaVersion: 1, title: 'x', steps: q.steps.map((s) => ({...s, policy: 'any', text: 'y'}))};
  assert.deepEqual(questsFrom(d01), [q]);
  assert.deepEqual(questsFrom({schemaVersion: 2, flags: [], quests: [d01]}), [q]);
  assert.deepEqual(questsFrom([d01]), [q]);
  assert.throws(() => questsFrom({id: 'x'}), LoadError);
  for (const k of ['accept', 'claim', 'steps']) assert.throws(() => questsFrom({...q, [k]: undefined}), LoadError, k);
});

test('arquivos: fora da pasta, ilegível e JSON quebrado são recusados com nome', () => {
  const dir = temp();
  const write = (name, v) => writeFileSync(join(dir, name), typeof v === 'string' ? v : JSON.stringify(v));
  write('mundo.json', {art: '../segredo.json', maps: []});
  assert.throws(() => loadWorld(join(dir, 'mundo.json')), /fora da pasta/);
  write('mundo.json', {art: 'arte.json', maps: ['/etc/hostname']});
  write('arte.json', '{"a":');
  assert.throws(() => loadWorld(join(dir, 'mundo.json')), /arte\.json não é JSON válido/);
  write('arte.json', {});
  assert.throws(() => loadWorld(join(dir, 'mundo.json')), /fora da pasta/);
  assert.throws(() => loadWorld(join(dir, 'nada.json')), /ENOENT/);
});

test('linha de comando: validar', async () => {
  const good = await run('validar', WORLD);
  assert.deepEqual(good, {code: 0, text: 'Pode entrar: 0 erro(s), 0 alerta(s).'});
  const dir = temp();
  const b = fresh();
  entityOf(b, 'placa').level = 1;
  const save = () => { writeFileSync(join(dir, 'mundo.json'), JSON.stringify(b.world)); writeFileSync(join(dir, 'arte-sintetica.json'), JSON.stringify(b.art)); b.maps.forEach((m) => writeFileSync(join(dir, m.id + '.json'), JSON.stringify(m))); };
  save();
  const bad = await run('validar', join(dir, 'mundo.json'));
  assert.equal(bad.code, 1);
  assert.match(bad.text, /ERRO entity-level \[fisica\] vale-prova\/placa \(px 104,136\)/);
  const json = await run('validar', join(dir, 'mundo.json'), '--json');
  assert.deepEqual(JSON.parse(json.text), JSON.parse(JSON.stringify(validateWorld(b))));

  /* Alerta sozinho passa, menos com --estrito. */
  entityOf(b, 'placa').level = 0;
  mapOf(b, 'gruta-prova').safePoints = [];
  save();
  assert.equal((await run('validar', join(dir, 'mundo.json'))).code, 0);
  assert.equal((await run('validar', join(dir, 'mundo.json'), '--estrito')).code, 1);
  /* Exportar recusa mundo com erro e não grava nada. */
  entityOf(b, 'placa').level = 1;
  save();
  assert.equal((await run('exportar', join(dir, 'mundo.json'), '--saida', join(dir, 'fora'))).code, 1);
  assert.equal(existsSync(join(dir, 'fora')), false);
});

test('linha de comando: exportar', async () => {
  const dir = temp();
  const r = await run('exportar', WORLD, '--saida', dir);
  assert.equal(r.code, 0);
  assert.match(r.text, /NÃO COUBE one-button/);
  assert.deepEqual(readdirSync(dir).sort(), ['field-a.json', 'field-b.json', 'field-c.json']);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'field-b.json'))), JSON.parse(JSON.stringify(exportMotion(fresh()))));
  const one = temp();
  await run('exportar', WORLD, '--saida', one, '--para', 'c');
  assert.deepEqual(readdirSync(one), ['field-c.json']);
});

test('linha de comando: uso errado sai com 2', () => {
  const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
  for (const args of [[], ['validar'], ['voar', 'x'], ['validar', WORLD, '--turbo'], ['exportar', WORLD], ['exportar', WORLD, '--saida', '/tmp/x', '--para', 'z'], ['validar', 'nao-existe.json']]) {
    assert.equal(spawnSync(process.execPath, [cli, ...args]).status, 2, args.join(' '));
  }
  assert.equal(execFileSync(process.execPath, [cli, 'validar', WORLD]).toString().trim(), 'Pode entrar: 0 erro(s), 0 alerta(s).');
});

test('CODIGOS.md está em dia com o código', () => {
  assert.equal(readFileSync(new URL('../CODIGOS.md', import.meta.url), 'utf8'), codesMarkdown());
});

test('a pasta só tem texto: nenhuma imagem, ROM, áudio ou arquivo grande', () => {
  const root = new URL('../', import.meta.url);
  const files = readdirSync(root, {recursive: true, withFileTypes: true}).filter((f) => f.isFile());
  assert.ok(files.length > 15);
  for (const f of files) {
    assert.match(f.name, /\.(js|json|md)$/, f.name);
    assert.ok(readFileSync(join(f.parentPath, f.name)).length < 64 * 1024, f.name);
  }
});
