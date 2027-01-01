/* As travas que o host entrega ao motor V2, no lugar do navigator.locks.

   O motor pede a trava dele por dentro do dispatch, e não há como o host entrar ali. Por isso a conferência vem junto da
   trava: com ela já na mão, e antes de o motor ler ou gravar qualquer coisa, check() olha conta, corte, execução, lugar e
   alvo outra vez. Se recusar, o motor recebe "sem trava" e não toca em nada; run() devolve o motivo verdadeiro.

   Toda mudança da V2 segura também a trava da V1, sempre nessa ordem: assim um host V1 que respeita a marca nunca grava
   no meio de uma operação daqui. */
export function createGuard({locks, legacyKey, storyKey}) {
  let op = null;
  return {
    /* Uma operação por vez. check() devolve null para deixar passar, ou o motivo da recusa. */
    async run(check, task) {
      const mine = op = {check, holdsLegacy: false, refused: null};
      try {
        const result = await task();
        return mine.refused ? {ok: false, reason: mine.refused, effects: []} : result;
      } finally {
        if (op === mine) op = null;
      }
    },
    /* a mesma forma de navigator.locks.request */
    request(name, options, enter) {
      const mine = op;
      if (!mine) return enter(null);                       // ninguém muda a história por fora de run()
      if (name === legacyKey) {
        return locks.request(name, options, async (lock) => {
          mine.holdsLegacy = Boolean(lock);
          try { return await enter(lock); } finally { mine.holdsLegacy = false; }
        });
      }
      const inside = (lock) => {
        mine.refused = lock ? mine.check() : null;
        return enter(mine.refused ? null : lock);
      };
      if (mine.holdsLegacy) return locks.request(storyKey, options, inside);
      return locks.request(legacyKey, options, (lock) => (lock ? locks.request(storyKey, options, inside) : enter(null)));
    }
  };
}
