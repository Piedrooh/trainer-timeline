/* Encaixe na FIELD-A-R1, sem importar nem mudar nada dela. Devolve o objeto `extra` que o encaixe proposto em hook/field-a.patch consulta:
   três funções, chamadas enquanto a fila é montada. Quem desenha continua sendo a FIELD-A. */
import {checkExclusive, need} from './check.js';
import {orderItems} from './order.js';
import {createTints} from './tint.js';

const hits = (v, b) => b.dx < v.x + v.w && b.dx + b.w > v.x && b.dy < v.y + v.h && b.dy + b.h > v.y;

/**
 * @param map           o mapa no formato da FIELD-A
 * @param rules         as mesmas regras de createFieldEffects
 * @param image         atlas da FIELD-A   @param effectsImage  imagem do catálogo de efeitos
 * @param plan          faixas e grupos (planFromMap); opcional
 */
export function createRenderBridge({map, rules, image, effectsImage, plan = {}, createCanvas, maxTints = 512}) {
  checkExclusive(map, rules);
  need(image && effectsImage, 'bad-image', 'image e effectsImage');
  const tints = createTints({createCanvas, max: maxTints});
  const ready = (b) => { const from = b.sheet === 'effects' ? effectsImage : image; return b.tint ? tints.apply(from, b, b.tint) : from === image ? b : {...b, image: from}; };
  return {
    frame(fx) {
      need(fx.mapId === map.id, 'wrong-map', fx.mapId + ' no mapa ' + map.id);
      return {
        /** Sem efeito nenhum, a peça volta sendo a mesma: o sprite fora da grama não passa por aqui. */
        actors: (items) => items.map((it) => {
          const v = fx.actors.get(it.id);
          if (!v) return it;
          const c = v.cover && v.cover.kind === 'foot-effect' && !it.wet ? v.cover : null;   /* na beirada da água quem manda é a linha d'água da FIELD-A */
          if (!c && !v.tint) return it;
          const own = v.tint ? it.blits.map((b) => (b === it.body ? ready({...b, tint: v.tint}) : b)) : it.blits;
          return {...it, blits: c ? [...c.back.map(ready), ...own, ...c.front.map(ready)] : own};
        }),
        items: (view) => fx.steps.filter((s) => s.blits.some((b) => hits(view, b))).map((s) => ({...s, blits: s.blits.map(ready)})),
        order: (list) => orderItems(list, plan),
      };
    },
    get tints() { return tints.size; },
  };
}
