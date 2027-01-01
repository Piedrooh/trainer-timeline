/* node --test tests/*.test.mjs  ·  o que o contrato promete e dá para conferir sem navegador */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {icone, nomes} from '../pr-icones.js';

const raiz = new URL('../', import.meta.url), le = (n) => readFileSync(new URL(n, raiz), 'utf8');
const css = le('pr-ui.css'), limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
const bloco = (sel) => { const i = limpo.indexOf(sel + '{'); assert.ok(i >= 0, sel); return limpo.slice(i, limpo.indexOf('}', i)); };
const tokens = (b) => Object.fromEntries([...b.matchAll(/(--pr-[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1].slice(5), m[2]]));
const base = tokens(bloco('.pr')), lilas = {...base, ...tokens(bloco('.pr [data-luz=lilas]'))}, dojo = {...base, ...tokens(bloco('.pr [data-luz=dojo]'))};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('texto com pelo menos 4,5:1 nas três luzes', () => {
  const falhas = [];
  for (const [nome, t] of Object.entries({base, lilas, dojo}))
    for (const [f, b] of [['tinta', 'papel'], ['tinta', 'menta'], ['tinta-2', 'papel'], ['tinta-2', 'menta'], ['cor', 'papel'], ['cor-funda', 'cor-clara'], ['papel', 'cor'], ['certo', 'certo-clara'], ['alerta', 'alerta-clara'], ['erro', 'papel'], ['erro-funda', 'erro-clara'], ['sol-tinta', 'sol-clara']]) {
      const r = razao(rgb(t[f]), rgb(t[b])); if (r < 4.5) falhas.push(`${nome}: ${f} sobre ${b} = ${r.toFixed(2)}`);
    }
  assert.deepEqual(falhas, []);
});
test('foco com pelo menos 3:1 sobre as superfícies', () => {
  for (const b of ['papel', 'menta', 'cor-clara']) assert.ok(razao(rgb(base.foco), rgb(base[b])) >= 3, b);
});
test('golpe: letra branca com 4,5:1 nas 18 cores de tipo', () => {
  const cores = [...le('previa/telas.js').match(/const COR = \{([^}]+)\}/)[1].matchAll(/(\w+): '(#\w{6})'/g)], e = rgb('#12302d'), k = +limpo.match(/\.pr-golpe\{[^}]*var\(--c\) (\d+)%,#12302d/)[1] / 100, falhas = [];
  assert.equal(cores.length, 18);
  for (const [, n, h] of cores) { const c = rgb(h).map((v, i) => v * k + e[i] * (1 - k)), r = razao([255, 255, 255], c); if (r < 4.5) falhas.push(`${n} ${r.toFixed(2)}`); }
  assert.deepEqual(falhas, []);
});
test('nenhum seletor global: tudo passa por .pr', () => {
  const sem = limpo.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@(container|media|supports)[^{]+\{/g, '');
  const ruins = [...sem.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter(Boolean)
    .flatMap((s) => { const l = []; let n = 0, a = ''; for (const c of s) { if (c === '(') n++; if (c === ')') n--; if (c === ',' && !n) { l.push(a); a = ''; } else a += c; } return [...l, a]; })
    .map((s) => s.trim()).filter((s) => !/^\.pr(?![a-z])/.test(s));
  assert.deepEqual(ruins, []);
});
test('toda variável usada no kit existe', () => {
  const tem = new Set([...limpo.matchAll(/(--pr-[\w-]+)\s*:/g)].map((m) => m[1]));
  const falta = [...limpo.matchAll(/var\((--pr-[\w-]+)\s*([,)])/g)].filter((m) => m[2] === ')' && !tem.has(m[1])).map((m) => m[1]);
  assert.deepEqual([...new Set(falta)], []);
});
test('movimento reduzido desliga animação e transição; fundo anda em 60 s', () => {
  assert.match(limpo, /prefers-reduced-motion:reduce\)\{[^}]*animation:none!important;transition:none!important/);
  assert.match(limpo, /animation:[^;}]*60s/);
});
test('toque: o alvo padrão tem 48 px', () => assert.match(limpo, /--pr-toque:48px/));
test('ícones: todos desenham e nome errado avisa', () => {
  assert.ok(nomes.length >= 40);
  for (const n of nomes) assert.match(icone(n), /^<svg[\s\S]*<\/svg>$/);
  assert.throws(() => icone('nao-existe'));
});
test('a pasta não leva arte nem print', () => {
  const anda = (d) => readdirSync(d).flatMap((n) => { const u = new URL(n, d); return statSync(u).isDirectory() ? anda(new URL(n + '/', d)) : [u.pathname]; });
  const l = anda(raiz); assert.deepEqual(l.filter((n) => /\.(png|jpe?g|webp|gif|svg|ttf|woff2?)$/i.test(n)), []);
  for (const n of l) if (!n.includes('/tests/')) assert.doesNotMatch(readFileSync(n, 'utf8'), /data:image\//, n);
});
test('peso do kit: no máximo 32 KB sem compactar', () => assert.ok(['pr-ui.css', 'pr-ui.js', 'pr-icones.js'].reduce((s, n) => s + statSync(new URL(n, raiz)).size, 0) <= 32 * 1024));
test('Meus cards: os cards de sempre vêm da página inicial, sem cópia nem peça do kit', () => {
  const l = readFileSync(new URL('previa/capitulos.js', raiz), 'utf8');
  assert.match(l, /index\.html/); assert.match(l, /attachShadow/); assert.doesNotMatch(l, /pr-bloco|beta\/assets\/art/);
  const inicio = readFileSync(new URL('../../index.html', raiz), 'utf8'); assert.equal([...inicio.matchAll(/class="mon chap/g)].length, 17);
});
