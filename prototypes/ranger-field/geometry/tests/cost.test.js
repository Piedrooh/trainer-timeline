import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, moveCircle} from '../index.js';
import {random} from './helpers.js';

/* Conta visitas em vez de medir tempo: o resultado é o mesmo em qualquer máquina. */
const bench = (cols, rows) => {
  const rnd = random(5);
  const cells = Array.from({length: rows}, () => Array.from({length: cols}, () => (rnd() < 0.2 ? '#' : '.')).join(''));
  return createWorld({width: cols * 16, height: rows * 16, cells: {rows: cells, legend: {'.': null, '#': 'full'}}});
};

function visits(w, actors, step) {
  const rnd = random(9);
  const probe = {cells: 0, shapes: 0};
  let asked = 0;
  while (asked < actors) {
    const from = {x: rnd() * w.width, y: rnd() * w.height};
    const r = moveCircle(w, {radius: 7}, from, {x: step, y: step / 2}, probe);
    if (r.status !== 'inside') asked++;
  }
  return {cells: probe.cells / actors, shapes: probe.shapes / actors};
}

test('o custo de uma consulta não cresce com o tamanho da região', () => {
  const small = visits(bench(32, 32), 500, 2);
  const large = visits(bench(512, 512), 500, 2);
  assert.ok(large.cells < 20 && large.shapes < 12, JSON.stringify(large));
  assert.ok(Math.abs(large.shapes - small.shapes) < 3);
});

test('cada corpo custa o mesmo com 100 ou com 500', () => {
  const w = bench(128, 128);
  const a = visits(w, 100, 2);
  const b = visits(w, 500, 2);
  assert.ok(Math.abs(a.cells - b.cells) < 3 && Math.abs(a.shapes - b.shapes) < 3);
});

test('deslocamento longo visita só o caminho, e para ao achar a parede', () => {
  const w = createWorld({width: 16000, height: 16000, shapes: [{id: 'muro', points: [{x: 400, y: 0}, {x: 416, y: 0}, {x: 416, y: 16000}, {x: 400, y: 16000}]}]});
  const far = {cells: 0, shapes: 0};
  moveCircle(w, {radius: 7}, {x: 8000, y: 50}, {x: 7000, y: 7000}, far);
  assert.ok(far.cells < 440 * 5, String(far.cells));
  const near = {cells: 0, shapes: 0};
  const r = moveCircle(w, {radius: 7}, {x: 40, y: 8000}, {x: 15000, y: 0}, near);
  assert.ok(r.x < 400 && near.cells < 120, String(near.cells));
});
