import test from 'node:test';
import assert from 'node:assert/strict';
import {BANDS, orderItems} from '../index.js';
import {seeded} from './apoio.js';

const layer = (id, kind, o = {}) => ({id, kind, rank: {ground: 0, face: 2, surface: 6, foreground: 7}[kind], level: 0, depth: kind === 'ground' ? -Infinity : kind === 'foreground' ? Infinity : 0, seq: 0, layer: {id}, ...o});
const who = (id, depth, o = {}) => ({id, kind: 'actor', rank: 5, level: 0, depth, seq: 0, ...o});
const shuffle = (list, r) => list.map((v) => [r(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const plan = {layers: {ceu: {group: 0, band: 'backdrop'}, chao: {group: 0, band: 'base'}, flor: {group: 0, band: 'detail-low'}, trilha: {group: 0, band: 'detail-high'}, copa: {group: 0, band: 'over'},
  ponte: {group: 1, band: 'base'}, viga: {group: 1, band: 'over'}}, levels: {0: 0, 1: 1}, above: ['pidgey']};

test('faixas fixas do fundo para a frente, atores pela linha do pé e exceção declarada por cima de tudo', () => {
  const want = ['ceu', 'chao', 'flor', 'trilha', 'sombra:chao', 'a', 'b', 'copa', 'pidgey'];
  const list = [layer('ceu', 'ground', {seq: 9}), layer('chao', 'ground'), layer('flor', 'ground'), layer('trilha', 'ground'), {id: 'sombra:chao', kind: 'shade', rank: 1, level: 0, depth: -Infinity, seq: 0}, who('a', 50), who('b', 51), layer('copa', 'foreground'), who('pidgey', 3)];
  const r = seeded(1); for (let k = 0; k < 200; k++) assert.deepEqual(orderItems(shuffle(list, r), plan).map((q) => q.id), want);
  assert.deepEqual([...BANDS].slice(-3), ['sorted', 'over', 'above-over']);
});

test('dois grupos: a cobertura do andar de baixo não cobre quem está em cima', () => {
  const list = [layer('chao', 'ground'), who('baixo', 90), layer('copa', 'foreground'), layer('ponte', 'ground', {level: 1}), who('cima', 10, {level: 1}), layer('viga', 'foreground', {level: 1})];
  const r = seeded(2); for (let k = 0; k < 100; k++) assert.deepEqual(orderItems(shuffle(list, r), plan).map((q) => q.id), ['chao', 'baixo', 'copa', 'ponte', 'cima', 'viga']);
});

test('empates: objeto, passo, ator e, entre iguais, o id', () => {
  const list = [who('b', 50), who('a', 50), {id: 'a~1', kind: 'step', rank: 4.5, level: 0, depth: 50, seq: 0}, {id: 'placa:corpo', kind: 'object', rank: 4, level: 0, depth: 50, seq: 3}];
  const r = seeded(4); for (let k = 0; k < 50; k++) assert.deepEqual(orderItems(shuffle(list, r)).map((q) => q.id), ['placa:corpo', 'a~1', 'a', 'b']);
});

test('objeto também pode fugir da ordem, e a lista de quem chama fica como estava', () => {
  const list = Object.freeze([{id: 'pidgey:asa', kind: 'object', rank: 4, level: 0, depth: 1, seq: 0}, layer('copa', 'foreground'), who('pidgey:asa', 5)]), copy = [...list];
  assert.deepEqual(orderItems(list, plan).map((q) => q.kind), ['actor', 'foreground', 'object']); assert.deepEqual([...list], copy);
});
