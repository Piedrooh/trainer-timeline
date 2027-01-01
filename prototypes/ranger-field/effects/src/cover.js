/* O que cobre o corpo. Contas puras: a mesma entrada dá sempre a mesma resposta, sem nada que "demore a apagar". */

/** Pé no chão de verdade: a física diz que está apoiado e não há altura de pulo. */
export const hasContact = (a) => a.grounded && a.jump <= 0;

/** Tamanho da moita: o mais alto que não passa do limite do perfil; se nenhum couber, o mais baixo. */
export function pickSize(effect, coverMax) {
  let k = 0;
  effect.sizes.forEach((s, i) => { if (s.h - s.base <= coverMax) k = i; });
  return k;
}

/** Peças da moita em relação ao pé: [atrás, na frente]. A largura sai repetindo o miolo em px nativos; nada é esticado nem cortado.
    Quando a peça mais baixa ainda passa do limite, ela desce inteira, e a cabeça continua à vista. */
export function coverBlits(effect, profile, frame) {
  const s = effect.sizes[pickSize(effect, profile.coverMax)], n = Math.max(0, Math.ceil((profile.footWidth - 2 * s.cap) / s.mid));
  const total = 2 * s.cap + n * s.mid, left = -Math.floor(total / 2), x0 = s.x + frame * (2 * s.cap + s.mid);
  const top = -(s.h - s.base) + Math.max(0, s.h - s.base - profile.coverMax);
  const side = (sy) => {
    const list = [{sx: x0, sy, w: s.cap, h: s.h, dx: left, dy: top}];
    for (let k = 0; k < n; k++) list.push({sx: x0 + s.cap, sy, w: s.mid, h: s.h, dx: left + s.cap + k * s.mid, dy: top});
    list.push({sx: x0 + s.cap + s.mid, sy, w: s.cap, h: s.h, dx: left + s.cap + n * s.mid, dy: top});
    return list;
  };
  return {back: side(s.y), front: side(s.y + s.h), bounds: {x: left, y: top, w: total, h: s.h}};
}

/** A mesma conta, guardada. Só para medidas que não mudam mais: cada instância tem a sua, com a própria cópia congelada. */
export function createCovers() {
  const saved = new Map();
  return (effect, profile, frame) => {
    let all = saved.get(effect); if (!all) saved.set(effect, all = new Map());
    const key = profile.footWidth + '|' + profile.coverMax + '|' + frame;
    let out = all.get(key); if (!out) all.set(key, out = coverBlits(effect, profile, frame));
    return out;
  };
}

/** Até onde a água deste material cobre: metade da perna na rasa (a regra do rancho e da FIELD-A) e o corpo na funda. */
export const waterTarget = (rule, profile) => (rule.cover !== 'waterline' ? 0 : rule.submerge === 'body' ? profile.body : Math.round(profile.leg / 2));
