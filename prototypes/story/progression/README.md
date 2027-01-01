# Progressão de história com várias missões (STORY-B, V2, revisão R1)

Protótipo isolado do sprint 03: capítulos, missões principais e secundárias ao mesmo tempo, flags de história, recompensas únicas e a importação de um save da D01-R1. JavaScript puro em módulos ES, sem dependências, sem tela, sem rede, sem Firebase e sem ligação com o rancho. A campanha de teste é sintética e não é proposta de história.

- **Branch:** `duet/story-quest-v2`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `34543c04b1cb57c96d5988b8867781ca61a00811` (o seguinte só atualiza este README)
- **Entrega anterior:** `c62a78e09412082fda13d2b3b20f1b9116e87413`
- **Contrato:** `SPRINT-STORY-PARALELO-03.md`, `CON-19-MAIN-STORY-SIDE-QUESTS.md` e `STORY-B-REVISAO-DOT.md`, em `docs/coordination/` na branch `coordination/pokeranch`

D01-R1, D03-R2, FIELD-A/B/C e o jogo publicado não foram alterados, e nenhum código de lá foi copiado.

**Não está pronta para produção.** Importar um save não autoriza usar V1 e V2 ao mesmo tempo: veja [Troca definitiva da V1 pela V2](#troca-definitiva-da-v1-pela-v2).

## O que mudou na R1

1. **Continuidade:** um save com revisão maior só é aceito se continuar, missão por missão, tudo o que a sessão já viu. Etapa que sumiu, mudou de alvo, de ordem ou de `eventId` responde `diverged-snapshot`, e nada é sobrescrito.
2. **Identidade:** cada tentativa que sai do histórico deixa uma marca de 8 caracteres no save (`retired`). O `runId` dela nunca volta a valer, nem em outra missão.
3. **Objetivo:** missão aberta numa revisão antiga não pode ser destacada (`revision-mismatch`). Se já estava, o `view` não mostra, e a próxima gravação limpa o save.
4. **Troca de versão:** antes de cada gravação, a V2 confere a V1 com as duas travas, V1 primeiro. Se ela mudou depois da importação, a conta inteira fica só para consulta (`v1-changed`, e `view().suspended`). Se a V1 não foi importada, a V2 não paga a missão que ela já tem (`v1-not-imported`).

**O que isso muda para quem já usava:** a API é a mesma. O `view()` ganhou `suspended`. O save ganhou `retired`, então saves sintéticos da entrega anterior não abrem (`corrupt-snapshot`), porque não dá para saber quais `runId` já tinham sido usados.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/story/progression/tests/*.test.js"
```

Nove testes usam o motor real da D01-R1. Eles são pulados se o checkout de estudo não for informado:

```sh
git fetch origin duet/ilha-quest-core
git worktree add --detach /tmp/d01 f73045ad851c20696aa9008383534a79f467a6a8
D01_CORE=/tmp/d01/prototypes/ilha/core node --test "prototypes/story/progression/tests/*.test.js"
```

Resultado com Node 22.24 e `D01_CORE`: 94 testes, 94 passaram. Sem `D01_CORE`: 85 passaram e 9 foram pulados. São os 67 da primeira entrega, com os arquivos intactos, e 27 novos. Dos 21 em `r1.test.js`, os que cobrem as quatro falhas quebram no código anterior.

| Pedido do briefing | Onde está |
|---|---|
| Duas principais encadeadas e duas secundárias abertas juntas, com reabertura a cada passo | `quests.test.js` |
| Pausar uma sem parar as outras, abandonar, repetir | `quests.test.js` |
| Pré-requisito em ciclo, referência inválida, visita como desbloqueio | `catalog.test.js` |
| Duas contas, save corrompido, versão futura, falha de gravação, recompensa repetida, abas, trava | `persistence.test.js` |
| Migração da V1, repetida, recusada e com falha (saves sintéticos gerados pelo motor real da D01-R1) | `migration.test.js` |
| Limites e pior caso de tamanho | `limits.test.js` |
| 300 partidas aleatórias, com falhas de gravação e 3 abas | `random.test.js` |
| 4 threads na mesma conta, com migração disputada | `threads.test.js` |
| Comparação com a D01-R1 real | `d01.test.js` |
| R1: continuidade, tentativas antigas, objetivo obsoleto e V1 que muda | `r1.test.js` |
| R1: ordens V1 → V2, V2 → V1 e disputa, com a D01-R1 real, com e sem corte no host | `d01-r1.test.js` |

Nas 40 campanhas disputadas por 4 threads, com trava, nenhum efeito se repetiu. Sem trava, no controle, 39 ou 40 tiveram, conforme a execução. Também quebrei 92 regras de propósito, uma por vez, fora do repositório, e os testes pegaram as 92.

## Usar

```js
import {migrateFromV1, openStory} from './prototypes/story/progression/index.js';

const conta = {storage: localStorage, locks: navigator.locks, catalog, scope: 'conta-teste-a', actorId: 'jogador-a'};
await migrateFromV1(conta);                       // opcional e explícita; pode chamar sempre que abrir
const {ok, reason, session} = openStory(conta);   // não grava nada
if (ok) {
  const quest = session.view().quests.find((q) => q.id === 'principal-um');
  const result = await session.dispatch({
    eventId: novoId(), scope: 'conta-teste-a', actorId: 'jogador-a',
    questId: quest.id, runId: novoId(), sequence: quest.nextSequence,   // no accept, runId novo; depois, quest.runId
    type: 'accept', mapId: 'praca-teste', targetId: 'npc-guia', payload: {}
  });
  // result: {ok, reason?, effects: []}
}
```

| Sessão | O que faz |
|---|---|
| `dispatch(event, {signal}?)` | Registra um fato que o host já conferiu. `ok` só quando esta chamada gravou |
| `selectQuest(questId ou null)` | Objetivo em destaque. É opcional, não muda progresso, e sai ao pausar, abandonar ou concluir |
| `refresh()` | Acompanha o que outra aba gravou, sem efeitos. Avisa `v1-changed` |
| `view()` | O que a tela desenha |
| `snapshot()` | Cópia do save, ou `null` |

**A trava já está dentro.** Diferente da D01-R1, o host não precisa lembrar dela: cada mudança pede a trava da conta (`pokeranch-quests-v2:<scope>`), relê o save, aplica a regra, grava e confere. Ao receber uma recompensa, e em toda mudança de conta que tem ou teve save V1, pede antes a trava da V1. Sem trava disponível, a resposta é `lock-unavailable`, e a missão fica só para consulta.

**Não existe `save(snapshot)`.** O evento sempre vale sobre o que está gravado. Por isso uma aba atrasada pode avançar outra missão sem apagar nada, e não tem como reescrever história nem trocar a identidade do save.

### Envelope

O da D01, com `scope` e `questId` a mais. `sequence` é **por missão**: começa em 1, sobe de 1 em 1 e continua depois de um abandono. Use `nextSequence` do `view`. Assim, um evento de uma tentativa antiga nunca volta a valer.

`runId` é único por conta, para sempre, em qualquer missão. O host gera um novo a cada `accept`; se vier `run-id-reused`, gera outro. Um `eventId` antigo só vale como repetição junto do `runId` e da sequência dele. Fora da janela de 32, o texto do `eventId` em si não é lembrado, então o host também deve gerar sempre um novo.

Tipos: `accept`, `dialogue`, `inspect`, `collect`, `interact`, `pause`, `resume`, `abandon`, `claim`. Em pausar, retomar e abandonar, `targetId` é o ID da missão.

### view()

`{revision, suspended, activeQuestId, flags, chapters: [{id, title, status, missing}], quests: [...]}`

`suspended` é `null` ou `'v1-changed'`.

Cada missão tem `id`, `kind`, `chapterId`, `title`, `status`, `acceptable`, `missing: {quests, flags}`, `outdated`, `runId`, `nextSequence`, `completions`, `steps: [{id, status, text}]`, `rewardClaimable` e `rewardClaimed`.

- `status` da missão: os da D01 (`available`, `accepted`, `active`, `paused`, `rewardPending`, `completed`, `abandoned`) e `locked`.
- `status` do capítulo: `locked`, `available` e `completed`, quando todas as principais dele terminaram.
- Título e texto do que está trancado também vêm. Esconder é decisão da tela.

### Efeitos e recompensa na tela

`questAccepted`, `stepCompleted`, `objectivesComplete`, `questPaused`, `questResumed`, `questAbandoned`, `rewardGranted`, `questCompleted`, `flagSet`, `chapterUnlocked` e `questUnlocked` (`unlockedQuestId`). Todos levam `questId` e `runId` da ação.

Os efeitos só saem depois da gravação confirmada, e só para quem gravou. Recarregar, `refresh`, `already-committed` e a migração não devolvem efeito nenhum. Para a D03-R2, o host cria `rewardNotice` somente quando a própria resposta veio com `ok` e `rewardGranted`. Se o jogo fechar entre gravar e mostrar, a festa se perde, mas a recompensa está no ledger.

## Catálogo

Exemplo completo em `fixtures/campanha-teste.json`. `validateCatalog(catalog)` devolve `{ok, errors}`, e catálogo inválido não abre sessão.

```json
{
  "id": "principal-dois", "revision": 1, "kind": "main", "chapterId": "capitulo-dois", "title": "...",
  "requires": {"quests": ["principal-um"], "flags": []}, "repeatPolicy": "once",
  "accept": {"targetId": "npc-sineiro", "mapId": "torre-teste"},
  "steps": [{"id": "subir", "type": "interact", "targets": ["escada-torre"], "mapId": "torre-teste", "requires": [], "text": "..."}],
  "claim": {"targetId": "npc-sineiro", "mapId": "torre-teste"},
  "rewards": [{"id": "premio-sino", "kind": "decorationUnlock", "itemId": "sino-pequeno", "grant": "once"}],
  "setsFlags": ["sino-tocou"]
}
```

- **Abrir:** missão e capítulo só dependem de missões concluídas e de flags. Visitar, renderizar ou aceitar não abre nada.
- **Ciclos:** capítulos, missões e flags formam um grafo só. Um ciclo é recusado com o caminho escrito no erro.
- **Campanha livre de opcionais:** capítulo e missão principal não podem depender de secundária, nem por flag.
- **Alternativas:** `targets` com mais de um alvo são caminhos para a mesma etapa.
- **Repetição:** só secundária com `"repeatable"`. Prêmio `"once"` sai uma vez por conta; `"perRun"` sai por execução e só vale para `souvenir`.
- **Revisão:** mudar etapas, prêmios, flags ou pré-requisitos de uma missão, inclusive os do capítulo dela, pede subir `revision`. A execução aberta na revisão antiga fica `outdated` e só aceita `abandon`. Missão já concluída continua concluída.

## Save

Chave `pokeranch-quests-v2:<scope>`, com tudo na mesma escrita:

`{schemaVersion: 2, scope, actorId, campaignId, revision, activeQuestId, quests: [{questId, completions, runs}], flags, ledger, retired, imported}`

- Cada execução guarda `runId`, `questRevision`, fase, pausa, etapas feitas, sequências e os últimos 32 `eventId`.
- Flags e ledger dizem qual missão e qual execução os gerou.
- Save corrompido, de versão futura, de outra conta ou de um catálogo mais novo não abre e **nunca é sobrescrito**. Um save bem formado que o motor não poderia ter gerado também é recusado.
- Se o save sumir, voltar no tempo ou for trocado com a sessão aberta, ela para (`save-missing`, `save-rolled-back`, `diverged-snapshot`) em vez de recomeçar. O host avisa e reabre.
- Essa comparação precisa de uma sessão que tenha visto o save anterior. Quem abre o jogo depois da troca não tem com o que comparar: se o save for coerente, ele abre.
- Falha de escrita responde `write-failed`, mantém o save anterior, e o mesmo evento pode ser reenviado.

## Migração da D01-R1

`migrateFromV1({storage, locks, catalog, scope, actorId, signal?})` lê `pokeranch-quests-v1:<scope>` e **nunca escreve nela**. Pega as duas travas, a da V1 primeiro.

| Resposta | Quando |
|---|---|
| `imported` | Entrou: execução, etapas, pausa, ledger e `runId` das tentativas abandonadas |
| `already-imported` | Já tinha entrado. Nada muda, mesmo que a V2 tenha andado |
| `nothing-to-import` | Não há save V1, ou a missão nunca foi aceita |

Recusas, todas sem gravar: `v1-corrupt`, `v1-future-version`, `v1-scope-mismatch`, `v1-actor-mismatch`, `unknown-quest`, `revision-mismatch`, `steps-mismatch`, `reward-mismatch`, `foreign-ledger-entry`, `prerequisites-not-met`, `quest-conflict` (a missão já começou na V2), `import-conflict`, `v1-changed` (a V1 andou depois da importação), e as do save V2 e da trava.

- Se a V2 já tem outras missões, a importação soma e não mexe nelas.
- O que a V1 já pagou entra no ledger sem efeito. O que faltava pagar sai uma vez, na V2.
- Os `eventId` das tentativas abandonadas da V1 não são copiados. Eles continuam no save original, e a sequência por missão já impede que voltem a valer.
- Saves de antes da R1 são recusados, como na própria D01-R1.

## Troca definitiva da V1 pela V2

São dois ledgers separados, e a D01-R1 não sabe que a V2 existe. O que cada lado garante:

| Situação | Resultado |
|---|---|
| V1 paga, depois a V2 tenta | A V2 recusa e suspende. Um prêmio só |
| As duas ao mesmo tempo | A ordem das travas decide. Com a V1 na frente, um prêmio só |
| V2 paga, depois uma aba V1 antiga escreve | **A V2 não consegue impedir.** A V1 paga de novo, e a V2 suspende na próxima operação |
| Chave V1 arquivada e recriada por uma aba antiga | A V2 suspende antes de gravar |

O terceiro caso só se resolve no host, com um corte, nesta ordem:

1. **Publicar antes** uma versão do host V1 que, dentro da trava da V1, confira uma marca da conta antes de cada `dispatch`, `save` ou recomeço, e recuse se a marca disser V2. Uma aba com código anterior a essa versão não conhece a marca, então nenhuma conta pode migrar enquanto essas abas existirem.
2. **Fechar a V1 da conta:** gravar a marca com a trava da V1 na mão. A chave `pokeranch-quests-v1:<scope>` continua intacta.
3. **Migrar** com `migrateFromV1`. Só abrir a V2 com `imported`, `already-imported` ou `nothing-to-import`.
4. **Se a migração recusar**, a conta fica sem jogar nas duas versões até alguém decidir. Não reabrir a V1 depois que a V2 gravou alguma coisa.

`d01-r1.test.js` simula esse corte com a D01-R1 real e uma marca de teste: nas três ordens sai um prêmio só. A marca, o aviso ao jogador e a publicação são do host e não existem neste protótipo.

**Conta suspensa** (`v1-changed`) não tem saída automática. Os dois saves ficam como estão, e quem decide qual vale é o mantenedor. Voltar a V1 ao texto exato da importação tira a suspensão, mas não desfaz um prêmio que ela já tenha mostrado.

**V1 não importada:** a V2 deixa jogar, mas não paga a missão que a V1 já tem. Se a V1 estiver ilegível, nenhuma recompensa sai (`v1-corrupt`, `v1-future-version`, `v1-scope-mismatch`, `v1-actor-mismatch`), porque não dá para saber o que já foi pago. O host evita isso migrando antes de abrir a V2, ou arquivando a chave V1 por decisão explícita.

## Motivos de recusa do dispatch

- **Envelope:** `invalid-envelope`, `invalid-id`, `invalid-sequence`, `unknown-type`, `invalid-payload`
- **Identidade e ordem:** `wrong-scope`, `wrong-actor`, `unknown-quest`, `wrong-run`, `already-committed`, `duplicate-event`, `stale-sequence`, `sequence-gap`
- **Abertura:** `chapter-locked`, `prerequisites-not-met`, `already-accepted`, `run-id-reused`, `reward-limit`, `run-limit`
- **Missão:** `not-accepted`, `quest-paused`, `already-paused`, `not-paused`, `quest-completed`, `quest-abandoned`, `revision-mismatch`, `wrong-target`, `wrong-type`, `wrong-map`, `step-already-done`, `requirements-not-met`, `objectives-incomplete`, `reward-already-claimed`
- **Save e trava:** `storage-unavailable`, `corrupt-snapshot`, `future-version`, `scope-mismatch`, `actor-mismatch`, `campaign-mismatch`, `newer-catalog`, `unknown-flag`, `save-missing`, `save-rolled-back`, `diverged-snapshot`, `write-failed`, `write-conflict`, `write-unconfirmed`, `save-too-large`, `already-committed`, `lock-unavailable`, `lock-aborted`
- **V1:** `v1-changed`, `v1-not-imported`, `v1-corrupt`, `v1-future-version`, `v1-scope-mismatch`, `v1-actor-mismatch`

Na montagem: `invalid-scope`, `invalid-id` e `invalid-catalog`, com `errors`.

## Limites

- Catálogo: 64 missões, 32 capítulos, 128 flags, 24 etapas e 4 prêmios por missão. A D01 aceita 32 etapas; uma missão maior que 24 precisa ser dividida.
- Ficam guardadas as 2 últimas execuções terminadas de cada missão. Totais, flags e ledger não dependem das que saem.
- A conta guarda a marca de até 8.192 tentativas antigas, em 64 KB. Depois disso, recomeçar uma missão já tentada responde `run-limit`. Terminar a que está aberta e aceitar missão nova continuam valendo.
- Uma conta guarda até 256 lembranças `perRun`. Depois disso, a recusa (`reward-limit`) vem ao aceitar, nunca ao receber.
- O save tem até 2.000.000 de caracteres. O pior caso medido fica abaixo de 90% disso.
- As conferências pegam erro, aba e corrupção, não fraude. Quem edita o próprio `localStorage` consegue montar um save coerente.

## Decisões para o Dot conferir

1. **Envelope:** `scope` e `questId` entraram, e a sequência é por missão. O host da FIELD-C, feito para a V1, vai precisar de adaptação.
2. **Flags e escolhas:** flags ligam só na conclusão e nunca desligam. O save guarda qual alvo o jogador usou em cada etapa, mas isso ainda não liga flags diferentes. O conceito da STORY-A (`531a788`) prevê escolhas que o mundo lembra. O briefing da STORY-B não pede isso; se for aprovado, o catálogo precisa de flag por alvo.
3. **Flag nova em missão já concluída** não vale para trás. Quem concluiu antes não a ganha sozinho.
4. **Campanha sem depender de secundária** virou regra do catálogo, a partir do CON-19.
5. **O Farol** está no catálogo de teste como secundária sem capítulo, porque o CON-19 pede para não declará-lo capítulo 1.
6. **`scope` real:** vale a decisão da D01 de derivar um ID estável da conta. Este protótipo só usa contas sintéticas.
7. **Concluir** continua sendo um `claim`, mesmo em missão sem prêmio.

## O que não foi testado

- Navegador, celular e abas de verdade, com o `navigator.locks` deles. As threads usam uma trava sintética.
- Junto com a UI (D03), o host (FIELD-C) e o mapa.
- Conta real, Firebase e save real: nada disso foi usado.
