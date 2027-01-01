/* Andar e deslizar: junta varreduras retas, tirando em cada parede só a parte do movimento que entra nela. */
import {SLOP, TINY} from './common.js';
import {contactOf, readQuery, samePlace, startTrip, travel} from './sweep.js';

/* Paredes seguidas num mesmo movimento. Passar disto só acontece num deslocamento enorme em volta de uma curva. */
const MAX_CONTACTS = 16;

const fixed = (status, reason, place, delta, overlap = 0) => ({status, reason, x: place.x, y: place.y,
  moved: {x: 0, y: 0}, remaining: {x: delta.x, y: delta.y}, contacts: [], overlap, truncated: false});

/* Move o círculo de `from` por `delta` (pixels deste passo). Função pura: não guarda nem altera nada.
     status     free     andou tudo
                slid     andou, mas encostou em alguma parede ou parou antes do fim (`truncated`)
                blocked  não saiu do lugar
                still    não havia movimento pedido
                inside   o centro está dentro de uma parede: não anda, o host decide
                invalid  entrada ruim, com `reason`: não anda
     remaining  pedido menos o que andou
     contacts   paredes tocadas, em ordem; `at` é o centro do círculo em cada uma
     overlap    quanto o círculo já começou dentro de uma parede */
export function moveCircle(world, body, from, delta, probe) {
  const {q, error} = readQuery(world, body, from, delta);
  if (error) return fixed('invalid', error, samePlace(from), {x: 0, y: 0});
  let {x, y} = from;
  const trip = startTrip(world, q, x, y);
  const overlap = Math.max(0, q.radius - trip.distance);
  if (trip.distance <= TINY) return fixed('inside', null, from, delta, overlap);

  const contacts = [];
  const asked = Math.hypot(delta.x, delta.y);
  if (asked <= TINY) return fixed('still', null, from, delta, overlap);
  let dx = delta.x;
  let dy = delta.y;
  /* Normais das paredes em que ele está encostado agora. */
  let touching = [];
  let truncated = false;
  for (;;) {
    const leg = travel(world, q, trip, x, y, dx, dy, probe);
    const {hit, t} = leg;
    x = leg.x;
    y = leg.y;
    truncated = leg.cut;
    if (!hit) break;
    contacts.push(contactOf(hit, x, y));
    if (Math.hypot(dx, dy) * t > SLOP) touching = [];
    touching.push(hit);

    /* Só a parte paralela continua, sem esticar de volta ao tamanho original. */
    dx *= 1 - t;
    dy *= 1 - t;
    const vn = dx * hit.nx + dy * hit.ny;
    dx -= hit.nx * vn;
    dy -= hit.ny * vn;
    const size = Math.hypot(dx, dy);
    if (size <= TINY) break;
    /* Canto: o que sobrou entraria em outra parede encostada. */
    if (touching.some((c) => dx * c.nx + dy * c.ny < -TINY * size)) break;
    /* Paredes em sequência nunca fazem andar para trás nem de lado em relação ao pedido. */
    if (dx * delta.x + dy * delta.y <= TINY * size * asked) break;
    if (contacts.length === MAX_CONTACTS) {
      truncated = true;
      break;
    }
  }
  const moved = {x: x - from.x, y: y - from.y};
  const went = Math.hypot(moved.x, moved.y) > TINY;
  return {status: contacts.length === 0 && !truncated ? 'free' : went ? 'slid' : 'blocked', reason: null, x, y, moved,
    remaining: {x: delta.x - moved.x, y: delta.y - moved.y}, contacts, overlap, truncated};
}
