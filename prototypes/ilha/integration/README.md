# Ilha das Marés — QA transversal (Dot)

Protótipo isolado. Contrato: [SPRINT-ILHA-PARALELO-01.md](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/SPRINT-ILHA-PARALELO-01.md).
Base de produção congelada: bf9b922a05bc4eacc16721989d9de68c0ccf83c0. Nenhum arquivo da main, runtime, Firebase, beta ou outro agente foi alterado. A implementação em reference.mjs e o mapa minúsculo em fixture.mjs são **mocks sintéticos para validar a própria suíte**, não um novo motor, mapa, UI ou candidato de release.

## Rodar a suíte (Node 20+, sem instalação)

A partir da raiz:
~~~sh
node prototypes/ilha/integration/qa.mjs
node prototypes/ilha/integration/qa.mjs --self-test
~~~
O primeiro comando verifica 16 grupos; --self-test também injeta cinco falhas deliberadas e verifica que o teste específico as detecta. Um FAIL inesperado ou falha na detecção retorna código 1; ausência de adaptadores reais é impressa como SKIP, nunca como validação do Duet.

Testes:
- Formato de mundo, mapas/IDs congelados, alvos no mapa correto, coordenadas, colisão de porta e chegada. Topologia e retorno ao cais antes da missão, farol bloqueado até ambas as peças, saída sem gate; geometria de saída/portas quando houver canReach.
- Sessão pública, quatro fluxos de peças A/B (ordens e alternativas litoral/Dive), pré-condições, claim antes do relato, eventos de identidade/mapa/alvo/run/ordem inválidos, idempotência de evento/claim, alternativa extra.
- Round-trip depois de cada passo, isolamento de contas sintéticas, preservação da chave de expedições antiga, bloqueio de save corrompido ou versão futura, falha de escrita com claim atômico modelado no host, pause/resume e abandono.
- Host sintético rejeita interação fora da distância ou identidade verificada antes de despachar. Não confundir esse teste com autoridade online ou implementação real do host.

## Quando chegarem as entregas do Duet

Primeiro revisar o diff/arquivos de cada branch e reunir somente os diretórios autorizados em checkout isolado. O harness não executa código de branch automaticamente. Depois passar um módulo adaptador explicitamente revisado, sem redes, dados ou assets privados:

~~~sh
node prototypes/ilha/integration/qa.mjs --adapter ./prototypes/ilha/integration/reviewed-adapter.mjs
~~~

Forma esperada do export default:

~~~js
export default {
  label: 'D01 SHA ... + D02 SHA ...',
  quest: {
    // definition: a definição entregue por D01, sempre com os IDs congelados;
    // se omitida, usa-se a definição sintética fixture.mjs.
    createQuestSession: ({definition,scope,actorId,runId,snapshot}) => /* sessão */,
    load: (storage,scope) => /* snapshot JSON-safe, null se não existir; falha explícita */,
    save: (storage,scope,snapshot) => /* sucesso, false/falha explícita */,
  },
  world: {
    data: /* world.json */,
    isWalkable: (map,pos) => /* boolean */,
    canReach: (map,a,b) => /* boolean: geometria real; opcional, SKIP se não fornecido */,
  },
};
~~~

O exemplo é pseudocódigo ilustrativo, não arquivo executável. Ajuste apenas formato/nomes que variem (e documente); não fabrique lógica nem esconda falhas do módulo real no adaptador. Preserve erros, snapshots e efeitos. O contrato possui campos sugeridos; a definição exata de steps/status e contexto de UI pode variar sem alterar a semântica, caso em que a revisão deve documentar a correspondência. As checagens sobre snapshot exigem que um evento inválido/repetido não cause mutação persistente. Adapters não devem transformar rejection em sucesso ou substituir isWalkable pela topologia.

Observe: worldCheck valida topologia de portas e pontos de chegada; canReach verifica geometria de acessibilidade da entrada à saída e portas, mas não comprova todos os pontos de interação (alguns centros podem ser objetos sólidos: validar proximidade alcançável no playtest). Não testar combate, rotinas de NPC nem impor habilidade a Pokémon. O host sintético modela a transação; ainda é indispensável testar implementação real de host e armazenamento.

## UI (D03) — probe opcional de browser

ui-contract.mjs exporta runUiContract({root,mountQuestUI,view,locate,expectedIntent}). Testa render sem mutação/evento, uma única intenção por clique mesmo após três renders, exatamente type/targetId sem forjar fatos verificados, cleanup de listener stale e remount. Locate é callback para localizar o controle real; expectedIntent é o resultado esperado (por exemplo {type:'accept',targetId:'npc-pescador'}). Prepare view com contexto disponível conforme D03. Não presumir seletores nem formato adicional de view além do contrato.

Para abrir o mock de UI (quando um servidor local de arquivos estiver disponível):
~~~sh
python3 -m http.server 8000
~~~
Abra http://localhost:8000/prototypes/ilha/integration/ui-smoke.html. Resultado PASS/FAIL visível, **somente mock sintético**. Na revisão real, importar runUiContract na página de teste isolada e passar o mountQuestUI revisado. Acessibilidade por teclado/touch, foco, legibilidade, regressão visual, mobile/desktop e ciclo com D01/D02: ainda precisam de browser e playtest. Não publicar a página.

## Resultado inicial verificado

- Node v24.24.0: 16 positivos / 0 falhas / 0 skips **nos mocks**; 5 negativos deliberados detectados (alvo ausente, chegada bloqueada, farol sem gate, actor falso, overwrite de save inválido). Ambiente read-only: os mesmos módulos fonte foram importados por data URI em Node, chamando main(['--self-test']); entrada por arquivos/CLI deve ser reexecutada no checkout gravável.
- UI: probe em DOM simulado mínimo, positivo passou e detectou 2 falhas deliberadas (forja de campos verificados, listener ainda vivo após destroy). Browser real ficou bloqueado ao iniciar Chromium, EROFS em /tmp/playwright-artifacts-*; ui-smoke.html não foi navegado. Portanto browser/UI real = SKIP.
- D01/D02/D03 reais, navegação geométrica real, host real, carga/performance, Android físico e integração/deploy = **não testados**.

Após revisão estática e adaptação real, executar tudo novamente, registrar SHA/hardware, screenshots/GIF do ambiente isolado e revisar aprovação com mantenedor.

### Revalidação do Dot no computador em nuvem (01/01, 12h25 BRT)
Os seis arquivos no commit 42e829b14a90a3e6df82d160725c26b0d8ed3d85 foram baixados pelo conector e conferidos. A execução direta por arquivo `node qa.mjs --self-test` (Node v24.24.0) reproduziu 16 PASS, 0 FAIL, 0 SKIP de grupos mock e as cinco falhas intencionais detectadas; código de saída 0. A tentativa de rodar o UI smoke pelo Playwright encontrou Chromium instalado somente como wrapper, sem o executável real; browser continua não testado. Os módulos reais Duet ainda não foram recebidos/testados. Nenhum deploy.

## Revisão D01 recebida

[D01-REVIEW.md](D01-REVIEW.md) documenta a execução do D01 real com mundo mock (92 testes do Duet e 16 do Dot passaram), o adaptador explícito e três probes **que falham** por riscos confirmados de concorrência/identidade. Não confundir os 16 grupos aprovados com autorização de publicação. Este ramo continua sem D01; usar checkout isolado combinado.
