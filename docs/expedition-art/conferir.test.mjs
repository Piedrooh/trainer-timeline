// Confere o layout sintético: node --test docs/expedition-art/conferir.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
const aqui = new URL('./', import.meta.url), L = JSON.parse(readFileSync(new URL('layout.json', aqui))), C = L.mapa.celula, G = L.malha;
const cel = a => [Math.floor(a.x / C), Math.floor(a.y / C)], area = id => L.areas.find(a => a.id === id), anda = c => c !== undefined && c !== '#' && c !== '~';
function alcanca(de, fecha = []) { // vizinhança de 4; fecha = passagens tapadas
  const tapa = (x, y) => fecha.some(p => x * C + C > p.x0 && x * C < p.x1 && y * C + C > p.y0 && y * C < p.y1), v = new Set(), q = [cel(area(de))]; v.add(q[0].join());
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (anda(G[b]?.[a]) && !tapa(a, b) && !v.has(a + ',' + b)) { v.add(a + ',' + b); q.push([a, b]); } }
  return id => { const [x, y] = cel(area(id)); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (v.has((x + i) + ',' + (y + j))) return true; return false; };
}
const P = id => L.passagens.find(p => p.id === id);
test('malha cobre o mapa e só usa a legenda', () => { assert.equal(G.length, L.mapa.altura / C); for (const l of G) { assert.equal(l.length, L.mapa.largura / C); for (const c of l) assert.ok(c in L.legenda, c); } });
test('do píer se chega a pé a toda área, e a volta também', () => { const ok = alcanca('pier'); for (const a of L.areas) { assert.ok(ok(a.id), a.id); assert.ok(alcanca(a.id)('pier'), a.id); } });
test('nenhuma célula andável fica solta, nem por contato só na diagonal', () => { const v = new Set(), q = [cel(area('pier'))]; v.add(q[0].join()); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (anda(G[b]?.[a]) && !v.has(a + ',' + b)) { v.add(a + ',' + b); q.push([a, b]); } } for (let y = 0; y < G.length; y++) for (let x = 0; x < G[0].length; x++) if (anda(G[y][x])) assert.ok(v.has(x + ',' + y), `${x},${y}`); });
test('cada âncora é o centro de uma célula firme, com folga para o corpo', () => { for (const a of L.areas) { const [x, y] = cel(a); assert.equal(G[y][x], String(a.nivel), a.id); assert.equal(a.x % C, C / 2, a.id); assert.equal(a.y % C, C / 2, a.id); assert.ok(L.corpo.raio < C / 2); } });
test('fechar uma passagem qualquer não prende ninguém', () => { for (const p of L.passagens) { const ok = alcanca('pier', [p]); for (const a of L.areas) assert.ok(ok(a.id), `${p.id} ${a.id}`); } });
test('sem as duas descidas os níveis 1 e 2 ficam isolados: a rocha não vaza', () => { const ok = alcanca('pier', [P('descida-da-vila'), P('descida-da-fazenda')]); for (const a of L.areas) assert.equal(ok(a.id), a.nivel === 0, a.id); });
test('sem as duas trilhas de cima o nível 2 fica isolado', () => { const ok = alcanca('pier', [P('trilha-oeste'), P('trilha-do-leste')]); for (const a of L.areas) assert.equal(ok(a.id), a.nivel !== 2, a.id); });
test('toda troca de nível da malha está numa passagem declarada, que liga os dois níveis', () => {
  for (let y = 0; y < G.length; y++) for (let x = 0; x < G[0].length; x++) if (G[y][x] === '=') assert.ok(L.passagens.some(p => x * C + 8 >= p.x0 && x * C + 8 < p.x1 && y * C + 8 >= p.y0 && y * C + 8 < p.y1), `${x},${y}`);
  for (const p of L.passagens) { const viz = new Set(); for (let y = Math.floor(p.y0 / C) - 1; y <= Math.ceil(p.y1 / C); y++) for (let x = Math.floor(p.x0 / C); x < Math.ceil(p.x1 / C); x++) viz.add(G[y][x]); for (const n of p.liga) assert.ok(viz.has(String(n)), `${p.id} ${n}`); } });
test('nível 0 nunca encosta no 1, nem o 1 no 2, sem uma troca de nível', () => { const dif = new Set(['01', '10', '12', '21', '02', '20']); for (let y = 0; y < G.length; y++) for (let x = 0; x < G[0].length; x++) { assert.ok(!dif.has(G[y][x] + (G[y][x + 1] ?? '')), `${x},${y}`); assert.ok(!dif.has(G[y][x] + (G[y + 1]?.[x] ?? '')), `${x},${y}`); } });
test('a pasta não tem imagem de acervo nem caminho privado', () => { for (const f of readdirSync(aqui)) { assert.match(f, /\.(md|json|svg|mjs)$/, f); if (f.endsWith('.mjs')) continue; const t = readFileSync(new URL(f, aqui), 'utf8'); assert.doesNotMatch(t, /data:image|base64|<image|\/mnt\/|uploads\//, f); } });
