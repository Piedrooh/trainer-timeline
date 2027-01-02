/* Conferência manual num Chromium de verdade: as mesmas cenas, desenhadas lá e no canvas de mentira, têm de dar os mesmos bytes.
   A multiplicação da sombra pode arredondar 1 tom para o lado, conforme o modo de desenho do navegador; isso é contado à parte.
   Não entra em node --test, porque precisa do playwright-core e de um Chromium, que não são dependência daqui:
     PLAYWRIGHT=/caminho/node_modules/playwright-core CHROMIUM=/caminho/chromium node tests/navegador.mjs */
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {grassRules, rules, openField} from './campo.js';
import {profiles, seeded} from './apoio.js';

const GRASS = process.argv.includes('--grama');   /* com --grama, a grama alta do Almia (R2); sem ele, a moita presa ao pé (R1) */
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT), F = await openField({grass: GRASS}), {who, map, atlas, catalog} = F;
const scenes = [];
/* cada cena é uma sequência curta; compara o último quadro */
const walk = (name, view, n, make) => scenes.push({name, view, frames: Array.from({length: n}, (_, k) => { const actors = make(k); return {time: k * 16, state: F.state(actors, view.camera), input: F.input(actors, k * 16), actors}; })});
for (let d = 0; d < 8; d++) walk('grama, direção ' + d, {w: 200, h: 160, camera: {x: 50.3, y: 180.6, zoom: 2}}, 14, (k) => [who('t', 84 + k, 214, {direction: d}), who('g', 110, 222 + k * .7, {profile: 'grande', shaded: true})]);
for (const zoom of [1, 2, 3, 4, 5]) walk('zoom ' + zoom, {w: 90 * zoom, h: 70 * zoom, camera: {x: 170.37, y: 110.81, zoom}}, 20, (k) => [who('t', 180 + k * 1.3, 154, {direction: 2}), who('s', 230, 150, {shaded: true})]);
walk('pulo', {w: 120, h: 100, camera: {x: 40, y: 170, zoom: 1}}, 10, (k) => [who('t', 90, 220, {jump: k})]);
walk('água', {w: 200, h: 120, camera: {x: 260, y: 180, zoom: 1}}, 30, (k) => [who('t', 300 + k * 1.4, 232, {direction: 2}), who('f', 396, 252, {shaded: true})]);
walk('voando sobre a água funda', {w: 160, h: 120, camera: {x: 320, y: 190, zoom: 1}}, 10, (k) => [who('v', 388 + k, 252, {profile: 'voador', jump: k, direction: 2}), who('f', 396, 262)]);
walk('platô e mapa todo', {w: 480, h: 320, camera: {x: 0, y: 0, zoom: 1}}, 12, (k) => [who('t', 352, 100 + k, {level: k < 6 ? 1 : 0}), who('a', 350, 46, {material: 'tallGrass', profile: 'grande'}), who('b', 200, 236, {material: 'tallGrass', profile: 'grande'}), who('c', 88, 112)]);

const mime = {'.js': 'text/javascript', '.png': 'image/png'}, mine = fileURLToPath(new URL('..', import.meta.url));
const b = await chromium.launch({executablePath: process.env.CHROMIUM, headless: true, args: (process.env.CHROMIUM_ARGS || '--no-sandbox').split(' ')}), page = await b.newPage(); const errors = [];
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.route('**/*', (r) => {
  const p = new URL(r.request().url()).pathname; if (p === '/') return r.fulfill({contentType: 'text/html', body: '<!doctype html><title>x</title>'});
  const f = p.startsWith('/a/') ? F.a.at(p.slice(3)) : mine + p.slice(3); return fs.existsSync(f) ? r.fulfill({contentType: mime[f.slice(f.lastIndexOf('.'))] || 'text/plain', body: fs.readFileSync(f)}) : r.fulfill({status: 204, body: ''});
});
await page.goto('http://campo.local/');
await page.evaluate(async ({catalog, rules, profiles, map, atlas, fx, w, h}) => {
  const A = await import('/a/index.js'), E = await import('/f/index.js'), image = new Image(); image.src = '/a/assets/atlas.png'; await image.decode();
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}), effectsImage = canvasOf(w, h); effectsImage.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(fx), (c) => c.charCodeAt(0)), w, h), 0, 0);
  window.open2 = (view) => { const canvas = canvasOf(view.w, view.h), r = A.createFieldRenderer({canvas, map, atlas, image}), e = E.createFieldEffects({catalog, rules, profiles}), bridge = E.createRenderBridge({effects: e, map, image, effectsImage, createCanvas: canvasOf}); return {canvas, step: (f, plain) => r.render(f.state, {time: f.time, extra: plain ? null : bridge.frame(e.update(f.input))})}; };
}, {catalog, rules: GRASS ? grassRules : rules, profiles, map, atlas, fx: Buffer.from(F.fxImage.data.buffer).toString('base64'), w: catalog.width, h: catalog.height});

let bad = 0, pixels = 0, near = 0;
for (const s of scenes) {
  const real = Buffer.from(await page.evaluate(({view, frames}) => { const t = open2(view); for (const f of frames) t.step(f); const d = t.canvas.getContext('2d').getImageData(0, 0, view.w, view.h).data; let o = ''; for (let k = 0; k < d.length; k += 8192) o += String.fromCharCode(...d.subarray(k, k + 8192)); return btoa(o); }, {view: s.view, frames: s.frames.map(({state, input, time}) => ({state, input, time}))}), 'base64');
  const kit = F.open(); let last; for (const f of s.frames) last = F.draw(f.actors, {...s.view, kit, time: f.time}); const soft = Buffer.from(last.canvas.data.buffer);
  let diff = 0; for (let k = 0; k < soft.length; k += 4) if (soft.readUInt32LE(k) !== real.readUInt32LE(k)) { if ([0, 1, 2, 3].every((c) => Math.abs(soft[k + c] - real[k + c]) <= (c < 3 ? 1 : 0))) near++; else diff++; }
  pixels += soft.length / 4; if (diff) { bad++; console.log('DIFERENTE', s.name, diff); }
}
console.log(`${scenes.length} cenas, ${pixels} pixels, ${near} a 1 tom de distância, ${bad} cenas com diferença maior, Chromium ${b.version()}`);
for (const [total, packed] of [[100, false], [500, false], [500, true]]) {
  const r = seeded(total), crowd = Array.from({length: total}, () => (packed ? [50 + r() * 80, 190 + r() * 60, 0, 0] : [40 + r() * 400, 30 + r() * 270, r() * 2 - 1, r() * 2 - 1]));
  const frames = Array.from({length: 90}, (_, k) => { const a = crowd.map(([x, y, u, v], n) => who('p' + n, Math.min(460, Math.max(20, x + u * k)), Math.min(310, Math.max(24, y + v * k)), {profile: ['pessoa', 'pequeno', 'grande'][n % 3], direction: n % 8, shaded: n % 5 === 0})); return {time: k * 16, state: F.state(a, {x: 0, y: 0, zoom: 2}), input: F.input(a, k * 16)}; });
  const ms = await page.evaluate((frames) => [true, false].map((plain) => { const t = open2({w: 960, h: 640}), out = []; for (const f of frames) { const t0 = performance.now(); t.step(f, plain); t.canvas.getContext('2d').getImageData(0, 0, 1, 1); out.push(performance.now() - t0); } return out.slice(20).sort((a, b) => a - b); }), frames);
  const say = (q) => `${q[35].toFixed(1)} / ${q[66].toFixed(1)}`;
  console.log(`${total} atores${packed ? ' todos na grama' : ''}, 960 x 640 em 2x, quadro inteiro (ms, mediana / p95): FIELD-A sozinha ${say(ms[0])}, com efeitos ${say(ms[1])} (sem janela e sem placa de vídeo)`);
}
if (errors.length) console.log('erros na página:', errors); await b.close(); process.exit(bad || errors.length ? 1 : 0);
