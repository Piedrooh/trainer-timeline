/* Host de mentira, só para a prévia e os testes. NÃO é o motor de missões: o de verdade é o D01.
   Recebe as intenções da UI, confere só se o alvo está por perto e devolve o próximo `view`.
   Não grava nada: recarregar a página começa de novo. */

const ART = '../../../img/';
const ROSTO = {
  'npc-pescador': {src: ART + 'reserva/treinador/menino.png', x: 24, y: 0, w: 24, h: 24},
  'npc-pesquisador': {src: ART + 'reserva/treinador/menina.png', x: 24, y: 0, w: 24, h: 24}
};
const NOME = {'npc-pescador': 'Pescador', 'npc-pesquisador': 'Pesquisadora'};
const SESSAO = 'previa:run-1';
const PASSOS = [
  ['pista', 'Ouvir o que o pescador viu'],
  ['peca-a', 'Procurar uma peça na praia'],
  ['peca-b', 'Procurar a outra peça na areia'],
  ['restaurar', 'Consertar o mecanismo do farol'],
  ['relato', 'Contar tudo no observatório']
];
/* o tipo de intenção que cada alvo oferece quando o treinador chega perto */
export const ALVOS = {
  'npc-pescador': 'dialogue', 'npc-pesquisador': 'dialogue', 'caixa-praia': 'inspect',
  'componente-litoral': 'collect', 'mecanismo-farol': 'interact'
};

export function createMockHost({onView, falhaAoReceber = false} = {}) {
  let status = 'available', feito = new Set(), recebida = false, perto = null, fala = null, aviso = null, concedida = null, n = 0, falhas = falhaAoReceber ? 1 : 0;
  const tem = (...p) => p.every(x => feito.has(x));
  const ativa = () => status === 'active';

  function passo(id) {
    if (tem(id)) return 'done';
    if (id === 'pista') return 'active';
    if (id === 'restaurar') return tem('peca-a', 'peca-b') ? 'active' : 'locked';
    if (id === 'relato') return tem('restaurar') ? 'active' : 'locked';
    return tem('pista') ? 'active' : 'locked';
  }
  function view() {
    const sumiu = perto === 'componente-litoral' && (!ativa() || passo('peca-b') !== 'active');
    return {
      session: SESSAO, rewardNotice: concedida,
      quest: {
        id: 'ilha-farol', title: 'O farol adormecido', status,
        steps: PASSOS.map(([id, text]) => ({id, text, status: passo(id)})),
        rewardClaimable: status === 'rewardPending', rewardClaimed: recebida,
        reward: {name: 'Luminária Marítima', kind: 'Decoração', image: {src: ART + 'reserva/o/tocha.png', x: 0, y: 0, w: 17, h: 45}}
      },
      interaction: perto && !sumiu ? {type: ALVOS[perto], targetId: perto} : null,
      dialogue: fala, notice: aviso
    };
  }
  /* o aviso da recompensa vai em um view só: o que nasceu da gravação */
  const manda = () => { const v = view(); concedida = null; if (onView) onView(v); };
  const diz = (quem, lines, choices) => { fala = {id: 'fala-' + (++n), name: NOME[quem] || '', portrait: ROSTO[quem] || null, lines, choices: choices || []}; };
  const avisa = text => { aviso = {id: 'aviso-' + (++n), text}; };
  const para = (type, targetId) => ({type, targetId});

  const respostas = {
    'dialogue npc-pescador'() {
      if (status === 'available') return diz('npc-pescador', ['Desde a tempestade, a luz do farol não acende mais.', 'Os barcos estão voltando no escuro. Você daria uma olhada?'],
        [{label: 'Eu ajudo', intent: para('accept', 'npc-pescador')}, {label: 'Agora não'}]);
      if (status === 'paused') return diz('npc-pescador', ['Sem pressa. O farol não vai sair do lugar.']);
      if (status === 'completed') return diz('npc-pescador', ['Olha só aquela luz! Dá para ver lá do mar aberto.']);
      if (!tem('pista')) { feito.add('pista'); return diz('npc-pescador', ['Naquela noite, vi pedaços do farol caírem no mar.', 'A maré costuma largar tudo na Costa das Piscinas.']); }
      if (!tem('peca-a', 'peca-b')) return diz('npc-pescador', ['A maré larga de tudo na Costa das Piscinas. Até o que não deve.']);
      diz('npc-pescador', [tem('restaurar') ? 'Acendeu! No observatório vão querer saber disso.' : 'São essas mesmo! O farol fica logo depois da praia.']);
    },
    'accept npc-pescador'() {
      if (status !== 'available') return;
      status = 'active';
      diz('npc-pescador', ['Sabia que podia contar com você!'], [{label: 'O que você viu?', intent: para('dialogue', 'npc-pescador')}, {label: 'Falamos depois'}]);
    },
    'inspect caixa-praia'() {
      if (ativa() && passo('peca-a') === 'active') { feito.add('peca-a'); return diz('', ['Tem uma lente enorme aqui dentro!', 'Você guardou a lente do farol.']); }
      diz('', [tem('peca-a') ? 'A caixa está vazia.' : 'Uma caixa trazida pela maré.']);
    },
    'collect componente-litoral'() { if (ativa() && passo('peca-b') === 'active') { feito.add('peca-b'); diz('', ['Uma engrenagem, enterrada na areia!']); } },
    'interact mecanismo-farol'() {
      if (tem('restaurar')) return diz('', ['O mecanismo gira sem fazer barulho.']);
      if (!ativa() || !tem('peca-a', 'peca-b')) return diz('', ['Está parado. Faltam peças.']);
      feito.add('restaurar'); diz('', ['A lente encaixou. A engrenagem também.', 'O farol acendeu!']);
    },
    'dialogue npc-pesquisador'() {
      if (ativa() && tem('restaurar')) { feito.add('relato'); status = 'rewardPending'; }
      if (status === 'rewardPending') return diz('npc-pesquisador', ['Então era isso! Vi a luz voltar daqui da janela.', 'Fique com isto. Vai ficar bem no seu rancho.'],
        [{label: 'Receber', intent: para('claim', 'npc-pesquisador')}, {label: 'Depois'}]);
      diz('npc-pesquisador', [status === 'completed' ? 'Com o farol aceso, a maré ficou bem mais fácil de estudar.' : 'Daqui dá para ouvir a maré virar. Fique à vontade.']);
    },
    'claim npc-pesquisador'() {
      if (status !== 'rewardPending') return;
      if (falhas-- > 0) return avisa('Não deu para guardar agora. Tente de novo.');
      status = 'completed'; recebida = true; concedida = {id: 'concessao-' + (++n), session: SESSAO};
    },
    'pause ilha-farol'() { if (ativa()) status = 'paused'; },
    'resume ilha-farol'() { if (status === 'paused') status = 'active'; },
    'abandon ilha-farol'() { if (ativa() || status === 'paused') { status = 'available'; feito = new Set(); } }
  };

  return {
    view,
    intent(i) {
      const daMissao = i.targetId === 'ilha-farol';
      if (!daMissao && i.targetId !== perto) return;
      fala = null; aviso = null;
      const r = respostas[i.type + ' ' + i.targetId]; if (r) r();
      manda();
    },
    perto(id) { if (id === perto) return; perto = id; fala = null; manda(); },
    /* onModalChange avisou que esta conversa fechou: limpa só ela, sem mexer na missão */
    fechou(id) { if (fala && fala.id === id) fala = null; },
    avisa(t) { avisa(t); manda(); },
    /* só para o palco da prévia: portas, brilho e balão */
    porta: destino => destino !== 'farol-interior' || tem('peca-a', 'peca-b'),
    chama: id => id === 'npc-pescador' ? status === 'available' || ativa() && !tem('pista') : id === 'npc-pesquisador' ? status === 'rewardPending' || ativa() && tem('restaurar') : false,
    brilha: id => ativa() && (id === 'caixa-praia' && passo('peca-a') === 'active' || id === 'componente-litoral' && passo('peca-b') === 'active' || id === 'mecanismo-farol' && passo('restaurar') === 'active'),
    some: id => id === 'componente-litoral' && tem('peca-b'),
    aceso: () => tem('restaurar')
  };
}
