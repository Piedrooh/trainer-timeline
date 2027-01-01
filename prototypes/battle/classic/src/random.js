/* Sorteio com estado explícito: quem sorteia recebe o estado e devolve o próximo. Nada de Math.random nem de relógio.
   Contrato de um sorteador injetado:
     id                       texto, guardado na batalha e no replay
     start(seed)              estado inicial, que precisa caber em JSON
     roll(state, n, label)    {value, state}, com value inteiro de 0 a n - 1
     valid(state)             opcional: diz se um estado guardado pode ter saído daqui. Sem ela, o núcleo só exige que exista algum
   `label` diz para que é o sorteio (accuracy, critical, damage...); o padrão não usa. */
const LIMIT = 2 ** 32;

function next(a) {
  const state = (a + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return {value: (t ^ (t >>> 14)) >>> 0, state};
}

/* Mulberry32, de Tommy Ettinger (domínio público). O resto da divisão é descartado para todo valor ter a mesma chance. */
export const mulberry32 = Object.freeze({
  id: 'mulberry32',
  start: (seed) => seed >>> 0,
  valid: (state) => Number.isInteger(state) && state >= 0 && state < LIMIT,
  roll(state, n) {
    const fair = LIMIT - (LIMIT % n);
    let r = next(state);
    while (r.value >= fair) r = next(r.state);
    return {value: r.value % n, state: r.state};
  }
});
