/* Regras da aba Expedições. Uso: node tools/test-ranch-expedicoes.cjs */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {Expedicoes} = require('../expedicoes/expedicoes.js');
const ler = n => JSON.parse(fs.readFileSync(path.join(__dirname, '../expedicoes', n), 'utf8'));
const catalogo = ler('catalogo.json'), aptidoes = ler('aptidoes.json'), especies = JSON.parse(fs.readFileSync(path.join(__dirname, '../especies.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '../rancho.html'), 'utf8'), D = JSON.parse(html.match(/id="reserva-dados">([\s\S]*?)<\/script>/)[1]);
const ID = 'gruta-da-nascente', PEROLA = 'perola-de-agua-doce', novo = g => Expedicoes(catalogo, aptidoes, g);
const mon = (chave, nome = 'Exemplo') => ({id: 'ex-' + chave, nome, especie: nome, chave});
let n = 0; const teste = (nome, f) => { f(); n++; console.log('ok  ' + nome); };

teste('catálogo: um id por expedição e por descoberta, sem expedição de enfeite', () => {
  assert.equal(catalogo.expedicoes.length, 1);
  for (const e of catalogo.expedicoes) { assert.match(e.id, /^[a-z0-9-]+$/); assert.equal(new Set(e.descobertas.map(d => d.id)).size, e.descobertas.length); }
  assert.throws(() => Expedicoes({expedicoes: [catalogo.expedicoes[0], catalogo.expedicoes[0]]}, aptidoes), /repetida/);
});
teste('catálogo separado dos 13 habitats', () => {
  assert.equal(Object.keys(D.cenas).length, 13);
  for (const e of catalogo.expedicoes) { assert.ok(!D.cenas[e.id]); assert.ok(D.cenas[e.entrada.area]); assert.ok(D.cenas[e.retorno.area]); }
});
teste('moradores fixos: todos têm espécie, e a forma certa', () => {
  const fixos = D.mons.filter(m => !m.npc).map(m => m.id); assert.deepEqual(new Set(Object.keys(aptidoes.moradores)), new Set(fixos));
  for (const k of Object.values(aptidoes.moradores)) assert.ok(aptidoes.conhecidas.includes(k), k);
  assert.equal(aptidoes.moradores['samurott-hisui'], '503/0001'); assert.equal(aptidoes.moradores['samurott-s'], '503');
});
teste('imagens e página: tudo o que o catálogo cita existe', () => {
  const l = JSON.stringify(catalogo).match(/img\/expedicoes\/[a-z-]+\.(?:webp|png)/g).concat('img/expedicoes/fx-bolha.png', 'img/expedicoes/fx-brilho.png', 'img/expedicoes/fx-mergulho.png', 'img/reserva/fx/baloes.png', 'img/reserva/fx/neblina.png', 'img/reserva/fx/agua.png');
  for (const f of l) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  assert.ok(html.indexOf('expedicoes/expedicoes.js?v=') < html.indexOf('.ranch.js"'));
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
teste('carta: cada trecho aparece uma vez, com a anotação dele, e o segredo fica fora', () => {
  const x = novo(), z = x.progresso(ID); assert.deepEqual(z.descobertas, [{achada: false}]); assert.equal(z.trechos.length + z.anotacoes.length, 0);
  assert.ok(x.viu(ID, 'chegada', 5)); assert.ok(!x.viu(ID, 'chegada', 9)); assert.ok(!x.viu(ID, 'inventado', 9));
  const p = x.progresso(ID); assert.ok(p.visitou && !p.completa); assert.deepEqual(p.trechos.map(t => t.id), ['chegada']); assert.equal(p.anotacoes.length, 1);
  for (const t of x.uma(ID).carta.trechos) x.viu(ID, t.id, 6); assert.equal(x.progresso(ID).anotacoes.length, 4); assert.ok(!x.progresso(ID).completa);
  assert.doesNotMatch(JSON.stringify(x.progresso(ID)), /p[ée]rola/i);
});
teste('carta e anotações: ids únicos, e todo ponto dentro do desenho', () => {
  for (const e of catalogo.expedicoes) { const t = e.carta.trechos.map(t => t.id); assert.equal(new Set(t).size, t.length); for (const n of e.anotacoes) assert.ok(t.includes(n.trecho)); for (const q of [...e.carta.trechos.map(t => [t.x, t.y]), e.carta.entrada, ...e.descobertas.map(d => d.carta)]) assert.ok(q[0] >= 0 && q[1] >= 0 && q[0] <= e.carta.w && q[1] <= e.carta.h); }
});
teste('descoberta: uma vez só, com quem estava junto, e guarda e volta igual', () => {
  const x = novo(), a = mon('658', 'Neblina'); assert.ok(x.descobre(ID, PEROLA, a, 100)); assert.ok(!x.descobre(ID, PEROLA, mon('186', 'Coral'), 200));
  const p = x.progresso(ID); assert.ok(p.completa); assert.equal(p.descobertas[0].em, 100); assert.equal(p.descobertas[0].com.nome, 'Neblina');
  assert.deepEqual(novo(JSON.parse(JSON.stringify(x.copia()))).copia(), x.copia());
  assert.ok(!x.descobre(ID, 'outra', a, 1)); assert.ok(!x.descobre('outra', PEROLA, a, 1));
});
teste('registro estragado ou de versão futura não quebra nem vira conquista', () => {
  for (const g of [null, 7, {}, {version: 2, expedicoes: {[ID]: {visitou: 1}}}, {version: 1, expedicoes: {[ID]: {visitou: 'x', trechos: ['nada'], descobertas: {[PEROLA]: {em: 'ontem'}}}}}, {version: 1, expedicoes: {[ID]: null}}])
    assert.deepEqual(novo(g).copia(), {version: 1, expedicoes: {}});
});
teste('uma segunda expedição entra só pelo catálogo', () => {
  const b = JSON.parse(JSON.stringify(catalogo.expedicoes[0])); b.id = 'teste-dois'; b.requisito.habilidade = {id: 'golpe-de-teste', golpe: 0, nome: 'Teste'};
  const x = Expedicoes({version: 1, expedicoes: [catalogo.expedicoes[0], b]}, {...aptidoes, habilidades: {...aptidoes.habilidades, 'golpe-de-teste': ['25']}});
  assert.ok(x.elegibilidade('teste-dois', mon('25')).pode); assert.ok(!x.elegibilidade(ID, mon('25')).pode);
  x.descobre('teste-dois', PEROLA, null, 1); assert.ok(!x.progresso(ID).visitou);
});
console.log(n + ' testes passaram');
