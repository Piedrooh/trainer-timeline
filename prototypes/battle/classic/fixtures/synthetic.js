/* Catálogo inventado, só para os testes: nenhuma destas espécies nem destes golpes existe em jogo nenhum.
   A tabela de tipos é um pedaço da de verdade, porque as imunidades a condição usam os nomes dos tipos. */
const hit = (type, category, power, extra = {}) => ({name: `Golpe ${type}`, type, category, power, accuracy: 100, priority: 0, pp: 10, target: 'foe', effects: [], ...extra});
const aura = (effects, extra = {}) => ({name: 'Preparo', type: 'normal', category: 'status', power: null, accuracy: null, priority: 0, pp: 10, target: 'self', effects, ...extra});
const curse = (effects, extra = {}) => ({...aura(effects), name: 'Praga', accuracy: 100, target: 'foe', ...extra});

export const moves = {
  toco: hit('normal', 'physical', 40),
  faisca: hit('electric', 'special', 60),
  brasa: hit('fire', 'special', 60),
  onda: hit('water', 'special', 60),
  tremor: hit('ground', 'physical', 60),
  susto: hit('ghost', 'physical', 60),
  rapido: hit('normal', 'physical', 40, {priority: 1}),
  lerdo: hit('normal', 'physical', 40, {priority: -1}),
  incerto: hit('normal', 'physical', 40, {accuracy: 70}),
  curto: hit('normal', 'physical', 40, {pp: 5}),
  trava: hit('normal', 'physical', 40, {effects: [{do: 'flinch', chance: 30}]}),
  chamusca: hit('fire', 'physical', 40, {effects: [{do: 'status', status: 'burn', chance: 30}]}),
  'racha-guarda': hit('normal', 'physical', 40, {effects: [{do: 'stage', who: 'foe', stats: {defense: -1}, chance: 100}]}),
  castigo: hit('normal', 'special', 40, {effects: [{do: 'confuse', when: 'foe-raised-stage', chance: 100}]}),
  coro: hit('normal', 'special', 60, {powerRule: 'double-after-same'}),
  desespero: hit('normal', 'physical', null, {powerRule: 'low-hp'}),
  'laco-pesado': hit('normal', 'special', null, {powerRule: 'foe-weight'}),
  'troco-fisico': hit('fighting', 'physical', null, {powerRule: 'return-physical', priority: -5}),
  'troco-especial': hit('psychic', 'special', null, {powerRule: 'return-special', priority: -5}),
  escudo: aura([{do: 'protect'}], {priority: 4}),
  nada: aura([{do: 'nothing'}]),
  afia: aura([{do: 'stage', who: 'self', stats: {attack: 2}}]),
  embala: aura([{do: 'stage', who: 'self', stats: {speed: 2}}]),
  encolhe: aura([{do: 'stage', who: 'self', stats: {evasion: 1}}]),
  assusta: curse([{do: 'stage', who: 'foe', stats: {attack: -2}}]),
  cega: curse([{do: 'stage', who: 'foe', stats: {accuracy: -1}}]),
  choque: curse([{do: 'status', status: 'paralysis'}], {type: 'electric', typeImmunity: true}),
  toxina: curse([{do: 'status', status: 'poison'}], {type: 'poison'}),
  febre: curse([{do: 'status', status: 'burn'}], {type: 'fire'}),
  tontura: curse([{do: 'confuse'}]),
  espelho: {name: 'Espelho', unsupported: 'só para testar a recusa'}
};
const all = Object.keys(moves);

export const catalog = {
  source: 'sintético, inventado para os testes',
  typechart: {
    normal: {ghost: 0, steel: 0.5},
    fire: {grass: 2, steel: 2, water: 0.5, fire: 0.5},
    water: {fire: 2, ground: 2, water: 0.5, grass: 0.5},
    grass: {water: 2, ground: 2, fire: 0.5, grass: 0.5, flying: 0.5, poison: 0.5, steel: 0.5},
    electric: {water: 2, flying: 2, electric: 0.5, grass: 0.5, ground: 0},
    ground: {fire: 2, electric: 2, poison: 2, steel: 2, grass: 0.5, flying: 0},
    flying: {grass: 2, fighting: 2, electric: 0.5, steel: 0.5},
    poison: {grass: 2, poison: 0.5, ground: 0.5, ghost: 0.5, steel: 0},
    fighting: {normal: 2, steel: 2, flying: 0.5, poison: 0.5, psychic: 0.5, ghost: 0},
    psychic: {fighting: 2, poison: 2, psychic: 0.5, steel: 0.5},
    ghost: {ghost: 2, psychic: 2, normal: 0},
    steel: {steel: 0.5, fire: 0.5, water: 0.5, electric: 0.5}
  },
  moves,
  species: {
    comum: {name: 'Comum', types: ['normal'], weight: 300, learnset: all},
    vulto: {name: 'Vulto', types: ['ghost'], weight: 1, learnset: all},
    peixe: {name: 'Peixe', types: ['water'], weight: 99, learnset: all},
    gaivota: {name: 'Gaivota', types: ['water', 'flying'], weight: 100, learnset: all},
    pilha: {name: 'Pilha', types: ['electric'], weight: 999, learnset: all},
    vulcao: {name: 'Vulcão', types: ['fire', 'ground'], weight: 2000, learnset: all},
    lata: {name: 'Lata', types: ['steel'], weight: 1000, learnset: all},
    estreito: {name: 'Estreito', types: ['normal'], weight: 500, learnset: ['toco', 'espelho']}
  }
};
