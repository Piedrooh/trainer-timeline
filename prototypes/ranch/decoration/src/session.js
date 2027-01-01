/* Sessão de decoração de uma conta. Cada mudança roda inteira dentro da trava: relê o save, confere a regra e o mapa sobre ele,
   grava e confirma. Uma aba atrasada não tem como escrever por cima do que outra gravou. */
import {compileCatalog, isBasic} from './catalog.js';
import {copy, fail, isId, same} from './common.js';
import {awardFor, readAwards} from './awards.js';
import {createDraft} from './draft.js';
import {arrange, itemProblem, problems} from './space.js';
import {LIMITS, emptyState, landed, placementId, placementOf, regression, unlockOf, validateState, withPlacement} from './state.js';
import {readState, withLock, writeState} from './store.js';

const UNDO_KEPT = 20;

/* Abre o que a conta tem salvo. Não grava nada. */
export function openDecor({storage, locks, catalog, scope, actorId, oracle, awards, canEdit, newId} = {}) {
  if (!isId(scope)) return fail('invalid-scope');
  if (!isId(actorId)) return fail('invalid-id');
  const compiled = compileCatalog(catalog);
  if (!compiled.ok) return compiled;
  const {rules} = compiled, where = {storage, scope, actorId, catalogId: rules.id}, first = readState(where);
  if (!first.ok) return first;
  let known = first.state, closed = false, draft = null, undoable = [], removing = new Map();

  const now = () => known || emptyState(where);
  /* Quem não prova que pode editar só olha. */
  const editable = () => { try { return !closed && canEdit() === true; } catch { return false; } };
  const halted = () => (closed ? 'closed' : editable() ? null : 'read-only');
  /* Uma operação. lost guarda a revisão que ela tentou gravar quando a resposta se perdeu. */
  const operation = () => { try { const opId = newId(); return isId(opId) ? {opId, lost: null} : null; } catch { return null; } };

  function read() {
    const saved = readState(where), reason = saved.ok ? regression(known, saved.state) : saved.reason;
    if (reason) return fail(reason);
    known = saved.state;
    return saved;
  }

  /* rule(state) devolve {ok, changes, effects} ou a recusa. Repetir a mesma operação depois de uma resposta perdida:
     se ela valeu, ok com repeated; se não valeu, faz agora; se já não dá para saber, retry-expired, e nada é escrito. */
  const change = (op, rule, {signal, stop = () => null} = {}) => withLock({locks, scope, signal}, () => {
    const halt = halted() || stop();
    if (halt) return fail(halt);
    const saved = read();
    if (!saved.ok) return saved;
    const before = now();
    if (op.lost !== null) {
      const done = landed(before, {opId: op.opId, revision: op.lost});
      if (done === null) return fail('retry-expired');
      if (done) return {ok: true, repeated: true, effects: []};
      op.lost = null;
    }
    if (before.ops.includes(op.opId)) return fail('op-id-reused');
    const result = rule(before);
    if (!result.ok || !result.changes) return result;
    const next = validateState({...before, ...result.changes, revision: before.revision + 1, ops: [...before.ops, op.opId].slice(-LIMITS.ops)});
    if (!next.ok) return fail('invalid-change');
    const problem = writeState(storage, saved.raw, next.state);
    op.lost = problem === 'write-unconfirmed' ? next.state.revision : null;
    if (problem) return fail(problem);
    known = next.state;
    return {ok: true, effects: result.effects};
  });

  /* Leva uma peça de before para after; null é "não está no mapa". Serve para pôr, mover, tirar e desfazer. */
  function shift(state, {id, before, after, type}) {
    if (!same(placementOf(state, id) || null, before)) return fail('changed-elsewhere');
    if (after) {
      const reasons = problems(rules, oracle, state, after, arrange(rules, oracle, state, after.mapId, id));
      if (reasons.length) return fail(reasons[0], {reasons});
    }
    return {ok: true, changes: {placements: withPlacement(state, id, after)}, effects: [{type, placement: copy(after || before)}]};
  }
  function remember(step) { undoable = [...undoable, step].slice(-UNDO_KEPT); }

  function startDraft({kind, start, before}) {
    const op = operation();
    if (!op) return fail('invalid-op-id');
    /* o resto do mapa só muda quando o save muda, então arrastar não refaz essa conta */
    let seen = null, others = null, number = null;
    const look = (piece) => {
      if (halted()) return [halted()];
      if (!others || seen !== known) { others = arrange(rules, oracle, now(), piece.mapId, piece.id); seen = known; }
      return problems(rules, oracle, now(), piece, others);
    };
    async function save(piece, {before: was, ...options}) {
      const result = await change(op, (state) => {
        if (was) return same(was, piece) && same(placementOf(state, was.id), was) ? {ok: true, unchanged: true, effects: []} : shift(state, {id: was.id, before: was, after: piece, type: 'moved'});
        number = state.nextPlacement;
        const moved = shift(state, {id: placementId(number), before: null, after: {...piece, id: placementId(number)}, type: 'placed'});
        return moved.ok ? {...moved, changes: {...moved.changes, nextPlacement: number + 1}} : moved;
      }, options);
      const id = was ? was.id : placementId(number), after = {...piece, id};
      if (result.ok && !result.unchanged) remember({id, before: after, after: was || null, type: was ? 'moved' : 'removed'});
      return result.ok ? {...result, placementId: id} : result;
    }
    const opened = createDraft({item: rules.items.get(start.itemId), grid: rules.grid, look, save, unsure: () => op.lost !== null, leave: (which) => { if (draft === which) draft = null; }}, {kind, start, before});
    draft = opened;
    return {ok: true, draft: opened};
  }

  const session = {
    /* Prêmios verdadeiros desta conta que ainda não abriram a peça. Só lê. */
    claimable() {
      if (closed) return fail('closed', {items: []});
      const found = readAwards(awards, where);
      if (!found.ok) return {...found, items: []};
      return {ok: true, items: [...rules.items.values()].filter((item) => !isBasic(item) && !unlockOf(now(), item.id) && awardFor(item, found.entries)).map(({id}) => id)};
    },

    /* Abre a peça para sempre. Repetir, em qualquer aba, responde ok com repeated e não grava nem comemora de novo. */
    async claim(itemId, {signal} = {}) {
      const item = rules.items.get(itemId), op = operation();
      if (!item) return fail('unknown-item');
      if (isBasic(item)) return fail('not-a-reward');
      if (!op) return fail('invalid-op-id');
      return change(op, (state) => {
        if (unlockOf(state, itemId)) return {ok: true, repeated: true, effects: []};
        const found = readAwards(awards, where);
        if (!found.ok) return found;
        const award = awardFor(item, found.entries);
        if (!award) return fail('no-award');
        const {questId, rewardId, runId, sequence} = award;
        return {ok: true, changes: {unlocks: [...state.unlocks, {itemId, questId, rewardId, runId, sequence}]}, effects: [{type: 'unlocked', itemId, questId, rewardId}]};
      }, {signal});
    },

    /* Começa a pôr uma peça do acervo. Nada é gravado até draft.confirm(). */
    place({itemId, mapId, variant, rotation = 0} = {}) {
      const item = rules.items.get(itemId), halt = halted() || (draft ? 'draft-open' : null);
      if (halt) return fail(halt);
      if (!item) return fail('unknown-item');
      if (!isId(mapId)) return fail('unknown-map');
      const start = {id: null, itemId, mapId, variant: variant === undefined ? item.variants[0] : variant, rotation, x: null, y: null};
      const reason = itemProblem(rules, now(), {...start, x: 0, y: 0});
      if (reason) return fail(reason);
      if (item.copies !== null && now().placements.filter((piece) => piece.itemId === itemId).length >= item.copies) return fail('no-copies-left');
      return startDraft({kind: 'place', start, before: null});
    },

    /* Pega uma peça que já está no rancho. Ela continua no lugar até draft.confirm(). Outro mapId leva para outro mapa. */
    move(id, {mapId} = {}) {
      const halt = halted() || (draft ? 'draft-open' : null), before = placementOf(now(), id);
      if (halt) return fail(halt);
      if (!before) return fail('unknown-placement');
      if (mapId !== undefined && !isId(mapId)) return fail('unknown-map');
      const away = mapId !== undefined && mapId !== before.mapId, reason = itemProblem(rules, now(), before);
      if (reason === 'unknown-item' || reason === 'locked') return fail(reason);
      return startDraft({kind: 'move', start: {...before, ...(away ? {mapId, x: null, y: null} : {})}, before: copy(before)});
    },

    /* Devolve ao acervo. Vale também para peça guardada sem uso, e não pergunta nada ao mapa. */
    async remove(id, {signal} = {}) {
      const halt = halted() || (draft ? 'draft-open' : null), before = placementOf(now(), id);
      if (halt) return fail(halt);
      if (!before) return fail('unknown-placement');
      const op = removing.get(id) || operation();
      if (!op) return fail('invalid-op-id');
      const result = await change(op, (state) => shift(state, {id, before, after: null, type: 'removed'}), {signal});
      if (op.lost !== null && !result.ok && result.reason !== 'retry-expired') removing.set(id, op); else removing.delete(id);
      if (result.ok) remember({id, before: null, after: before, type: 'placed'});
      return result;
    },

    /* Desfaz a última mudança desta sessão, se a peça ainda está como ela deixou e se o lugar ainda serve. */
    async undo({signal} = {}) {
      const halt = halted() || (draft ? 'draft-open' : null), step = undoable[undoable.length - 1];
      if (halt) return fail(halt);
      if (!step) return fail('nothing-to-undo');
      step.op = step.op || operation();
      if (!step.op) return fail('invalid-op-id');
      const result = await change(step.op, (state) => shift(state, step), {signal});
      /* outra aba mexeu na peça, ou já não dá para saber se desfez: insistir apagaria a escolha dela, então este passo sai da lista */
      if (result.ok || ['changed-elsewhere', 'retry-expired'].includes(result.reason)) undoable = undoable.filter((item) => item !== step);
      return result;
    },

    /* Acompanha o que outra aba gravou. Sem efeitos: quem comemora é a aba que gravou. */
    refresh() {
      if (closed) return fail('closed');
      const {ok, reason} = read();
      return ok ? {ok} : fail(reason);
    },

    /* O que desenhar num mapa. Peça em dormant não aparece, não tem corpo e não se perde. */
    layout(mapId) {
      if (closed) return fail('closed', {active: [], dormant: []});
      const {active, dormant} = arrange(rules, oracle, now(), mapId);
      return {ok: true, active: active.map(({placement, piece: {x, y, w, h, layer}}) => ({...copy(placement), box: {x, y, w, h}, layer})), dormant: dormant.map(({placement, reason}) => ({...copy(placement), reason}))};
    },

    /* Tudo o que está guardado, em todos os mapas, com o motivo: o editor mostra, para nenhuma peça sumir em silêncio. */
    dormant() {
      if (closed) return fail('closed', {items: []});
      const maps = [...new Set(now().placements.map(({mapId}) => mapId))];
      return {ok: true, items: maps.flatMap((mapId) => session.layout(mapId).dormant)};
    },

    /* O acervo. Peça trancada vem com unlocked: false; não mostrar o que é segredo é decisão da tela. */
    view() {
      if (closed) return {closed, editable: false, revision: 0, canUndo: false, items: []};
      const state = now();
      return {closed, editable: editable(), revision: state.revision, canUndo: undoable.length > 0, items: [...rules.items.values()].map((item) => {
        const unlocked = isBasic(item) || Boolean(unlockOf(state, item.id)), placed = state.placements.filter((piece) => piece.itemId === item.id).length;
        const {id, name, category, layer, base, rotations, variants, copies} = copy(item);
        return {id, name, category, layer, base, rotations, variants, basic: isBasic(item), unlocked, placed, left: !unlocked ? 0 : copies === null ? null : Math.max(0, copies - placed)};
      })};
    },
    snapshot: () => (known && !closed ? copy(known) : null),
    /* Troca de conta: o host fecha esta sessão e abre outra. Nada que ainda esperava a trava grava depois disso. */
    close() { closed = true; if (draft) draft.cancel(); undoable = []; removing.clear(); known = null; }
  };
  return {ok: true, session};
}
