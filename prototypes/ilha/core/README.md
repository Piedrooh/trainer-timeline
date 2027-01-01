# Motor de quests da Ilha das Marés (D01, revisão R1)

Protótipo isolado do sprint paralelo 01. É JavaScript puro em módulos ES, sem dependências, sem tela, sem rede, sem Firebase e sem ligação com o rancho. A missão de teste é **O Farol Adormecido** (`ilha-farol`), com textos provisórios.

- **Branch:** `duet/ilha-quest-core`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `6afc873a369399ab34a27d3c3443fae7f85174cb` (o commit seguinte só atualiza este README)
- **Entrega anterior:** `53bce9e1bb1c8e6ef444768ad4763970142f3207`
- **Contrato:** `docs/coordination/SPRINT-ILHA-PARALELO-01.md` e `CON-07A-QUESTS-EVENTOS.md`, na branch `coordination/pokeranch`

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ilha/core/tests/*.test.js"
```

Resultado no commit acima, com Node 22.24 e com Node 24.24: 117 testes, 117 passaram. São os 92 da primeira entrega, com dois resultados esperados trocados de propósito, e 25 novos.

## O que mudou na R1

1. **Recompensa em duas abas:** se outra aba já salvou o mesmo evento, a resposta é `{ok: false, reason: 'already-committed', effects: []}`, e a sessão passa a mostrar o que está salvo. Vale também para o `save` direto: só recebe `ok` quem gravou.
2. **Histórico reescrito:** o `save` compara tudo o que já está salvo (etapas, alvos, sequências, `eventId`, ledger) com o que chega, e não só um ID. Uma história diferente é recusada, mesmo em lote.
3. **Identidade:** `scope`, `actorId`, `questId` e revisão não mudam dentro da sessão nem no save. Outra execução só entra logo depois de um abandono salvo, e nenhum `runId` antigo volta a valer.
4. **Gravações simultâneas:** a volta ao save anterior só acontece quando o que ficou gravado é um pedaço do próprio texto. Qualquer outra coisa pode ser de outra aba, fica como está, e a resposta é `write-conflict`. A trava por conta é `withAccountLock`.

**O que isso muda para quem já usava:** a API é a mesma, com `withAccountLock` e `lockName` a mais. Salvar de novo o mesmo snapshot respondia `ok` e agora responde `already-committed`. No snapshot, `run.previousRunId` saiu e entrou `past: {runIds, eventIds}`; saves sintéticos da entrega anterior não abrem (`corrupt-snapshot`).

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
| `src/lock.js` | Trava por conta |
| `fixtures/ilha-farol.json` | A missão |
| `tests/*.test.js` | Definição, fluxos, eventos, persistência, concorrência, threads e partidas aleatórias |
| `tests/abas.html` | Corrida entre abas, para abrir à mão num navegador |

## Usar

O caminho recomendado para o host grava antes de avançar e faz isso dentro da trava da conta:

```js
import {openQuestSession, withAccountLock} from './prototypes/ilha/core/index.js';

const {ok, reason, session} = openQuestSession({storage, definition, scope: 'conta-teste-a', actorId: 'jogador-a', runId: 'run-a-1'});
if (ok) {
  const result = await withAccountLock({locks: navigator.locks, scope: 'conta-teste-a'}, () => {
    const {run, cursor} = session.snapshot();
    const sequence = cursor.lastSequence + 1;
    return session.dispatch({
      eventId: run.runId + '-ev-' + sequence, runId: run.runId, sequence,
      type: 'accept', mapId: 'vila-mares', actorId: 'jogador-a', targetId: 'npc-pescador', payload: {}
    });
  });
  // result: {ok, reason?, effects: []}; session.view() é o que a UI desenha
}
```

- `openQuestSession` retoma o que a conta tem salvo. O `runId` passado só vale quando ainda não há save, e abrir não grava nada.
- `restartQuestSession`, com os mesmos parâmetros e um `runId` novo, recomeça uma missão abandonada.
- `createQuestSession({definition, scope, actorId, runId, snapshot})`, `load(storage, scope)` e `save(storage, scope, snapshot)` são as peças do contrato. Com elas, é o host que precisa salvar um evento por vez e só publicar os efeitos depois do `ok`. Se o `save` recusar, ele descarta a sessão e reabre com `load`.

Montagem impossível (definição inválida, snapshot de outra conta) lança `QuestCoreError` com `code`, exceto em `openQuestSession` e `restartQuestSession`, que devolvem `{ok: false, reason}`. `dispatch` não lança por causa de um evento ruim.

### view()

`{status, steps: [{id, status, text}], rewardClaimable, rewardClaimed}`

- `status`: `available`, `accepted` (nenhuma etapa feita), `active`, `paused`, `rewardPending`, `completed`, `abandoned`
- `steps[].status`: `locked`, `available`, `done`
- O texto das etapas trancadas também vem; quem decide se mostra é a UI.

### Efeitos

`questAccepted`, `stepCompleted` (`stepId`, `targetId`), `objectivesComplete`, `questPaused`, `questResumed`, `questAbandoned`, `rewardGranted` (`rewardId`, `kind`, `itemId`), `questCompleted`. Todos levam `questId` e `runId`.

O efeito serve para animar e avisar. A fonte da verdade é o ledger: se o jogo fechar entre gravar e mostrar, ou se a gravação entrar sem confirmação, o efeito não se repete e a recompensa está em `snapshot().ledger` e em `view().rewardClaimed`.

### Motivos de recusa

- **Envelope:** `invalid-envelope`, `invalid-id`, `invalid-sequence`, `unknown-type`, `invalid-payload`
- **Identidade e ordem:** `wrong-run`, `wrong-actor`, `duplicate-event`, `stale-sequence`, `sequence-gap`
- **Missão:** `not-accepted`, `already-accepted`, `quest-paused`, `already-paused`, `not-paused`, `quest-completed`, `quest-abandoned`, `wrong-target`, `wrong-type`, `wrong-map`, `requirements-not-met`, `step-already-done`, `objectives-incomplete`, `reward-already-claimed`
- **Save:** `invalid-scope`, `scope-mismatch`, `storage-unavailable`, `corrupt-snapshot`, `future-version`, `write-failed`, `write-conflict`, `already-committed`, `stale-snapshot`, `diverged-snapshot`, `run-conflict`, `ledger-regression`, e as trocas de identidade `actor-mismatch`, `quest-mismatch`, `revision-mismatch`
- **Trava:** `lock-unavailable`, `lock-aborted`
- **Montagem:** `invalid-definition`, `invalid-id`, `quest-mismatch`, `revision-mismatch`, `actor-mismatch`, `run-mismatch`, `run-not-abandoned`, `run-id-reused`, `run-limit`

Evento recusado não muda estado, não gera efeito e não gasta número de sequência.

## Persistência

- Chave `pokeranch-quests-v1:<scope>`. Progresso e ledger vão juntos na mesma escrita, que é relida e conferida antes do sucesso.
- Falha de escrita: `write-failed`, a memória fica no passo anterior, o save anterior continua lá e o mesmo evento pode ser reenviado.
- Save corrompido ou de versão futura: não abre e nunca é sobrescrito. O motor também recusa um save bem formado que a missão não poderia ter gerado, como uma etapa sem o requisito dela.
- Aba atrasada: recebe `already-committed` quando o evento dela já está salvo, e segue normalmente. Com `stale-snapshot`, `diverged-snapshot`, `run-conflict` ou `write-conflict`, precisa reabrir a sessão.

## Várias abas: a trava é obrigatória

O `localStorage` não tem "gravar só se ninguém mexeu". Sem trava, duas abas podem ler o mesmo save, gravar uma por cima da outra e receber `ok` as duas. Nenhuma conferência feita depois resolve isso, e um teste registra esse limite de propósito.

**Regra para o host:** todo `dispatch`, `save` e recomeço passa por `withAccountLock({locks: navigator.locks, scope, signal?}, tarefa)`. Ela usa a Web Locks API, com uma trava por conta (`pokeranch-quests-v1:<scope>`), segura a trava até a tarefa terminar e devolve o resultado dela. Dentro da tarefa não cabe rede, animação nem espera pelo jogador.

**Sem trava disponível** (navegador antigo ou página fora de HTTPS), a tarefa não roda, e a resposta é `{ok: false, reason: 'lock-unavailable', effects: []}`. O host deve deixar a missão só para consulta, com `view()`, e avisar que não dá para avançar ali. Não existe modo automático sem trava.

**O que está provado:**

- Com uma trava correta, 4 threads do Node em paralelo, no mesmo `localStorage` em disco, disputaram 150 recompensas e 150 missões inteiras, e cada evento gerou efeito uma vez só. Na mesma disputa de recompensas sem trava, o pagamento se repetiu em 47 a 147 das 150 rodadas, conforme a execução.
- As ordens de gravação dos quatro pontos da R1 estão em `tests/concurrency.test.js`, com a intercalação forçada.

**O que não está provado:** várias abas num navegador de verdade, com o `navigator.locks` dele. Para testar, na raiz do repositório:

```sh
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototypes/ilha/core/tests/abas.html` em 3 ou mais abas, toque em **Correr** em uma delas e espere PASSOU ou FALHOU. O script da página só foi conferido em threads do Node, com uma tela simulada.

O `navigator.locks` do próprio Node 24.24 não serve de prova: num teste à parte, sem este motor, ele deixou duas threads entrarem juntas algumas vezes. Por isso `tests/threads.js` usa uma trava própria.

## Limites

- Ficam guardados os últimos 128 `eventId` da execução e os últimos 256 das execuções abandonadas. Os mais antigos continuam barrados pela sequência e pelo `runId`.
- Uma gravação em lote precisa ter menos de 128 eventos novos; acima disso não há como conferir a continuidade, e ela é recusada.
- Uma conta guarda até 64 execuções abandonadas. Depois disso, recomeçar responde `run-limit`.
- A comparação do histórico pega divergência entre abas, não fraude: quem edita o próprio `localStorage` consegue montar um save coerente.
- IDs têm até 64 caracteres. Payload tem até 8 chaves de valores simples, com texto de até 120 caracteres; ele não decide nada e não é salvo.
- Uma missão tem até 32 etapas, e cada etapa aceita até 8 alvos alternativos.
- O save tem até 65.536 caracteres.
- **Migração:** só existe a versão 1. Uma versão 2 deve ler a 1 em uma função própria e gravar só depois de validar. Mudar etapas ou recompensa pede subir `revision`, e saves da revisão anterior são recusados (`revision-mismatch`) até existir uma migração.

## O que o contrato deixou em aberto

O que foi escolhido aqui, para o Dot conferir na integração:

1. **Pausar, retomar e abandonar:** o contrato não diz o `targetId`. É o ID da missão, `ilha-farol`, confirmado na R1. Qualquer `mapId` válido serve.
2. **Sequência:** começa em 1 e sobe de 1 em 1. Só evento aceito avança, também confirmado na R1.
3. **Status:** o contrato não lista os valores. Os nomes vêm do CON-07A. `objectivesComplete` é um efeito, porque a missão passa direto para `rewardPending`.
4. **Conta no envelope:** não há `scope` nem `questId`. Conta errada é barrada por `actorId` e `runId`, que precisam ser diferentes em cada conta.
5. **Scope real:** o rancho usa um prefixo com dois-pontos (`pokeranch-v3:`), que não cabe na regra de ID do contrato. O adaptador vai precisar converter.
6. **Uma missão por conta:** o snapshot tem uma execução só, e a chave é por conta. Uma segunda missão na mesma conta fica para a V2 do save.
7. **Depois de abandonar:** a missão pode ser refeita do zero com outro `runId`, porque a recompensa ainda não saiu.
8. **Diferenças do exemplo no CON-07A:** as peças exigem a `pista`, como manda o contrato do sprint; `optionalEncounters` ficou de fora, porque o boss não entra nesta entrega; e entraram `title`, `accept`, `claim`, `mapId` e `text`.

`policy: "all"`, outras formas de `availability` e missões repetíveis são recusadas na validação, não ignoradas.

## O que não foi testado

Os testes rodam só no Node. Falta ver em abas de um navegador de verdade, em celular, e junto com o mapa (D02) e a UI (D03) reais.

Os 16 grupos da suíte do Dot (`codex/ilha-integration`, `8090906`) também passaram com este motor e o mapa sintético dela. O adaptador usado só ajustou formato: o retorno do `load` e o `targetId` de pausar, retomar e abandonar.
