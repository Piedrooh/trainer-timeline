#!/usr/bin/env node
/* field-map: confere, exporta e compara mapas de campo. Uso completo em `node cli.js ajuda`. */
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {exportBridge, exportHost, exportMotion, exportRender, loadWorld, LoadError, questsFrom, validateWorld, withStory} from './index.js';
import {readJson} from './src/load.js';

const HELP = `Uso: node cli.js <comando> <mundo.json> [opções]

  validar     confere o mundo inteiro
                --json            saída para programa
                --estrito         alerta também reprova
                --missoes <arq>   usa as missões de uma definição do D01 ou de um catálogo da STORY-B
                --historia <arq>  usa missões, flags e requirements de um arquivo de história
                --limite <n>      milhões de pontos de malha aceitos (padrão: 32)
  exportar    grava os dados para as FIELD-A, B, C e G; recusa mundo com erro
                --saida <pasta>   onde gravar (obrigatório)
                --para a|b|c|g    só uma das saídas
                --limite <n>      como em validar
  relatorio   roda o mundo nas FIELD-A, B e C de verdade, lidas do git pelo SHA
                --saida <arq>     grava o Markdown em vez de mostrar
  codigos     a lista de tudo que o validador detecta (não pede mundo)
  ajuda       este texto

Saída: 0 tudo certo, 1 o mapa tem problema, 2 uso errado ou arquivo ilegível.`;

class UsageError extends Error {}

function parse(argv, flags) {
  const files = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { files.push(a); continue; }
    const name = a.slice(2);
    if (!Object.hasOwn(flags, name)) throw new UsageError('opção desconhecida: ' + a);
    if (!flags[name]) { options[name] = true; continue; }
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new UsageError(a + ' precisa de um valor');
    options[name] = value;
  }
  if (files.length !== 1) throw new UsageError('diga um arquivo de mundo');
  return {file: files[0], options};
}

function limits({limite}) {
  if (limite === undefined) return {};
  const millions = Number(limite);
  if (!(Number.isFinite(millions) && millions > 0)) throw new UsageError('--limite pede um número maior que zero, em milhões de pontos');
  return {maxPoints: millions * 1e6};
}

const place = (f) => [f.mapId, f.where].filter(Boolean).join('/') + (f.at ? (f.at.cx !== undefined ? ' (célula ' + f.at.cx + ',' + f.at.cy + ')' : ' (px ' + f.at.x + ',' + f.at.y + ')') : '');

function printFindings(result, print) {
  for (const severity of ['erro', 'alerta']) for (const f of result.findings.filter((q) => q.severity === severity)) {
    print(severity.toUpperCase() + ' ' + f.code + ' [' + f.kind + '] ' + place(f));
    print('  ' + f.message);
    print('  → ' + f.fix);
  }
  print((result.ok ? 'Pode entrar' : 'Não entra') + ': ' + result.errors + ' erro(s), ' + result.warnings + ' alerta(s).');
}

export async function main(argv, print = console.log) {
  const [command, ...rest] = argv;
  if (!command || command === 'ajuda' || command === '--help') { print(HELP); return command ? 0 : 2; }

  if (command === 'codigos') { print((await import('./src/report.js')).codesMarkdown().trimEnd()); return 0; }

  if (command === 'validar') {
    const {file, options} = parse(rest, {json: false, estrito: false, missoes: true, historia: true, limite: true});
    let bundle = loadWorld(file);
    if (options.historia) bundle = withStory(bundle, readJson(options.historia));
    if (options.missoes) {
      const quests = questsFrom(readJson(options.missoes));
      if (bundle.story) bundle.story = {...bundle.story, quests};
      else bundle.world = {...bundle.world, quests};
    }
    const result = validateWorld(bundle, limits(options));
    if (options.json) print(JSON.stringify(result, null, 2));
    else printFindings(result, print);
    return result.ok && !(options.estrito && result.warnings) ? 0 : 1;
  }

  if (command === 'exportar') {
    const {file, options} = parse(rest, {saida: true, para: true, limite: true});
    if (!options.saida) throw new UsageError('diga a pasta em --saida');
    const makers = {a: ['field-a.json', exportRender], b: ['field-b.json', exportMotion], c: ['field-c.json', exportHost], g: ['field-g.json', exportBridge]};
    if (options.para && !Object.hasOwn(makers, options.para)) throw new UsageError('--para aceita a, b, c ou g');
    const bundle = loadWorld(file);
    const result = validateWorld(bundle, limits(options));
    if (!result.ok) { printFindings(result, print); return 1; }
    mkdirSync(resolve(options.saida), {recursive: true});
    /* A da FIELD-G só existe quando algum mapa fala de corpos ou recortes, ou quando alguém pede. */
    const forBodies = bundle.world.bodies?.length || bundle.maps.some((m) => m.refine?.length);
    for (const key of options.para ? [options.para] : Object.keys(makers).filter((k) => k !== 'g' || forBodies)) {
      const [name, make] = makers[key];
      const data = make(bundle);
      writeFileSync(join(resolve(options.saida), name), JSON.stringify(data) + '\n');
      print(name + ': ' + data.maps.length + ' mapa(s)');
      for (const i of data.issues) print('  NÃO COUBE ' + i.code + ' ' + [i.mapId, i.where].filter(Boolean).join('/') + ': ' + i.message);
    }
    return 0;
  }

  if (command === 'relatorio') {
    const {file, options} = parse(rest, {saida: true});
    const bundle = loadWorld(file);
    const result = validateWorld(bundle);
    if (!result.ok) { printFindings(result, print); return 1; }
    const [{openStudy}, {bodyCheck, crossCheck, differences, escapes, storyCheck}, {reportMarkdown}, {DEFECTS, ask}] = await Promise.all([import('./src/study.js'), import('./src/compat.js'), import('./src/report.js'), import('./fixtures/defeitos.js')]);
    const study = await openStudy();
    /* As diferenças e os estragos usam sempre o mundo de prova, que tem um exemplo de cada caso. */
    const proof = () => loadWorld(fileURLToPath(new URL('./fixtures/mundo-prova/mundo.json', import.meta.url)));
    const channel = proof();
    DEFECTS.find((d) => d.codes.includes('reach-across-gate') && d.codes.includes('target-needs-ability') && !d.codes.includes('target-in-gated-material')).change(channel);
    /* Três raios de prova no mundo de prova. Nenhum é de personagem nenhum. */
    const sized = [3, 5, 7].map((radius) => { const b = proof(); ask(b, radius); return b; });
    const checks = [...crossCheck(bundle, study), bodyCheck(sized, study), storyCheck(study.s)];
    const text = reportMarkdown({worldId: bundle.world.id, checks, rows: differences(proof(), study, channel), missed: escapes(DEFECTS, proof, study),
      issues: [exportRender(bundle), exportMotion(bundle), exportHost(bundle), exportBridge(bundle)].flatMap((e) => e.issues)});
    if (options.saida) { writeFileSync(resolve(options.saida), text); print('gravado em ' + options.saida); } else print(text);
    return checks.every((c) => c.ok) ? 0 : 1;
  }
  throw new UsageError('comando desconhecido: ' + command);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => {
    if (e instanceof UsageError) console.error(e.message + '\n\n' + HELP);
    else if (e instanceof LoadError) console.error(e.message);
    else console.error(e);
    process.exitCode = 2;
  });
}
