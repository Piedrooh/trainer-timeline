/* Catálogo: o que é recusado antes de qualquer missão começar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {openStory, validateCatalog} from '../index.js';
import {A, CATALOG, MemoryStorage, catalogWith, fakeLocks} from './helpers.js';

function refused(change, pattern) {
  const {ok, errors} = validateCatalog(catalogWith(change));
  assert.equal(ok, false);
  assert.match(errors.join('\n'), pattern);
}

test('a campanha de teste é válida', () => assert.deepEqual(validateCatalog(CATALOG), {ok: true, errors: []}));

test('pré-requisitos em ciclo são recusados, com o caminho do ciclo', () => {
  refused((c, q) => { q['principal-um'].requires.quests = ['principal-um']; }, /ciclo: missão principal-um → missão principal-um/);
  refused((c, q) => { q['lateral-horta'].requires.quests = ['lateral-eco']; }, /ciclo/);
  /* por flag: quem liga a flag é quem precisa dela */
  refused((c, q) => { q['lateral-horta'].requires.flags = ['horta-viva']; }, /ciclo: missão lateral-horta → missão lateral-horta/);
  /* por capítulo: o capítulo 1 só abriria com algo do capítulo 2 */
  refused((c) => { c.chapters[0].requires.quests = ['principal-dois']; }, /ciclo.*capítulo capitulo-um/);
  refused((c, q) => { c.chapters[1].requires.quests = ['principal-dois']; }, /ciclo/);
});

test('referências inválidas são recusadas', () => {
  refused((c, q) => { q['principal-dois'].requires.quests = ['nao-existe']; }, /missão desconhecida "nao-existe"/);
  refused((c, q) => { q['lateral-eco'].requires.flags = ['nao-existe']; }, /flag desconhecida "nao-existe"/);
  refused((c) => { c.chapters[1].requires.flags = ['nao-existe']; }, /capitulo-dois.*flag desconhecida/);
  refused((c, q) => { q['lateral-horta'].chapterId = 'capitulo-nove'; }, /capítulo desconhecido "capitulo-nove"/);
  refused((c, q) => { q['lateral-horta'].setsFlags = ['nao-declarada']; }, /flag não declarada/);
  refused((c) => { c.flags.push('orfa'); }, /nenhuma missão liga "orfa"/);
  refused((c, q) => { q['principal-um'].steps[1].requires = ['consertar']; }, /só etapas anteriores/);
});

test('visitar um lugar não é etapa nem pré-requisito', () => {
  for (const type of ['visit', 'enter', 'trigger', 'render']) refused((c, q) => { q['principal-um'].steps[0].type = type; }, /visitar um lugar não é etapa/);
  refused((c, q) => { q['principal-dois'].requires = {quests: [], flags: [], visited: ['torre-teste']}; }, /precisa de quests e flags/);
});

test('a campanha nunca depende de missão opcional', () => {
  refused((c, q) => { q['principal-dois'].requires.quests = ['lateral-horta']; }, /não pode depender da missão opcional "lateral-horta"/);
  refused((c, q) => { q['principal-dois'].requires.flags = ['horta-viva']; }, /"horta-viva" só vem de missão opcional/);
  refused((c) => { c.chapters[1].requires.flags = ['horta-viva']; }, /só vem de missão opcional/);
  /* se uma principal também liga a flag, pode */
  assert.equal(validateCatalog(catalogWith((c, q) => { q['principal-um'].setsFlags.push('horta-viva'); q['principal-dois'].requires.flags = ['horta-viva']; })).ok, true);
});

test('principal tem capítulo e não repete; capítulo tem principal', () => {
  refused((c, q) => { q['principal-um'].chapterId = null; }, /precisa de capítulo/);
  refused((c, q) => { q['principal-um'].repeatPolicy = 'repeatable'; }, /sempre "once"/);
  refused((c) => { c.chapters.push({id: 'capitulo-tres', title: 'Vazio', requires: {quests: [], flags: []}}); }, /capitulo-tres": precisa de uma missão principal/);
});

test('recompensa por execução só quando a repetição é declarada, e nunca para desbloqueio permanente', () => {
  refused((c, q) => { q['lateral-horta'].rewards[0].grant = 'perRun'; }, /"perRun" só para souvenir/);
  refused((c, q) => { q['lateral-ronda'].rewards[0].grant = 'perRun'; }, /"perRun" só para souvenir/);
  refused((c, q) => { q['lateral-ronda'].repeatPolicy = 'once'; }, /"perRun" só para souvenir/);
});

test('campo a mais, a menos, ID torto ou repetido: recusado com o lugar do erro', () => {
  refused((c) => { c.extra = 1; }, /campos esperados/);
  refused((c) => { c.schemaVersion = 1; }, /só a versão 2/);
  refused((c) => { c.quests = []; }, /pelo menos uma missão/);
  refused((c, q) => { q['lateral-horta'].id = 'Lateral Horta'; }, /quests\[3\]\.id/);
  refused((c, q) => { q['lateral-horta'].id = 'ilha-farol'; }, /quests\[3\]\.id: inválido ou repetido/);
  refused((c, q) => { delete q['lateral-horta'].claim; }, /quests\[3\]: campos esperados/);
  refused((c, q) => { q['lateral-horta'].revision = 0; }, /revision/);
  refused((c, q) => { q['principal-um'].steps = []; }, /steps: lista de 1 a/);
  refused((c, q) => { q['principal-um'].steps[0].targets = []; }, /targets/);
  for (const junk of [null, 1, 'x', [], {}, {quests: 1}]) assert.equal(validateCatalog(junk).ok, false);
});

test('catálogo inválido não abre sessão e explica por quê; mexer no JSON depois não muda as regras', () => {
  const storage = new MemoryStorage(), bad = catalogWith((c, q) => { q['principal-um'].requires.quests = ['principal-um']; });
  const result = openStory({storage, locks: fakeLocks(), catalog: bad, ...A});
  assert.equal(result.reason, 'invalid-catalog');
  assert.match(result.errors[0], /ciclo/);
  const catalog = structuredClone(CATALOG), {session} = openStory({storage, locks: fakeLocks(), catalog, ...A});
  catalog.quests[1].requires.quests = []; catalog.chapters[1].requires.flags = [];
  assert.equal(session.view().quests[1].status, 'locked');
});
