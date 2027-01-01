/* Partidas aleatórias com três abas e falhas de gravação. Depois de cada passo, confere tudo o que nunca pode quebrar. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMapOracle} from '../index.js';
import {CATALOG, MAPS, award, awardSource, ids, world} from './helpers.js';

function dice(seed) { let a = seed; return (n) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }; }
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/* Conferência por outro caminho: pinta o mapa em px / 4 e anda com o corpo inteiro, sem usar o oráculo. */
function reachable(map, boxes) {
  const cols = map.width / 4, rows = map.height / 4, cell = (i) => ({x: (i % cols) * 4, y: Math.floor(i / cols) * 4, w: map.body.w, h: map.body.h});
  const shut = Array.from({length: cols * rows}, (_, i) => { const body = cell(i); return body.x + body.w > map.width || body.y + body.h > map.height || [...map.solid, ...map.water, ...boxes].some((rect) => hits(body, rect)); });
  const full = (c, r) => c < 0 || r < 0 || c >= cols || r >= rows || shut[r * cols + c];
  const key = (point) => [Math.floor((point.x - map.body.w / 2) / 4), Math.floor((point.y - map.body.h / 2) / 4)], first = key(map.keep[0]), seen = new Set([first.join()]), todo = full(...first) ? [] : [first];
  while (todo.length) { const [c, r] = todo.pop(); for (const next of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) if (!seen.has(next.join()) && !full(...next)) { seen.add(next.join()); todo.push(next); } }
  return map.keep.every((point) => !full(...key(point)) && seen.has(key(point).join()));
}

test('120 partidas: chão, portas, caminhos, cópias e IDs sempre certos', async () => {
  const special = CATALOG.items.filter((item) => item.unlockedBy.length).map(({id}) => id), total = {ok: 0, refused: 0, reasons: new Set()};
  for (let seed = 1; seed <= 120; seed++) {
    const roll = dice(seed), shared = world({awards: awardSource(special.slice(roll(5)).map((id) => award(id)))}), tabs = [shared.open(), shared.open(), shared.open()], {storage} = shared, set = storage.setItem;
    const born = new Set(), effects = [];
    for (let step = 0; step < 40; step++) {
      const tab = tabs[roll(3)], before = shared.raw(), act = roll(10), item = CATALOG.items[roll(8)], map = MAPS[roll(4) ? 1 : 0], spot = [roll(map.width + 32) - 16, roll(map.height + 32) - 16];
      if (!roll(8)) storage.setItem = [() => { throw new Error('x'); }, () => {}, (key, text) => { storage.map.set(key, text === before ? text : text.slice(0, 30)); }][roll(3)];
      const pieces = tab.snapshot()?.placements || [], piece = pieces.length ? pieces[roll(pieces.length)] : null;
      let result;
      if (act < 5 || (act < 8 && !piece)) { const got = tab.place({itemId: item.id, mapId: map.id, rotation: item.rotations[roll(item.rotations.length)]}); result = got; if (got.ok) { got.draft.at(...spot); result = await got.draft.confirm(); got.draft.cancel(); } }
      else if (act === 5) { const got = tab.move(piece.id); result = got; if (got.ok) { got.draft.at(...spot); result = await got.draft.confirm(); got.draft.cancel(); } }
      else if (act === 6) result = await tab.remove(piece.id);
      else if (act === 7) result = await tab.undo();
      else result = await tab.claim(item.id);
      storage.setItem = set;
      if (!result.ok) { assert.equal(shared.raw(), before, result.reason); total.refused++; total.reasons.add(result.reason); } else { total.ok++; effects.push(...(result.effects || [])); }
      if (roll(2)) assert.equal(tab.refresh().ok, true);

      if (shared.raw() === null) continue;
      const fresh = shared.open(), state = fresh.snapshot();
      if (result.ok && result.effects?.[0]?.type === 'placed' && act < 5) { assert.ok(!born.has(result.placementId)); born.add(result.placementId); }
      for (const where of MAPS) {
        const {active, dormant} = fresh.layout(where.id);
        assert.deepEqual(dormant, [], 'sem mudança de mapa ou catálogo, nada adormece');
        active.forEach((a, i) => {
          assert.ok(!where.doors.some((door) => hits(door, a.box)) && !where.solid.some((rect) => hits(rect, a.box)));
          active.slice(i + 1).forEach((b) => assert.ok(a.layer !== b.layer || !hits(a.box, b.box)));
        });
        assert.ok(reachable(where, active.filter(({layer}) => layer === 'object').map(({box}) => box)), 'seed ' + seed);
      }
      for (const id of special) { const placed = state.placements.filter((entry) => entry.itemId === id).length; assert.ok(placed <= (state.unlocks.some((entry) => entry.itemId === id) ? 1 : 0)); }
      assert.equal(new Set(ids(state.placements)).size, state.placements.length);
      assert.equal(effects.filter((effect) => effect.type === 'unlocked').length, state.unlocks.length, 'uma comemoração por desbloqueio');
    }
  }
  console.log('partidas aleatórias: ' + total.ok + ' mudanças aceitas, ' + total.refused + ' recusadas, motivos: ' + [...total.reasons].sort().join(', '));
  for (const reason of ['cuts-path', 'occupied', 'door', 'no-award', 'write-failed', 'changed-elsewhere', 'no-copies-left']) assert.ok(total.reasons.has(reason), reason);
});

test('o mapa dado ao oráculo não é alterado', () => {
  const maps = structuredClone(MAPS), oracle = createMapOracle(maps);
  oracle.check({mapId: 'posto-teste', pieces: [{x: 24, y: 80, w: 8, h: 8, layer: 'object'}], placed: [{x: 72, y: 80, w: 8, h: 8, layer: 'object'}], purpose: 'place'});
  assert.deepEqual(maps, MAPS);
});
