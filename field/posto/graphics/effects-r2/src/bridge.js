/* Encaixe na FIELD-A-R1, sem importar nem mudar nada dela. Devolve o objeto `extra` que o encaixe proposto em hook/field-a.patch consulta:
   cinco funções, chamadas enquanto a fila é montada. Quem desenha continua sendo a FIELD-A. */
import {checkExclusive, freezeCopy, need} from './check.js';
import {coverBody, createGrassField, cutOf} from './grass.js';
import {orderItems} from './order.js';
import {createTints} from './tint.js';

const hits = (v, b) => b.dx < v.x + v.w && b.dx + b.w > v.x && b.dy < v.y + v.h && b.dy + b.h > v.y;

/**
 * @param effects       o createFieldEffects que faz os quadros; as regras saem dele, para as duas pontas nunca discordarem
 * @param map           o mapa no formato da FIELD-A
 * @param image         atlas da FIELD-A   @param effectsImage  imagem do catálogo de efeitos
 * @param plan          faixas e grupos (planFromMap); opcional, copiado
 */
export function createRenderBridge({effects, map, image, effectsImage, plan = {}, createCanvas, maxTints = 512}) {
  need(effects && typeof effects.isCurrent === 'function' && effects.rules, 'bad-effects', 'falta o createFieldEffects que faz os quadros');
  checkExclusive(map, effects.rules); plan = freezeCopy(plan, 'plan');
  need(image && effectsImage, 'bad-image', 'image e effectsImage');
  const mapId = map.id, tints = createTints({createCanvas, max: maxTints});
  const field = createGrassField({map, rules: effects.rules});
  /* o corte só vale quando a linha dele também está na grama: entrando pelo norte, a cabeça não fica solta por cima do chão limpo */
  const grassOf = (v) => { const g = v && v.cover && v.cover.kind === 'grass' ? v.cover : null; return g && field.isTall(v.pose.level, Math.floor(v.pose.x / map.cellSize), Math.floor((v.pose.y - cutOf(g.reach, g.tuft)) / map.cellSize)) ? g : null; };
  const ready = (b) => { const from = b.sheet === 'effects' ? effectsImage : b.image || image; return b.tint ? tints.apply(from, b, b.tint) : from === image ? b : {...b, image: from}; };
  return {
    /** @param session  a sessão de agora, a mesma que foi para update(); sem sessão, nada.
        Lança `stale-frame`, `wrong-session` ou `wrong-map` aqui, e `pose-mismatch` enquanto a FIELD-A monta a fila. Sempre antes do primeiro pixel. */
    frame(fx, session = null,{reducedMotion=false}={}) {
      const live = () => need(effects.isCurrent(fx), 'stale-frame', 'só o último quadro de update() pode ser desenhado');
      live();
      need(fx.session === session, 'wrong-session', 'o quadro é de outra sessão');
      need(fx.mapId === mapId, 'wrong-map', fx.mapId + ' no mapa ' + mapId);
      return {
        /** Sombra do pé: na grama alta não há, porque o pé está debaixo das folhas. */
        shadow: (id, b) => (grassOf(fx.actors.get(id)) ? null : b),
        /** Quem recusa água é desenhado como no chão seco: sem corte, sem anéis e com a sombra. */
        dry: (id) => { const v = fx.actors.get(id); return !!v && v.dry; },
        /** Confere que o corpo que vai ser desenhado é o do quadro. Sem efeito nenhum, a peça volta sendo a mesma: o sprite fora da grama não passa por aqui. */
        actors: (items) => {
          live(); need(items.length === fx.actors.size, 'pose-mismatch', items.length + ' atores na tela e ' + fx.actors.size + ' no quadro');
          return items.map((it) => {
            const v = fx.actors.get(it.id), p = v && v.pose;
            need(v, 'pose-mismatch', it.id + ': não está no quadro');
            need(p.x === it.foot.x && p.y === it.foot.y && p.level === it.level && Math.round(p.jump) === it.z, 'pose-mismatch',
              `${it.id}: na tela ${it.foot.x}, ${it.foot.y}, andar ${it.level}, pulo ${it.z}; no quadro ${p.x}, ${p.y}, andar ${p.level}, pulo ${p.jump}`);
            const c = v.cover && v.cover.kind === 'foot-effect' && !it.wet ? v.cover : null;   /* na beirada da água quem manda é a linha d'água da FIELD-A */
            const g = it.wet ? null : grassOf(v);
            if (g) {
              const body = v.tint ? ready({...it.body, tint: v.tint}) : it.body;
              const q = coverBody(body, {x: p.x, y: p.y, ...g, frame:reducedMotion?0:g.frame, extent: (half, least) => field.extent(p.level, p.x, p.y, half, least)});
              return {...it, blits: [...q.body, ...q.leaves.map((b) => ready({...b, sheet: 'effects', tint: v.tint}))]};
            }
            if (!c && !v.tint) return it;
            const own = v.tint ? it.blits.map((b) => (b === it.body ? ready({...b, tint: v.tint}) : b)) : it.blits;
            return {...it, blits: c ? [...c.back.map(ready), ...own, ...c.front.map(ready)] : own};
          });
        },
        items: (view) => (reducedMotion?[]:fx.steps).filter((s) => s.blits.some((b) => hits(view, b))).map((s) => ({...s, blits: s.blits.map(ready)})),
        order: (list) => orderItems(list, plan),
      };
    },
    get tints() { return tints.size; },
  };
}
