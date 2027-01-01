/* Traduz o dojo/data.json do repositório (dados do PokéAPI, já conferidos no Dojo) para o catálogo da batalha clássica.
   Só leitura: recebe o JSON já aberto. O que a fonte não diz de forma clara para o golpe lança erro, em vez de virar palpite. */
import {isInt, isPlain} from '../src/common.js';

/* A fonte não descreve estes efeitos em campos; cada um foi escrito à mão, com a fonte em REGRAS.md. */
const REVIEWED = {
  protect: {effects: [{do: 'protect'}]},
  splash: {effects: [{do: 'nothing'}]},
  flail: {powerRule: 'low-hp'},
  'grass-knot': {powerRule: 'foe-weight'},
  round: {powerRule: 'double-after-same'},
  counter: {powerRule: 'return-physical'},
  'mirror-coat': {powerRule: 'return-special'},
  'thunder-wave': {typeImmunity: true, effects: [{do: 'status', status: 'paralysis'}]},
  'alluring-voice': {effects: [{do: 'confuse', when: 'foe-raised-stage', chance: 100}]},
  'chilling-water': {effects: [{do: 'stage', who: 'foe', stats: {attack: -1}, chance: 100}]}
};
const UNSUPPORTED = {
  transform: 'copiar o alvo ainda não existe neste núcleo',
  sketch: 'aprender golpe no meio da luta ainda não existe neste núcleo',
  teleport: 'sair de campo com o próprio golpe ainda não existe neste núcleo'
};

/* Espécies cujo jeito de lutar, ou cujos números, só existem por causa de algo que o núcleo não faz. Ficam no catálogo, com o
   motivo, e não entram em time. Fonte em REGRAS.md. Nenhuma habilidade, golpe ou número é inventado para elas caberem. */
const UNSUPPORTED_SPECIES = {
  132: 'só luta com Transform, que ainda não existe neste núcleo',
  235: 'só luta com Sketch, que ainda não existe neste núcleo',
  292: 'tem 1 de HP por causa de Wonder Guard, e habilidades ainda não existem neste núcleo',
  'fix:wishiwashi': 'estes atributos são da forma em cardume, que vem de Schooling, e habilidades ainda não existem neste núcleo'
};

const toStages = (stats) => Object.fromEntries(stats.map((s) => [s.stat, s.change]));

function convertMove(id, m) {
  if (Object.hasOwn(UNSUPPORTED, id)) return {name: m.name, unsupported: UNSUPPORTED[id]};
  const target = m.target === 'user' ? 'self' : 'foe';
  const out = {name: m.name, type: m.type, category: m.category, power: m.power, accuracy: m.accuracy, priority: m.priority, pp: m.pp, target, effects: []};
  if (Object.hasOwn(REVIEWED, id)) return {...out, ...structuredClone(REVIEWED[id])};
  const e = m.effect;
  if (!isPlain(e)) throw new Error(`${id}: a fonte não descreve o efeito`);
  const status = m.category === 'status';
  if (m.stats.length) {
    if (!status && !(e.statChance > 0)) throw new Error(`${id}: muda atributo sem dizer a chance`);
    out.effects.push({do: 'stage', who: status && target === 'self' ? 'self' : 'foe', stats: toStages(m.stats), ...(status ? {} : {chance: e.statChance})});
  }
  if (e.ailment !== 'none') {
    if (status || !(e.ailmentChance > 0)) throw new Error(`${id}: condição sem chance`);
    out.effects.push(e.ailment === 'confusion' ? {do: 'confuse', chance: e.ailmentChance} : {do: 'status', status: e.ailment, chance: e.ailmentChance});
  }
  if (e.flinch) out.effects.push({do: 'flinch', chance: e.flinch});
  if (!status && !m.power) throw new Error(`${id}: dano sem poder`);
  return out;
}

/* Os 47 golpes do Dojo são uma amostra para provar o motor, não o repertório real de cada espécie nem o do Champions. */
export function catalogFromDojo(data) {
  return {
    source: data.source,
    typechart: structuredClone(data.typechart),
    /* Struggle é regra do núcleo, não golpe que se aprende. */
    moves: Object.fromEntries(Object.entries(data.moves).filter(([id]) => id !== 'struggle').map(([id, m]) => [id, convertMove(id, m)])),
    species: Object.fromEntries(Object.entries(data.species).map(([id, s]) => [id,
      {name: s.name, types: [...s.types], weight: s.weight, learnset: s.learnset.map((m) => m.id), source: s.version,
        ...(Object.hasOwn(UNSUPPORTED_SPECIES, id) ? {unsupported: UNSUPPORTED_SPECIES[id]} : {})}]))
  };
}

/* Natures: [sobe, desce]. As cinco neutras não mudam nada. Mesma tabela de dojo/treino-regras.js. */
const NATURES = {
  Lonely: 'attack defense', Brave: 'attack speed', Adamant: 'attack special-attack', Naughty: 'attack special-defense',
  Bold: 'defense attack', Relaxed: 'defense speed', Impish: 'defense special-attack', Lax: 'defense special-defense',
  Timid: 'speed attack', Hasty: 'speed defense', Jolly: 'speed special-attack', Naive: 'speed special-defense',
  Modest: 'special-attack attack', Mild: 'special-attack defense', Quiet: 'special-attack speed', Rash: 'special-attack special-defense',
  Calm: 'special-defense attack', Gentle: 'special-defense defense', Sassy: 'special-defense speed', Careful: 'special-defense special-attack',
  Hardy: '', Docile: '', Serious: '', Bashful: '', Quirky: ''
};
const KEYS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'];
const SHEDINJA = 292;

/* Atributos prontos no perfil aprovado para testes: nível 50, IV 31 em tudo, sem EV e com a Nature.
   Outro perfil (IV, EV, pontos do Champions) é assunto de quem monta o time; o núcleo só recebe o resultado. */
export function level50Stats(species, nature = 'Hardy') {
  if (!Object.hasOwn(NATURES, nature)) throw new Error(`Nature desconhecida: ${nature}`);
  const [up, down] = NATURES[nature].split(' ');
  return Object.fromEntries(KEYS.map((key, i) => {
    if (!isInt(species.base[i], 1, 255)) throw new Error(`Atributo base inválido: ${key}`);
    const half = Math.floor((2 * species.base[i] + 31) / 2);
    if (i === 0) return [key, species.id === SHEDINJA ? 1 : half + 60];
    return [key, Math.floor((half + 5) * (key === up ? 110 : key === down ? 90 : 100) / 100)];
  }));
}

/* Um Pokémon pronto para entrar no time. Os golpes são conferidos contra o repertório quando a batalha começa. */
export function memberFromDojo(data, {id, species, nature, moves}) {
  if (!Object.hasOwn(data.species, species)) throw new Error(`Espécie desconhecida: ${species}`);
  return {id, species, level: 50, stats: level50Stats(data.species[species], nature), moves: [...moves]};
}
