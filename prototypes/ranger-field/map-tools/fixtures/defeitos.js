/* Estragos de propósito: cada um muda uma coisa só no mundo de prova e diz, exatamente, o que o validador tem que responder.
   `codes` é o conjunto completo de códigos esperados: um a mais ou um a menos reprova o teste. */
import {readFileSync} from 'node:fs';

const STORY = JSON.parse(readFileSync(new URL('./mundo-prova/historia-prova.json', import.meta.url), 'utf8'));
const map = (b, id = 'vale-prova') => b.maps.find((m) => m.id === id);
const cave = (b) => map(b, 'gruta-prova');
const entity = (b, id) => b.maps.flatMap((m) => m.entities).find((e) => e.id === id);
const door = (b, id) => b.maps.flatMap((m) => m.doors).find((d) => d.id === id);
const planes = (m) => m.planeGroups[0].planes;
const plane = (b, id) => b.maps.flatMap((m) => m.planeGroups).flatMap((g) => g.planes).find((p) => p.id === id);
const put = (rows, cx, cy, text) => { rows[cy] = rows[cy].slice(0, cx) + text + rows[cy].slice(cx + text.length); };
const fill = (rows, cx, cy, cw, ch, letter) => { for (let y = cy; y < cy + ch; y++) put(rows, cx, y, letter.repeat(cw)); };
const d = (name, codes, change) => ({name, codes: [].concat(codes), change});

export const DEFECTS = [
  /* ---- formato ---- */
  d('tipo errado', 'bad-format', (b) => { map(b).levelHeight = '16'; }),
  d('mundo sem habilidades', 'bad-format', (b) => { delete b.world.abilities; }),
  d('catálogo sem tamanho de sprite', 'bad-format', (b) => { delete b.art.sprites.bau.w; }),
  d('campo antigo requires na porta', 'unknown-field', (b) => { door(b, 'boca-gruta').requires = []; }),
  d('anchorY num plano de chão', 'unknown-field', (b) => { plane(b, 'chao').anchorY = 96; }),
  d('entidade sem role', 'entity-without-role', (b) => { delete entity(b, 'placa').role; }),
  d('largura fora da malha', 'bad-size', (b) => { map(b).width = 484; }),
  d('linha curta na colisão', 'grid-size', (b) => { map(b).grids.collision[4] = '...'; }),
  d('plano com uma linha a menos', 'grid-size', (b) => { plane(b, 'copas').rows.pop(); }),
  d('máscara de água do mapa de outro tamanho', 'grid-size', (b) => { map(b).waterMask.rows = map(b).waterMask.rows.slice(0, 64); }),
  d('código de piso sem significado', 'unknown-code', (b) => { put(map(b).grids.material, 0, 0, '?'); }),
  d('código de colisão desconhecido', 'unknown-code', (b) => { put(map(b).grids.collision, 0, 0, '9'); }),
  d('andares fora de ordem', 'bad-levels', (b) => { map(b).levels[1].rise = 0; }),
  d('andar não declarado', 'unknown-level', (b) => { entity(b, 'placa').level = 3; }),
  d('ID de escada igual ao de uma porta', 'duplicate-id', (b) => { entity(b, 'moita').id = 'boca-gruta'; }),
  d('NPC com o ID do treinador', ['reserved-id'], (b) => { entity(b, 'pedra').id = 'trainer'; }),
  d('dois mapas com o mesmo ID', 'duplicate-map', (b) => { b.maps.push(structuredClone(map(b))); }),
  d('alvo exatamente em x = width', 'out-of-bounds', (b) => { entity(b, 'concha-margem').x = 480; }),
  d('corpo saindo do mapa', 'out-of-bounds', (b) => { entity(b, 'bau-cercado').solid.x = -4; }),
  d('tile fora do catálogo', 'unknown-art', (b) => { plane(b, 'terra').legend.t = 'lama'; }),
  d('sprite de outro tipo', 'unknown-art', (b) => { entity(b, 'guia').sprite = 'placa'; }),
  d('habilidade com nome errado', 'unknown-ability', (b) => { entity(b, 'concha-funda').requiresAbility = 'dive'; }),

  /* ---- colisão, escadas e materiais ---- */
  d('buraco na rocha: pintada e livre', 'wall-walkable', (b) => { put(map(b).grids.collision, 8, 1, '.'); }),
  d('paredão livre', 'wall-walkable', (b) => { put(map(b).grids.collision, 26, 8, '.'); }),
  d('árvore sem corpo', 'object-without-body', (b) => { delete entity(b, 'arvore-oeste').solid; }),
  d('escada que pula um andar', ['stair-shape', 'stair-disconnected', 'plane-level', 'level-without-surface', 'level-without-group', 'door-unreachable', 'target-unreachable', 'quest-stuck'], (b) => {
    map(b).levels.push({level: 2, rise: 64}); map(b).stairs[0].to = 2;
  }),
  d('célula sólida na escada', ['stair-blocked', 'invisible-wall'], (b) => { put(map(b).grids.collision, 22, 7, '#'); }),
  d('escada virada ao contrário', ['stair-disconnected', 'door-unreachable', 'target-unreachable', 'quest-stuck'], (b) => { map(b).stairs[0].up = 'S'; }),
  d('material de escada sem escada', 'stair-material', (b) => { put(map(b).grids.material, 0, 9, 'e'); }),
  d('escada com chão de pedra', 'stair-material', (b) => { put(map(b).grids.material, 21, 7, 'p'); }),
  d('água funda sem regra de acesso', ['deep-water-without-access'], (b) => { map(b).access = {}; }),
  d('polígono torto', 'shape-invalid', (b) => { map(b).collisionShapes = [{id: 'cunha', level: 0, points: [[0, 0], [32, 0], [16, 8], [32, 32]]}]; }),
  d('polígono por cima de chão livre', 'shape-not-covered', (b) => { map(b).collisionShapes = [{id: 'cunha', level: 0, points: [[0, 64], [16, 64], [0, 80]]}]; }),

  d('recorte de célula livre', 'refine-target', (b) => { map(b).refine = [{cell: [10, 4], shape: 'half-n'}]; }),
  d('recorte no corpo de um NPC', 'refine-target', (b) => { map(b).refine = [{entityId: 'guia', pieces: [{segment: [[163, 132], [173, 138]]}]}]; }),
  d('recorte maior que o objeto', 'refine-outside', (b) => { map(b).refine = [{entityId: 'arvore-sul', pieces: [{points: [[170, 256], [191, 256], [184, 265]]}]}]; }),
  d('recorte torto', 'shape-invalid', (b) => { map(b).refine = [{entityId: 'arvore-sul', pieces: [{points: [[177, 256], [191, 256], [184, 259], [184, 265]]}]}]; }),
  d('recorte quase sem área', 'shape-invalid', (b) => { map(b).refine = [{cell: [2, 0], pieces: [{points: [[32, 2], [40, 2], [47, 2.0000001]]}]}]; }),
  d('polígono quase sem área', 'shape-invalid', (b) => { map(b).collisionShapes = [{id: 'cunha', level: 0, points: [[32, 2], [40, 2], [47, 2.0000001]]}]; }),
  d('recorte que abre a beirada do platô', 'refine-level', (b) => { map(b).refine = [{cell: [18, 7], shape: 'half-s'}]; }),
  d('recorte que abre para a lateral da escada', 'refine-level', (b) => { map(b).refine = [{cell: [20, 8], shape: 'half-w'}]; }),
  d('recorte numa pedra dentro do lago', ['refine-gated', 'invisible-wall'], (b) => { put(map(b).grids.collision, 20, 13, '#'); map(b).refine = [{cell: [20, 13], shape: 'half-n'}]; }),

  /* ---- planos, altitude e material pintado ---- */
  d('grupo sem marcador de atores', 'actor-marker', (b) => { planes(map(b)).splice(7, 1); }),
  d('dois marcadores', 'actor-marker', (b) => { planes(map(b)).splice(7, 0, {id: 'atores-de-novo', role: 'actors'}); }),
  d('copa na faixa do chão', 'plane-band', (b) => { plane(b, 'copas').band = 'base'; }),
  d('chão na faixa de cima', 'plane-band', (b) => { plane(b, 'terra').band = 'over'; }),
  d('detalhe alto antes do baixo', 'plane-order', (b) => { plane(b, 'chao').band = 'detail-high'; }),
  d('plano sem faixa', 'bad-format', (b) => { delete plane(b, 'chao').band; }),
  d('sombra do ator de outro tamanho', 'grid-size', (b) => { map(b).actorShade.rows.pop(); }),
  d('letra desconhecida na sombra do ator', 'unknown-code', (b) => { put(map(b).actorShade.rows, 0, 0, '1'); }),
  d('ator com sombra que não existe', 'unknown-art', (b) => { b.art.sprites.pessoa.shade = 'placa'; }),
  d('efeito de passo que não existe', 'unknown-art', (b) => { b.world.terrain.stone.stepEffect = 'faisca'; }),
  d('moita que não existe', 'unknown-art', (b) => { Object.assign(b.world.terrain.tallGrass, {cover: 'foot-effect', coverEffect: 'nada'}); }),
  d('efeito preso ao pé sem nome', 'bad-format', (b) => { b.world.terrain.tallGrass.cover = 'foot-effect'; }),
  d('nome de efeito em material sem cobertura', 'unknown-field', (b) => { b.world.terrain.stone.coverEffect = 'moita-no-pe'; }),
  d('efeito no pé e folha pintada juntos', 'strip-material-conflict', (b) => { Object.assign(b.world.terrain.tallGrass, {cover: 'foot-effect', coverEffect: 'moita-no-pe'}); }),
  d('copa antes dos atores', 'plane-order', (b) => { const p = planes(map(b)); p.splice(7, 0, p.pop()); }),
  d('andar fora de qualquer grupo', ['level-without-group', 'plane-level'], (b) => { map(b).planeGroups[0].levels = [0]; }),
  d('tampo declarado no chão', ['plane-level', 'surface-level-conflict', 'level-without-surface', 'front-line-mismatch'], (b) => { plane(b, 'tampo').level = 0; }),
  d('tampo pintado fora do platô', ['surface-level-conflict'], (b) => { put(plane(b, 'tampo').rows, 17, 4, 'v'); }),
  d('chão alto sem tampo', 'level-without-surface', (b) => { put(plane(b, 'tampo').rows, 20, 5, '.'); }),
  d('escada e tampo na mesma célula', ['surface-overlap', 'surface-level-conflict'], (b) => { put(plane(b, 'tampo').rows, 21, 6, 'v'); }),
  d('beirada sem paredão', ['ledge-without-face', 'invisible-wall'], (b) => { put(plane(b, 'paredao').rows, 18, 8, '.'); }),
  d('linha de frente do platô antiga', 'front-line-mismatch', (b) => { plane(b, 'tampo').frontY = 80; }),
  d('âncora do paredão no meio', 'front-line-mismatch', (b) => { plane(b, 'paredao').anchorY = 128; }),
  d('máscara seca no fundo do lago', 'water-mask-conflict', (b) => { fill(map(b).waterMask.rows, 80, 52, 4, 4, '0'); }),
  d('grama alta só no desenho', 'strip-material-conflict', (b) => { put(plane(b, 'capim').rows, 12, 12, 'a'); }),
  d('grama alta só na física', 'strip-material-conflict', (b) => { put(map(b).grids.material, 12, 12, 'G'); }),
  d('água rasa pintada em chão seco', 'tile-material-conflict', (b) => { put(plane(b, 'agua').rows, 15, 13, 'r'); }),
  d('parede invisível', 'invisible-wall', (b) => { put(map(b).grids.collision, 11, 5, '#'); }),
  d('arte provisória em mapa final', 'placeholder-as-final', (b) => { cave(b).stage = 'final'; }),

  /* ---- entidades ---- */
  d('placa que conversa', ['interaction-role'], (b) => { entity(b, 'placa').interactions = ['dialogue', 'inspect']; }),
  d('alvo anotado no andar errado', ['entity-level', 'target-unreachable'], (b) => { entity(b, 'placa').level = 1; }),
  d('concha dentro da rocha', ['entity-in-wall', 'target-unreachable'], (b) => { Object.assign(entity(b, 'concha-margem'), {x: 56, y: 12}); }),
  d('corpo longe do pé', ['body-away-from-foot'], (b) => { entity(b, 'placa').solid.y = 100; }),
  d('dois corpos no mesmo lugar', 'body-overlap', (b) => { Object.assign(entity(b, 'arvore-sul').solid, {x: 234, y: 86}); }),
  d('alvo sem desenho', 'entity-without-art', (b) => { delete entity(b, 'concha-margem').parts; }),
  d('NPC só com parts', 'entity-without-art', (b) => { const g = entity(b, 'guia'); delete g.sprite; g.parts = structuredClone(entity(b, 'placa').parts); }),
  d('NPC sem sprite', 'entity-without-art', (b) => { delete entity(b, 'guia').sprite; }),
  d('placa só com sprite de ator', 'entity-without-art', (b) => { const p = entity(b, 'placa'); delete p.parts; p.sprite = 'pessoa'; }),
  d('cenário sem partes', 'entity-without-art', (b) => { delete entity(b, 'moita').parts; }),
  d('partes com o mesmo ID', 'duplicate-id', (b) => { const p = entity(b, 'placa').parts; p.push(structuredClone(p[0])); }),
  d('companheiro com o ID do treinador', 'duplicate-id', (b) => { b.world.player.companionId = 'trainer'; }),
  d('a mesma pessoa em dois mapas', 'duplicate-id', (b) => { cave(b).entities.push({...structuredClone(entity(b, 'guia')), x: 40, y: 48, solid: {x: 35, y: 44, w: 10, h: 6}}); }),
  d('portão sem estado inicial', 'entity-state', (b) => { delete entity(b, 'portao').state; }),
  d('concha em água funda, sem dizer', ['target-in-gated-material', 'target-needs-ability', 'reach-across-gate'], (b) => { Object.assign(entity(b, 'concha-margem'), {x: 328, y: 232}); }),
  d('pescador em água funda, sem dizer', 'target-in-gated-material', (b) => { const g = entity(b, 'guia'); Object.assign(g, {x: 312, y: 200}); delete g.solid; }),
  d('placa ilhada por pedras', ['target-unreachable', 'invisible-wall'], (b) => { const g = map(b).grids.collision; fill(g, 3, 5, 7, 7, '#'); fill(g, 6, 8, 1, 1, '.'); }),
  d('ilha: concha sem habilidade declarada', ['target-needs-ability'], (b) => { delete entity(b, 'concha-funda').requiresAbility; }),
  d('canal estreito: alcança sem atravessar', ['reach-across-gate', 'target-needs-ability'], (b) => { narrowChannel(b); }),

  /* ---- portas ---- */
  d('porta para mapa que não existe', ['door-target-missing', 'door-no-return', 'door-unreachable'], (b) => { door(b, 'boca-gruta').to.mapId = 'torre'; }),
  d('porta para porta que não existe', ['door-target-missing', 'door-no-return', 'door-unreachable'], (b) => { door(b, 'boca-gruta').to.doorId = 'janela'; }),
  d('porta que volta para outra', ['door-no-return'], (b) => { door(b, 'saida-gruta').to.doorId = 'portao-mirante'; }),
  d('saída trancada com entrada livre', ['door-exit-locked', 'safe-point-isolated'], (b) => { door(b, 'saida-gruta').requiresSteps = ['ligar-mecanismo']; }),
  d('andar da porta errado', 'door-level', (b) => { door(b, 'portao-mirante').level = 0; }),
  d('chegada dentro da rocha', ['door-arrival-blocked'], (b) => { door(b, 'boca-gruta').arrival = {x: 56, y: 24}; }),
  d('chegada em cima do gatilho', ['door-arrival-on-trigger'], (b) => { door(b, 'boca-gruta').arrival = {x: 88, y: 23}; }),
  d('chegada torta para a porta', ['door-not-pushable'], (b) => { door(b, 'boca-gruta').arrival = {x: 120, y: 48}; }),
  d('NPC tapando a porta', ['door-not-pushable', 'door-unreachable', 'safe-point-isolated'], (b) => { Object.assign(entity(b, 'guia'), {x: 88, y: 30, solid: {x: 80, y: 26, w: 16, h: 6}}); }),
  d('porta atrás de parede', ['door-unreachable', 'door-not-pushable', 'invisible-wall', 'safe-point-isolated'], (b) => { put(map(b).grids.collision, 5, 2, '#'); door(b, 'boca-gruta').arrival.y = 54; }),
  d('gatilho do mirante que passa da beirada', 'door-level', (b) => { door(b, 'portao-mirante').trigger = {x: 320, y: 48, w: 144, h: 8}; }),
  d('porta ligada a objeto que não existe', 'door-entity', (b) => { door(b, 'portao-mirante').entityId = 'arco'; }),

  /* ---- corpos que o mapa exige ---- */
  d('corpo tão fino que a malha não cabe na memória', 'too-big', (b) => { const h = 0.0625; b.world.bodies = [{id: 'agulha', kind: 'footprint', footprint: {left: h, right: h, up: h, down: h}}]; map(b).bodies = [{id: 'agulha', doors: []}]; }),
  d('mapa pede corpo que o mundo não tem', 'body-ref', (b) => { map(b).bodies = [{id: 'gigante'}]; }),
  d('corpo com porta que não existe', 'body-ref', (b) => { ask(b, 7, {doors: ['janela']}, {}); }),
  d('chegada onde só o treinador cabe', 'body-arrival-blocked', (b) => { ask(b, 7); door(b, 'saida-gruta').arrival = {x: 85, y: 140}; }),
  d('gatilho raso demais para o corpo', 'body-door-unusable', (b) => { ask(b, 7); door(b, 'boca-gruta').trigger.h = 6; }),
  d('árvore na escada: o corpo não sobe', 'body-door-unreachable', (b) => { ask(b, 7, {targets: []}, {targets: []}); narrowStair(b); }),
  d('porta pedida só de um lado', 'body-door-one-sided', (b) => { ask(b, 7, {doors: ['boca-gruta']}, {doors: ['fundo-gruta'], targets: []}); }),
  d('porta para mapa que não pede o corpo', 'body-door-skipped', (b) => { ask(b, 7, {}, null); }),
  d('ponto seguro colado na rocha', 'body-safe-point-blocked', (b) => { ask(b, 7); map(b).safePoints.push({id: 'canto', x: 26, y: 8, level: 0}); }),
  d('cercado com saída de 12 px', 'body-route-broken', (b) => { ask(b, 7); pen(b); }),
  d('corpo que começa num mapa que não o pede', 'body-map-unreachable', (b) => { ask(b, 7, null, {doors: []}); }),
  d('baú pedido para corpo que não entra', 'body-target-unreachable', (b) => { ask(b, 8, {doors: [], targets: ['bau-cercado']}, null); }),
  d('baú que só o treinador alcança', 'body-target-missed', (b) => { ask(b, 8, {doors: []}, null); }),
  d('caminho seco estreito: o corpo só chega nadando', 'body-needs-ability', (b) => { ask(b, 7); shoreWalk(b); }),
  d('escada estreita com volta pela gruta', ['body-path-split', 'body-route-broken'], (b) => { ask(b, 7); narrowStair(b); joinCave(b); }),

  /* ---- retorno e missões ---- */
  d('ponto seguro na água funda', ['safe-point-blocked'], (b) => { map(b).safePoints.push({id: 'boia', x: 328, y: 232, level: 0}); }),
  d('ponto seguro na ilha', ['safe-point-isolated'], (b) => { map(b).safePoints.push({id: 'ilha', x: 376, y: 240, level: 0}); }),
  d('mapa sem ponto seguro', 'no-safe-point', (b) => { cave(b).safePoints = []; }),
  d('começo que não existe', 'start-missing', (b) => { b.world.start.safePointId = 'praia'; }),
  d('mapa solto', ['map-unreachable'], (b) => { const m = structuredClone(cave(b)); Object.assign(m, {id: 'porao', doors: [], entities: []}); b.maps.push(m); }),
  d('bolsão fechado', ['unreachable-area', 'invisible-wall'], (b) => { const g = map(b).grids.collision; fill(g, 10, 2, 3, 3, '#'); put(g, 11, 3, '.'); }),
  d('mesmo ID de alvo em dois mapas', ['id-in-two-maps'], (b) => { cave(b).entities.push({...structuredClone(entity(b, 'concha-margem')), id: 'placa', x: 40, y: 48}); }),
  d('duas missões com o mesmo ID', 'duplicate-id', (b) => { b.world.quests.push(structuredClone(b.world.quests[0])); }),
  d('duas etapas com o mesmo ID numa missão', 'duplicate-id', (b) => { b.world.quests[0].steps[1].id = 'ouvir-guia'; b.world.quests[0].steps[2].requires = []; }),
  d('gruta atrás de portas com habilidade, sem dizer', 'route-needs-ability', (b) => { gateCave(b); }),
  d('gruta diz uma habilidade e o caminho pede outra', 'route-ability-conflict', (b) => { gateCave(b); cave(b).expectsAbilities = ['mergulho']; }),
  d('portão sem requisito na história', ['gate-undefined', 'quest-stuck'], (b) => { delete tell(b).requirements['achar-concha']; }),
  d('requisito com etapa de outra missão', 'requirement-ref', (b) => { tell(b).requirements['achar-concha'] = [{questId: 'segunda-concha', stepId: 'ouvir-guia'}]; }),
  d('requisito com flag que não existe', 'requirement-ref', (b) => { tell(b).requirements['achar-concha'] = [{flagId: 'lua-cheia'}]; }),
  d('etapa feita e não feita ao mesmo tempo', 'requirement-impossible', (b) => { const s = tell(b); s.requirements['achar-concha'].push({...s.requirements['achar-concha'][0], not: true}); }),
  d('etapa sem a missão dela', 'requirement-ref', (b) => { tell(b).requirements['achar-concha'] = [{stepId: 'achar-concha'}]; }),
  d('missões no mundo e na história', 'bad-format', (b) => { const {quests} = b.world; tell(b); b.world.quests = quests; }),
  d('história citada que não veio', 'bad-format', (b) => { b.world.story = 'historia-prova.json'; }),
  d('missão com alvo que não existe', 'quest-target-missing', (b) => { b.world.quests[0].steps[1].targets.push('concha-azul'); }),
  d('missão pede ação que o alvo não tem', 'quest-target-type', (b) => { b.world.quests[0].steps[1].type = 'inspect'; }),
  d('portão que só abre depois do que está atrás dele', ['quest-stuck'], (b) => { door(b, 'portao-mirante').requiresSteps = ['ligar-mecanismo']; }),
  d('etapa que depende de outra que vem depois', 'quest-stuck', (b) => { b.world.quests[0].steps[0].requires = ['achar-concha']; }),
  d('portão pede etapa inventada', ['unknown-step', 'quest-stuck'], (b) => { door(b, 'portao-mirante').requiresSteps = ['achar-pedra']; }),
  d('etapa com o mesmo nome em duas missões', 'ambiguous-step', (b) => { const q = structuredClone(b.world.quests[0]); q.id = 'outra-concha'; b.world.quests.push(q); })
];

/* Um corpo redondo de teste, pedido nos dois mapas ou só num deles (null). O raio é de prova: não é de nenhum personagem. */
export function ask(b, radius, vale = {}, gruta = {}) {
  b.world.bodies = [{id: 'redondo', kind: 'circle', radius}];
  for (const [m, more] of [[map(b), vale], [cave(b), gruta]]) if (more) m.bodies = [{id: 'redondo', ...more}];
}
/* Um tronco qualquer, só para ocupar lugar. */
function block(b, id, x, y, w, h) { map(b).entities.push({...structuredClone(entity(b, 'arvore-sul')), id, x: x + (w >> 1), y: y + h - 1, level: 0, solid: {x, y, w, h}}); }
/* Sobram 13 px de um lado da escada e 11 do outro. */
function narrowStair(b) { block(b, 'tronco-escada', 349, 124, 8, 9); }
function pen(b) {
  [[180, 190, 60, 8], [180, 232, 60, 8], [172, 190, 8, 50], [240, 190, 8, 19], [240, 221, 8, 19]].forEach((r, i) => block(b, 'cerca-' + i, ...r));
  map(b).safePoints.push({id: 'cercado', x: 210, y: 215, level: 0});
}
/* Cerca encostada no lago. A pé sobra uma faixa de 12 px entre a cerca e a água funda. */
function shoreWalk(b) {
  [[312, 162, 136, 6], [312, 168, 8, 24], [440, 168, 8, 12]].forEach((r, i) => block(b, 'cerca-' + i, ...r));
  Object.assign(entity(b, 'concha-margem'), {x: 376, y: 180});
}
/* Abre a parede entre as duas salas da gruta. */
function joinCave(b) {
  const m = cave(b);
  for (const y of [4, 5]) { put(m.grids.collision, 5, y, '.'); for (const p of planes(m)) if (p.rows) put(p.rows, 5, y, p.rows[3][5]); }
}

/* As duas entradas da gruta pedem corte, e as saídas também. */
function gateCave(b) { for (const id of ['boca-gruta', 'portao-mirante', 'saida-gruta', 'fundo-gruta']) door(b, id).requiresAbility = 'corte'; }

/* Troca as missões do mundo pela história de prova. */
function tell(b) {
  delete b.world.quests;
  b.story = structuredClone(STORY);
  return b.story;
}

/* Um riacho fundo de 16 px corta o canto de baixo do mapa; a concha fica na outra margem, a menos de 34 px. */
function narrowChannel(b) {
  const m = map(b);
  for (const [cx, cy, cw, ch] of [[4, 16, 2, 1], [5, 17, 1, 3]]) {
    fill(m.grids.material, cx, cy, cw, ch, 'f');
    fill(plane(b, 'agua').rows, cx, cy, cw, ch, 'f');
    fill(m.waterMask.rows, cx * 4, cy * 4, cw * 4, ch * 4, '3');
  }
  Object.assign(entity(b, 'concha-margem'), {x: 74, y: 312, expectsAbilities: ['mergulho']});
}
