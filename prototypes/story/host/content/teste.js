/* Falas, cenas, eventos e requisitos provisórios da campanha de teste. Não são proposta de história.
   Só dados: nada aqui decide progresso. Cada lista tem variantes em ordem, e a primeira cujo `when` vale é usada.
   Resposta com `type` vira fato da missão dona da fala; o host some com ela quando o fato não cabe na hora. */
const later = {label: 'Agora não'};
const say = (line, ...choices) => ({lines: [line], choices: choices.length ? [...choices, later] : []});
const on = (...status) => [{status}];

/* conversa comum a quem dá a missão e recebe o relato */
const giver = (asks) => [
  {when: on('available', 'abandoned'), ...say(asks, {label: 'Eu ajudo', type: 'accept'})},
  {when: on('rewardPending'), ...say('Deu certo!', {label: 'Receber', type: 'claim'})},
  {when: on('paused'), ...say('Sem pressa.')},
  {when: on('accepted', 'active'), ...say('Como vai aquilo?')}
];
const tell = (stepId, line, label) => ({when: [{status: ['accepted', 'active']}, {stepId, not: true}], ...say(line, {label, type: 'dialogue'})});
const running = (questId) => ({questId, status: ['accepted', 'active', 'paused', 'rewardPending']});

export const content = {
  names: {'npc-guia': 'Guia', 'npc-sineira': 'Sineira', 'npc-guarda': 'Guarda', 'npc-pastora': 'Pastora'},
  quests: {
    'main-ponte': {
      talk: {'npc-guia': [tell('ouvir', 'Quer saber como foi?', 'O que houve?'), ...giver('A ponte caiu. Pode ver?')]},
      look: {'ponte-caida': [{when: [{stepId: 'consertar'}], ...say('Está firme.')}, say('Falta uma corda.')]},
      after: {accept: say('Que bom.', {label: 'O que houve?', type: 'dialogue'}), steps: {ouvir: say('Foi a chuva. Olhe a mata.'), consertar: say('A ponte está firme.')}}
    },
    'main-sino': {talk: {'npc-sineira': giver('O sino ficou mudo. Ajuda?')}},
    'main-festa': {talk: {'npc-sineira': [tell('contar', 'Alguma novidade?', 'Contar')], 'npc-guia': giver('Avisa a sineira?')}},
    'side-horta': {talk: {'npc-guia': giver('A horta secou. Planta algo?')}},
    'side-ronda': {talk: {'npc-guarda': [{when: on('completed'), ...say('De novo hoje?', {label: 'Eu ajudo', type: 'accept'})}, ...giver('Acende o lampião para mim?')]}},
    'side-espinhos': {talk: {'npc-pastora': giver('As moitas fecharam o caminho.')}}
  },
  /* quem não tem assunto de missão: a fala muda com a história */
  idle: {
    'npc-sineira': [
      {when: [{questId: 'main-festa'}], ...say('Que festa!')},
      {when: [{flagId: 'sino-tocou'}, {flagId: 'ponte-aberta'}], ...say('Sino e ponte no mesmo dia.')},
      {when: [{flagId: 'sino-tocou'}], ...say('Ouviu o sino?')},
      say('Bom dia.')
    ]
  },
  menu: {lines: ['Sobre o quê?'], leave: 'Nada, não'},
  labels: {'corda-funda': 'Mergulhar'},
  rewards: {
    'premio-ponte': {name: 'Placa da Ponte', kind: 'Decoração'}, 'premio-corda': {name: 'Rolo de Corda', kind: 'Decoração'}, 'premio-sino': {name: 'Sino Pequeno', kind: 'Decoração'},
    'premio-horta': {name: 'Vaso Florido', kind: 'Decoração'}, 'premio-ronda': {name: 'Lampião', kind: 'Decoração'}, 'lembranca-ronda': {name: 'Fósforo Guardado', kind: 'Lembrança'},
    'premio-espinhos': {name: 'Cerca Viva', kind: 'Decoração'}
  },
  notices: {
    'out-of-range': 'Chegue mais perto.', 'path-blocked': 'Não dá para alcançar daqui.', 'ability-missing': 'É fundo demais para ir agora.', 'door-closed': 'A passagem está fechada.',
    'not-saved': 'Não deu para guardar agora. Tente de novo.', 'saved-elsewhere': 'A missão andou em outra aba. Já está tudo atualizado.', 'already-saved': 'Isso já estava guardado.',
    'no-lock': 'Este navegador não consegue guardar a missão com segurança. Aqui dá só para ver.', 'unreadable': 'Não deu para abrir o progresso. Nada foi apagado.',
    'suspended': 'As missões desta conta estão paradas por segurança. Nada foi apagado.'
  }
};

/* quem está em cada mapa. Moita aberta some; moita de missão largada também, e volta inteira na tentativa seguinte */
const thorn = (stepId) => [{when: [running('side-espinhos'), {questId: 'side-espinhos', stepId, not: true}]}];
export const scenes = {
  'praca-teste': {
    'npc-sineira': [{when: [{flagId: 'sino-tocou'}], at: {x: 104, y: 72, level: 0}}, {at: {x: 136, y: 40, level: 0}}],
    'npc-guarda': [{when: [{questId: 'main-festa', not: true}]}]
  },
  'mata-teste': {'espinho-a': thorn('moita-a'), 'espinho-b': thorn('moita-b'), 'espinho-c': thorn('moita-c')}
};

/* eventos de entrada: só texto. O do sino é de uma vez na história, porque depende de uma flag que não desliga */
export const zones = {
  'mata-teste': {
    'poca': {lines: ['Splash!']},
    'silencio': {when: [{flagId: 'sino-tocou', not: true}], lines: ['Nenhum sino tocando.']}
  }
};

/* nomes que as portas do mundo de teste pedem em requiresSteps */
export const requirements = {
  'badalo-achado': [{questId: 'main-sino', stepId: 'olhar'}],
  'ponte-firme': [{flagId: 'ponte-aberta'}],
  'horta-pronta': [{questId: 'side-horta'}]
};
