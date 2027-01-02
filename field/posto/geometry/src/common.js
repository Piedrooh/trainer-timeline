/* Constantes e leituras de entrada que todos os arquivos usam. Medidas em pixels do mapa; y cresce para baixo. */
export const CELL = 16;

/* Folga deixada entre o círculo e a parede no contato. Com ela, o arredondamento da conta
   nunca deixa o círculo entrar na parede nem tropeçar na emenda entre duas peças. */
export const SKIN = 1 / 4096;
/* Diferença que ainda conta como "encostado". Bem maior que o erro da conta, bem menor que SKIN. */
export const SLOP = 1 / 1048576;
/* Deslocamento menor que isto é tratado como parado. */
export const TINY = 1e-9;

export const MAX_RADIUS = 64;
export const MAX_SIDE = 65536;
/* Maior deslocamento aceito numa chamada. */
export const MAX_DELTA = 1048576;
export const ALL_GROUPS = 0xffffffff;

/* Sugestão de famílias de parede. São só bits: o host pode dar outro sentido a eles. */
export const GROUPS = Object.freeze({wall: 1, low: 2, fence: 4});

/* Erro de montagem (mundo ou peça impossível). Entrada ruim durante o jogo nunca lança. */
export class GeometryError extends Error {
  constructor(code, detail) {
    super(detail ? code + ': ' + detail : code);
    this.name = 'GeometryError';
    this.code = code;
  }
}

export function need(ok, code, detail) {
  if (!ok) throw new GeometryError(code, detail);
}

export const isBits = (v) => Number.isInteger(v) && v >= 0 && v <= ALL_GROUPS;
export const isLevel = (v) => v === null || (Number.isInteger(v) && Math.abs(v) <= 1024);
export const isPoint = (p) => p !== null && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y);
