/* Regressões da R2, uma seção por pedido da revisão. Os estragos de um campo só ficam em fixtures/defeitos.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ExportError, exportHost, exportMotion, exportRender, loadWorld, LoadError, storyFrom, validateWorld, withStory} from '../index.js';
import {acrossLevels, storyCheck} from '../src/compat.js';
import {buildModel} from '../src/model.js';
import {createProgress} from '../src/story.js';
import {openStudy} from '../src/study.js';
import {main} from '../cli.js';
import {WORLD, check, codesOf, entityOf, fresh, mapOf} from './helpers.js';

let study = null;
let why = false;
try { study = await openStudy(); } catch (e) { why = 'módulos fora de alcance: ' + e.message.split('\n')[0]; }
const opt = {skip: why};
const STORY = new URL('../fixtures/mundo-prova/historia-prova.json', import.meta.url);
const story = () => JSON.parse(readFileSync(STORY, 'utf8'));
const doorOf = (b, id) => b.maps.flatMap((m) => m.doors).find((d) => d.id === id);
const told = (change) => { const b = withStory(fresh(), story()); change?.(b); return b; };
const put = (rows, cx, cy, text) => { rows[cy] = rows[cy].slice(0, cx) + text + rows[cy].slice(cx + text.length); };
const only = (r, code) => r.findings.filter((f) => f.code === code);

/* ---- 1. o gatilho inteiro ---- */

const wide = (b) => { doorOf(b, 'portao-mirante').trigger = {x: 320, y: 48, w: 144, h: 8}; };

test('portao-mirante com x320 w144: o centro está no andar 1, e mesmo assim não entra', () => {
  const b = fresh();
  wide(b);
  const model = buildModel(mapOf(b));
  assert.equal(model.levelAt({x: 392, y: 52}), 1);
  assert.equal(model.levelAt({x: 450, y: 52}), 0);
  const [f, ...rest] = validateWorld(b).findings;
  assert.deepEqual([f.code, f.where, f.at, rest.length], ['door-level', 'portao-mirante', {x: 432, y: 48}, 0]);
  assert.throws(() => exportMotion(b), (e) => e instanceof ExportError && /vale-prova\/portao-mirante/.test(e.message));
});

test('o gatilho pode ocupar o platô todo, e nem 1 px a mais', () => {
  const at = (x, w, y = 48, h = 8) => codesOf(check((b) => { doorOf(b, 'portao-mirante').trigger = {x, y, w, h}; }));
  assert.deepEqual(at(288, 144), []);
  assert.deepEqual(at(287, 145), ['door-level']);
  assert.deepEqual(at(288, 145), ['door-level']);
  assert.deepEqual(at(384, 16, 47, 9), ['door-level']);
});

test('na escada conta a metade: gatilho que passa dela pega os dois andares', () => {
  const {levelsIn} = buildModel(mapOf(fresh()));
  const seen = (y0, y1) => levelsIn({x0: 336, x1: 352, y0, y1}).map((q) => q.level).sort();
  assert.deepEqual([seen(96, 110), seen(96, 120), seen(121, 144), seen(96, 144), seen(119, 122)], [[1], [1], [0], [0, 1], [0, 1]]);
});

test('FIELD-B de verdade: pelo gatilho largo entra quem está embaixo; pelo certo, não', opt, () => {
  assert.equal(acrossLevels(fresh(), study.b), true);
  const motion = exportMotion(fresh());
  const walks = (from) => {
    const field = study.b.createField({maps: motion.maps, start: {mapId: 'vale-prova', ...from}, player: motion.player, abilities: [], terrain: motion.terrain, canPassQuestGate: () => true});
    for (let i = 0; i < 120; i++) if (field.tick(1 / 60, {dx: 0, dy: -1}).events.some((e) => e.type === 'map-changed')) return true;
    return false;
  };
  assert.equal(walks({x: 392, y: 72}), true, 'em cima');
  assert.equal(walks({x: 450, y: 80}), false, 'embaixo');
});

test('FIELD-B de verdade, nas quatro direções e nos dois andares', opt, () => {
  /* Um quarto de 6 × 6 com uma metade em cada andar, sem escada. A porta fica na parede de fora e pega só a metade de um andar. */
  const turn = {N: (u, v) => [u, v], S: (u, v) => [u, 95 - v], W: (u, v) => [v, u], E: (u, v) => [95 - v, u]};
  const step = {N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0]};
  const back = {N: 'S', S: 'N', E: 'W', W: 'E'};
  for (const side of 'NSEW') for (const level of [0, 1]) for (const spill of [false, true]) {
    const at = (u, v) => { const [x, y] = turn[side](u, v); return {x, y}; };
    const rect = (u, w) => { const [a, b] = [at(u, 0), at(u + w - 1, 7)]; return {x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1}; };
    const half = (x, y) => { const along = side === 'N' || side === 'S' ? x : y; return along < 3 ? 0 : 1; };
    const grid = (f) => Array.from({length: 6}, (_, y) => Array.from({length: 6}, (_, x) => f(x, y)).join(''));
    const inside = at(level ? 72 : 24, 60);
    const room = (id, doors) => ({id, width: 96, height: 96, cellSize: 16, levelHeight: 16, grids: {collision: grid(() => '.'), level: grid(id === 'quarto' ? half : () => 0), material: grid(() => 'g'), materialLegend: {g: 'ground'}},
      access: {}, stairs: [], entities: [], doors, safePoints: [id === 'quarto' ? {id: 'meio', ...inside, level} : {id: 'meio', x: 48, y: 48, level: 0}]});
    const mid = level ? 72 : 24;
    const trigger = spill ? rect(8, 80) : rect(mid - 16, 32);
    const maps = [room('quarto', [{id: 'saida', level, trigger, enter: side, arrival: at(mid, 40), to: {mapId: 'fora', doorId: 'volta'}}]),
      room('fora', [{id: 'volta', level: 0, trigger: {N: {x: 32, y: 88, w: 32, h: 8}, S: {x: 32, y: 0, w: 32, h: 8}, W: {x: 88, y: 32, w: 8, h: 32}, E: {x: 0, y: 32, w: 8, h: 32}}[side], enter: back[side], arrival: {x: 48, y: 48}, to: {mapId: 'quarto', doorId: 'saida'}}])];
    const world = {...fresh().world, start: {mapId: 'quarto', safePointId: 'meio'}};
    const name = side + ' andar ' + level + (spill ? ' gatilho largo' : '');
    if (spill) assert.throws(() => exportMotion({world, maps}), ExportError, name);
    const motion = exportMotion({world, maps}, {guard: !spill});
    const enters = (from) => {
      const field = study.b.createField({maps: motion.maps, start: {mapId: 'quarto', ...at(from ? 72 : 24, 40)}, player: motion.player, abilities: [], terrain: motion.terrain});
      for (let i = 0; i < 90; i++) if (field.tick(1 / 60, {dx: step[side][0], dy: step[side][1]}).events.some((e) => e.type === 'map-changed')) return true;
      return false;
    };
    assert.equal(enters(level), true, name + ': do próprio andar');
    assert.equal(enters(1 - level), spill, name + ': do outro andar');
  }
});

/* ---- 2. IDs ---- */

test('ID repetido: etapa de mesmo nome pode em missões diferentes, e só nelas', () => {
  assert.deepEqual(codesOf(validateWorld(told())), []);
  const inside = validateWorld(told((b) => { b.story.quests[1].steps.push(structuredClone(b.story.quests[1].steps[0])); }));
  assert.deepEqual(inside.findings.map((f) => [f.code, f.where]), [['duplicate-id', 'segunda-concha']]);
  const quests = validateWorld(told((b) => { b.story.quests[1].id = 'concha-perdida'; }));
  assert.deepEqual(quests.findings.map((f) => [f.code, f.where]), [['duplicate-id', 'quests']]);
});

test('parte repetida diz qual objeto é; a mesma parte em dois objetos pode', () => {
  const r = check((b) => { const p = entityOf(b, 'placa').parts; p.push(structuredClone(p[0]), structuredClone(p[0])); });
  assert.deepEqual(r.findings.map((f) => [f.code, f.where]), [['duplicate-id', 'placa.parts']]);
  assert.deepEqual(codesOf(check((b) => { entityOf(b, 'placa').parts[0].id = entityOf(b, 'concha-margem').parts[0].id; })), []);
});

test('FIELD-B de verdade: ela também recusa o companheiro com o ID do treinador', opt, () => {
  const b = fresh();
  b.world.player.companionId = b.world.player.id;
  const motion = exportMotion(b);
  assert.throws(() => study.b.createField({maps: motion.maps, start: motion.start, player: motion.player, companion: motion.companion}), /bad-id/);
});

/* ---- 3. quem é desenhado ---- */

test('pessoa e objeto precisam da representação que cada módulo lê', () => {
  const parts = (b) => structuredClone(entityOf(b, 'placa').parts);
  const cases = [
    ['npc só com parts', (b) => { const g = entityOf(b, 'guia'); delete g.sprite; g.parts = parts(b); }],
    ['npc com sprite e parts', (b) => { entityOf(b, 'guia').parts = parts(b); }],
    ['alvo só com sprite', (b) => { const p = entityOf(b, 'placa'); delete p.parts; p.sprite = 'pessoa'; }],
    ['alvo com os dois', (b) => { entityOf(b, 'placa').sprite = 'pessoa'; }],
    ['cenário só com sprite', (b) => { const p = entityOf(b, 'moita'); delete p.parts; p.sprite = 'pessoa'; }]
  ];
  for (const [name, change] of cases) { const r = check(change); assert.deepEqual([codesOf(r), r.ok], [['entity-without-art'], false], name); }
});

test('sem a representação certa, FIELD-A e FIELD-C perdem a pessoa e o alvo', () => {
  const b = fresh();
  const [g, p] = [entityOf(b, 'guia'), entityOf(b, 'placa')];
  g.parts = p.parts; delete g.sprite; p.sprite = 'pessoa'; delete p.parts;
  const [render, host] = [exportRender(b), exportHost(b)];
  assert.equal(render.sprites.guia, undefined);
  assert.ok(host.maps[0].actors.some((q) => q.id === 'guia'));
  assert.ok(!render.maps[0].objects.some((q) => q.id === 'placa') && !host.maps[0].actors.some((q) => q.id === 'placa'));
});

/* ---- 4. habilidade no caminho ---- */

const gate = (b, ability = 'corte') => { for (const id of ['boca-gruta', 'portao-mirante', 'saida-gruta', 'fundo-gruta']) doorOf(b, id).requiresAbility = ability; };

test('as duas entradas da gruta pedem corte: alerta por mapa, registro por alvo e nenhum alvo trancado', () => {
  const b = fresh();
  gate(b);
  const r = validateWorld(b);
  assert.deepEqual(r.findings.map((f) => [f.code, f.severity, f.mapId]), [['route-needs-ability', 'alerta', 'gruta-prova']]);
  assert.match(r.findings[0].message, /corte para chegar a mecanismo/);
  assert.deepEqual(r.routes.filter((q) => q.mapId === 'gruta-prova'), [{mapId: 'gruta-prova', targetId: 'mecanismo', abilities: ['corte'], declared: false}]);
  /* O alvo continua sem requisito próprio, no mapa e na saída para o host. */
  assert.equal('requiresAbility' in entityOf(b, 'mecanismo'), false);
  assert.equal('requiresAbility' in exportHost(b).maps[1].objects.find((o) => o.id === 'mecanismo'), false);
});

test('dizer no mapa ou no alvo basta; dizer a habilidade errada reprova', () => {
  const ask = (change) => { const b = fresh(); gate(b); change(b); return validateWorld(b); };
  assert.deepEqual(codesOf(ask((b) => { mapOf(b, 'gruta-prova').expectsAbilities = ['corte']; })), []);
  const said = ask((b) => { entityOf(b, 'mecanismo').expectsAbilities = ['corte']; });
  assert.deepEqual([codesOf(said), said.routes.find((q) => q.targetId === 'mecanismo').declared], [[], true]);
  const wrong = ask((b) => { entityOf(b, 'mecanismo').expectsAbilities = ['mergulho']; });
  assert.deepEqual([codesOf(wrong), wrong.ok], [['route-ability-conflict'], false]);
  assert.match(wrong.findings[0].message, /falta dizer corte/);
  /* requiresAbility fala da interação. Não é uma declaração de caminho, e por isso não vira conflito. */
  assert.deepEqual(codesOf(ask((b) => { entityOf(b, 'mecanismo').requiresAbility = 'mergulho'; })), ['route-needs-ability']);
});

test('uma entrada livre já basta, e duas portas em fila somam', () => {
  /* O mecanismo fica na sala do fundo, que só o portão do mirante alcança. Com a parede do meio aberta, a boca da gruta também serve. */
  const back = (open) => check((b) => {
    for (const id of ['portao-mirante', 'fundo-gruta']) doorOf(b, id).requiresAbility = 'corte';
    const rows = mapOf(b, 'gruta-prova').grids.collision;
    if (open) for (const cy of [4, 5]) rows[cy] = rows[cy].slice(0, 5) + '.' + rows[cy].slice(6);
  });
  assert.deepEqual([false, true].map((open) => only(back(open), 'route-needs-ability').length), [1, 0]);
  assert.ok(!back(true).routes.some((q) => q.targetId === 'mecanismo'));
  /* Uma porta com cada habilidade: a da frente da sala e a parede do meio trocada por água funda. */
  const both = check((b) => {
    for (const id of ['portao-mirante', 'fundo-gruta']) doorOf(b, id).requiresAbility = 'corte';
    const water = (rows, ch) => { for (let y = 3; y < 8; y++) for (let x = 24; x < 27; x++) put(rows, x, y, ch); };
    water(mapOf(b).grids.material, 'f');
  });
  assert.deepEqual(both.routes.find((q) => q.targetId === 'mecanismo').abilities, ['mergulho', 'corte']);
  /* Declarar mais do que precisa não muda o registro. */
  const b = fresh();
  gate(b);
  Object.assign(entityOf(b, 'mecanismo'), {expectsAbilities: ['corte', 'mergulho']});
  const r = validateWorld(b);
  assert.deepEqual(r.routes.find((q) => q.targetId === 'mecanismo').abilities, ['corte'], 'só o que o caminho pede, mesmo declarando mais');
  assert.deepEqual(codesOf(r), []);
});

test('no mundo de prova o registro traz só os alvos com caminho especial', () => {
  assert.deepEqual(check().routes, [{mapId: 'vale-prova', targetId: 'concha-funda', abilities: ['mergulho'], declared: true}, {mapId: 'vale-prova', targetId: 'bau-cercado', abilities: ['corte'], declared: true}]);
  assert.deepEqual(codesOf(check((b) => { mapOf(b).expectsAbilities = ['voo']; })), ['unknown-ability']);
});

/* ---- 5. a tabela da história ---- */

test('com a história, a porta diz de qual missão é a etapa; sem ela, nome repetido reprova', () => {
  assert.deepEqual(validateWorld(told()).findings, []);
  const flat = validateWorld((() => { const b = fresh(); b.world.quests = story().quests.map(({setsFlags, requires, ...q}) => q); return b; })());
  assert.deepEqual([codesOf(flat), flat.ok], [['ambiguous-step'], false]);
});

test('nome sem entrada na tabela fecha a porta, mesmo que uma etapa tenha esse nome', () => {
  const r = validateWorld(told((b) => { doorOf(b, 'portao-mirante').requiresSteps = ['ouvir-guia']; }));
  assert.deepEqual([codesOf(r), r.ok], [['gate-undefined', 'quest-stuck'], false]);
  for (const name of ['constructor', 'to-string']) assert.deepEqual(codesOf(validateWorld(told((b) => { doorOf(b, 'portao-mirante').requiresSteps = [name]; }))), ['gate-undefined', 'quest-stuck'], name);
});

test('portão que depende da história: flag, missão, estado e o que vem depois dele', () => {
  /* A gruta inteira fica atrás do requisito. A primeira missão precisa entrar nela. */
  const shut = (when) => codesOf(validateWorld(told((b) => { b.story.requirements = {'achar-concha': when}; for (const id of ['boca-gruta', 'portao-mirante', 'saida-gruta', 'fundo-gruta']) doorOf(b, id).requiresSteps = ['achar-concha']; mapOf(b, 'gruta-prova').safePoints = []; })));
  const first = {questId: 'concha-perdida'};
  assert.deepEqual(shut([{...first, stepId: 'achar-concha'}]), ['no-safe-point']);
  assert.deepEqual(shut([{...first, status: ['accepted', 'active']}]), ['no-safe-point']);
  assert.deepEqual(shut([{flagId: 'concha-devolvida', not: true}]), ['no-safe-point']);
  for (const late of [[{flagId: 'concha-devolvida'}], [first], [{...first, status: ['completed']}], [{...first, stepId: 'ligar-mecanismo'}], [{questId: 'segunda-concha', stepId: 'achar-concha'}], [{...first, stepId: 'achar-concha'}, first]]) {
    assert.deepEqual(shut(late), ['no-safe-point', 'quest-stuck'], JSON.stringify(late));
  }
});

test('o progresso no papel segue a ordem da história', () => {
  const s = story();
  const p = createProgress({story: s, quests: s.quests});
  const [one, two] = s.quests;
  const is = (need) => { s.requirements.porta = [need]; return p.opens('porta'); };
  assert.deepEqual([p.unlocked(one), p.unlocked(two), p.opens('achar-concha'), p.opens('nada')], [true, false, false, false]);
  p.mark(two.id, 'achar-concha');
  assert.equal(p.opens('achar-concha'), false, 'a etapa de mesmo nome na outra missão não abre');
  p.mark(one.id, '#accept');
  assert.deepEqual(['accepted', 'rewardPending', 'completed'].map((q) => is({questId: one.id, status: [q]})), [true, false, false]);
  for (const q of one.steps) p.mark(one.id, q.id);
  assert.deepEqual([p.opens('achar-concha'), is({questId: one.id, status: ['rewardPending']}), is({flagId: 'concha-devolvida'})], [true, true, false]);
  p.mark(one.id, '#claim');
  assert.deepEqual([is({flagId: 'concha-devolvida'}), p.unlocked(two), is({questId: two.id, status: ['available']})], [true, true, true]);
});

test('o mapa não repete a história: a saída leva só o nome, e o host recebe as missões dela', () => {
  const b = told();
  assert.deepEqual(exportMotion(b).maps[0].doors[1].requiresSteps, ['achar-concha']);
  assert.deepEqual(exportHost(b).quests.map((q) => q.id), ['concha-perdida', 'segunda-concha']);
  assert.ok(!JSON.stringify([exportMotion(b), exportHost(b).maps]).includes('concha-devolvida'));
  const r = validateWorld({...b, maps: b.maps.map((m, i) => (i ? m : {...m, requirements: {}}))});
  assert.ok(codesOf(r).includes('unknown-field'));
});

test('a tabela e a campanha de teste da STORY-C entram como estão, e as recusas são as mesmas', opt, () => {
  const read = storyFrom(study.s.catalog, study.s.requirements);
  assert.equal(read.quests.length, study.s.catalog.quests.length);
  assert.deepEqual(read.quests.find((q) => q.id === 'main-festa').requires, {quests: [], flags: ['ponte-aberta', 'sino-tocou']}, 'o capítulo abre a missão');
  const c = storyCheck(study.s);
  assert.ok(c.ok, c.detail);
  /* E a conferência acusa quando as duas discordam. */
  assert.equal(storyCheck({...study.s, createScript: () => ({errors: []})}).ok, false);
});

test('arquivo de história: pela linha de comando e citado pelo mundo', async () => {
  const run = async (...argv) => { const lines = []; const code = await main(argv, (t) => lines.push(t)); return {code, text: lines.join('\n')}; };
  assert.deepEqual(await run('validar', WORLD, '--historia', STORY.pathname), {code: 0, text: 'Pode entrar: 0 erro(s), 0 alerta(s).'});
  const dir = mkdtempSync(join(tmpdir(), 'pokeranch-map-tools-'));
  try {
    const save = (name, v) => { const f = join(dir, name); writeFileSync(f, JSON.stringify(v)); return f; };
    const b = told();
    b.maps.forEach((m) => save(m.id + '.json', m));
    save('arte-sintetica.json', b.art);
    save('historia.json', b.story);
    const file = save('mundo.json', {...b.world, story: 'historia.json'});
    assert.equal(validateWorld(loadWorld(file)).ok, true);
    b.story.requirements = {};
    const bad = await run('validar', WORLD, '--historia', save('historia.json', b.story));
    assert.equal(bad.code, 1);
    assert.match(bad.text, /ERRO gate-undefined \[fisica\] vale-prova\/portao-mirante/);
    /* As missões de fora continuam trocando só as missões. */
    const swap = await run('validar', file, '--missoes', save('missoes.json', [story().quests[1]]));
    assert.match(swap.text, /gate-undefined/);
    save('mundo.json', {...b.world, story: '../historia.json'});
    assert.throws(() => loadWorld(file), /fora da pasta/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
  for (const junk of [null, 7, {}, {quests: []}, {requirements: {}}]) assert.throws(() => storyFrom(junk), LoadError);
});

test('história com lixo é recusada sem quebrar', () => {
  const paths = [];
  const walk = (v, path) => { if (path.length) paths.push(path); if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...path, k]); };
  walk(story(), []);
  let count = 0;
  for (const path of paths) for (const junk of [null, -1, '', 'x', [], {}]) {
    const b = told();
    path.slice(0, -1).reduce((o, k) => o[k], b.story)[path.at(-1)] = junk;
    try { validateWorld(b); } catch (e) { assert.fail(path.join('.') + ' = ' + JSON.stringify(junk) + ': ' + e.stack); }
    count++;
  }
  assert.ok(count > 300, String(count));
  for (const junk of [7, 'x', [], {}]) assert.equal(validateWorld({...told(), story: junk}).ok, false);
});

test('cada referência da história é conferida sozinha', () => {
  const refs = (change) => only(validateWorld(told(change)), 'requirement-ref').map((f) => f.message.split(': ').pop());
  assert.deepEqual(refs((b) => { b.story.quests[1].requires = {quests: ['concha-perdida']}; }), []);
  assert.deepEqual(refs((b) => { b.story.quests[1].requires = {quests: ['festa']}; }), ['missão festa']);
  assert.deepEqual(refs((b) => { b.story.quests[1].requires = {flags: ['lua-cheia']}; }), ['flag lua-cheia']);
  assert.deepEqual(refs((b) => { b.story.quests[1].setsFlags = ['lua-cheia']; }), ['flag lua-cheia']);
  assert.deepEqual(refs((b) => { b.story.flags.push('lua-cheia'); }), ['nenhuma missão liga lua-cheia']);
  assert.deepEqual(refs((b) => { b.story.requirements.outra = [{}]; }), ['forma vazia']);
  assert.deepEqual(refs((b) => { b.story.requirements.outra = [{questId: 'segunda-concha', stepId: 'ouvir-guia'}]; }), ['etapa segunda-concha/ouvir-guia']);
});

test('sobras: chegada em outro andar, pessoa e alvo com o mesmo ID, vários estados, missões sem história', () => {
  const r = check((b) => { doorOf(b, 'portao-mirante').arrival = {x: 450, y: 72}; });
  assert.match(only(r, 'door-level')[0].message, /chegada no andar 0/);
  const same = codesOf(check((b) => { mapOf(b, 'gruta-prova').entities.push({...structuredClone(entityOf(b, 'concha-margem')), id: 'guia', x: 40, y: 48}); }));
  assert.ok(same.includes('id-in-two-maps') && !same.includes('duplicate-id'));
  const s = story();
  const p = createProgress({story: {...s, requirements: {porta: [{questId: 'concha-perdida', status: ['completed', 'accepted']}]}}, quests: s.quests});
  p.mark('concha-perdida', '#accept');
  assert.equal(p.opens('porta'), true);
  /* Sem história, com duas missões: a porta olha só a que tem a etapa. */
  const two = check((b) => { const q = structuredClone(b.world.quests[0]); q.id = 'recado'; q.steps = [{id: 'dar-recado', type: 'dialogue', mapId: 'vale-prova', targets: ['guia'], requires: []}]; b.world.quests.push(q); });
  assert.deepEqual(two.findings, []);
});
