/* Relatório de compatibilidade em Markdown. Só monta texto; quem roda os módulos é compat.js. */
import {CODES} from './codes.js';
import {TARGETS} from './export.js';

const cell = (v) => String(v).replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.map(cell).join(' | ') + ' |')].join('\n');
const SEEN = {true: 'rodando', false: '**não se confirmou**', null: 'lendo o código'};

export function reportMarkdown({worldId, checks, rows, missed, issues}) {
  const silent = missed.filter((m) => !m.a && !m.b);
  const heard = missed.filter((m) => m.a || m.b);
  return [
    '# Compatibilidade do mapa com FIELD-A, B e C',
    'Gerado por `node cli.js relatorio`. Os três módulos foram lidos do git pelo SHA, para uma pasta temporária, e não foram alterados. Mundo: `' + worldId + '`.',
    table(['Módulo', 'SHA estudado'], Object.values(TARGETS).map((t) => [t.name, '`' + t.sha + '`'])),
    '## O mesmo mapa nos três',
    table(['Conferência', 'Resultado', 'Quanto foi conferido'], checks.map((c) => [c.title, c.ok ? 'sim' : '**não**', c.detail])),
    '## Onde os três discordam entre si',
    'A coluna "Visto" diz se a diferença apareceu rodando os módulos agora ou se veio só da leitura do código.',
    table(['Assunto', 'FIELD-A', 'FIELD-B', 'FIELD-C', 'Visto', 'O que o formato faz'], rows.map((r) => [r.topic, r.a, r.b, r.c, SEEN[r.seen], r.answer])),
    '## O que não coube na saída',
    issues.length ? table(['Saída', 'Código', 'Onde', 'Motivo'], issues.map((i) => [i.target.toUpperCase(), '`' + i.code + '`', [i.mapId, i.where].filter(Boolean).join('/'), i.message])) : 'Nada: o mundo inteiro tem representação nos três.',
    '## Estragos que hoje passariam',
    'De ' + missed.length + ' estragos de `fixtures/defeitos.js` que chegam aos módulos, a conferência da FIELD-A ou da FIELD-B recusa ' + heard.length + '. Nos outros ' + silent.length + ', nenhuma das duas reclama, muitas vezes porque nem recebe essa informação (missões, arte provisória, marcador de atores). A FIELD-C não tem conferência de mapa.',
    '**Passam calados:** ' + silent.map((m) => m.name).join('; ') + '.',
    '**São recusados:** ' + heard.map((m) => m.name + ' (' + [m.a && 'A', m.b && 'B'].filter(Boolean).join(' e ') + ')').join('; ') + '.'
  ].join('\n\n') + '\n';
}

export function codesMarkdown() {
  const kinds = [['formato', 'O arquivo não está no formato. Enquanto houver um destes, o resto do mapa não é lido.'], ['fisica', 'A física ou o host se comportariam errado.'],
    ['editorial', 'Os módulos aceitariam, mas o mapa diz duas coisas diferentes ou ficou pela metade.']];
  return ['# O que o validador detecta', 'Gerado por `node cli.js codigos`. Erro barra o mapa; alerta pede que alguém olhe.',
    ...kinds.flatMap(([kind, what]) => {
      const list = Object.entries(CODES).filter(([, c]) => c.kind === kind);
      return ['## ' + kind + ' (' + list.length + ')', what, table(['Código', 'Nível', 'Problema', 'O que fazer'], list.map(([code, c]) => ['`' + code + '`', c.severity, c.title, c.fix]))];
    })].join('\n\n') + '\n';
}
