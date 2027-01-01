# Motor de quests da Ilha das Marés (D01)

Protótipo isolado do sprint paralelo 01. É JavaScript puro em módulos ES, sem dependências, sem tela, sem rede, sem Firebase e sem ligação com o rancho. A missão de teste é **O Farol Adormecido** (`ilha-farol`), com textos provisórios.

- **Branch:** `duet/ilha-quest-core`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `ec580eac19340bbaf05629c75bb0dccdcba8c45c` (o commit seguinte só acrescenta este README)
- **Contrato:** `docs/coordination/SPRINT-ILHA-PARALELO-01.md` e `CON-07A-QUESTS-EVENTOS.md`, na branch `coordination/pokeranch`

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ilha/core/tests/*.test.js"
```

Resultado no commit acima, com Node 22.24: 92 testes, 92 passaram.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.js` | Tudo que é público |
| `src/definition.js` | Valida a missão declarativa |
| `src/reducer.js` | Regra pura: estado + evento → novo estado e efeitos |
| `src/snapshot.js` | Formato salvo e a conferência dele |
| `src/session.js` | `createQuestSession`, em memória |
| `src/storage.js` | `load` e `save` |
| `src/persistent-session.js` | A mesma sessão, gravando antes de avançar |
| `fixtures/ilha-farol.json` | A missão |
| `tests/` | Definição, fluxos, eventos, persistência e partidas aleatórias |

## Usar

O caminho recomendado para o host grava antes de avançar:

```js
import {openQuestSession} from './prototypes/ilha/core/index.js';

const {ok, reason, session} = openQuestSession({storage, definition, scope: 'conta-teste-a', actorId: 'jogador-a', runId: 'run-a-1'});
if (ok) {
  const {run, cursor} = session.snapshot();
  const sequence = cursor.lastSequence + 1;
  const result = session.dispatch({
    eventId: run.runId + '-ev-' + sequence, runId: run.runId, sequence,
    type: 'accept', mapId: 'vila-mares', actorId: 'jogador-a', targetId: 'npc-pescador', payload: {}
  });
  // result: {ok, reason?, effects: []}; session.view() é o que a UI desenha
}
```

- `openQuestSession` retoma o que a conta tem salvo. O `runId` passado só vale quando ainda não há save, e abrir não grava nada.
- `restartQuestSession`, com os mesmos parâmetros e um `runId` novo, recomeça uma missão abandonada.
- `createQuestSession({definition, scope, actorId, runId, snapshot})`, `load(storage, scope)` e `save(storage, scope, snapshot)` são as peças do contrato. Com elas, é o host que precisa salvar e, se o `save` falhar, voltar ao snapshot anterior.

Montagem impossível (definição inválida, snapshot de outra conta) lança `QuestCoreError` com `code`, exceto em `openQuestSession` e `restartQuestSession`, que devolvem `{ok: false, reason}`. `dispatch` não lança por causa de um evento ruim.

### view()

`{status, steps: [{id, status, text}], rewardClaimable, rewardClaimed}`

- `status`: `available`, `accepted` (nenhuma etapa feita), `active`, `paused`, `rewardPending`, `completed`, `abandoned`
- `steps[].status`: `locked`, `available`, `done`
- O texto das etapas trancadas também vem; quem decide se mostra é a UI.

### Efeitos

`questAccepted`, `stepCompleted` (`stepId`, `targetId`), `objectivesComplete`, `questPaused`, `questResumed`, `questAbandoned`, `rewardGranted` (`rewardId`, `kind`, `itemId`), `questCompleted`. Todos levam `questId` e `runId`.

O efeito serve para animar e avisar. A fonte da verdade é o ledger: se o jogo fechar entre gravar e mostrar, a recompensa está em `snapshot().ledger`.

### Motivos de recusa

- **Envelope:** `invalid-envelope`, `invalid-id`, `invalid-sequence`, `unknown-type`, `invalid-payload`
- **Identidade e ordem:** `wrong-run`, `wrong-actor`, `duplicate-event`, `stale-sequence`, `sequence-gap`
- **Missão:** `not-accepted`, `already-accepted`, `quest-paused`, `already-paused`, `not-paused`, `quest-completed`, `quest-abandoned`, `wrong-target`, `wrong-type`, `wrong-map`, `requirements-not-met`, `step-already-done`, `objectives-incomplete`, `reward-already-claimed`
- **Save:** `invalid-scope`, `scope-mismatch`, `storage-unavailable`, `corrupt-snapshot`, `future-version`, `write-failed`, `stale-snapshot`, `diverged-snapshot`, `run-conflict`, `ledger-regression`
- **Montagem:** `invalid-definition`, `invalid-id`, `quest-mismatch`, `revision-mismatch`, `actor-mismatch`, `run-mismatch`, `run-not-abandoned`, `run-id-reused`

Evento recusado não muda estado, não gera efeito e não gasta número de sequência.

## Persistência

- Chave `pokeranch-quests-v1:<scope>`. Progresso e ledger vão juntos na mesma escrita, que é relida e conferida antes do sucesso.
- Falha de escrita: `write-failed`, a memória fica no passo anterior, o save anterior é reposto e o mesmo evento pode ser reenviado.
- Save corrompido ou de versão futura: não abre e nunca é sobrescrito. O motor também recusa um save bem formado que a missão não poderia ter gerado, como uma etapa sem o requisito dela.
- Duas abas: a atrasada recebe `stale-snapshot`, `diverged-snapshot` ou `run-conflict` e precisa reabrir a sessão.

## Limites

- Ficam guardados os últimos 128 `eventId`. Os mais antigos continuam barrados pela sequência.
- IDs têm até 64 caracteres. Payload tem até 8 chaves de valores simples, com texto de até 120 caracteres; ele não decide nada e não é salvo.
- Uma missão tem até 32 etapas, e cada etapa aceita até 8 alvos alternativos.
- O save tem até 65.536 caracteres.
- O `localStorage` não tem trava entre abas. A conferência antes de gravar cobre o uso normal, mas não duas escritas no mesmo instante; na integração, usar `navigator.locks`.
- **Migração:** só existe a versão 1. Uma versão 2 deve ler a 1 em uma função própria e gravar só depois de validar. Mudar etapas ou recompensa pede subir `revision`, e saves da revisão anterior são recusados (`revision-mismatch`) até existir uma migração.

## O que o contrato deixou em aberto

O que foi escolhido aqui, para o Dot conferir na integração:

1. **Pausar, retomar e abandonar:** o contrato não diz o `targetId`. Aqui é o ID da missão, `ilha-farol`, e qualquer `mapId` válido serve.
2. **Sequência:** começa em 1 e sobe de 1 em 1. Só evento aceito avança.
3. **Status:** o contrato não lista os valores. Os nomes vêm do CON-07A. `objectivesComplete` é um efeito, porque a missão passa direto para `rewardPending`.
4. **Conta no envelope:** não há `scope` nem `questId`. Conta errada é barrada por `actorId` e `runId`, que precisam ser diferentes em cada conta.
5. **Scope real:** o rancho usa um prefixo com dois-pontos (`pokeranch-v3:`), que não cabe na regra de ID do contrato. O adaptador vai precisar converter.
6. **Uma missão por conta:** o snapshot tem uma execução só, e a chave é por conta. Uma segunda missão na mesma conta pede outro formato.
7. **Depois de abandonar:** a missão pode ser refeita do zero com outro `runId`, porque a recompensa ainda não saiu.
8. **Diferenças do exemplo no CON-07A:** as peças exigem a `pista`, como manda o contrato do sprint; `optionalEncounters` ficou de fora, porque o boss não entra nesta entrega; e entraram `title`, `accept`, `claim`, `mapId` e `text`.

`policy: "all"`, outras formas de `availability` e missões repetíveis são recusadas na validação, não ignoradas.

## O que não foi testado

Os testes rodam só no Node, com storage sintético. Falta ver num navegador com `localStorage` de verdade, em celular, e junto com o mapa (D02) e a UI (D03).
