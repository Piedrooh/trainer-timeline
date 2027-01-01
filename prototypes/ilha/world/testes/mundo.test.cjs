/* Conectividade, colisão, portas, níveis e atalhos do world.json. Só Node, sem dependência. Uso: node prototypes/ilha/world/testes/mundo.test.cjs */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const { Mapa, Ilha, RAIO_PORTA, RAIO_USO, PASSO } = require('../preview/mundo.js');
const W0 = JSON.parse(fs.readFileSync(path.join(__dirname, '../world.json'), 'utf8')), copia = () => JSON.parse(JSON.stringify(W0));
const IDS = ['cais-enseada', 'vila-mares', 'mata-nascente', 'observatorio-mare', 'ruinas-guardiao', 'costa-piscinas', 'farol-interior'];
const ALVOS = { 'npc-pescador': ['vila-mares', 'npc'], 'caixa-praia': ['costa-piscinas', 'inspect'], 'componente-litoral': ['costa-piscinas', 'collect'], 'componente-dive': ['costa-piscinas', 'collect'], 'mecanismo-farol': ['farol-interior', 'interact'], 'npc-pesquisador': ['observatorio-mare', 'npc'] };
const PASSOS = ['pista', 'peca-a', 'peca-b', 'restaurar', 'relato'], por = W => Object.fromEntries(W.maps.map(m => [m.id, m]));

/* enche a partir de pontos de um mapa: todas as células onde o corpo cabe e chega andando */
function enche(m, pts, v) { v = v || new Uint8Array(m.cols * m.rows); const f = []; for (const p of pts) { const q = m.encaixa(p.x, p.y); if (q && !v[q[1] * m.cols + q[0]]) { v[q[1] * m.cols + q[0]] = 1; f.push(q); } } while (f.length) { const [i, j] = f.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + b) * m.cols + i + a; if (m.no(i + a, j + b) && !v[k] && m.passa(i, j, a, b)) { v[k] = 1; f.push([i + a, j + b]); } } } return v; }
function alcanca(m, v, x, y, r) { for (let j = 0; j < m.rows; j++) for (let i = 0; i < m.cols; i++) if (v[j * m.cols + i] && Math.hypot(i * 8 + 4 - x, j * 8 + 4 - y) <= r) return true; return false; }
/* ilha inteira: enche, atravessa as portas abertas e repete até nada mudar */
function ilha(W, o = {}) {
  const P = por(W), M = {}, V = {}, passos = o.passos || [], g = o.golpes || {}; for (const m of W.maps) { M[m.id] = new Mapa(m); for (const s of m.shortcuts) if (s.kind === 'clear' && g[s.ability]) M[m.id].abre(s.clears); }
  const fila = [[o.mapa || 'cais-enseada', o.ponto || P['cais-enseada'].entry]], portas = new Set();
  while (fila.length) { const [id, p] = fila.pop(), m = M[id]; const q = m.encaixa(p.x, p.y); if (!q || V[id] && V[id][q[1] * m.cols + q[0]]) continue; V[id] = enche(m, [p], V[id]);
    for (const d of P[id].doors) if (!(o.sem || []).includes(d.id) && (!d.requires || d.requires.every(r => passos.includes(r))) && alcanca(m, V[id], d.x, d.y, RAIO_PORTA)) { portas.add(d.id); fila.push([d.toMapId, d.toEntry]); }
    for (const s of P[id].shortcuts) if (s.kind === 'link' && g[s.ability]) for (const [a, b] of [[s.from, s.to], [s.to, s.from]]) if (alcanca(m, V[id], a.x, a.y, RAIO_USO)) fila.push([id, b]); }
  return { tem: (id, x, y, r = RAIO_USO) => !!V[id] && alcanca(M[id], V[id], x, y, r), V, M, portas };
}

const T = {
  'formato e IDs do contrato v1'(W) {
    assert.equal(W.schemaVersion, 1); assert.equal(W.destinationId, 'ilha-das-mares'); assert.deepEqual(W.maps.map(m => m.id).sort(), [...IDS].sort()); const vistos = new Set(), int = (o, ...k) => k.forEach(q => assert(Number.isInteger(o[q]), q + ' não é inteiro em ' + JSON.stringify(o).slice(0, 90)));
    const id = s => { assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/); assert(!vistos.has(s), 'ID repetido ' + s); vistos.add(s); };
    for (const m of W.maps) { id(m.id); int(m, 'width', 'height'); int(m.entry, 'x', 'y'); for (const e of m.entities) { id(e.id); int(e, 'x', 'y'); assert.deepEqual(Object.keys(e), ['id', 'kind', 'x', 'y']); } for (const d of m.doors) { id(d.id); int(d, 'x', 'y'); int(d.toEntry, 'x', 'y'); assert(IDS.includes(d.toMapId)); (d.requires || []).forEach(r => assert(PASSOS.includes(r), 'requires fora da missão: ' + r)); }
      for (const s of m.shortcuts) { id(s.id); assert(['cut', 'dive', 'dig'].includes(s.ability)); assert.equal(s.optional, true); } const c = m.collision; assert.equal(c.cols * c.cellSize, m.width); assert.equal(c.rows * c.cellSize, m.height); assert.equal(c.grid.length, c.rows); c.grid.forEach(l => assert(l.length === c.cols && /^[0-3]+$/.test(l))); assert.equal(m.terrain.levels.length * 24, m.height); m.terrain.levels.forEach(l => assert(l.length * 24 === m.width && /^[0-3]+$/.test(l))); }
  },
  'alvos da missão no mapa certo'(W) { const P = por(W); for (const [a, [mapa, kind]] of Object.entries(ALVOS)) { const e = P[mapa].entities.find(q => q.id === a); assert(e, a + ' não está em ' + mapa); assert.equal(e.kind, kind); } },
  'chegadas em chão livre e fora do alcance de qualquer porta'(W) { const P = por(W); for (const m of W.maps) { const pts = [['entry', m.id, m.entry], ...m.doors.map(d => [d.id, d.toMapId, d.toEntry])]; for (const [n, id, p] of pts) { assert(new Mapa(P[id]).pode(p.x, p.y), `${n}: chegada fechada em ${id}`); for (const d of P[id].doors) assert(Math.hypot(d.x - p.x, d.y - p.y) > RAIO_PORTA + 8, `${n} chega em cima de ${d.id}`); } } },
  'toda porta tem volta, e a volta devolve perto de onde saiu'(W) { const P = por(W); for (const m of W.maps) for (const d of m.doors) { const v = P[d.toMapId].doors.filter(q => q.toMapId === m.id).sort((a, b) => Math.hypot(a.x - d.toEntry.x, a.y - d.toEntry.y) - Math.hypot(b.x - d.toEntry.x, b.y - d.toEntry.y))[0]; assert(v, d.id + ' sem volta'); assert(Math.hypot(v.toEntry.x - d.x, v.toEntry.y - d.y) < 90, `${d.id}: a volta cai longe`); assert(new Mapa(P[d.toMapId]).caminho(d.toEntry.x, d.toEntry.y, v.x, v.y, RAIO_PORTA), d.id + ': não dá para andar da chegada até a volta'); } },
  'sem golpe nenhum: tudo alcançável, menos a ilhota'(W) { const r = ilha(W, { passos: ['peca-a', 'peca-b'] }); for (const m of W.maps) for (const e of m.entities) assert.equal(r.tem(m.id, e.x, e.y), e.id !== 'componente-dive', `${e.id} (${m.id})`); assert.equal(r.portas.size, W.maps.reduce((s, m) => s + m.doors.length, 0), 'porta inalcançável'); },
  'missão na ordem certa, peças em qualquer ordem, sem golpe'(W) {
    for (const ordem of [['peca-a', 'peca-b'], ['peca-b', 'peca-a']]) { const feitos = []; const ve = a => { const r = ilha(W, { passos: feitos }), m = ALVOS[a][0], e = por(W)[m].entities.find(q => q.id === a); return r.tem(m, e.x, e.y); };
      assert(ve('npc-pescador')); feitos.push('pista'); for (const p of ordem) { assert(!ve('mecanismo-farol'), 'farol aberto antes da hora'); assert(ve(p === 'peca-a' ? 'caixa-praia' : 'componente-litoral')); feitos.push(p); } assert(ve('mecanismo-farol')); feitos.push('restaurar'); assert(ve('npc-pesquisador')); }
  },
  'a peça B pelo mergulho também resolve'(W) { const e = por(W)['costa-piscinas'].entities.find(q => q.id === 'componente-dive'); assert(!ilha(W).tem('costa-piscinas', e.x, e.y)); assert(ilha(W, { golpes: { dive: 1 } }).tem('costa-piscinas', e.x, e.y)); },
  'sempre dá para voltar ao barco, de qualquer mapa e sem nenhum passo'(W) { const P = por(W), b = P['cais-enseada'].entities.find(e => e.id === 'barco-retorno'); for (const m of W.maps) assert(ilha(W, { mapa: m.id, ponto: m.entry }).tem('cais-enseada', b.x, b.y), m.id); assert(!P['farol-interior'].doors.some(d => d.requires), 'a saída do farol não pode trancar'); },
  'mais de uma rota: nenhuma ligação sozinha isola um mapa'(W) { const P = por(W); for (const m of W.maps) for (const d of m.doors) { if (d.toMapId === 'farol-interior' || m.id === 'farol-interior') continue; const v = P[d.toMapId].doors.filter(q => q.toMapId === m.id && Math.hypot(q.toEntry.x - d.x, q.toEntry.y - d.y) < 90).map(q => q.id), r = ilha(W, { sem: [d.id, ...v], passos: PASSOS }); for (const id of IDS) assert(r.V[id], `sem ${d.id}, ${id} fica isolado`); } },
  'níveis só mudam em escada'(W) {
    for (const m of W.maps) { const M = new Mapa(m), t = m.terrain, naEsc = (x, y) => t.stairs.some(s => x >= s.x && x < s.x + s.width && y >= s.y && y < s.y + s.height); for (let j = 0; j < M.rows; j++) for (let i = 0; i < M.cols; i++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const x = i * 8 + 4, y = j * 8 + 4, X = x + a * 8, Y = y + b * 8; if (M.fechado(x, y) || M.fechado(X, Y)) continue; if (M.nivel(x, y) !== M.nivel(X, Y)) assert(naEsc(x, y) || naEsc(X, Y), `${m.id}: degrau sem escada em ${x},${y}`); }
      for (const s of t.stairs) { assert.equal(s.high - s.low, 1); const cx = s.x + s.width / 2; assert.equal(M.nivel(cx, s.y - 4), s.high, s.id); assert.equal(M.nivel(cx, s.y + s.height + 4), s.low, s.id); const r = M.caminho(cx, s.y - 10, cx, s.y + s.height + 12, 6); assert(r && r.custo < 110, s.id + ' não liga os dois níveis'); } }
  },
  'atalhos: Cut encurta, Dig encurta, nada obrigatório depende deles'(W) {
    const P = por(W); for (const m of W.maps) for (const s of m.shortcuts) { const M = new Mapa(m), base = M.caminho(s.from.x, s.from.y, s.to.x, s.to.y, 8); assert(M.pode(s.from.x, s.from.y) && M.pode(s.to.x, s.to.y), s.id + ': ponta fechada'); if (s.ability === 'dive') { assert(!base, 'a ilhota não devia ter caminho a pé'); continue; } assert(base, s.id + ': sem o golpe também tem que dar'); let com = 0; if (s.kind === 'clear') { M.abre(s.clears); com = M.caminho(s.from.x, s.from.y, s.to.x, s.to.y, 8).custo; } assert(com < base.custo * .6, `${s.id}: ${base.custo} -> ${com}`); T.medidas[s.id] = `${Math.round(base.custo)} px a pé, ${Math.round(com)} px com o golpe`; }
  }
};
Object.defineProperty(T, 'medidas', { value: {}, enumerable: false });

/* um jogador de verdade: anda a missão inteira pelo motor do preview, a 60 passos por segundo */
function joga(golpes, ordem) {
  const S = new Ilha(copia(), { mapa: 'cais-enseada', golpes }), P = por(W0), fez = []; let t = 0, px = 0;
  const anda = (x, y, perto, ate) => { const r = S.m.caminho(S.eu.x, S.eu.y, x, y, perto); assert(r, `sem caminho em ${S.id} até ${x},${y}`); S.rota = r; for (let k = 0; k < 60 * 90; k++) { const ox = S.eu.x, oy = S.eu.y, id = S.id; S.passo({ dx: 0, dy: 0 }); t += PASSO; if (S.id === id) { px += Math.hypot(S.eu.x - ox, S.eu.y - oy); assert(S.m.pode(S.eu.x, S.eu.y), 'entrou na parede'); } if (ate(id)) return; } assert.fail(`travou em ${S.id} ${S.eu.x},${S.eu.y}`); };
  const rotaMapas = (a, b) => { const f = [[a]], v = new Set([a]); while (f.length) { const c = f.shift(), u = c[c.length - 1]; const id = typeof u === 'string' ? u : u.toMapId; if (id === b) return c.slice(1); for (const d of P[id].doors) if (!v.has(d.toMapId) && !(d.requires && !d.requires.every(r => S.passos[r]))) { v.add(d.toMapId); f.push([...c, d]); } } };
  const ate = (mapa, alvo) => { for (const d of rotaMapas(S.id, mapa)) { const de = S.id; anda(d.x, d.y, 12, () => S.id !== de); assert.equal(S.id, d.toMapId); } const e = P[mapa].entities.find(q => q.id === alvo); if (alvo === 'componente-dive') { const s = P[mapa].shortcuts.find(q => q.ability === 'dive'); anda(s.from.x, s.from.y, 12, () => !S.rota); assert.equal(S.usa().id, s.id); } anda(e.x, e.y, 20, () => !S.rota); const p = S.perto(); assert(p, 'nada ao alcance de ' + alvo); fez.push(alvo); };
  ate('vila-mares', 'npc-pescador');
  for (const p of ordem) { ate('costa-piscinas', p); if (p === 'componente-dive') { const s = P['costa-piscinas'].shortcuts.find(q => q.ability === 'dive'); anda(s.to.x, s.to.y, 8, () => !S.rota); assert.equal(S.usa().id, s.id); assert(Math.hypot(S.eu.x - s.from.x, S.eu.y - s.from.y) < 1, 'a volta do mergulho não devolveu à margem'); } S.passos[p === 'caixa-praia' ? 'peca-a' : 'peca-b'] = 1; }
  ate('farol-interior', 'mecanismo-farol'); ate('observatorio-mare', 'npc-pesquisador'); ate('cais-enseada', 'barco-retorno'); return { fez, t, px };
}

let ruim = 0; const roda = (n, f) => { const t = process.hrtime.bigint(); try { const r = f(); console.log('ok   ' + n + (r ? ' · ' + r : '') + ` (${Number(process.hrtime.bigint() - t) / 1e6 | 0} ms)`); } catch (e) { ruim++; console.log('FALHA ' + n + '\n      ' + String(e.message).split('\n')[0]); } };
for (const [n, f] of Object.entries(T)) roda(n, () => { f(W0); });
for (const [k, v] of Object.entries(T.medidas)) console.log('       ' + k + ': ' + v);
roda('andando a missão inteira a pé, sem golpe', () => { const r = joga({}, ['caixa-praia', 'componente-litoral']); return `${Math.round(r.t)} s de caminhada, ${Math.round(r.px)} px`; });
roda('andando a missão inteira com Dive', () => { const r = joga({ dive: true }, ['componente-dive', 'caixa-praia']); return `${Math.round(r.t)} s de caminhada`; });
/* o teste precisa reprovar mapa quebrado: cada linha estraga uma coisa e confere quem reclama */
const Q = (m, W) => por(W)[m], tapa = (m, x, y, w, h, v = '1') => { const G = m.collision.grid; for (let j = y >> 3; j < (y + h) >> 3; j++) G[j] = G[j].slice(0, x >> 3) + v.repeat(w >> 3) + G[j].slice((x >> 3) + (w >> 3)); };
const QUEBRA = [
  ['escada do farol fechada', 'sem golpe nenhum: tudo alcançável, menos a ilhota', W => { const m = Q('costa-piscinas', W), s = m.terrain.stairs.find(q => q.id === 'escada-do-farol'); tapa(m, s.x, s.y, s.width, s.height); }],
  ['ponte até a ilhota', 'sem golpe nenhum: tudo alcançável, menos a ilhota', W => { const m = Q('costa-piscinas', W), s = m.shortcuts[0]; tapa(m, s.to.x & ~7, s.from.y & ~7, 32, (s.to.y - s.from.y + 8) & ~7, '0'); tapa(m, s.to.x & ~7, s.from.y & ~7, (s.from.x - s.to.x + 16) & ~7, 32, '0'); }],
  ['buraco na encosta', 'níveis só mudam em escada', W => { const m = Q('cais-enseada', W); tapa(m, 720, 72, 24, 72, '0'); }],
  ['chegada dentro da parede', 'chegadas em chão livre e fora do alcance de qualquer porta', W => { const d = Q('cais-enseada', W).doors[0]; tapa(Q(d.toMapId, W), (d.toEntry.x & ~7) - 8, (d.toEntry.y & ~7) - 8, 24, 24); }],
  ['saída do farol trancada', 'sempre dá para voltar ao barco, de qualquer mapa e sem nenhum passo', W => { Q('farol-interior', W).doors[0].requires = ['restaurar']; }],
  ['alvo no mapa errado', 'alvos da missão no mapa certo', W => { const c = Q('costa-piscinas', W), i = c.entities.findIndex(e => e.id === 'caixa-praia'); Q('mata-nascente', W).entities.push(c.entities.splice(i, 1)[0]); }],
  ['porta sem volta', 'toda porta tem volta, e a volta devolve perto de onde saiu', W => { const m = Q('observatorio-mare', W); m.doors = m.doors.filter(d => d.toMapId !== 'ruinas-guardiao'); }]];
for (const [n, t, f] of QUEBRA) roda(`reprova: ${n}`, () => { const W = copia(); f(W); let pegou = false; try { T[t](W); } catch { pegou = true; } assert(pegou, `"${t}" deixou passar`); });
/* custo do caminho mais longo de cada mapa, para o host comparar */
{ let pior = 0, onde = ''; for (const m of W0.maps) { const M = new Mapa(m); for (const d of m.doors) for (const e of m.doors) if (d !== e) { const t = process.hrtime.bigint(); M.caminho(d.x, d.y, e.x, e.y, 20); const q = Number(process.hrtime.bigint() - t) / 1e6; if (q > pior) { pior = q; onde = `${m.id}, ${M.visitados} células`; } } } console.log(`       caminho mais caro entre portas: ${pior.toFixed(1)} ms (${onde})`); }
console.log(ruim ? `\n${ruim} falha(s)` : '\ntudo certo'); process.exit(ruim ? 1 : 0);
