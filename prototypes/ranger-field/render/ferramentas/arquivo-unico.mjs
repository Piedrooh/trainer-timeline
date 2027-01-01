/* Junta a prévia num HTML só, que abre sem servidor:  node ferramentas/arquivo-unico.mjs saida.html
   Cada módulo vira uma função com escopo próprio, então nomes iguais em arquivos diferentes não se misturam. */
import fs from 'node:fs';
const root = new URL('../', import.meta.url), txt = (p) => fs.readFileSync(new URL(p, root), 'utf8'), out = process.argv[2];
if (!out) throw new Error('diga o arquivo de saída');
const order = [], seen = new Set();
const names = (s) => s.split(',').map((q) => q.trim()).filter(Boolean);
function add(path) {
  if (seen.has(path)) return;
  seen.add(path);
  const from = (q) => new URL(q, new URL(path, root)).href.slice(root.href.length), give = [];
  let js = txt(path), need = '';
  js = js.replace(/^(import|export) \{([^}]*)\} from '([^']+)';\n/gm, (_, kind, list, q) => {
    const f = from(q); add(f);
    if (kind === 'export') { for (const n of names(list)) give.push(`${n}: M[${JSON.stringify(f)}].${n}`); return ''; }
    need += `const {${list.replace(/ as /g, ': ')}} = M[${JSON.stringify(f)}];\n`; return '';
  });
  js = js.replace(/^export (?=(?:async )?(?:const|let|function|class) ([\w$]+))/gm, (_, n) => { give.push(n); return ''; }).replaceAll('import.meta.url', 'document.baseURI');
  if (/^(import|export) /m.test(js)) throw new Error('não sei juntar ' + path);
  order.push(`/* ---- ${path} ---- */\nM[${JSON.stringify(path)}] = (() => {\n${need}${js}\nreturn {${give.join(', ')}};\n})();`);
}
add('preview/preview.js');
const data = JSON.stringify({map: JSON.parse(txt('fixtures/campo-prova.json')), atlas: JSON.parse(txt('assets/atlas.json')), image: 'data:image/png;base64,' + fs.readFileSync(new URL('assets/atlas.png', root)).toString('base64')}).replaceAll('<', '\\u003c');
const html = txt('index.html').replace(/<link rel="stylesheet"[^>]*>/, () => '<style>\n' + txt('preview/preview.css') + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>globalThis.CAMPO_DADOS = ${data};</script>\n<script>{\n'use strict';\nconst M = {};\n${order.join('\n')}\n}</script>`);
fs.writeFileSync(out, html); console.log(out, Math.round(html.length / 1024) + ' KB, ' + order.length + ' módulos');
