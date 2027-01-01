/* Números de 32 bits que dependem só da semente e do nome. Não existe sorteio guardado em lugar nenhum:
   a mesma pergunta dá sempre a mesma resposta, e nada aqui toca em Math.random. */

function mix(h) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function hashText(seed, text) {
  let h = (seed ^ 0x811c9dc5) | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return mix(h);
}

/* De 0 a 1, sem chegar a 1: o n-ésimo número do fluxo de um ator. */
export function roll(key, n) {
  return mix((key + Math.imul(n + 1, 0x9e3779b9)) | 0) / 4294967296;
}
