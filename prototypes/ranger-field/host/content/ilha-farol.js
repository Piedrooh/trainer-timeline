/* Falas e rótulos provisórios da missão ilha-farol. Só texto e intenções oferecidas: nada aqui decide progresso.
   `quest` é o view() do motor; `done` é o conjunto de etapas concluídas. */
const ask = (label, type, targetId) => ({label, intent: {type, targetId}});
const say = (name, lines, choices = []) => ({name, lines, choices});
const object = (...lines) => say('', lines);

const FISHER = 'npc-pescador', RESEARCHER = 'npc-pesquisador';
const fisher = (lines, choices) => say('Pescador', lines, choices);
const researcher = (lines, choices) => say('Pesquisadora', lines, choices);
const clueChoices = [ask('O que você viu?', 'dialogue', FISHER), {label: 'Falamos depois'}];
const rewardChoices = [ask('Receber', 'claim', RESEARCHER), {label: 'Depois'}];

export const content = {
  title: 'O farol adormecido',
  reward: {name: 'Luminária Marítima', kind: 'Decoração'},
  labels: {'componente-dive': 'Mergulhar'},

  /* conversa que se abre ao falar com alguém. Abrir não é fato de missão. */
  talk(targetId, {status, done}) {
    if (targetId === FISHER) {
      if (status === 'available') return fisher(['O farol apagou na noite da tempestade.', 'Sem ele, ninguém sai para pescar. Você me ajuda?'], [ask('Eu ajudo', 'accept', FISHER), {label: 'Agora não'}]);
      if (status === 'abandoned') return fisher(['O farol continua apagado. Quer tentar outra vez?'], [ask('Quero', 'accept', FISHER), {label: 'Agora não'}]);
      if (status === 'paused') return fisher(['Sem pressa. Quando quiser, a gente continua.']);
      if (status === 'completed') return fisher(['Hoje dá para ver a luz lá do mar aberto.']);
      if (!done.has('pista')) return fisher(['Ainda lembro daquela noite.'], clueChoices);
      if (done.has('restaurar')) return fisher(['Acendeu! Conta isso para a pesquisadora do observatório.']);
      if (done.has('peca-a') && done.has('peca-b')) return fisher(['São essas duas! Leva até o farol.']);
      return fisher(['As peças caíram perto da Costa das Piscinas.']);
    }
    if (targetId === RESEARCHER) {
      if (status === 'rewardPending') return researcher(['Separei uma coisa para você.'], rewardChoices);
      if (status === 'completed') return researcher(['Com o farol aceso, a maré ficou mais fácil de ler.']);
      if (status === 'active' && done.has('restaurar')) return researcher(['A luz voltou agora há pouco. Foi você?'], [ask('Contar o que houve', 'dialogue', RESEARCHER), {label: 'Depois eu conto'}]);
      return researcher(['Estou anotando a maré. Fique à vontade.']);
    }
    return null;
  },

  /* o que se lê num objeto que agora não faz a missão andar; null = nem aparece o botão */
  look(targetId, {done}) {
    if (targetId === 'caixa-praia') return object(done.has('peca-a') ? 'A caixa está vazia.' : 'Uma caixa que a maré trouxe.');
    if (targetId === 'mecanismo-farol') return object(done.has('restaurar') ? 'O mecanismo gira sem barulho.' : 'Está parado. Faltam peças.');
    return null;
  },

  /* fala depois de um fato já guardado. `stepId` vem do efeito do motor. */
  after({type, stepId, targetId}) {
    if (type === 'accept') return fisher(['Eu sabia que podia contar com você.'], clueChoices);
    if (stepId === 'pista') return fisher(['Vi dois pedaços do farol caírem na água.', 'A maré leva tudo para a Costa das Piscinas.']);
    if (stepId === 'peca-a') return object('A lente do farol estava aqui dentro!');
    if (stepId === 'peca-b') return object(targetId === 'componente-dive' ? 'A engrenagem estava no fundo da piscina!' : 'Uma engrenagem enterrada na areia!');
    if (stepId === 'restaurar') return object('A lente e a engrenagem encaixaram.', 'O farol acendeu!');
    if (stepId === 'relato') return researcher(['Então foi a tempestade! Vou registrar tudo.', 'Fique com isto, em agradecimento.'], rewardChoices);
    return null;
  },

  notices: {
    'out-of-range': 'Chegue mais perto.',
    'path-blocked': 'Não dá para alcançar daqui.',
    'ability-missing': 'É fundo demais para ir agora.',
    'door-closed': 'A porta do farol está emperrada.',
    'not-saved': 'Não deu para guardar agora. Tente de novo.',
    'saved-elsewhere': 'A missão andou em outra aba. Já está tudo atualizado.',
    'already-saved': 'Isso já estava guardado.',
    'no-lock': 'Este navegador não consegue guardar a missão com segurança. Aqui dá só para ver.',
    'unreadable': 'Não deu para abrir o progresso da missão. Nada foi apagado.'
  }
};
