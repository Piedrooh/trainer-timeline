/* Regras da aba Expedições. Uso: node tools/test-ranch-expedicoes.cjs */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {Expedicoes, registroExpedicoes} = require('../expedicoes/expedicoes.js');
const ler = n => JSON.parse(fs.readFileSync(path.join(__dirname, '../expedicoes', n), 'utf8'));
const catalogo = ler('catalogo.json'), aptidoes = ler('aptidoes.json'), especies = JSON.parse(fs.readFileSync(path.join(__dirname, '../especies.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '../rancho.html'), 'utf8'), D = JSON.parse(html.match(/id="reserva-dados">([\s\S]*?)<\/script>/)[1]);
const ID = 'gruta-da-nascente', PEROLA = 'perola-de-agua-doce', novo = g => Expedicoes(catalogo, aptidoes, g);
const mon = (chave, nome = 'Exemplo') => ({id: 'ex-' + chave, nome, especie: nome, chave});
let n = 0; const teste = (nome, f) => { f(); n++; console.log('ok  ' + nome); };

teste('catálogo: um id por expedição e por descoberta, sem expedição de enfeite', () => {
  assert.deepEqual(catalogo.expedicoes.map(e => e.id), ['gruta-da-nascente', 'galerias-dos-fosseis', 'bosque-escondido']);
  for (const e of catalogo.expedicoes) { assert.match(e.id, /^[a-z0-9-]+$/); assert.equal(new Set(e.descobertas.map(d => d.id)).size, e.descobertas.length); }
  assert.throws(() => Expedicoes({expedicoes: [catalogo.expedicoes[0], catalogo.expedicoes[0]]}, aptidoes), /repetida/);
});
teste('catálogo separado dos 13 habitats', () => {
  assert.equal(Object.keys(D.cenas).length, 13);
  for (const e of catalogo.expedicoes) { assert.ok(!D.cenas[e.id]); assert.ok(D.cenas[e.entrada.area]); assert.ok(D.cenas[e.retorno.area]); }
});
teste('entrada e retorno: dá para chegar a pé desde todas as saídas da área', () => { for (const e of catalogo.expedicoes) {
  const c = D.cenas[e.entrada.area], m = c.m, bits = s => { const b = Buffer.from(s, 'base64'); return i => (b[i >> 3] >> (7 - (i & 7))) & 1; };
  const T = bits(m.b), F = m.f || m.a ? bits(m.f || m.a) : () => 0, em = (M, x, y) => { const a = Math.floor(x / m.g), b = Math.floor(y / m.g); return a < 0 || b < 0 || a >= m.mw || b >= m.mh ? 1 : M(b * m.mw + a); };
  /* mesma conta de livre() e molhado() em tools/tt.js, com a altura de um corpo grande */
  const livre = (x, y, r) => x >= r && x <= c.w - r && y >= r * 3 && y <= c.h - 2 && ![[0, 0], [-r, 0], [r, 0], [0, -r * .6], [-r * .7, -r * .5], [r * .7, -r * .5]].some(([a, b]) => em(T, x + a, y + b) || em(F, x + a, y + b));
  /* treinador (6) e corpo grande (20) */
  for (const [r, s] of Object.values(c.saidas).flatMap(s => [[6, s], [16, s]])) {
    const visto = new Set(), fila = []; for (let dx = -48; dx <= 48; dx += 4) for (let dy = -24; dy <= 80; dy += 4) { const x = Math.round((s[1] + dx) / 4) * 4, y = Math.round((s[2] + dy) / 4) * 4; if (livre(x, y, r) && !visto.has(x + ',' + y)) { visto.add(x + ',' + y); fila.push([x, y]); } }
    let perto = 1e9, volta = 1e9; while (fila.length) { const [x, y] = fila.pop(); perto = Math.min(perto, Math.hypot(x - e.entrada.x, y - e.entrada.y)); volta = Math.min(volta, Math.hypot(x - e.retorno.x, y - e.retorno.y)); for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const k = (x + a) + ',' + (y + b); if (!visto.has(k) && livre(x + a, y + b, r)) { visto.add(k); fila.push([x + a, y + b]); } } }
    assert.ok(perto <= (r === 6 ? e.entrada.raio : 60) && volta <= (r === 6 ? 12 : 60), `${e.id}, raio ${r}, saída ${s[0]}: ${perto} / ${volta}`);
  }
  const mapas = JSON.parse(fs.readFileSync(path.join(__dirname, '../previa/expedicoes-mapas/expedicoes.json'), 'utf8')).expedicoes.find(x => x.id === e.id);
  for (const k of ['x', 'y', 'raio']) assert.equal(e.entrada[k], mapas.entrada[k]); for (const k of ['x', 'y']) assert.equal(e.retorno[k], mapas.retorno[k]);
} });
teste('moradores fixos: todos têm espécie, e a forma certa', () => {
  const fixos = D.mons.filter(m => !m.npc).map(m => m.id); assert.deepEqual(new Set(Object.keys(aptidoes.moradores)), new Set(fixos));
  for (const k of Object.values(aptidoes.moradores)) assert.ok(aptidoes.conhecidas.includes(k), k);
  assert.equal(aptidoes.moradores['samurott-hisui'], '503/0001'); assert.equal(aptidoes.moradores['samurott-s'], '503');
});
teste('imagens e página: tudo o que o catálogo cita existe', () => {
  const l = JSON.stringify(catalogo).match(/img\/expedicoes\/(?:mapas\/)?[a-z-]+\.(?:webp|png)/g).concat('img/expedicoes/fx-bolha.png', 'img/expedicoes/fx-brilho.png', 'img/expedicoes/fx-mergulho.png', 'img/reserva/fx/baloes.png', 'img/reserva/fx/agua.png');
  for (const f of l) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  for (const f of ['expedicoes/expedicoes.js?v=', 'expedicoes/explorar.js?v=']) assert.ok(html.includes(f) && html.indexOf(f) < html.indexOf('.ranch.js"'), f);
});
teste('mapas no rancho: cópias em dia com a fonte, e tudo o que cada mapa usa está publicado', () => {
  const P = path.join(__dirname, '../previa/expedicoes-mapas/'), M = path.join(__dirname, '../img/expedicoes/mapas/'), js = fs.readFileSync(path.join(__dirname, '../expedicoes/explorar.js'), 'utf8'), X = JSON.parse(js.match(/window\.EXPLORAR_DADOS=(.*);\n/)[1]);
  for (const k of ['expedicao', 'desenho', 'tela']) assert.ok(js.includes(fs.readFileSync(P + 'motor/' + k + '.js', 'utf8')), k + '.js: rode publica.py');
  assert.equal(fs.readFileSync(path.join(__dirname, '../expedicoes/explorar.css'), 'utf8'), fs.readFileSync(P + 'motor/tela.css', 'utf8'));
  for (const f of fs.readdirSync(M).filter(f => !f.startsWith('marca-'))) assert.ok(fs.readFileSync(M + f).equals(fs.readFileSync(P + 'dados/' + f)), f + ': rode publica.py');
  assert.deepEqual(Object.keys(X.expedicoes), catalogo.expedicoes.map(e => e.id));
  for (const e of catalogo.expedicoes) for (const n of X.expedicoes[e.id].mapas) { const d = JSON.parse(fs.readFileSync(M + n + '.json', 'utf8')); for (const f of [d.chao, d.luz, ...d.fl.map(q => q[0]), ...(d.coberturas || []).map(q => q.img)]) if (f) assert.ok(fs.existsSync(M + f), f); for (const i of d.interacoes) if (i.item) assert.ok(e.descobertas.some(q => q.id === i.item), i.item); }
});
teste('Dig e Cut: vêm do golpe, e todo Pokémon do jogo tem resposta', () => {
  const x = novo(), pode = (id, k) => x.elegibilidade(id, mon(k)).pode;
  for (const k of ['445', '448', '25', '232']) assert.ok(pode('galerias-dos-fosseis', k), 'dig ' + k); for (const k of ['130', '129', '407']) assert.ok(!pode('galerias-dos-fosseis', k), 'dig ' + k);
  for (const k of ['214', '123', '407', '658']) assert.ok(pode('bosque-escondido', k), 'cut ' + k); for (const k of ['448', '130', '25']) assert.ok(!pode('bosque-escondido', k), 'cut ' + k);
});
teste('aptidões: toda espécie e forma do jogo tem resposta, e nenhuma chave é inventada', () => {
  const todas = especies.map(e => e[0] + (e.length > 6 ? '/' + e[6] : ''));
  assert.deepEqual(new Set(aptidoes.conhecidas), new Set(todas));
  for (const l of Object.values(aptidoes.habilidades)) { assert.ok(l.length); for (const k of l) assert.ok(todas.includes(k), k); }
});
teste('Dive vem do golpe, não do tipo', () => {
  const x = novo(), pode = k => x.elegibilidade(ID, mon(k)).pode;
  for (const k of ['658', '186', '130', '319']) assert.ok(pode(k), k);          // Greninja, Politoed, Gyarados, Sharpedo
  for (const k of ['249', '149', '614', '887']) assert.ok(pode(k), k);          // Lugia, Dragonite, Beartic, Dragapult: não são de Água
  for (const k of ['914', '129', '341', '748']) assert.ok(!pode(k), k);         // Quaquaval, Magikarp, Corphish, Toxapex: são de Água
  assert.ok(!pode('147'));                                                      // Dratini mora no Lago e não aprende
});
teste('forma: cada uma com os próprios golpes', () => {
  const x = novo();
  assert.deepEqual(x.elegibilidade(ID, mon('194')), {pode: true, motivo: 'aprende'});
  assert.deepEqual(x.elegibilidade(ID, mon('194/0002')), {pode: false, motivo: 'outra-forma'});   // Wooper de Paldea
  assert.deepEqual(x.elegibilidade(ID, mon('211/0001')), {pode: false, motivo: 'outra-forma'});   // Qwilfish de Hisui
  assert.ok(x.elegibilidade(ID, mon('503/0001')).pode);
});
teste('sem companheiro e espécie sem lista de golpes ficam bloqueados', () => {
  const x = novo();
  assert.equal(x.elegibilidade(ID, null).motivo, 'sem-companheiro');
  assert.equal(x.elegibilidade(ID, mon('9999')).motivo, 'sem-dados');
});
teste('todas as 1.083 entradas: apelido e id não mudam o resultado', () => {
  const x = novo(), s = new Set(aptidoes.habilidades.dive);
  for (const k of aptidoes.conhecidas) for (const nome of ['A', 'Dive']) assert.equal(x.elegibilidade(ID, {id: nome + Math.random(), nome, especie: nome, chave: k}).pode, s.has(k));
});
teste('segredo guardado: antes de achar, não sai nome nem figura', () => {
  const x = novo(); x.visita(ID, 5); const p = x.progresso(ID); assert.ok(p.visitou && !p.completa); assert.deepEqual(p.descobertas, [{achada: false}]); assert.doesNotMatch(JSON.stringify(p), /p[ée]rola/i);
});
teste('descoberta: uma vez só, com quem estava junto, e guarda e volta igual', () => {
  const x = novo(), a = mon('658', 'Neblina'); assert.ok(x.descobre(ID, PEROLA, a, 100)); assert.ok(!x.descobre(ID, PEROLA, mon('186', 'Coral'), 200));
  const p = x.progresso(ID); assert.ok(p.completa); assert.equal(p.descobertas[0].em, 100); assert.equal(p.descobertas[0].com.nome, 'Neblina');
  assert.deepEqual(novo(JSON.parse(JSON.stringify(x.copia()))).copia(), x.copia());
  assert.ok(!x.descobre(ID, 'outra', a, 1)); assert.ok(!x.descobre('outra', PEROLA, a, 1));
});
teste('registro estragado ou de versão futura não quebra nem vira conquista', () => {
  for (const g of [null, 7, {}, {version: 2, expedicoes: {[ID]: {visitou: 1}}}, {version: 1, expedicoes: {[ID]: {visitou: 'x', descobertas: {[PEROLA]: {em: 'ontem'}}}}}, {version: 1, expedicoes: {[ID]: null}}])
    assert.deepEqual(novo(g).copia(), {version: 1, expedicoes: {}});
});
teste('uma segunda expedição entra só pelo catálogo', () => {
  const b = JSON.parse(JSON.stringify(catalogo.expedicoes[0])); b.id = 'teste-dois'; b.requisito.habilidade = {id: 'golpe-de-teste', golpe: 0, nome: 'Teste'};
  const x = Expedicoes({version: 1, expedicoes: [catalogo.expedicoes[0], b]}, {...aptidoes, habilidades: {...aptidoes.habilidades, 'golpe-de-teste': ['25']}});
  assert.ok(x.elegibilidade('teste-dois', mon('25')).pode); assert.ok(!x.elegibilidade(ID, mon('25')).pode);
  x.descobre('teste-dois', PEROLA, null, 1); assert.ok(!x.progresso(ID).visitou);
});
teste('gravação protegida: futuro ou corrupção preserva bytes, quota falha fechada',()=>{
 for(const raw of ['{','{"version":2,"expedicoes":{}}',JSON.stringify({version:1,expedicoes:{[ID]:{visitou:1,descobertas:{[PEROLA]:{em:'x'}}}}})]){
  let atual=raw,w=0;const z=registroExpedicoes({getItem:()=>atual,setItem:(k,v)=>{w++;atual=v;}},'A',novo());assert(!z.read().ok);assert(!z.update(ID,null,null,1).ok);assert.equal(w,0);assert.equal(atual,raw);
 }
 const z=registroExpedicoes({getItem:()=>null,setItem:()=>{throw Error('quota');}},'A',novo());assert(!z.update(ID,null,null,1).ok);
});
teste('gravação isolada: descoberta única e ID de residente inteiro após evolução',()=>{
 const S=new Map(),store={getItem:k=>S.get(k)??null,setItem:(k,v)=>S.set(k,v)},a=registroExpedicoes(store,'A',novo()),b=registroExpedicoes(store,'B',novo()),c={...mon('658','Neblina'),id:'x'.repeat(160)};
 assert(a.update(ID,null,null,100).novo);assert(a.update(ID,PEROLA,c,200).novo);let v=a.read().data;
 assert.equal(v.expedicoes[ID].descobertas[PEROLA].com.id,c.id);assert(!a.update(ID,PEROLA,{...c,chave:'130',nome:'Evoluído'},300).novo);assert.deepEqual(a.read().data,v);assert.deepEqual(b.read().data,{version:1,expedicoes:{}});
});
console.log(n + ' testes passaram');
