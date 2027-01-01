import assert from 'node:assert/strict';
import test from 'node:test';
import {catalog} from './helpers.js';

const c = catalog();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);

test('pequeno e aquático: Magikarp', () => {
  const p = c.resolve({dex: 129, habitat: 'lago'});
  assert.deepEqual([p.body.lw, p.body.ch, p.body.k], [26, 19, 1.56]);
  near(p.body.width, 40.56);
  assert.deepEqual({...p.locomotion}, {walk: 'sheet', swim: 'waterline', lava: null, fly: null, home: 'water'});
  assert.equal(p.companion.boat, 'alongside');
  const land = c.resolve({dex: 129, habitat: 'campo'});
  assert.deepEqual([land.locomotion.home, land.locomotion.swim, land.companion.boat], ['land', 'waterline', 'shore']);
  assert.notEqual(land.bodyVersion, p.bodyVersion);
});

test('o menor e os maiores do cadastro', () => {
  const all = c.keys().map(c.resolve).filter((p) => p.status === 'real').sort((a, b) => a.body.width - b.body.width);
  assert.equal(all[0].name, 'Drifloon');
  near(all[0].body.width, 11.05);
  assert.equal(all[0].ranch.radius, 4);
  assert.deepEqual(all.slice(-5).map((p) => p.name), ['Onix', 'Dondozo', 'Eternatus', 'Guzzlord', 'Yveltal']);
  near(all.at(-1).body.width, 112.64);
  assert.equal(all.filter((p) => p.body.width < 17).length, 56);
  assert.equal(all.filter((p) => p.body.width > 78).length, 8);
});

test('voadores: pose de pairar, bater asas, folha de andar e quem só anda', () => {
  const fly = (k) => c.resolve(k).locomotion.fly;
  assert.deepEqual([fly(142), fly(16), fly(663), fly(6), fly(149), fly('145/0001'), fly(520)], ['hover', 'flap', 'walk-sheet', null, null, null, 'own-sheet']);
});

test('folha própria de nado e de lava não vale para shiny, como no rancho', () => {
  assert.equal(c.resolve(395).locomotion.swim, 'own-sheet');
  assert.equal(c.resolve({dex: 395, shiny: true}).locomotion.swim, 'waterline');
  assert.equal(c.resolve(324).locomotion.lava, 'own-sheet');
  assert.equal(c.resolve({dex: 324, shiny: true}).locomotion.lava, null);
});

test('forma alternativa tem corpo e tipos dela, não os da espécie', () => {
  const [kanto, alola] = [c.resolve(38), c.resolve('38/0001')];
  assert.notEqual(kanto.bodyVersion, alola.bodyVersion);
  assert.equal(alola.name, 'Alolan Ninetales');
  assert.equal(c.resolve({dex: 150, fm: 'armored'}).name, 'Armored Mewtwo');
  /* Wooper nada; o de Paldea é Venenoso e Terrestre, e não. */
  assert.deepEqual([c.resolve(194).locomotion.swim, c.resolve('194/0002').locomotion.swim], ['waterline', null]);
});

test('reserva: diz o motivo, usa o tamanho do rancho sem folha e não inventa voo', () => {
  const noSheet = c.resolve(516);
  assert.deepEqual([noSheet.status, [...noSheet.reasons], noSheet.source.body, noSheet.anchor, noSheet.locomotion.walk], ['fallback', ['species-without-sheet'], 'neutral', null, 'static']);
  assert.equal(noSheet.locomotion.swim, 'waterline', 'Simipour é de Água e o beta já o põe no Lago');
  const noWalk = c.resolve(733);
  assert.deepEqual([[...noWalk.reasons], noWalk.locomotion.fly], [['species-without-walk'], null]);
  const form = c.resolve('618/0001');
  assert.deepEqual([[...form.reasons], form.source.sheetKey, form.locomotion.swim], [['form-without-sheet'], '618', null]);
  const ghost = c.resolve(5000);
  assert.deepEqual([ghost.key, ghost.name, [...ghost.reasons], ghost.body.width, ghost.locomotion.swim, ghost.locomotion.fly], ['5000', null, ['unknown-species'], 22, null, null]);
  assert.deepEqual([...c.resolve('6/9999').reasons], ['unknown-form']);
  assert.equal(c.resolve('6/9999').body.width, c.resolve(6).body.width);
});

test('o morador da tela manda no tamanho, sem teto', () => {
  const p = c.resolve({dex: 181, live: {lw: 20, ch: 22, k: 1.4}});
  assert.deepEqual([p.status, p.source.body, p.body.k], ['real', 'live', 1.4]);
  assert.equal(c.resolve(181).body.k, 1.65, 'o catálogo sozinho daria outro tamanho');
  const huge = c.resolve({dex: 321, live: {lw: 900, ch: 700, k: 1.8}});
  near(huge.body.width, 1620);
  near(huge.ranch.radius, 518.4);
});

test('morador inteiro: pé, voo e água vêm dele; folha de nado e folha de terra dão versões diferentes', () => {
  const w = [88, 128, 4, [10, 14, 10, 14], [62, 62, 56, 56, 53, 56, 56, 62], 0];
  const land = c.resolve({dex: 130, live: {lw: 54, ch: 54, k: 1, n: 1, w}});
  const water = c.resolve({dex: 130, live: {lw: 53, ch: 35, k: 1, n: 1, sub: 1, w}});
  assert.deepEqual([land.locomotion.fly, land.locomotion.home, land.locomotion.swim, water.locomotion.swim], [null, 'water', 'waterline', 'submerged-sheet']);
  assert.deepEqual([...land.anchor.feet], w[4]);
  assert.notEqual(land.bodyVersion, water.bodyVersion);
  assert.equal(c.resolve(130).locomotion.fly, 'walk-sheet', 'o mesmo Gyarados, se viesse pelo card');
});
