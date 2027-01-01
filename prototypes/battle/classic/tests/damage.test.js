/* As contas soltas, com os limites de cada faixa. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confusionDamage, hitChance, hitDamage, lowHpPower, residualDamage, staged, struggleRecoil, weightPower} from '../src/damage.js';

test('Flail: as seis faixas de HP, em 48 avos', () => {
  assert.deepEqual([1, 2, 4, 5, 9, 10, 16, 17, 32, 33, 48].map((hp) => lowHpPower(hp, 48)), [200, 150, 150, 100, 100, 80, 80, 40, 40, 20, 20]);
  assert.equal(lowHpPower(1, 700), 200, 'menos de 1/48 também é a faixa mais forte');
  assert.equal(lowHpPower(66, 97), 40, '32,6 em 48 fica em 32');
});

test('Grass Knot: as seis faixas de peso', () => {
  assert.deepEqual([1, 99, 100, 249, 250, 499, 500, 999, 1000, 1999, 2000, 9999].map(weightPower), [20, 20, 40, 40, 60, 60, 80, 80, 100, 100, 120, 120]);
});

test('precisão com estágios arredonda para baixo e para em 6', () => {
  assert.deepEqual([[70, 0, 0], [70, 1, 0], [70, 0, 1], [95, 0, 1], [100, 6, -6], [100, -6, 6], [85, 2, 1]].map((a) => hitChance(...a)), [70, 93, 52, 71, 300, 33, 113]);
});

test('atributo com estágio arredonda para baixo e nunca chega a zero', () => {
  assert.deepEqual([-6, -3, -1, 0, 1, 3, 6].map((n) => staged(101, n)), [25, 40, 67, 101, 151, 252, 404]);
  assert.equal(staged(1, -6), 1);
});

test('dano: mínimo 1, imune 0, e a metade exata do bônus de tipo desce', () => {
  const calm = {level: 50, power: 40, attack: 100, defense: 100, critical: false, roll: 100, stab: false, effect: 1, burned: false};
  assert.equal(hitDamage(calm), 19);
  assert.equal(hitDamage({...calm, stab: true}), 28);
  assert.equal(hitDamage({...calm, critical: true}), 28);
  assert.equal(hitDamage({...calm, burned: true}), 9);
  assert.equal(hitDamage({...calm, effect: 0}), 0);
  assert.equal(hitDamage({...calm, power: 250, attack: 9999, defense: 1, stab: true}), 1649838, 'floor(22 * 250 * 9999 / 50) + 2 = 1099892, e 1,5 disso');
  assert.equal(hitDamage({...calm, level: 1, power: 10, attack: 1, defense: 900, effect: 0.25}), 1);
});

test('condições e recuo: 1/8, 1/16, um quarto com meio para cima, e nunca zero', () => {
  assert.deepEqual([residualDamage('poison', 207), residualDamage('burn', 207), residualDamage('poison', 1), residualDamage('burn', 15)], [25, 12, 1, 1]);
  assert.deepEqual([201, 202, 203, 1].map(struggleRecoil), [50, 51, 51, 1]);
  assert.deepEqual([100, 85].map((roll) => confusionDamage({level: 50, attack: 100, defense: 100, roll})), [19, 16]);
  assert.equal(confusionDamage({level: 1, attack: 1, defense: 900, roll: 85}), 1);
});
