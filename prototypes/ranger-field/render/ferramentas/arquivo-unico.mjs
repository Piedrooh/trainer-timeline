/* Junta a prévia num HTML só, que abre sem servidor:  node ferramentas/arquivo-unico.mjs saida.html */
import fs from 'node:fs';
const at = (p) => new URL('../' + p, import.meta.url), txt = (p) => fs.readFileSync(at(p), 'utf8'), out = process.argv[2];
if (!out) throw new Error('diga o arquivo de saída');
const js = ['src/projection.js', 'src/drawlist.js', 'src/camera.js', 'src/renderer.js', 'preview/passeio.js', 'preview/preview.js']
  .map((p) => `/* ---- ${p} ---- */\n` + txt(p).replace(/^import [\s\S]*?;\n/gm, '').replace(/^export /gm, '').replaceAll('import.meta.url', 'document.baseURI')).join('\n');
const data = JSON.stringify({map: JSON.parse(txt('fixtures/campo-prova.json')), atlas: JSON.parse(txt('assets/atlas.json')), image: 'data:image/png;base64,' + fs.readFileSync(at('assets/atlas.png')).toString('base64')}).replaceAll('<', '\\u003c');
const html = txt('index.html').replace(/<link rel="stylesheet"[^>]*>/, () => '<style>\n' + txt('preview/preview.css') + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>globalThis.CAMPO_DADOS = ${data};</script>\n<script>{\n${js}\n}</script>`);
fs.writeFileSync(out, html); console.log(out, Math.round(html.length / 1024) + ' KB');
