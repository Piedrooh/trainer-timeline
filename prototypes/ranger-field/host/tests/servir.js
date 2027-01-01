/* Servidor local da página de teste: host desta branch, D01 e D03 lidos do git pelo SHA. Uso: node tests/servir.js [porta] */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {checkout, temp, D01, D03} from './reviewed.js';

const TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json'};
const roots = {host: fileURLToPath(new URL('..', import.meta.url)), core: checkout(D01, temp()), r1: checkout(D03[0], temp()), r2: checkout(D03[1], temp())};

export function serve(port = 8124) {
  const server = createServer(async (req, res) => {
    const [, name, ...rest] = decodeURIComponent(new URL(req.url, 'http://x').pathname).split('/'), root = roots[name], file = root && normalize(join(root, ...rest));
    try {
      if (!root || !file.startsWith(normalize(root + sep))) throw new Error('fora');
      const body = await readFile(file);
      res.writeHead(200, {'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2]) || 8124;
  await serve(port);
  process.on('SIGINT', () => process.exit());
  console.log(`http://localhost:${port}/host/tests/navegador.html\nOpções: ?ui=r1 usa a D03-R1; ?conta=b abre na conta B; &mergulho libera o mergulho.`);
}
