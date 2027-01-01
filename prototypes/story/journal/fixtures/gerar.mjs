/* Refaz campanha-exemplo.json. Missões, nomes e capítulos são exemplos para ver a tela, não proposta de história.
     node prototypes/story/journal/fixtures/gerar.mjs */
import {writeFileSync} from 'node:fs';
const quest = (kind, id, title, [npc, casa], steps, over = {}) => ({
  id, revision: 1, kind, chapterId: kind === 'main' ? 'exemplo-um' : null, title, requires: {quests: [], flags: []}, repeatPolicy: 'once',
  accept: {targetId: npc, mapId: casa},
  steps: steps.map(([sid, type, mapId, text, requires = []]) => ({id: sid, type, targets: [id + '-' + sid], mapId, requires, text})),
  claim: {targetId: npc, mapId: casa}, rewards: [{id: 'premio-' + id, kind: 'decorationUnlock', itemId: 'item-' + id, grant: 'once'}], setsFlags: [], ...over
});
const quests = [
  quest('main', 'ponte', 'A ponte caída', ['guia', 'campo'], [
    ['olhar', 'inspect', 'campo', 'Olhar a ponte quebrada'], ['madeira', 'collect', 'floresta', 'Juntar madeira seca', ['olhar']],
    ['corda', 'collect', 'lago', 'Achar a corda no deque', ['olhar']], ['consertar', 'interact', 'campo', 'Consertar a ponte', ['madeira', 'corda']]], {setsFlags: ['ponte-firme']}),
  quest('main', 'sino', 'O sino que ficou mudo', ['sineira', 'centro'], [
    ['badalo', 'inspect', 'montanha', 'Procurar o badalo na trilha alta'], ['tocar', 'interact', 'centro', 'Tocar o sino do Posto', ['badalo']]]),
  quest('main', 'trancada', 'TÍTULO QUE NÃO PODE APARECER', ['guia', 'campo'], [['segredo', 'inspect', 'vulcao', 'ETAPA QUE NÃO PODE APARECER']], {chapterId: 'exemplo-dois'}),
  quest('side', 'horta', 'A horta com sede', ['hortela', 'jardim'], [['sementes', 'collect', 'campo', 'Achar as sementes'], ['regar', 'interact', 'jardim', 'Regar o canteiro', ['sementes']]]),
  quest('side', 'espinhos', 'Espinhos na trilha', ['pastora', 'escura'], [
    ['um', 'interact', 'escura', 'Abrir a primeira moita'], ['dois', 'interact', 'escura', 'Abrir a segunda moita', ['um']], ['tres', 'interact', 'floresta', 'Abrir a última moita', ['dois']]]),
  quest('side', 'pedra', 'A pedra que brilha no gelo', ['pesquisadora', 'neve'], [
    ['rastro', 'inspect', 'neve', 'Seguir o rastro na neve'], ['gelo', 'interact', 'neve', 'Quebrar o gelo fino', ['rastro']], ['levar', 'inspect', 'usina', 'Comparar na Usina', ['gelo']]]),
  quest('side', 'ronda', 'Ronda da noite', ['guarda', 'centro'], [['lampiao', 'interact', 'centro', 'Acender o lampião']], {repeatPolicy: 'repeatable'}),
  quest('side', 'boia', 'A boia perdida', ['pescador', 'lago'], [['boia', 'collect', 'lago', 'Pescar a boia']])
];
writeFileSync(new URL('campanha-exemplo.json', import.meta.url), JSON.stringify({
  schemaVersion: 2, id: 'campanha-exemplo', flags: ['ponte-firme'],
  chapters: [{id: 'exemplo-um', title: 'Capítulo 1', requires: {quests: [], flags: []}}, {id: 'exemplo-dois', title: 'CAPÍTULO QUE NÃO PODE APARECER', requires: {quests: [], flags: ['ponte-firme']}}],
  quests
}, null, 1) + '\n');
