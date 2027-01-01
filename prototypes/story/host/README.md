# Host de várias missões e corte V1/V2 (STORY-C)

Protótipo isolado do sprint paralelo 04. Liga o motor de história V2 (STORY-B) à UI (D03) e a um mundo, com várias missões principais e secundárias abertas juntas na mesma conta, e simula a troca da V1 pela V2. JavaScript puro em módulos ES, sem dependências, sem Firebase e sem ligação com o rancho. Campanha, falas e mundo daqui são sintéticos.

- **Branch:** `duet/story-host-v2`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `359af3930ff8abf5af587bece9e57162f4357817` (o seguinte só atualiza este README)
- **Contrato:** seção STORY-C de `docs/coordination/SPRINT-PARALELO-04-GEOMETRIA-MAPA-HOST.md`, na branch `coordination/pokeranch`, mais os cenários S01, S02, S03, S06, S12, S13 e S14 de `FABLE-REVIEW-04.md` (`45323c4`), pedidos depois
- **Testado com:** STORY-B-R1 `4ed9506`, D01-R1 `f73045a`, D03-R2 `da066c5`, FIELD-B-R2 `dcd9f3a` e FIELD-C-R1 `9ad6e07`

Nenhum arquivo dessas versões está aqui: os testes as leem do git, pelo SHA, para uma pasta temporária. Elas não foram alteradas. O verificador do F04 não foi usado.

**Não está pronto para produção.** Falta navegador de verdade, e a troca V1→V2 tem um [limite que código nenhum daqui resolve](#o-que-o-corte-não-resolve).

## O que mudou na R1

A revisão do Dot achou duas falhas, e as duas se repetiram aqui antes da correção.

1. **Conta trocada antes do quadro seguinte:** `scene`, `journal`, `zone` e `status` ainda respondiam com os dados da conta anterior. Agora cada um confere conta e ator na hora. Se mudaram, a resposta é vazia: nenhum objeto de missão, todos no lugar sem história, nenhuma missão, flag ou sessão, e `zone` recusa com `account-changed`. Essas perguntas nunca montam nada; quem monta a conta nova é `tick`, `sync` ou a próxima ação. `doorClosed` também não redesenha a tela da conta anterior, e uma ação que termina depois da troca devolve só `ok`, `reason` e `dropped`.
2. **Mapa trocado com a trava ocupada:** se o mesmo ID existia nos dois mapas, o aperto do primeiro gravava a partir do segundo. Agora o fato guarda mapa, alvo, ação, etapa, missão, sessão e execução de antes da espera, e tudo isso é conferido de novo com a trava na mão. Mudou o mapa, `map-changed`; mudou a etapa que o alvo oferece, `step-changed`. Nada é gravado, e repetir no lugar novo vale para a etapa de lá.

- Vale também sem trava ocupada: botão ou resposta desenhados em um mapa não valem no outro.
- **Pausar, retomar e largar** seguem a mesma regra do mapa, contado do momento do pedido. Selecionar não é fato e não depende do mapa.
- Quem sai e volta ao mesmo mapa antes de a trava vir não perde a ação.
- O corte V1→V2 não mudou, e nenhum dos 90 testes anteriores foi alterado.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/story/host/tests/*.test.js"
```

Resultado com Node 22.24 e 24, e em um clone novo: **102 testes, 102 passaram** (os 90 de antes e 12 novos). Se um commit de estudo não estiver no clone, o teste busca no `origin`.

| Arquivo | O que prova |
|---|---|
| `paralelo.test.js` | Duas principais e duas secundárias juntas, apertando a D03 real: troca de objetivo, pausa, abandono, alvo compartilhado, recompensas, recarga |
| `f04.test.js` | Os sete cenários do F04, 64 missões ativas juntas, campanha mal escrita, e a física real da FIELD-B |
| `lugar.test.js` | Distância, nível, parede, habilidade, volta de emergência, intenção forjada e portão: dúvida é não |
| `abas.test.js` | Duas abas, troca de conta em cada momento, falha de gravação, trava ausente ou presa, save ruim, 120 partidas ao acaso em três abas |
| `corte.test.js` | V1→V2, V2→V1 e disputa, interrupção em cada gravação, recusa, marca ruim, e o host V1 real (FIELD-C) com a marca |
| `threads.test.js` | Quatro threads em paralelo na mesma conta, com corte e recompensa disputados |
| `identidade.test.js` | R1: conta ou ator trocado antes do quadro, mapa trocado durante a espera, o mesmo ID em dois mapas, etapa, tentativa e missão trocadas por outra aba |
| `bordas.test.js` | Casos em que só a segunda barreira segura |

- **Threads:** com trava, 80 disputas, um prêmio em cada; a V1 e a V2 ganharam rodadas. Sem trava, no controle, 36 a 40 das 40 rodadas deram problema, conforme a execução.
- **Quebras de propósito:** quebrei 126 regras do host e do corte, uma por vez, fora do repositório. Os testes pegam 125. A outra é uma barreira dobrada: a trava do movimento durante a conversa, que o host também garante ao zerar teclado e joystick.
- **Custo no Node:** um quadro do host leva 0,02 ms com 6 missões e 0,04 ms com 64 abertas; reler o save e redesenhar leva 0,1 e 0,4 ms. Não é medida de celular.

## Usar

```js
import {createStoryHost} from './prototypes/story/host/index.js';

const host = createStoryHost({
  story, mountQuestUI,                    // módulos da STORY-B e da D03, entregues de fora
  catalog,                                // catálogo V2, sem nenhum campo novo
  content, scenes, zones, requirements,   // o que a campanha mostra conforme a história (abaixo)
  root, world, input,                     // input: o da FIELD-C serve
  storage: localStorage, locks: navigator.locks,
  identity: () => contaEmUso && {scope, actorId},   // null = ninguém entrou
  abilities: () => ['dive'],              // só as confirmadas pelo jogo
  onOutcome: (r) => {}                    // opcional: {intent, ok, reason?, effects, event?, dropped?}
});
host.bind(window);
host.tick(dt);                            // uma vez por quadro, em segundos
```

| Chamada | O que faz |
|---|---|
| `journal()` | A lista para o diário: `main`, `side`, `chapters`, `flags`, `activeQuestId`. Cada linha traz `questId`, `runId`, `session` e o que `can` fazer |
| `command({type, questId, runId, session})` | `select`, `pause`, `resume` ou `abandon`, com os valores da linha que a pessoa viu. Linha velha é recusada. A lista pede a confirmação antes de largar |
| `worldFact({type, targetId})` | Fato que nasce no mundo, sem botão: `inspect`, `collect` ou `interact`. Passa pelas mesmas conferências |
| `scene(mapId)` | Quem está naquele mapa: `[{id, present, at}]` |
| `zone({zoneId, phase})` | O mundo avisa `enter` e `leave` de uma área. O evento sai uma vez por entrada |
| `canPassQuestGate({mapId, doorId, requiresSteps})` | A pergunta da física, igual à da FIELD-C. Responde na hora |
| `sync()`, `reopen()`, `status()`, `destroy()` | Reler o save; aceitar um save que sumiu ou voltou no tempo; diagnóstico; sair sem pausar nada |

O mundo tem o formato da FIELD-C (`state`, `map`, `clearInteractionPath`, `tick`, `stop`), com dois acréscimos opcionais: a pergunta de caminho leva também `action`, e `state().returnPermit` com algo dentro trava toda interação e todo portão com requisito.

### Como uma intenção vira fato

1. A UI e o mundo mandam `{type, targetId}`. O host descobre de qual missão se trata: a selecionada primeiro, depois a ordem do catálogo. Um aperto vale um fato de uma missão.
2. Ele confere montagem, conta, tentativa (`runId`), mapa, nível, distância, caminho, habilidade e estado.
3. O fato fica preso ao mapa, alvo, ação, etapa, missão, sessão e `runId` desse momento. Com a trava da conta na mão, o host confere tudo outra vez sobre o save relido. Só então o motor V2 grava.
4. `rewardNotice` sai em um único render, quando a resposta desta ação trouxe `rewardGranted`. Recarga, outra aba, repetição e falha não festejam.

O motor pede a trava por dentro do `dispatch`. Por isso a conferência do passo 3 viaja junto da trava que o host entrega a ele (`src/locks.js`): se algo não bate, o motor recebe "sem trava" e não toca em nada.

**Vários assuntos no mesmo NPC:** a UI não sabe de missões, então a conversa pergunta "Sobre o quê?" e cada resposta leva o ID da missão. Isso não é fato e não grava.

**Seleção:** quem aceita ou retoma uma missão sem nada selecionado passa a vê-la. Uma escolha já feita nunca é trocada.

### Falas, mapa, eventos e portões

Tudo é dado e sai do save da V2, na hora. Não existe outro save. Cada lista tem variantes em ordem, e a primeira cujo `when` vale é usada. Exemplo completo em `content/teste.js`.

| `when` | Vale quando |
|---|---|
| `{flagId}` | a flag está ligada |
| `{questId}` | a missão foi concluída pelo menos uma vez |
| `{questId, stepId}` | a etapa está feita na tentativa atual, ou na que concluiu |
| `{questId, status: [...]}` | a missão está em um desses estados |
| com `not: true` | o contrário |

- **`scenes[mapId][id]`:** sem variante que valha, a pessoa ou o objeto não está lá, e o host também o recusa como alvo. Aceitar faz os objetos aparecerem em outro mapa, e largar tira só os daquela missão.
- **`zones[mapId][zoneId]`:** só texto. Evento de uma vez na história se escreve com `when` numa flag.
- **`requirements[nome]`:** o que cada nome de `requiresSteps` quer dizer. Nome sem requisito deixa a porta fechada.
- ID errado em qualquer tabela impede a montagem, com o lugar do erro.

## Troca da V1 pela V2

Na estreia sem V1, nada disto é preciso: a V2 abre direto, sem marca. O corte é para save de protótipo ou legado, e **só aceita contas `conta-teste-*`**.

```js
await runCutover({story, storage, locks, catalog, scope, actorId, legacyExcluded: true});
```

1. **Parar:** com as duas travas na mão, grava a marca `pokeranch-quests-fence:<scope>` em `frozen`. Nenhuma versão joga.
2. **Migrar:** chama `migrateFromV1` da STORY-B. A chave V1 nunca é escrita nem apagada.
3. **Abrir:** a marca vira `v2` só com `imported`, `already-imported` ou `nothing-to-import`. Se a migração recusa, vira `refused`, com o motivo, e as duas continuam paradas.

| Situação | V1 | V2 |
|---|---|---|
| Sem marca | joga, se não houver save V2 | joga, se não houver save V1 |
| `frozen` ou `refused` | parada | parada |
| `v2` | parada | joga, enquanto o save V1 for o mesmo do corte |
| Marca ilegível ou de outra versão | parada | parada |

- Interromper em qualquer gravação deixa as duas paradas, e chamar de novo continua. Trava ou escrita que falhou não vira recusa.
- `refused` só tenta outra vez com `retry: true`. Não há volta automática para a V1.
- Toda mudança da V2 segura também a trava da V1, sempre V1 antes de V2.
- **Host V1:** `fenceLegacyCore(core, {story, storage})` confere a marca dentro da trava da V1. A FIELD-C-R1 recebe o motor de fora, então para de gravar sem mudar uma linha.

### O que o corte não resolve

- **Aba V1 com código anterior à marca:** ela não conhece a marca. Se a V2 pagar e essa aba gravar depois, **a V1 paga de novo**. A V2 só consegue parar a conta em seguida (`legacy-changed`). Um teste registra isso.
- Por isso `legacyExcluded: true` é obrigatório. É uma afirmação de quem publica, e o código não tem como conferi-la. Ela só é verdade se nenhuma aba, cache ou service worker antigo puder rodar. Não há aqui um jeito pronto de garantir isso.
- Conta em `legacy-changed` não tem saída automática: os dois saves ficam como estão, e quem decide é o mantenedor.
- Se a aba antiga gravar antes da V2, sai um prêmio só.
- O host V1 de uma conta cortada precisa ser desmontado: os portões dele ainda leem o save V1.

## Motivos de recusa do host

- **Identidade:** `session-changed`, `account-changed`, `run-changed`, `step-changed`, `unknown-quest`
- **Intenção:** `invalid-intent`, `not-offered`, `wrong-target`, `modal-open`, `busy`, `not-eligible`, `quest-unavailable`
- **Lugar:** `world-not-ready`, `wrong-actor`, `target-not-here`, `map-changed`, `wrong-level`, `out-of-range`, `path-blocked`, `path-unverified`, `ability-missing`, `returning`
- **Conta parada:** `cutover-required`, `cutover-frozen`, `cutover-refused`, `legacy-changed`, `fence-invalid`, e as de save da STORY-B
- **Corte:** `not-a-test-account`, `legacy-not-excluded`, `fence-not-saved`, `cutover-refused` com `cause`. Na V1: `legacy-closed`, `story-save-found`
- **Outros:** `host-error`. Os do motor V2 passam como vieram.

## Limites

- **Tela na troca de conta:** as respostas do host ficam vazias na hora, mas o que a D03 já desenhou só sai no quadro seguinte. Quem troca a conta deve chamar `sync()` logo em seguida.
- **Sem trava, só consulta:** sem `navigator.locks`, dá para ver, e nada é gravado.
- **Gravou sem confirmar:** se o navegador acusa erro depois de ter gravado, a recompensa fica guardada e não há festa.
- **Aba atrasada:** se outra aba andou na mesma missão no mesmo instante, a ação é recusada, a tela se atualiza e a pessoa repete.
- **Save que some ou volta no tempo** para a aba até `reopen()`. Quem abre o jogo depois disso não tem com o que comparar, como na STORY-B.
- **Missões ativas:** o host não limita. O catálogo da STORY-B aceita até 64 missões.
- **Campanha sem fala para aceitar ou receber** monta sem erro e deixa a missão sem saída. Isso é conferência editorial.
- As conferências pegam erro, aba e corrupção, não fraude.

## Decisões para o Dot conferir

Depois da entrega, o Dot concordou com a 1 e a 8. Na 4, o adaptador de água funda já existe em `2de4a07`; ligá-lo à V2 é trabalho dele.

1. **`session` da D03** é uma por montagem da conta, e não por tentativa. Se mudasse com a missão selecionada, a UI fecharia o cartão de recompensa de outra missão. A tentativa é conferida pelo host em cada ação.
2. **Diário:** a D03 mostra uma missão por vez e não tem lista. `journal()` e `command()` são o contrato para ela; nenhuma tela foi feita. Ao pausar pela D03, a tela continua com a missão para dar como retomar, mas uma recarga a tira dali, e aí só pela lista.
3. **`requiresSteps`** só aceita nomes simples na FIELD-B, e o mesmo nome de etapa pode existir em duas missões. Por isso a tabela `requirements`. A FIELD-E precisa saber dela.
4. **Água funda:** mando `action` na pergunta de caminho, mas a FIELD-B-R2 a ignora. Pegar um item do outro lado da água sem Dive continua possível com ela até o adaptador do Dot, ou com `requiresAbility` no alvo.
5. **Progresso do F04:** a V2 não tem contador. Onde o F04 usa um número, aqui são flags e missões concluídas. O limite de missões ativas que ele sugere ficou de fora, a pedido.
6. **S12:** chegar e querer passar são da física; o progresso é do host. Provado com o mundo de teste e com a FIELD-B-R2.
7. **Alvo de duas missões:** um aperto conta para uma só. Se a campanha quiser que um item valha para as duas, é regra nova do catálogo.
8. **Escolhas da história:** flags ligam só na conclusão, como na STORY-B. O mundo ainda não reage a qual alternativa o jogador usou.

## O que não foi testado

- **Navegador, celular, toque e abas de verdade**, com o `navigator.locks` deles. Não havia Chromium neste ambiente. A D03 roda na página mínima dos testes da FIELD-C.
- Junto com a FIELD-A, com a ilha e com um mapa real.
- Conta real, Firebase, save real e service worker: nada disso foi usado.
