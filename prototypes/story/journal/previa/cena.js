/* A prévia com as peças de verdade: motor STORY-B, host STORY-C e a D03, todos entregues de fora. Conta, save, travas e mundo são
   de mentira e moram só na memória. Serve à página e aos testes. */
import {mountJournalUI, placesFromCatalog} from '../index.js';

export class Memoria {
  constructor() { this.map = new Map(); this.falha = false; }
  getItem(k) { if (this.falha) throw new Error('sem acesso'); return this.map.get(k) ?? null; }
  setItem(k, v) { if (this.falha) throw new Error('sem acesso'); this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}
/* uma trava por nome, em fila, como a Web Locks */
export function travas() {
  const fim = new Map();
  return {request(nome, a, b) {
    const {signal} = b ? a : {}, tarefa = b ?? a;
    const vez = (fim.get(nome) ?? Promise.resolve()).then(() => { if (signal?.aborted) throw signal.reason; return tarefa({name: nome}); });
    fim.set(nome, vez.catch(() => {}));
    return vez;
  }};
}
export const CONTAS = {a: {scope: 'conta-teste-a', actorId: 'jogador-a'}, b: {scope: 'conta-teste-b', actorId: 'jogador-b'}};

/* 64 missões, o máximo do catálogo da STORY-B */
export function campanhaCheia(regioes) {
  const quests = Array.from({length: 64}, (_, i) => {
    const n = String(i + 1).padStart(2, '0'), id = 'missao-' + n, mapId = regioes[i % regioes.length], kind = i < 8 ? 'main' : 'side';
    const steps = Array.from({length: 1 + i % 5}, (_, k) => ({id: 'etapa-' + k, type: 'inspect', targets: [id + '-alvo-' + k], mapId: regioes[(i + k) % regioes.length], requires: k ? ['etapa-' + (k - 1)] : [], text: 'Etapa ' + (k + 1) + ' da missão ' + n}));
    return {id, revision: 1, kind, chapterId: kind === 'main' ? 'um' : null, title: 'Missão de teste ' + n + (i % 9 === 4 ? ', com um nome bem mais comprido que o normal' : ''), requires: {quests: [], flags: []}, repeatPolicy: 'once', accept: {targetId: 'guia', mapId}, steps, claim: {targetId: 'guia', mapId}, rewards: [], setsFlags: []};
  });
  return {schemaVersion: 2, id: 'campanha-cheia', flags: [], chapters: [{id: 'um', title: 'Capítulo 1', requires: {quests: [], flags: []}}], quests};
}

/* Outra aba da mesma conta: anda na história direto pelo motor, para a tela ter o que acompanhar */
export async function outraAba({story, storage, locks, catalog, conta}) {
  const aberta = story.openStory({storage, locks, catalog, ...conta});
  if (!aberta.ok) throw new Error(aberta.reason);
  const {session} = aberta; let n = 0;
  const de = (questId) => { session.refresh(); return session.view().quests.find((q) => q.id === questId); };
  const manda = async (questId, type, mapId, targetId) => {
    const q = de(questId), novo = crypto.randomUUID().slice(0, 8) + '-' + (++n);
    const r = await session.dispatch({eventId: 'ev-' + novo, ...conta, questId, runId: type === 'accept' ? 'run-' + novo : q.runId, sequence: q.nextSequence, type, mapId, targetId, payload: {}});
    if (!r.ok) throw new Error(questId + ' ' + type + ': ' + r.reason);
    return r;
  };
  const dado = (questId) => catalog.quests.find((q) => q.id === questId);
  const api = {
    session, de,
    aceita: (id) => manda(id, 'accept', dado(id).accept.mapId, dado(id).accept.targetId),
    /* a próxima coisa que falta: uma etapa, ou receber */
    async anda(id, vezes = 1) {
      for (; vezes > 0; vezes--) {
        const q = de(id);
        if (q.rewardClaimable) { await manda(id, 'claim', dado(id).claim.mapId, dado(id).claim.targetId); continue; }
        const falta = q.steps.find((s) => ['active', 'available'].includes(s.status)), etapa = dado(id).steps.find((s) => s.id === falta?.id);
        if (!etapa) return false;
        await manda(id, etapa.type, etapa.mapId, etapa.targets[0]);
      }
      return true;
    },
    pausa: (id) => manda(id, 'pause', dado(id).accept.mapId, id),
    larga: (id) => manda(id, 'abandon', dado(id).accept.mapId, id),
    escolhe: (id) => session.selectQuest(id)
  };
  return api;
}

/* Como a história começa em cada opção da prévia */
const COMECO = {
  async exemplo(x) {
    await x.aceita('boia'); await x.anda('boia', 2);
    for (const _ of [1, 2]) { await x.aceita('ronda'); await x.anda('ronda', 2); }
    await x.aceita('ponte'); await x.anda('ponte', 2);
    await x.aceita('sino');
    await x.aceita('horta'); await x.anda('horta', 2);
    await x.aceita('espinhos'); await x.anda('espinhos');
    await x.aceita('pedra'); await x.anda('pedra'); await x.pausa('pedra');
    await x.escolhe('ponte');
  },
  async cheio(x, catalog) {
    for (const [i, q] of catalog.quests.entries()) { await x.aceita(q.id); await x.anda(q.id, i % 4); if (i % 6 === 5 && x.de(q.id).status === 'active') await x.pausa(q.id); }
    await x.escolhe('missao-20');
  },
  async vazio() {}
};
COMECO.fora = COMECO.exemplo;

const FALAS = {names: {}, quests: {}, idle: {}, menu: {lines: ['Sobre o quê?'], leave: 'Nada, não'}, labels: {}, rewards: {}, notices: {}};

/* pecas: {story, createStoryHost, createMockWorld, roomsFor, createFieldInput, mountQuestUI} */
export async function criaCena({pecas, root, catalog, mapas, cenario = 'exemplo', locks = travas(), ...opcoes}) {
  const {story, createStoryHost, createMockWorld, roomsFor, createFieldInput, mountQuestUI} = pecas;
  if (cenario === 'cheio') catalog = campanhaCheia(Object.keys(mapas));
  const storage = new Memoria(), falas = {...FALAS, quests: Object.fromEntries(catalog.quests.map((q) => [q.id, {}]))};
  const x = await outraAba({story, storage, locks, catalog, conta: CONTAS.a});
  await COMECO[cenario](x, catalog);
  if (cenario === 'fora') storage.falha = true;

  const s = {storage, locks, catalog, x, conta: 'a', pedidos: [], respostas: [], aberturas: []};
  const world = createMockWorld({actorId: CONTAS.a.actorId, rooms: roomsFor(catalog)}), input = createFieldInput();
  const host = createStoryHost({
    story, mountQuestUI, catalog, content: falas, root, world, input, storage, locks, identity: () => CONTAS[s.conta] ?? null,
    onOutcome: (r) => { s.respostas.push(r); ui?.sync(); }, report: (e) => (s.erros ??= []).push(e)
  });
  world.connect(host);
  const ui = mountJournalUI(root, {
    journal: host.journal, command: (c) => { s.pedidos.push(c); return host.command(c); }, places: placesFromCatalog(catalog, mapas),
    onOpenChange: (c) => { s.aberturas.push(c); input.lock(c.open); }, ...opcoes
  });
  return Object.assign(s, {
    host, ui, world, input,
    /* quem troca a conta avisa o host e o painel na mesma hora */
    entra(conta) { s.conta = conta; world.playAs(CONTAS[conta]?.actorId ?? 'ninguem'); host.sync(); ui.sync(); },
    acompanha() { host.sync(); ui.sync(); },
    desmonta() { ui.destroy(); host.destroy(); }
  });
}
