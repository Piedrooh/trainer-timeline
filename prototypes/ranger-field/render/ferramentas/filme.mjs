/* Refaz preview/imagens: o passeio em GIF e a prancha de comparação.
   Precisa de ffmpeg e de @napi-rs/canvas instalado fora do repositório:
     npm i --prefix /tmp/qa @napi-rs/canvas
     QA=/tmp/qa node prototypes/ranger-field/render/ferramentas/filme.mjs */
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createCamera, createFieldRenderer, followCamera} from '../index.js';
import {createPasseio} from '../preview/passeio.js';
const {createCanvas, loadImage} = createRequire((process.env.QA || '/tmp/qa') + '/')('@napi-rs/canvas');
const at = (p) => new URL('../' + p, import.meta.url), map = JSON.parse(fs.readFileSync(at('fixtures/campo-prova.json'))), atlas = JSON.parse(fs.readFileSync(at('assets/atlas.json')));
const image = await loadImage(fs.readFileSync(at('assets/atlas.png'))), pasta = at('preview/imagens/').pathname;

async function gif(nome, W, H, zoom, secs, fps) {
  const tela = createCanvas(W * zoom, H * zoom), r = createFieldRenderer({canvas: tela, map, atlas, image, createCanvas}), p = createPasseio(map);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W * zoom}x${H * zoom}`, '-r', String(fps), '-i', '-',
    '-filter_complex', 'split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', pasta + nome], {stdio: ['pipe', 'inherit', 'inherit']});
  let cam = createCamera({zoom}), t = 0;
  for (let k = 0; k < secs * fps; k++) {
    for (let i = 0; i < Math.round(60 / fps); i++) { p.tick(1 / 60); cam = followCamera(cam, p.foco(), 1 / 60, {w: W, h: H}, map); t += 1000 / 60; }
    r.render(p.estado(cam), {time: t});
    if (!ff.stdin.write(Buffer.from(tela.getContext('2d').getImageData(0, 0, W * zoom, H * zoom).data))) await new Promise((ok) => ff.stdin.once('drain', ok));
  }
  ff.stdin.end(); await new Promise((ok) => ff.on('close', ok));
}

function prancha() {
  const A = (x, y, o = {}) => ({id: 't', sprite: 'exploradora', x, y, level: 0, zOffset: 0, direction: 0, animation: 'idle', ...o}), open = {casa: {state: 'open'}};
  const pares = [
    ['Árvore', [A(182, 238), 'atrás: a copa cobre'], [A(182, 256), 'na frente: corpo inteiro'], 200, 222],
    ['Casa', [A(112, 42), 'atrás: o telhado cobre'], [A(112, 104), 'na frente', null, 92], 96, 46],
    ['Porta', [A(88, 90), 'fechada'], [A(88, 90), 'aberta: batente cobre', open], 88, 78],
    ['Muro', [A(184, 114), 'atrás'], [A(184, 134), 'na frente'], 184, 112],
    ['Grama', [A(112, 172), 'curta: aparece a perna'], [A(112, 206), 'alta: cobre a perna', null, 200], 112, 176],
    ['Água', [A(352, 184, {direction: 0}), 'seco: sombra no chão'], [A(340, 222), 'rasa: meia perna e anéis', null, 206], 346, 184],
    ['Platô pelo norte', [A(330, 48, {direction: 0}), 'nível 0: para na borda'], [A(330, 68, {level: 1}), 'nível 1: em cima'], 330, 62],
    ['Platô pelos lados', [A(283, 90, {direction: 2}), 'oeste: para na borda'], [A(437, 90, {direction: 6}), 'leste: para na borda', null, null, 420], 300, 90],
    ['Escada', [A(352, 142, {direction: 4}), 'pé da escada, nível 0'], [A(352, 104, {level: 1, direction: 4}), 'alto, nível 1: a sombra segue'], 352, 118],
    ['Pulo', [A(240, 150, {direction: 2}), 'no chão'], [A(240, 150, {direction: 2, zOffset: 14}), 'a sombra fica'], 240, 138],
  ];
  const Z = 3, w = 96, h = 72, gap = 12, cap = 54, cols = 2, out = createCanvas(cols * (2 * w * Z + gap) + (cols + 1) * 24, Math.ceil(pares.length / cols) * (h * Z + cap + 24) + 24), g = out.getContext('2d');
  g.fillStyle = '#173f33'; g.fillRect(0, 0, out.width, out.height); g.imageSmoothingEnabled = false;
  pares.forEach(([nome, a, b, cx, cy], n) => {
    const X = 24 + (n % cols) * (2 * w * Z + gap + 24), Y = 24 + Math.floor(n / cols) * (h * Z + cap + 24);
    g.fillStyle = '#ffdf7c'; g.font = '700 20px "Trebuchet MS", "DejaVu Sans", sans-serif'; g.fillText(nome, X, Y + 18);
    [a, b].forEach(([ator, texto, objects, outroY, outroX], k) => {
      const c = createCanvas(w * Z, h * Z), r = createFieldRenderer({canvas: c, map, atlas, image, createCanvas});
      r.render({mapId: map.id, actor: ator, actors: [], objects: objects || {}, camera: {x: (outroX || cx) - w / 2, y: (outroY || cy) - h / 2, zoom: Z}});
      const x = X + k * (w * Z + gap); g.drawImage(c, x, Y + cap); g.fillStyle = '#f7efd9'; g.font = '16px "Trebuchet MS", "DejaVu Sans", sans-serif'; g.fillText(texto, x, Y + 44);
    });
  });
  fs.writeFileSync(pasta + 'comparacao.png', out.toBuffer('image/png'));
}
function parado(nome, W, H, zoom, trecho, secs) {
  const c = createCanvas(W * zoom, H * zoom), r = createFieldRenderer({canvas: c, map, atlas, image, createCanvas}), p = createPasseio(map); let cam = createCamera({zoom});
  p.vaiPara(trecho); for (let k = 0; k < secs * 60; k++) { p.tick(1 / 60); cam = followCamera(cam, p.foco(), 1 / 60, {w: W, h: H}, map); }
  r.render(p.estado(cam), {time: 900}); fs.writeFileSync(pasta + nome, c.toBuffer('image/png'));
}
prancha(); parado('computador.png', 427, 240, 3, 'escada', 2.6); parado('celular.png', 195, 300, 3, 'agua', 1.4);
if (process.argv[2] !== 'prancha') await gif('passeio.gif', 208, 136, 2, 39, 8);
