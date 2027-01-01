/* UI mínima, sem tela, só para o teste de contrato do rewardNotice {id, session}: comemora apenas com o aviso explícito,
   da própria sessão, uma vez por id. Não copia a D03 e não serve de interface. */
export function createNoticeUI() {
  const log = {mounts: 0, views: [], parties: []};
  let live = null;
  const seen = new Set();
  function mountQuestUI(root, {onIntent, onModalChange}) {
    log.mounts++;
    let view = {}, open = null, alive = true;
    const close = (reason) => { const id = open.id; open = null; onModalChange?.({mode: 'livre', previousMode: 'fala', dialogueId: id, reason}); };
    const ui = live = {
      render(next) {
        if (!alive) return;
        view = next; log.views.push(structuredClone(next));
        const notice = next.rewardNotice;
        if (notice && notice.session === next.session && !seen.has(notice.session + ' ' + notice.id)) { seen.add(notice.session + ' ' + notice.id); log.parties.push(notice); }
        if (open && next.dialogue?.id !== open.id) close('host');
        if (next.dialogue && !open) { open = next.dialogue; onModalChange?.({mode: 'fala', previousMode: 'livre', dialogueId: open.id, reason: 'host'}); }
      },
      destroy() { alive = false; },
      press() { onIntent(view.interaction); },
      skip() { if (open) close('last-line'); },
      answer(label) { const choice = open.choices.find((c) => c.label === label); close(choice.intent ? 'answer' : 'dismiss'); if (choice.intent) onIntent(choice.intent); },
      send: (intent) => onIntent(intent)
    };
    return ui;
  }
  return {mountQuestUI, log, get ui() { return live; }};
}
