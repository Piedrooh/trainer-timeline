/* node --test tests/*.test.mjs  ·  o que o contrato promete e dá para conferir sem navegador */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {icone, nomes} from '../pr-icones.js';
import {roda} from '../pr-roda.js';

const raiz = new URL('../', import.meta.url), le = (n) => readFileSync(new URL(n, raiz), 'utf8');
const css = le('pr-ui.css'), limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
const bloco = (sel) => { const i = limpo.indexOf(sel + '{'); assert.ok(i >= 0, sel); return limpo.slice(i, limpo.indexOf('}', i)); };
const tokens = (b) => Object.fromEntries([...b.matchAll(/(--pr-[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1].slice(5), m[2]]));
const base = tokens(bloco('.pr,.pr-base')), lilas = {...base, ...tokens(bloco('.pr [data-luz=lilas]'))}, dojo = {...base, ...tokens(bloco('.pr [data-luz=dojo]'))};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('texto com pelo menos 4,5:1 nas três luzes', () => {
  const falhas = [];
  for (const [nome, t] of Object.entries({base, lilas, dojo}))
    for (const [f, b] of [['tinta', 'papel'], ['tinta', 'menta'], ['tinta-2', 'papel'], ['tinta-2', 'menta'], ['cor', 'papel'], ['cor-funda', 'cor-clara'], ['cor-funda', 'menta'], ['papel', 'cor'], ['certo', 'certo-clara'], ['alerta', 'alerta-clara'], ['erro', 'papel'], ['erro-funda', 'erro-clara'], ['sol-tinta', 'sol-clara']]) {
      const r = razao(rgb(t[f]), rgb(t[b])); if (r < 4.5) falhas.push(`${nome}: ${f} sobre ${b} = ${r.toFixed(2)}`);
    }
  assert.deepEqual(falhas, []);
});
test('foco com pelo menos 3:1 sobre as superfícies', () => {
  for (const b of ['papel', 'menta', 'cor-clara']) assert.ok(razao(rgb(base.foco), rgb(base[b])) >= 3, b);
});
test('botão suave, volta e escolhido: nada depende de verde claro ou dourado sozinho', () => {
  assert.match(limpo, /\.pr-bt\.suave\{[^}]*color:var\(--pr-cor-funda\)/);
  const seta = limpo.match(/\.pr-volta i\{[^}]*;color:(#\w{6})/)[1]; assert.ok(razao(rgb(seta), rgb(base.sol)) >= 4.5, 'seta da volta');
  for (const t of [base, lilas, dojo]) for (const b of ['papel', 'menta', 'cor-clara']) assert.ok(razao(rgb(t['sol-linha']), rgb(t[b])) >= 3, 'fio do escolhido sobre ' + b);
  assert.equal([...limpo.matchAll(/inset 0 0 0 2px var\(--pr-sol-linha\)/g)].length, 2);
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
test('toque: 48 px de padrão e nenhum alvo com menos de 44', () => {
  assert.match(limpo, /--pr-toque:48px/);
  for (const s of ['.pr-bt.curto', '.pr-filtro', '.pr-seg button', '.pr-volta', '.pr-ic.p i', '.pr-nome', '.pr-faz>i']) assert.ok(+bloco(s).match(/(?:min-)?height:(\d+)px/)[1] >= 44, s);
});
test('roda: de uma a seis ações, em qualquer ponto de qualquer tela, tudo cabe e nada se cobre', () => {
  const larg = [70, 92, 64, 62, 62, 104], falhas = []; let casos = 0;
  for (const [W, H] of [[320, 568], [360, 800], [390, 844], [800, 360], [568, 320], [1000, 560]]) for (let n = 0; n <= 6; n++) for (const corpo of [14, 40, 70])
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      const x = W * i / 10, y = H * j / 10, itens = larg.slice(0, n).map((l, k) => ({l, a: k === 5 ? 88 : 74})), nome = {l: 130, a: 44}, caixa = {e: x - 8, c: y - 8, d: W - x - 8, b: H - y - 8}, r = roda(itens, nome, caixa, corpo), onde = `${W}x${H} n${n} corpo ${corpo} em ${x},${y}`; casos++;
      const q = [...r.itens.map((p, k) => ({...p, ...itens[k]})), {...r.nome, ...nome}];
      for (const p of q) if (p.x - p.l / 2 < -caixa.e - .5 || p.x + p.l / 2 > caixa.d + .5 || p.y < -caixa.c - .5 || p.y + p.a > caixa.b + .5) { falhas.push('fora ' + onde); break; }
      /* cada ação é um círculo de 52 e um rótulo; o nome é uma pílula */
      const faz = (p) => ({c: [p.x, p.y + 26], r: {e: p.x - p.l / 2, d: p.x + p.l / 2, t: p.y + 55, b: p.y + p.a}}), rr = (p, o) => Math.min(p.d, o.d) - Math.max(p.e, o.e) > 1 && Math.min(p.b, o.b) - Math.max(p.t, o.t) > 1;
      const cr = ([x0, y0], p) => Math.hypot(x0 - Math.max(p.e, Math.min(p.d, x0)), y0 - Math.max(p.t, Math.min(p.b, y0))) < 25, f = q.slice(0, n).map(faz), nm = {e: r.nome.x - 65, d: r.nome.x + 65, t: r.nome.y, b: r.nome.y + 44};
      f.forEach((p, k) => { if (cr(p.c, nm) || rr(p.r, nm)) falhas.push('nome ' + onde); f.slice(k + 1).forEach((o) => { if (Math.hypot(p.c[0] - o.c[0], p.c[1] - o.c[1]) < 54 || rr(p.r, o.r) || cr(p.c, o.r) || cr(o.c, p.r)) falhas.push('cobre ' + onde); }); });
    }
  assert.ok(casos > 15000); assert.deepEqual(falhas.slice(0, 12), [], falhas.length + ' de ' + casos);
});
test('roda: no meio da tela abre para cima, com o nome embaixo', () => {
  const r = roda([{l: 92, a: 74}, {l: 70, a: 74}], {l: 130, a: 44}, {e: 190, c: 400, d: 190, b: 400}, 40);
  assert.ok(r.itens.every((p) => p.y < 0) && r.nome.y > 30 && r.itens[0].x === -r.itens[1].x);
});
test('kit: aviso só aceita ícone do kit, e o foco exige como fechar', () => {
  const js = le('pr-ui.js'); assert.match(js, /innerHTML = desenho\(icone\)/); assert.equal([...js.matchAll(/innerHTML/g)].length, 1); assert.match(js, /throw new TypeError/); assert.match(js, /\[inert\]/);
});
test('prévia: nada vem de outro servidor', () => { for (const n of ['pagina.js', 'telas.js', 'cena.js', 'capitulos.js', 'telas.css', 'index.html']) assert.doesNotMatch(le('previa/' + n), /https?:\/\/(?!www\.w3\.org)[a-z]/i, n); });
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
