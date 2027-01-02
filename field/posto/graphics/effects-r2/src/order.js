/* Faixas de desenho. Do fundo para a frente, com os nomes da FIELD-E; a ordem segue a que a F05 leu em Guardian e não foi vista na tela.
   Dentro de uma faixa vale a linha do pé e, no empate, tipo, andar, posição no mapa e id: a mesma cena dá sempre a mesma fila. */
export const BANDS = Object.freeze(['backdrop', 'base', 'detail-low', 'detail-high', 'ground-shade', 'sorted', 'over', 'above-over']);
const AT = Object.freeze(Object.fromEntries(BANDS.map((b, i) => [b, i])));

/** O efeito de passo fica na frente do objeto e atrás do ator que estão na mesma linha (4 e 5 na FIELD-A). */
export const STEP_RANK = 4.5;

const BY_KIND = Object.freeze({ground: 'base', shade: 'ground-shade', foreground: 'over'});
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const compareItems = (a, b) => cmp(a.depth, b.depth) || cmp(a.rank, b.rank) || cmp(a.level, b.level) || cmp(a.seq, b.seq) || cmp(a.id, b.id);

const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

/**
 * Ordena a fila inteira. Não muda a lista recebida.
 * @param plan  {layers: {idDoPlano: {group, band}}, levels: {andar: grupo}, above: [ids]}. Sem ele, tudo fica num grupo só e a faixa sai do tipo.
 */
export function orderItems(list, plan = {}) {
  const above = new Set(plan.above || []);
  const key = (it) => {
    const l = it.layer && own(plan.layers, it.layer.id), group = l ? l.group : own(plan.levels, it.level) || 0;
    /* peça de objeto chega como "objeto:peça" */
    if (above.size && ((it.kind === 'actor' && above.has(it.id)) || (it.kind === 'object' && above.has(it.id.slice(0, it.id.lastIndexOf(':')))))) return [group, AT['above-over']];
    return [group, AT[(l && l.band) || BY_KIND[it.kind] || 'sorted']];
  };
  return list.map((it) => ({it, k: key(it)})).sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || compareItems(a.it, b.it)).map((q) => q.it);
}
