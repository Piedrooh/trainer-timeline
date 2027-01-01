/* Grava preview/imagens/passeio.gif jogando o preview num DOM simulado (ver testes/preview.test.cjs) e montando com ffmpeg.
   NODE_PATH=/tmp/qa/node_modules node prototypes/ilha/world/ferramentas/filme.cjs pasta-temporaria */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { abre } = require('../testes/preview.test.cjs');
const T = process.argv[2], OUT = path.join(__dirname, '../preview/imagens/passeio.gif'), P = {}; JSON.parse(fs.readFileSync(path.join(__dirname, '../world.json'))).maps.forEach(m => P[m.id] = m);
(async () => {
  fs.mkdirSync(T, { recursive: true }); const X = await abre(400, 260, 1), { S } = X; let n = 0; const FPS = 7.5, grava = () => fs.writeFileSync(`${T}/${String(n++).padStart(4, '0')}.png`, X.png()), ent = (m, i) => P[m].entities.find(e => e.id === i);
  const roda = (s, fim) => { for (let i = 0; i < s * 60; i++) { X.quadro(); if (i % (60 / FPS) === 0) grava(); if (fim && fim()) break; } }, leva = (x, y, s) => { S.toque(x, y); const m = S.id; roda(s, () => !S.rota || S.id !== m); }, pula = (m, p) => { S.vai(m, p); roda(.3); }, usa = () => { X.quadro(); X.$('usa').click(); roda(1.3); };
  roda(.5); leva(540, 300, 2.2); pula('cais-enseada', { x: 552, y: 190 }); leva(540, 6, 4); roda(.4); let e = ent('vila-mares', 'npc-pescador'); pula('vila-mares', { x: 552, y: 720 }); leva(e.x + 20, e.y + 8, 3); usa();
  let a = P['mata-nascente'].shortcuts[0]; X.marca('g-cut', true); pula('mata-nascente', { x: a.from.x, y: a.from.y + 40 }); leva(a.from.x, a.from.y, 2); usa(); leva(a.to.x, a.to.y - 20, 2); pula('mata-nascente', { x: 250, y: 312 }); leva(470, 312, 3);
  pula('ruinas-guardiao', { x: 576, y: 480 }); leva(576, 275, 3.4);
  e = ent('costa-piscinas', 'caixa-praia'); pula('costa-piscinas', { x: e.x + 90, y: e.y + 30 }); leva(e.x + 14, e.y + 16, 2); usa(); a = P['costa-piscinas'].shortcuts[0]; X.marca('g-dive', true); leva(a.from.x, a.from.y, 3); usa();
  const f = P['costa-piscinas'].doors.find(d => d.requires); S.passos['peca-a'] = S.passos['peca-b'] = 1; pula('costa-piscinas', { x: 768, y: 520 }); leva(f.x, f.y + 6, 5); roda(.3); leva(288, 158, 4); usa();
  e = ent('observatorio-mare', 'npc-pesquisador'); pula('observatorio-mare', { x: 528, y: 520 }); leva(e.x + 22, e.y + 8, 3.4); usa();
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', T + '/%04d.png', '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', OUT]); console.log(n, 'quadros', (fs.statSync(OUT).size / 1e6).toFixed(1) + ' MB');
})();
