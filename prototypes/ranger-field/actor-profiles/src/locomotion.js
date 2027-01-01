/* Modos de andar que o rancho tem hoje. Cada regra aponta a função de tools/tt.js (bf9b922) de onde veio.
   Nenhuma velocidade passa por aqui: ela continua onde está, no rancho e na FIELD-B. */

/* NAOVOA, em montaPMD: Voadores cuja folha não tem pose de voo que sirva. Só andam. */
const GROUND_FLYERS = new Set([6, 83, 84, 85, 123, 149, 163, 178, 207, 225, 566, 629, 701, 722, 723, 741, 845]);
const walksOnly = (dex, form) => GROUND_FLYERS.has(dex) || (dex === 145 && form !== '');
const POSES = {Hover: 'hover', FlapAround: 'flap'};

/* sheet: 'library' (montaPMD), 'single' (montaAvulsa) ou null (sem folha de andar). swimSheet: linha do nado.json, ou null.
   resident: {flies, aquatic, ownPose} do morador inteiro, quando ele veio. Os sinais dele mandam: os moradores fixos do rancho
   voam e moram na água por lista, não pelo tipo (Gyarados não voa; só três moram na água). */
export function locomotionOf({dex, form, types, shiny, habitat, sheet, flyPose, swimSheet, submerged, resident}) {
  const water = types.includes('water');
  /* nadoDe: a folha de nado própria não vale para forma nem shiny, porque a cor não bate. */
  const own = swimSheet && !form && !shiny ? swimSheet.onde : null;
  let fly = null;
  if (types.includes('flying')) {
    if (sheet === 'library' && !walksOnly(dex, form)) fly = dex === 663 ? 'walk-sheet' : POSES[flyPose] ?? 'walk-sheet';
    if (sheet === 'single' && flyPose) fly = 'own-sheet';
  }
  if (resident) fly = resident.flies ? (resident.ownPose ? 'own-sheet' : 'walk-sheet') : null;
  const aquatic = resident ? resident.aquatic : types[0] === 'water' && habitat === 'lago';
  return Object.freeze({
    walk: sheet || resident ? 'sheet' : 'static',
    /* deAgua, nadador e m.sub. */
    swim: submerged ? 'submerged-sheet' : own === 'agua' ? 'own-sheet' : water ? 'waterline' : null,
    lava: own === 'lava' ? 'own-sheet' : null,
    fly,
    /* m.n: mora na água do Lago. Os outros de Água moram em terra e entram para nadar. */
    home: aquatic ? 'water' : 'land'
  });
}
