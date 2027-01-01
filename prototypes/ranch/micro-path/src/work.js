/* Conta do trabalho caro: tudo o que o planejamento faz, não só as casas que a busca abre. Uma unidade é uma casa aberta ou
   uma pergunta ao mapa (cabe aqui? dá para ir reto? quanta folga há?); reta comprida custa uma a mais a cada 32 px.
   `left` é o que ainda se pode gastar agora, e `cells` quantas casas ainda se pode abrir. São alvos, não tetos: quem gasta
   confere entre um pedaço e outro. */
export const MIN_BITE = 16;

export function createWork() { return {left: Infinity, cells: Infinity, spent: 0}; }
export function charge(work, n) { work.left -= n; work.spent += n; }

/* Abriu uma casa. */
export function openCell(work) { work.cells--; charge(work, 1); }
export const spentAll = (work) => work.left <= 0 || work.cells <= 0;

/* O mesmo mapa, cobrando cada pergunta. */
export function paidOracle(oracle, work) {
  return {
    width: oracle.width, height: oracle.height,
    canStand(b, x, y, more) { charge(work, 1); return oracle.canStand(b, x, y, more); },
    canStepSegment(b, ax, ay, bx, by, more) { charge(work, 1 + Math.floor((Math.abs(bx - ax) + Math.abs(by - ay)) / 32)); return oracle.canStepSegment(b, ax, ay, bx, by, more); },
    clearance(b, x, y, max) { charge(work, 1); return oracle.clearance(b, x, y, max); },
    hopeless(b, x, y) { charge(work, 1); return oracle.hopeless(b, x, y); }
  };
}
