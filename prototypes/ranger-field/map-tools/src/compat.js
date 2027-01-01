/* O mesmo mapa nas FIELD-A, B e C de verdade. Recebe os módulos prontos (study.js) e não muda nenhum.
   crossCheck   o validador e os módulos concordam?
   bodyCheck    o mesmo corpo redondo chega aos mesmos lugares na FIELD-G, com a FIELD-B e a FIELD-D?
   differences  onde os três discordam entre si, com o que foi visto rodando
   escapes      quais estragos os três aceitariam hoje */
import {buildModel} from './model.js';
import {exportBridge, exportHost, exportMotion, exportRender, measureAtlas} from './export.js';
import {createReach} from './reach.js';
import {storyFrom} from './load.js';
import {checkFormat} from './check-map.js';
import {checkReferences} from './story.js';
import {validateWorld} from './validate.js';

const CELL = 16;
const no = () => false;
const yes = () => true;
const checkStory = (story) => { const found = checkFormat('story', story); if (!found.length) checkReferences({story, quests: story.quests}, (...f) => found.push(f)); return found; };
const attempt = (fn) => { try { fn(); return null; } catch (e) { return e.code ? e.code + ': ' + (e.detail ?? e.message) : String(e.message); } };

function openField(b, motion, start, abilities, gate = no) {
  const field = b.createField({maps: motion.maps, start, player: motion.player, companion: motion.companion, abilities, terrain: motion.terrain, canPassQuestGate: gate});
  const refused = motion.blockers.filter((q) => !field.setBlocker(q.id, q.rect, q.mapId).ok);
  return {field, refused};
}
const placeWorld = (field, hostMap, actor) => ({
  state: () => ({mapId: hostMap.id, actor, actors: hostMap.actors}), map: () => hostMap,
  clearInteractionPath: field.clearInteractionPath
});

/* Célula por célula: o que o validador acha que se alcança a pé é o que a FIELD-B acha um caminho até lá? */
export function sameGround(bundle, b) {
  const {world, maps} = bundle;
  const motion = exportMotion(bundle);
  const wrong = [];
  let count = 0;
  for (const map of maps.filter((m) => m.safePoints.length)) for (const abilities of [[], world.abilities]) {
    const start = map.safePoints[0];
    const model = buildModel(map);
    const reach = createReach(model, world);
    const bits = reach.bitsOf(abilities);
    const seen = reach.blank();
    reach.flood(seen, start, bits);
    const {field} = openField(b, motion, {mapId: map.id, x: start.x, y: start.y}, abilities);
    for (let cy = 0; cy < model.rows; cy++) for (let cx = 0; cx < model.cols; cx++) {
      const p = {x: cx * CELL + 8, y: cy * CELL + 8};
      /* Destino em cima de um gatilho vira "ir até a porta" na FIELD-B, que é outra pergunta. */
      if (map.doors.some((d) => p.x >= d.trigger.x && p.x <= d.trigger.x + d.trigger.w && p.y >= d.trigger.y && p.y <= d.trigger.y + d.trigger.h)) continue;
      count++;
      const mine = reach.fits(p, bits) && reach.reached(seen, p, bits);
      const r = field.moveTo(p);
      if (mine !== (r.ok && r.complete)) wrong.push(map.id + ' ' + cx + ',' + cy + ' com [' + abilities + ']: validador ' + mine + ', FIELD-B ' + !mine);
    }
  }
  return {wrong, count};
}

/* A ponte da FIELD-G com estes mapas, mais o que ela precisa saber de cada mapa. */
export function openBridge(bundle, {d, g}) {
  const motion = exportMotion(bundle, {guard: false});
  const bridge = g.createBridge({motion: g.motion, geometry: d, maps: motion.maps, refine: exportBridge(bundle).refine});
  return {bridge, stateOf: (mapId, abilities = []) => ({abilities, blockers: motion.blockers.filter((q) => q.mapId === mapId).map((q) => q.rect)})};
}

/* Anda com a ponte por cada trecho da malha do validador, a partir do ponto seguro. Devolve onde um chega e o outro não. */
export function sameWalk(bundle, {bridge, stateOf}, map, body, abilities) {
  const reach = createReach(buildModel(map), bundle.world, body);
  const home = map.safePoints[0];
  const bits = reach.bitsOf(abilities);
  const seen = reach.blank();
  if (!reach.fits(home, bits)) return {wrong: [], count: 0};
  reach.flood(seen, home, bits);
  let nx = 1;
  while (nx < seen.length && reach.at(nx).y === reach.at(0).y) nx++;
  const start = seen.findIndex((_, n) => { const p = reach.at(n); return p.x === home.x && p.y === home.y; });
  const walked = new Uint8Array(seen.length);
  walked[start] = 1;
  const stack = [start];
  const state = stateOf(map.id, abilities);
  while (stack.length) {
    const n = stack.pop();
    const from = reach.at(n);
    for (const m of [n % nx ? n - 1 : -1, (n + 1) % nx ? n + 1 : -1, n - nx, n + nx]) {
      if (m < 0 || m >= seen.length || walked[m]) continue;
      const to = reach.at(m);
      const r = bridge.move({mapId: map.id, profile: body, from, intent: {dx: Math.sign(to.x - from.x), dy: Math.sign(to.y - from.y)}, distance: Math.abs(to.x - from.x) + Math.abs(to.y - from.y), state});
      if (r.ok && r.status === 'free') { walked[m] = 1; stack.push(m); }
    }
  }
  const wrong = [];
  seen.forEach((v, n) => { if (v !== walked[n]) { const p = reach.at(n); wrong.push(map.id + ' ' + p.x + ',' + p.y + ': validador ' + !!v + ', FIELD-G ' + !v); } });
  return {wrong, count: seen.length};
}

/* O que a ponte diz de cada porta e ponto seguro, e o que o validador diz. Quem está a exatos um raio da parede cabe parado na
   ponte e não cabe aqui: esse caso volta em `tight`, e não em `wrong`. */
export function sameDoors(bundle, {bridge}, body) {
  const theirs = new Map(bridge.validate(body).map((f) => [f.mapId + '/' + f.id, f.code]));
  const wrong = [];
  let [count, tight] = [0, 0];
  for (const map of bundle.maps) {
    const reach = createReach(buildModel(map), bundle.world, body);
    const look = (id, mine) => {
      count++;
      const other = theirs.get(map.id + '/' + id) ?? null;
      if (mine === other) return;
      if (mine?.endsWith('does-not-fit') && other !== mine) tight++;
      else wrong.push(map.id + '/' + id + ': validador ' + mine + ', FIELD-G ' + other);
    };
    for (const d of map.doors) look(d.id, !reach.fits(d.arrival, 0) ? 'arrival-does-not-fit' : reach.pushes(d, 0) ? null : 'door-out-of-reach');
    for (const p of map.safePoints) look(p.x + ',' + p.y, reach.fits(p, 0) ? null : 'safe-point-does-not-fit');
  }
  return {wrong, count, tight};
}

export function bodyCheck(bundles, study) {
  const wrong = [];
  let [points, doors] = [0, 0];
  for (const bundle of bundles) {
    const open = openBridge(bundle, study);
    for (const body of bundle.world.bodies) {
      const r = sameDoors(bundle, open, body);
      wrong.push(...r.wrong);
      doors += r.count;
      for (const map of bundle.maps) for (const abilities of [[], bundle.world.abilities]) {
        const w = sameWalk(bundle, open, map, body, abilities);
        wrong.push(...w.wrong);
        points += w.count;
      }
    }
  }
  return {id: 'corpos', title: 'Validador e FIELD-G (com a FIELD-B e a FIELD-D) chegam aos mesmos lugares com o corpo redondo', ok: !wrong.length,
    detail: wrong.length ? wrong.slice(0, 5).join('; ') : points + ' pontos e ' + doors + ' portas e pontos seguros, com raios de ' + [...new Set(bundles.flatMap((b) => b.world.bodies.map((q) => q.radius)))].join(', ') + ' px'};
}

export function crossCheck(bundle, {a, b, c}) {
  const {world, art, maps} = bundle;
  const out = [];
  const add = (id, title, wrong, done) => out.push({id, title, ok: wrong.length === 0, detail: wrong.length ? wrong.slice(0, 5).join('; ') : done});
  const render = exportRender(bundle);
  const motion = exportMotion(bundle);
  const host = exportHost(bundle);
  const atlas = measureAtlas(art);
  const models = new Map(maps.map((m) => [m.id, buildModel(m)]));
  const reaches = new Map([...models].map(([id, m]) => [id, createReach(m, world)]));
  const safe = (map) => map.safePoints[0];

  add('a-aceita', 'A FIELD-A aceita os mapas', render.maps.map((m) => attempt(() => a.checkMap(m, atlas))).filter(Boolean), render.maps.length + ' mapas, com um atlas só de medidas');
  const refusal = attempt(() => openField(b, motion, motion.start, world.abilities));
  const refused = refusal ? [refusal] : openField(b, motion, motion.start, []).refused.map((q) => q.id + ': corpo recusado');
  add('b-aceita', 'A FIELD-B aceita os mapas e os corpos dos NPCs', refused, motion.maps.length + ' mapas, ' + motion.blockers.length + ' corpo(s)');
  if (out.some((r) => !r.ok)) return out;

  {
    const {wrong, count} = sameGround(bundle, b);
    add('mesmo-chao', 'Validador e FIELD-B alcançam as mesmas células', wrong, count + ' perguntas, sem e com todas as habilidades');
  }

  /* Cada porta: empurrar a partir da chegada leva ao outro lado, e o portão de missão fica fechado sem resposta. */
  {
    const wrong = [];
    let count = 0;
    for (const map of maps) for (const d of map.doors) for (const gate of d.requiresSteps ? [yes, no] : [no]) {
      const {field} = openField(b, motion, {mapId: map.id, ...d.arrival}, world.abilities, gate);
      const [dx, dy] = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]}[d.enter];
      let went = null;
      for (let i = 0; i < 180 && !went; i++) went = field.tick(1 / 60, {dx, dy}).events.find((e) => e.type === 'map-changed') ?? null;
      count++;
      const open = !d.requiresSteps || gate === yes;
      if (open ? went?.to !== d.to.mapId || went.arrivalDoorId !== d.to.doorId : went) wrong.push(map.id + '/' + d.id + ': ' + (went ? 'abriu para ' + went.to : 'não abriu'));
    }
    add('portas', 'Portas da FIELD-B levam aonde o mapa diz', wrong, count + ' travessias e recusas');
  }

  /* Alvos: em volta de cada um, ponto por ponto, a resposta de C com a linha de B é a mesma do validador? */
  {
    const wrong = [];
    let count = 0;
    for (const map of maps.filter(safe)) for (const abilities of [[], world.abilities]) {
      const {field} = openField(b, motion, {mapId: map.id, x: safe(map).x, y: safe(map).y}, abilities);
      const hostMap = host.maps.find((m) => m.id === map.id);
      const reach = reaches.get(map.id);
      const model = models.get(map.id);
      const bits = reach.bitsOf(abilities);
      for (const e of map.entities.filter((q) => q.interactions)) for (let y = e.y - 40; y <= e.y + 40; y += 3) for (let x = e.x - 40; x <= e.x + 40; x += 3) {
        const p = {x, y};
        if (!model.within(p) || !reach.fits(p, reach.all)) continue;
        count++;
        const world2 = placeWorld(field, hostMap, {id: world.player.id, x, y, level: model.levelAt(p)});
        const r = c.locateTarget({world: world2, actorId: world.player.id, targetId: e.id, abilities, reach: world.interactionReach});
        /* 'across' = linha livre por cima de água funda. C e B deixam passar; é o furo que o Dot fechou no adaptador dele. */
        const mine = reach.touch(p, e, bits) !== 'no';
        if (mine !== (r.ok || r.reason === 'ability-missing')) wrong.push(map.id + '/' + e.id + ' do pé em ' + x + ',' + y + ': validador ' + mine + ', C ' + (r.ok || r.reason));
        else if (mine && !r.ok && abilities.includes(e.requiresAbility)) wrong.push(map.id + '/' + e.id + ': habilidade recusada');
      }
    }
    add('alvos', 'Validador, FIELD-B e FIELD-C concordam sobre quem se alcança', wrong, count + ' posições em volta dos alvos');
  }

  add('portoes', 'A FIELD-C lê os mesmos requisitos de porta', maps.flatMap((map) => {
    const hostMap = host.maps.find((m) => m.id === map.id);
    return map.doors.filter((d) => !c.sameSteps(d.requiresSteps ?? [], c.stepsOf(hostMap, d.id) ?? ['?'])).map((d) => map.id + '/' + d.id);
  }), maps.reduce((n, m) => n + m.doors.length, 0) + ' portas');

  /* Desenho: a FIELD-A põe na ordem certa quem está em cima do tampo e quem está na frente do paredão. */
  {
    const wrong = [];
    let count = 0;
    for (const map of maps) {
      const art1 = render.maps.find((m) => m.id === map.id);
      const model = models.get(map.id);
      const view = {x: 0, y: 0, w: map.width, h: map.height};
      for (let cy = 0; cy < model.rows; cy++) for (let cx = 0; cx < model.cols; cx++) {
        if (model.solid(cx, cy)) continue;
        const p = {x: cx * CELL + 8, y: cy * CELL + 12};
        const level = model.levelAt(p);
        const faced = cy > 0 && map.planeGroups.some((g) => g.planes.some((q) => q.role === 'face' && q.rows[cy - 1][cx] !== '.'));
        if (!level && !faced) continue;
        if (model.stairOf(cx, cy)) continue;
        count++;
        const state = {mapId: map.id, actor: {id: 't', sprite: firstActor(art), ...p, level, zOffset: level * map.levelHeight, direction: 0, animation: 'idle'}, actors: []};
        const list = a.buildDrawList({map: art1, atlas, state, view});
        const me = list.find((q) => q.id === 't');
        if (me.z !== 0) wrong.push(map.id + ' ' + cx + ',' + cy + ': altura somada duas vezes');
        /* Só importa o que tem tinta onde o corpo está. */
        const inked = (q) => map.planeGroups.some((g) => g.planes.some((r) => r.id === q.layer.id && r.rows.some((line, y) => [...line].some((ch, x) => ch !== '.'
          && (x + 1) * CELL > me.body.dx && x * CELL < me.body.dx + me.body.w && (y + 1) * CELL > me.body.dy && y * CELL < p.y))));
        const over = list.slice(list.indexOf(me) + 1).find((q) => (q.kind === 'face' || (q.kind === 'surface' && q.rows[0] < p.y)) && inked(q));
        if (over) wrong.push(map.id + ' ' + cx + ',' + cy + ': ' + over.id + ' cobre quem está ' + (level ? 'em cima' : 'na frente'));
      }
    }
    add('ordem', 'A FIELD-A desenha por cima quem está no tampo ou na frente do paredão', wrong, count + ' células');
  }

  /* Um passeio só, com a física de B, o desenho de A e as pessoas de C. */
  {
    const wrong = [];
    const {field} = openField(b, motion, motion.start, world.abilities, yes);
    let frames = 0;
    const sprites = {...render.sprites, [world.player.id]: firstActor(art), ...(world.player.companionId ? {[world.player.companionId]: firstActor(art)} : {})};
    const stops = maps.flatMap((m) => m.doors.map((d) => ({mapId: m.id, doorId: d.id})));
    const visited = new Set();
    for (const stop of stops) {
      if (field.snapshotView().mapId !== stop.mapId) continue;
      if (!field.moveTo({doorId: stop.doorId}).ok) { wrong.push('sem rota para ' + stop.doorId); continue; }
      for (let i = 0; i < 60 * 30 && field.status().route; i++) {
        field.tick(1 / 60, {});
        const view = field.snapshotView();
        const people = host.maps.find((m) => m.id === view.mapId).actors;
        const err = attempt(() => a.buildDrawList({map: render.maps.find((m) => m.id === view.mapId), atlas, state: {...view, actors: [...view.actors, ...people]}, view: {x: 0, y: 0, w: view.width, h: view.height}, sprites}));
        if (err) { wrong.push(err); break; }
        frames++;
        visited.add(view.mapId);
      }
      visited.add(field.snapshotView().mapId);
      /* Volta pela mesma porta, para testar as outras deste mapa. */
      const back = maps.find((m) => m.id === field.snapshotView().mapId).doors.find((d) => d.to.mapId === stop.mapId && d.to.doorId === stop.doorId);
      if (back && field.snapshotView().mapId !== stop.mapId) { field.moveTo({doorId: back.id}); for (let i = 0; i < 60 * 30 && field.status().route; i++) field.tick(1 / 60, {}); }
    }
    /* Quem tem interação precisa existir nos dois lados: na fila de A e na lista de C. */
    for (const map of maps) {
      const hostMap = host.maps.find((m) => m.id === map.id);
      const state = {mapId: map.id, actor: {id: world.player.id, sprite: firstActor(art), ...safe(map), zOffset: 0, direction: 0, animation: 'idle'}, actors: hostMap.actors, objects: hostMap.objectStates};
      let list = [];
      const err = attempt(() => { list = a.buildDrawList({map: render.maps.find((m) => m.id === map.id), atlas, state, view: {x: 0, y: 0, w: map.width, h: map.height}, sprites}); });
      if (err) wrong.push(map.id + ': ' + err);
      else for (const e of map.entities.filter((q) => q.interactions)) {
        if (!list.some((q) => q.id === e.id || String(q.id).startsWith(e.id + ':'))) wrong.push(map.id + '/' + e.id + ': fora da fila da FIELD-A');
        if (![...hostMap.objects, ...hostMap.actors].some((q) => q.id === e.id)) wrong.push(map.id + '/' + e.id + ': fora da FIELD-C');
      }
    }
    add('passeio', 'B anda, A monta a fila e C põe as pessoas, tudo do mesmo mapa', wrong, frames + ' quadros, ' + visited.size + ' mapas');
  }
  return out;
}
const firstActor = (art) => Object.keys(art.sprites).find((n) => art.sprites[n].type === 'actor');

/* Onde A, B e C discordam entre si. seen: true = visto rodando agora; null = lido no código, sem teste. */
export function differences(bundle, {a, b, c}, channel) {
  const motion = exportMotion(bundle);
  const render = exportRender(bundle);
  const host = exportHost(bundle);
  const atlas = measureAtlas(bundle.art);
  const {world} = bundle;
  const vale = bundle.maps[0];
  const mock = c.createMockWorld({actorId: 'x'}).map();
  const size = (m) => m.width + ' × ' + m.height;
  const {field} = openField(b, motion, motion.start, []);
  const rows = [];
  const row = (topic, A, B, C, seen, answer) => rows.push({topic, a: A, b: B, c: C, seen, answer});

  row('Mapa de prova', size(a.fixture), size(b.fixture), size(mock) + ', outro mapa', new Set([size(a.fixture), size(b.fixture)]).size > 1,
    'Um mapa só (' + bundle.maps.map((m) => m.id + ' ' + size(m)).join(', ') + ') sai para os três');
  row('Andares e escadas', '`levels` e `ramps` em px', '`rows` e `stairs` em células', 'matrizes `level` e `stairs`', !!a.fixture.elevation.ramps && !!b.fixture.elevation.stairs && Array.isArray(mock.elevation.stairs),
    '`grids.level` e `stairs` em células; cada saída converte');
  row('Altura de um andar', a.fixture.elevation.levels[1] + ' px pintados', b.fixture.elevation.levelHeight + ' px de `zOffset`', 'não usa', a.fixture.elevation.levels[1] !== b.fixture.elevation.levelHeight,
    'São coisas diferentes: `rise` (desenho) e `levelHeight` (física). A recebe `zPerLevel` e desconta');
  const sideways = structuredClone(render.maps[0]);
  Object.assign(sideways.elevation.ramps[0] ?? {}, {axis: 'x'});
  row('Lado da escada', 'só sobe para o norte', 'N, S, E ou W', 'não usa', a.fixture.elevation.ramps.length > 0 && /bad-ramp/.test(attempt(() => a.checkMap(sideways, atlas)) ?? '') && !attempt(() => b.compileMap(eastStair())),
    'O formato aceita as quatro; a saída para A acusa `stair-side`');
  row('Linha de apoio do platô', '`frontY` e `anchorY` são profundidade (já somam a altura do chão embaixo)', 'não usa', 'não usa', null,
    'No mapa vale a linha do chão em px; a saída para A soma a altura. Só muda com dois platôs empilhados');
  row('Planos e marcador de atores', 'uma fila única, por profundidade', '`layers` é ignorado', 'não usa', null,
    '`planeGroups` com um marcador por grupo e a faixa de cada plano em `band`, na ordem que a F05 leu em Guardian; com dois grupos de atores a saída para A acusa `one-queue`');
  row('Andar da porta', 'não usa', 'não recebe: abre para qualquer pé dentro do gatilho', 'não usa', acrossLevels(bundle, b),
    '`level` na porta; o gatilho inteiro precisa ser desse andar (`door-level`), e a saída para B recusa o mapa que não for');
  const near = {x: vale.width - 10, y: 8, level: 0};
  row('Beirada do mapa', 'até width, sem incluir', 'aceita alvo em x = width', 'repassa a B', field.clearInteractionPath({mapId: vale.id, from: near, to: {...near, x: vale.width}, targetId: 'x'}) === true,
    'O validador recusa posição em width ou height (`out-of-bounds`)');
  const bush = vale.entities.find((e) => e.solid?.opensWith);
  const behind = vale.entities.find((e) => e.expectsAbilities?.includes(bush?.solid.opensWith));
  const go = (abilities) => { const f = openField(b, motion, motion.start, abilities).field; const r = f.moveTo({x: behind.x, y: behind.y + 8}); return r.ok && r.complete; };
  row('`requiresAbility` num objeto', 'não usa', 'o corpo some para quem tem a habilidade', 'só interage quem tem a habilidade', !!behind && !go([]) && go([bush.solid.opensWith]),
    'Dois campos: `solid.opensWith` vai para B e `requiresAbility` vai para C');
  row('Água funda no meio', 'não usa', 'não barra a linha de interação', 'pega o alvo na outra margem se ele não pedir habilidade', acrossWater(channel, {b, c}),
    'O validador acusa `reach-across-gate`; em jogo, o adaptador de interação do Dot cobre');
  row('Grama alta', 'folhas pintadas em faixas, por linha', 'só muda a velocidade', 'não usa', null,
    '`terrain` separa `speed` (vai para B), `cover` e `stepEffect`. Com `foot-effect`, como a F05 descreve em Almia, a saída para A acusa `no-foot-effect`');
  row('Sombra', 'no chão, do pé e dos objetos', 'não usa', 'não usa', null,
    'Três campos: `shade` no objeto e no ator, `shades` no chão e `actorShade` para escurecer quem passa. Nenhum entra na física');
  row('Portas', '`x, y, objectId`', '`trigger, enter, arrival, to.mapId, to.doorId`', '`x, y, toMapId, toEntry`', !!a.fixture.doors[0].objectId && !!b.fixture.doors[0].trigger && !!mock.doors[0].toMapId,
    'O formato usa os nomes de B e liga a porta ao objeto por `entityId`');
  row('Tamanho do corpo', 'só visual', 'base retangular, com menos de 8 px por lado; o círculo entra pela FIELD-G', 'não usa', null,
    '`bodies` no mundo dá a medida e `bodies` no mapa diz quem precisa passar; a saída para a FIELD-G leva os perfis e os recortes');
  row('Nome em `requiresSteps`', 'não usa', 'qualquer nome simples; só repassa a pergunta', 'etapa da única missão que ela conhece. O host da STORY-C usa a tabela `requirements`, que dá o sentido de cada nome', null,
    'Com a história, o nome é uma entrada de `requirements`, e nome sem entrada é erro (`gate-undefined`). Sem ela, é o ID de uma etapa: erro se nenhuma missão tem ou se duas têm');
  row('Onde ficam os alvos', 'só objetos desenhados', 'não sabe', 'precisa de `objects` e `actors`', !('objects' in field.snapshotView()) && host.maps.some((m) => m.objects.length),
    '`entities` é a única lista; cada saída leva a parte dela');
  row('Tipo de ação do alvo', 'não usa', 'não usa', 'um por ID, o da primeira etapa, sem olhar o mapa', null,
    '`interactions` no alvo; avisos `id-in-two-maps` e `one-button`');
  const lost = structuredClone(motion);
  lost.maps[0].doors[0].to.mapId = 'nao-existe';
  let crash = null;
  try { openField(b, lost, lost.start, []); } catch (e) { crash = e; }
  row('Porta para mapa que não existe', 'não usa', 'se algum mapa tem `safePoints`, cai com TypeError em vez do `bad-world` com o nome da porta', 'não confere', crash instanceof TypeError,
    'O validador diz qual porta é (`door-target-missing`) antes de chegar lá');
  const camera = field.snapshotView();
  row('Câmera', 'canto da vista', 'ponto do pé', 'repassa', camera.camera.x === camera.actor.x && camera.camera.y === camera.actor.y, 'Não é dado de mapa: o adaptador passa o pé para `followCamera`');
  row('Água no desenho', 'máscara de 4 px', 'material da célula', 'não usa', !!a.fixture.materials.water && !b.fixture.materials.water, '`waterMask` opcional; no miolo da célula ela tem que concordar com o material');
  row('IDs', 'camadas, objetos e sombras num espaço; rampas em outro', 'escadas, objetos e portas', 'atores e objetos', null, 'Um espaço só por mapa, com o ID do treinador e do companheiro reservados');
  return rows;
}

/* A porta do mirante com o gatilho esticado para fora do platô: quem está embaixo entra na FIELD-B? */
export function acrossLevels(bundle, b, from = {x: 450, y: 80}) {
  const wide = structuredClone(bundle);
  const door = wide.maps[0].doors.find((d) => d.level === 1);
  Object.assign(door.trigger, {x: 320, w: 144});
  const motion = exportMotion(wide, {guard: false});
  const {field} = openField(b, motion, {mapId: wide.maps[0].id, ...from}, [], yes);
  for (let i = 0; i < 60; i++) if (field.tick(1 / 60, {dx: 0, dy: -1}).events.some((e) => e.type === 'map-changed')) return true;
  return false;
}

/* As condições da história: o validador e a STORY-C recusam as mesmas tabelas? */
export function storyCheck(s) {
  const wrong = [];
  const base = storyFrom(s.catalog, s.requirements);
  const quest = base.quests[0];
  const [step, flag] = [quest.steps[0].id, base.flags[0]];
  const conditions = [...Object.values(s.requirements).flat(), {flagId: flag}, {flagId: 'nada'}, {flagId: flag, not: true}, {flagId: flag, not: false}, {questId: quest.id}, {questId: 'nada'},
    {questId: quest.id, stepId: step}, {questId: quest.id, stepId: 'nada'}, {questId: base.quests[2].id, stepId: step}, {stepId: step}, {}, {not: true}, {flagId: flag, questId: quest.id},
    {questId: quest.id, status: ['active']}, {questId: quest.id, status: []}, {questId: quest.id, status: ['dormindo']}, {questId: quest.id, status: 'active'}, {questId: quest.id, stepId: step, status: ['active']},
    {questId: quest.id, extra: 1}, null, 'x'];
  const tables = [s.requirements, ...conditions.map((need) => ({porta: [need]})), {porta: []}, {porta: null}, {porta: [conditions[0], {flagId: 'nada'}]}];
  for (const requirements of tables) {
    const theirs = s.createScript(s.catalog, {content: {quests: {}, idle: {}}, requirements}).errors.length === 0;
    const mine = checkStory({...base, requirements}).length === 0;
    if (mine !== theirs) wrong.push(JSON.stringify(requirements) + ': validador ' + mine + ', STORY-C ' + theirs);
  }
  return {id: 'historia', title: 'O validador e a STORY-C aceitam as mesmas tabelas de requisitos', ok: !wrong.length, detail: wrong.length ? wrong.slice(0, 5).join('; ') : tables.length + ' tabelas, com a da campanha de teste dela'};
}

/* Quatro por três células, com uma escada que sobe para o leste. */
const eastStair = () => ({schemaVersion: 1, id: 'escada-leste', width: 64, height: 48, cellSize: 16, collision: {rows: ['....', '....', '....']},
  elevation: {levelHeight: 16, rows: ['0011', '0011', '0011'], stairs: [{id: 'e', up: 'E', from: 0, to: 1, cx: 1, cy: 1, cw: 1, ch: 1}]},
  materials: {rows: ['gggg', 'gggg', 'gggg'], legend: {g: 'ground'}}, doors: [], objects: []});

/* No mundo com o canal estreito, C com a linha de B aceita mesmo o alvo da outra margem? */
function acrossWater(bundle, {b, c}) {
  const {world, maps} = bundle;
  const map = maps[0];
  const model = buildModel(map);
  const reach = createReach(model, world);
  const seen = reach.blank();
  reach.flood(seen, map.safePoints[0], 0);
  const target = map.entities.filter((e) => e.interactions && !e.requiresAbility).find((e) => reach.acrossAt(seen, e, 0) !== undefined && !reach.touches(seen, e, 0));
  if (!target) return false;
  const p = reach.at(reach.acrossAt(seen, target, 0));
  const motion = exportMotion(bundle);
  const {field} = openField(b, motion, motion.start, []);
  const hostMap = exportHost(bundle).maps[0];
  return c.locateTarget({world: placeWorld(field, hostMap, {id: world.player.id, ...p, level: model.levelAt(p)}), actorId: world.player.id, targetId: target.id, abilities: []}).ok;
}

/* Para cada estrago que não é de formato: alguém além do validador reclamaria? */
export function escapes(defects, fresh, {a, b}) {
  const out = [];
  for (const d of defects) {
    const bundle = fresh();
    d.change(bundle);
    const found = validateWorld(bundle).findings;
    /* A linha de frente fica de fora: a saída para A recalcula em vez de copiar, e o erro não chega lá. */
    if (!found.length || found.some((f) => f.kind === 'formato' || f.code === 'front-line-mismatch')) continue;
    /* Sem lugar de começo não há o que entregar à FIELD-B: a pergunta não chega a ser feita. */
    if (found.some((f) => f.code === 'start-missing')) continue;
    const render = exportRender(bundle);
    const motion = exportMotion(bundle, {guard: false});
    const byA = attempt(() => { const atlas = measureAtlas(bundle.art); render.maps.forEach((m) => a.checkMap(m, atlas)); });
    const byB = attempt(() => { const {refused} = openField(b, motion, motion.start, []); if (refused.length) throw new Error('corpo recusado: ' + refused[0].id); });
    out.push({name: d.name, codes: d.codes, a: byA, b: byB});
  }
  return out;
}
