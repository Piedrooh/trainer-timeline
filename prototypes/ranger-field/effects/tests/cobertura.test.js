import test from 'node:test';
import assert from 'node:assert/strict';
import {coverBlits, hasContact, pickSize} from '../index.js';
import {actor, catalog, frame, make, profiles} from './apoio.js';

const one = (o) => frame(make(), 0, [actor('t', 50, 60, o)]).actors.get('t');
const kind = (o) => one(o).cover?.kind ?? null;

test('a moita liga só com as três condições juntas: material, contato e perfil', () => {
  for (const material of ['grass', 'painted', 'shallow', 'deep', 'ground', 'stone']) for (const grounded of [true, false]) for (const jump of [0, .2, 9]) for (const profile of Object.keys(profiles)) {
    const want = material === 'grass' && grounded && jump === 0 && profile !== 'voador';
    assert.equal(kind({material, grounded, jump, profile}) === 'foot-effect', want, [material, grounded, jump, profile].join());
  }
});

test('some no mesmo quadro em que sai, pula ou perde o chão, e volta no quadro em que pousa', () => {
  const fx = make(), on = (t, o) => frame(fx, t, [actor('t', 50 + t / 16, 60, o)]).actors.get('t').cover?.kind === 'foot-effect';
  assert.equal(on(0), true); assert.equal(on(16), true);
  assert.equal(on(32, {material: 'ground'}), false); assert.equal(on(48), true);
  assert.equal(on(64, {jump: .01}), false); assert.equal(on(80, {jump: 14}), false); assert.equal(on(96, {jump: .01}), false); assert.equal(on(112), true);
  assert.equal(on(128, {grounded: false}), false); assert.equal(on(144), true);
});

test('andar na beirada não deixa a moita presa: 400 trocas, sempre igual ao material do quadro', () => {
  const fx = make();
  for (let k = 0; k < 400; k++) { const material = (k * 7) % 3 ? 'ground' : 'grass', v = frame(fx, k * 16, [actor('t', 50 + (k % 2), 60, {material})]).actors.get('t'); assert.equal(v.cover?.kind === 'foot-effect', material === 'grass'); }
});

test('uma cobertura por vez: folha pintada, moita e linha d\'água nunca saem juntas', () => {
  assert.equal(kind({material: 'painted'}), 'strips'); assert.equal(one({material: 'painted'}).cover.front, undefined);
  assert.equal(kind({material: 'shallow'}), 'waterline'); assert.equal(kind({material: 'ground'}), null);
});

test('a moita acompanha o pé arredondado em qualquer fração, sem tremer contra o corpo', () => {
  for (let k = 0; k < 64; k++) { const x = 50 + k / 64, y = 60 - k / 64, v = one({x, y}).cover; assert.equal(v.bounds.x, Math.round(x) - 8); assert.equal(v.bounds.y, Math.round(y) - 9); }
});

test('largura: cobre a base do perfil, sem buraco, sem sobrepor e sem passar de um miolo', () => {
  const e = catalog.covers.moita;
  for (let footWidth = 1; footWidth <= 220; footWidth++) for (const f of [0, 1]) {
    const q = coverBlits(e, {...profiles.grande, footWidth}, f);
    for (const side of [q.back, q.front]) {
      let x = q.bounds.x; for (const b of side) { assert.equal(b.dx, x); x += b.w; assert.equal(b.dy, q.bounds.y); } assert.equal(x, q.bounds.x + q.bounds.w);
    }
    assert.ok(q.bounds.w >= footWidth && q.bounds.w < Math.max(13, footWidth + e.sizes[0].mid)); assert.ok(Math.abs(q.bounds.x * 2 + q.bounds.w) <= 1, 'centrada');
  }
});

test('altura: nunca passa do limite do perfil; a peça que não cabe desce inteira em vez de ser cortada', () => {
  const e = catalog.covers.moita;
  assert.equal(pickSize(e, 9), 1); assert.equal(pickSize(e, 8), 0); assert.equal(pickSize(e, 2), 0);
  for (let coverMax = 1; coverMax <= 20; coverMax++) { const q = coverBlits(e, {...profiles.pessoa, coverMax}, 0), s = e.sizes[pickSize(e, coverMax)]; assert.ok(-q.bounds.y <= coverMax); assert.equal(q.bounds.h, s.h); }
});

test('a folhagem mexe com a distância e para junto com o ator', () => {
  const fx = make(), f = (t, x) => frame(fx, t, [actor('t', x, 60)]).actors.get('t').cover.frame;
  assert.equal(f(0, 50), 0); assert.equal(f(16, 55), 0); assert.equal(f(32, 56), 1); assert.equal(f(5000, 56), 1); assert.equal(f(5016, 62), 0);
});

test('água: enche conforme anda, rasa até meia perna, funda até o corpo, e fora dela o corpo volta inteiro na hora', () => {
  const fx = make(); let x = 50, t = 0; const cut = (material, dx, jump = 0) => frame(fx, t += 16, [actor('t', x += dx, 60, {material, jump})]).actors.get('t').cover?.cut ?? 0;
  assert.equal(cut('ground', 0), 0);
  const into = []; for (let k = 0; k < 8; k++) into.push(cut('shallow', 1)); assert.deepEqual(into, [1, 2, 3, 4, 4, 4, 4, 4]);
  const deep = []; for (let k = 0; k < 12; k++) deep.push(cut('deep', 1)); assert.deepEqual(deep, [5, 6, 7, 8, 9, 10, 11, 12, 13, 13, 13, 13]);
  assert.equal(cut('deep', 0, 5), 8); assert.equal(cut('deep', 0, 20), 0); assert.equal(cut('deep', 0), 13);   /* o pulo tira o corpo da água */
  const back = []; for (let k = 0; k < 10; k++) back.push(cut('shallow', 1)); assert.deepEqual(back, [12, 11, 10, 9, 8, 7, 6, 5, 4, 4]);
  assert.equal(cut('ground', 1), 0);
  assert.equal(one({material: 'deep'}).cover.cut, 13);                                                          /* quem começa na água já começa dentro */
  assert.equal(kind({material: 'deep', profile: 'voador'}), null);
});

test('sombra do ator: só cor, só na zona e só em quem aceita', () => {
  assert.equal(one({}).tint, null); assert.deepEqual(one({shaded: true}).tint, [207, 207, 207]);
  const v = one({shaded: true}).cover; assert.ok([...v.back, ...v.front].every((b) => b.tint)); assert.ok(one({}).cover.front.every((b) => b.tint === null));
  assert.deepEqual(one({shaded: true}).cover.bounds, one({}).cover.bounds);
  assert.throws(() => make({shade: [1, 2, 300]}), {code: 'bad-shade'});
});

test('contato é conta exata', () => { assert.equal(hasContact({grounded: true, jump: 0}), true); assert.equal(hasContact({grounded: true, jump: 1e-9}), false); assert.equal(hasContact({grounded: false, jump: 0}), false); });
