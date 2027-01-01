import assert from 'node:assert/strict';
import test from 'node:test';
import {createTelemetry} from '../index.js';
import {catalog} from './helpers.js';

test('conta por motivo e por espécie, também quando a resposta já estava guardada', () => {
  const telemetry = createTelemetry();
  const c = catalog({telemetry});
  for (let i = 0; i < 3; i++) { c.resolve(25); c.resolve(514); }
  c.resolve('128/0003');
  c.resolve(null);
  const r = telemetry.report();
  assert.deepEqual([r.total, r.status, r.dropped], [8, {real: 3, partial: 1, fallback: 4}, 0]);
  assert.deepEqual(r.reasons, {'bad-key': {count: 1, keys: ['(sem chave)']}, 'species-without-sheet': {count: 3, keys: ['514']}, 'unlisted-form': {count: 1, keys: ['128/0003']}});
});

test('a lista de chaves tem limite, e a contagem continua certa', () => {
  const telemetry = createTelemetry({maxKeys: 5});
  const c = catalog({telemetry});
  for (let i = 3000; i < 3020; i++) c.resolve(i);
  const r = telemetry.report();
  assert.deepEqual([r.reasons['unknown-species'].count, r.reasons['unknown-species'].keys.length, r.dropped], [20, 5, 15]);
});
