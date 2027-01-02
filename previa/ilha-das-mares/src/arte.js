/* Adaptador de arte: troca os tiles de classe do mapa da FIELD-E pela imagem aprovada, célula por célula, e entra com os planos de cobertura.
   A imagem do chão fica intacta. Cada plano é um recorte dos mesmos pixels, redesenhado na linha do pé: com a cena vazia, a soma dos planos é a própria imagem aprovada. */

/** @param base   mapa que exportRender (FIELD-E) devolveu
    @param planos manifesto de planos da cena (dados/planos-*.json): atlas, peças e trocas da saída norte
    @param aberta usa a versão com a saída norte aberta */
export function mapaDeCena(base, planos, {aberta = false} = {}) {
  const cols = base.width / base.cellSize, rows = base.height / base.cellSize, n = planos.atlas.tileColumns;
  const grid = Array.from({length: cols * rows}, (_, k) => (Math.floor(k / cols) + 1) * n + (k % cols));
  if (aberta) for (const [k, t] of Object.entries(planos.trocasSaidaAberta)) grid[k] = t;
  const objects = [];
  for (const p of planos.planos) {
    const sprite = aberta && 'aberta' in p ? p.aberta : p.id;
    if (sprite) objects.push({id: p.id, x: p.x, y: p.pe, level: 0, parts: [{id: 'p', sprite}]});
  }
  return {
    schemaVersion: 1, id: base.id, width: base.width, height: base.height, cellSize: base.cellSize,
    /* A arte aprovada já pinta o relevo. Os andares existem na física; no desenho, todos têm altura 0 e a fila é a linha do pé. */
    elevation: {levels: Object.fromEntries(Object.keys(base.elevation.levels).map((l) => [l, 0]))},
    materials: base.materials, layers: [{id: 'chao', role: 'ground', level: 0, grid}], objects, shades: [],
  };
}

/** O mesmo mapa da FIELD-E, com a altura desenhada em 0, para os adaptadores da FIELD-F. */
export const mapaPlano = (m) => ({...m, levels: m.levels.map((l) => ({...l, rise: 0}))});
