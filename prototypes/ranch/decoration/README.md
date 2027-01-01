# Desbloqueio e decoração do rancho (DECOR-01)

Protótipo isolado do sprint 06: um catálogo de decorações, o desbloqueio por prêmio de missão e o gesto de pôr, mover, retirar, cancelar e desfazer, com um mapa que diz onde cabe. JavaScript puro em módulos ES, sem dependências, sem tela, sem rede, sem Firebase e sem ligação com o rancho.

Não há preço, moeda, manutenção, limite de acervo nem efeito em luta, IV ou EV. O catálogo recusa qualquer campo que não conheça, então não existe onde escrever isso.

- **Branch:** `duet/ranch-decoration-core`
- **Versão:** R1, com as duas falhas da revisão da R0 (`5912ca8`) corrigidas
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `9538165189ef647a685454e3b25a2377c1c968c5` (o seguinte só põe este SHA no README)
- **Contrato:** seção DECOR-01 de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md` e `CON-07B-15-RECOMPENSAS-PERSONALIZACAO.md`, na branch `coordination/pokeranch`
- **Estudada, só leitura:** STORY-B-R1 `4ed9506b89ee3d911ae4fc08d82425a645a57875`. Nenhum código dela está aqui

Peças, medidas, mapas e missões são sintéticos. Só a luminária e a missão do Farol usam os IDs do piloto; as outras três de prêmio são candidatas do conceito, com missões de teste.

## O que mudou na R1

1. **Repetir depois de muito tempo:** a R0 esquecia um `opId` depois de 32 mudanças. Uma confirmação sem resposta, repetida depois disso, criava uma segunda peça. Agora a operação lembra a revisão que tentou gravar. Se o save mostra que ela valeu, responde `repeated`. Se mostra que não valeu, grava uma vez. Se a janela de 32 já passou, responde `retry-expired` e não escreve nada. Vale também para mover, retirar e desfazer.
2. **Teto por mapa na leitura:** um save com mais de 128 peças no mesmo mapa responde `corrupt-save` e não é sobrescrito.
3. **`opId` repetido pelo host** numa operação diferente responde `op-id-reused`. Antes, respondia `ok` sem fazer nada.
4. **`dormant()`** lista tudo o que está guardado, em todos os mapas, com o motivo, para o futuro editor mostrar.

O formato do save não mudou.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/ranch/decoration/tests/*.test.js"
```

Três testes usam o motor real da STORY-B e são pulados sem ele:

```sh
git fetch origin duet/story-quest-v2
git worktree add --detach /tmp/story-v2 4ed9506b89ee3d911ae4fc08d82425a645a57875
STORY_V2=/tmp/story-v2/prototypes/story/progression node --test "prototypes/ranch/decoration/tests/*.test.js"
```

Resultado com Node 22.24 e `STORY_V2`: 86 testes, 86 passaram. Sem `STORY_V2`: 83 passaram e 3 foram pulados.

| Pedido do contrato | Onde está |
|---|---|
| Duas abas e recarga | `persistence.test.js`, `unlock.test.js`, `threads.test.js` |
| IDs únicos | `persistence.test.js`, `random.test.js`, `threads.test.js` |
| Desbloqueio duplicado | `unlock.test.js`, `story-v2.test.js` |
| Porta, rota e casa | `placement.test.js`, `edges.test.js` |
| Posição cancelada | `placement.test.js` |
| Sem licença e retorno | `persistence.test.js`, no fim |
| Conta isolada, save separado | `unlock.test.js`, `persistence.test.js` |
| Falhas e desfazer | `placement.test.js`, `persistence.test.js` |
| Revisão da R0: repetição vencida e teto por mapa | `r1.test.js` |
| Prêmio da STORY-B real | `story-v2.test.js` |

- **120 partidas aleatórias**, com três abas e falhas de gravação: 1.412 mudanças aceitas e 3.388 recusadas. Depois de cada passo, uma conferência independente do oráculo anda pelo mapa e confirma que tudo continua alcançável.
- **4 threads na mesma conta**, 40 rodadas com trava: nenhum defeito em 1.480 recusas. Sem trava, no controle, quase todas as rodadas quebram (37 a 40 de 40, conforme a execução).
- **Código quebrado de propósito**, fora do repositório. Na R0: 361 trocas de operador, uma por vez, e os testes pegaram 328. Revi as que sobraram: são tamanhos máximos exatos, conferências repetidas em outro ponto e a beirada da grade do oráculo de estudo. Na R1, nos três arquivos mexidos, pegaram 163 de 169.

## Usar

```js
import {createMapOracle, openDecor, storyAwards} from './prototypes/ranch/decoration/index.js';

const {ok, reason, session} = openDecor({
  storage: localStorage, locks: navigator.locks, catalog,
  scope: 'conta-teste-a', actorId: 'jogador-a',
  oracle: createMapOracle(mapas, {actors: () => quemEstaNoMapa}),
  awards: storyAwards(sessaoDaStoryB),   // só lê
  canEdit: () => true,                   // sem isto, a sessão só olha
  newId: () => novoId()                  // um ID novo por chamada, para sempre
});

for (const id of session.claimable().items) await session.claim(id);   // effects: [{type: 'unlocked', ...}]

const {draft} = session.place({itemId: 'luminaria-maritima', mapId: 'posto-teste'});
draft.at(27, 83);              // {x: 24, y: 80, ok: true, reasons: []}
await draft.confirm();         // ou draft.cancel()
session.layout('posto-teste'); // {active, dormant}
```

| Sessão | O que faz |
|---|---|
| `view()` | O acervo: cada peça, se está liberada, quantas estão postas e quantas sobram (`null` é livre) |
| `claimable()` | Prêmios verdadeiros que ainda não abriram a peça. Não grava |
| `claim(itemId)` | Abre a peça para sempre |
| `place({itemId, mapId, variant?, rotation?})` | Começa um rascunho com uma peça do acervo |
| `move(id, {mapId}?)` | Começa um rascunho com uma peça já posta. Ela fica no lugar até confirmar |
| `remove(id)` | Devolve ao acervo, sem custo |
| `undo()` | Desfaz a última mudança desta sessão, até 20 passos. Desbloqueio não se desfaz |
| `layout(mapId)` | `active` é o que desenhar e o que tem corpo. `dormant` é o que está guardado, com o motivo |
| `dormant()` | Tudo o que está guardado, em todos os mapas, com o motivo |
| `refresh()` | Acompanha o que outra aba gravou, sem efeitos |
| `close()` | Troca de conta. Nada que ainda esperava a trava grava depois disso |

O rascunho tem `at(x, y)`, `rotate()`, `setVariant(v)`, `get()`, `confirm()` e `cancel()`. Vive só na memória, e só existe um por vez.

**A trava já está dentro.** Cada mudança pede a trava da conta, relê o save, confere a regra e o mapa de novo, grava e relê. O `ok` do fantasma é só um aviso: quem decide é o `confirm()`. Recusado, o rascunho continua aberto para tentar outro lugar.

**Repetir é seguro.** Cada operação leva um `opId` que fica no save. Se a gravação deu certo mas a resposta se perdeu (`write-unconfirmed`), confirmar de novo devolve `ok` com `repeated` e não põe uma segunda peça. Nesse meio tempo o fantasma fica parado, para não confirmar um lugar e gravar outro.

Isso vale enquanto a operação está entre as 32 últimas da conta. Depois, a resposta é `retry-expired`: não dá para saber se ela valeu, então nada é escrito. O host cancela o rascunho e mostra o que o `layout` tem.

## Desbloqueio

Uma peça de prêmio abre quando o ledger da STORY-B tem uma linha `decorationUnlock`, `once`, com a missão, o prêmio e o item que o catálogo pede, na mesma conta. Aceitar a missão ou terminar os objetivos sem receber não abre.

- `storyAwards` usa `refresh()` e `snapshot()` da sessão da STORY-B, que não gravam. Sessão suspensa, save corrompido ou fonte que não responde: `awards-unavailable`, e nada abre.
- O desbloqueio vai para o save da decoração com a origem. Daí em diante não depende mais da missão.
- Prêmio e desbloqueio são duas gravações. Se o jogo fechar entre uma e outra, `claimable()` mostra a peça na próxima vez. Juntar as duas num commit só, como o CON-07B prevê, é da integração.
- Um prêmio abre uma peça só. Uma peça pode ter mais de um caminho, e o segundo não dá outra cópia.

## Onde cabe

O oráculo responde a `check({mapId, pieces, placed, purpose})` com `{ok: true, reasons: []}`. O de estudo, `createMapOracle`, lê mapas de retângulos e nunca os altera. O jogo pode trocar por outro que leia as máscaras reais.

| Motivo | Objeto | Peça de chão |
|---|---|---|
| `outside`, `blocked` (casa, parede), `water`, `door` | recusa | recusa |
| `route`, `npc`, `actor` (alguém parado ali agora) | recusa | deixa |
| `cuts-path` | recusa | não se aplica |
| `occupied`, por outra peça da mesma camada | recusa | recusa |

- **`cuts-path`:** quatro vasos podem caber um a um e, juntos, fechar uma passagem. Antes de aceitar um objeto, o oráculo anda pelo mapa com o corpo de `map.body` e exige que tudo o que se alcançava (`keep` e quem está no mapa) continue se alcançando.
- **Quem passa não derruba:** `actor` só conta na hora de pôr. Ao reabrir o mapa, não.
- **Resposta que não se entende:** sem oráculo, com erro ou com promessa no lugar da resposta, nada é posto (`oracle-unavailable`), nada aparece e nada se perde.

## Sem licença e retorno

Li "modo sem licença" de duas formas, e as duas estão cobertas:

1. **A conta não pode editar** (`canEdit` não devolve `true`, como numa visita): dá para olhar, e toda mudança responde `read-only`. A licença é conferida de novo com a trava na mão.
2. **A peça não está liberada** (`locked`): não entra em rascunho. Se já estava posta, vai para `dormant`.

Peça em `dormant` não aparece, não tem corpo, continua no save e volta sozinha quando o motivo passa. O mesmo vale para peça que saiu do catálogo, mapa que sumiu ou porta nova no lugar dela. Ela ainda ocupa a vaga e a cópia, e sempre pode ser retirada.

## Save

Chave `pokeranch-decor-proto-v1:<scope>`, só deste protótipo:

`{schemaVersion, scope, actorId, catalogId, revision, nextPlacement, unlocks: [{itemId, questId, rewardId, runId, sequence}], placements: [{id, itemId, mapId, variant, rotation, x, y}], ops}`

- `x` e `y` são o canto superior esquerdo da base, em px do mapa. Desbloqueio e peça posta são listas separadas.
- O ID (`p1`, `p2`...) sai de um contador que nunca volta. Desfazer uma retirada devolve a mesma peça, com o mesmo ID.
- Save corrompido, de versão futura, de outra conta ou de outro catálogo não abre e **nunca é sobrescrito**. Se sumir, voltar no tempo ou divergir com a sessão aberta, ela para.

## Motivos de recusa

- **Abrir:** `invalid-scope`, `invalid-id`, `invalid-catalog` (com `errors`), `storage-unavailable`, `corrupt-save`, `future-version`, `scope-mismatch`, `actor-mismatch`, `catalog-mismatch`
- **Desbloquear:** `unknown-item`, `not-a-reward`, `no-award`, `awards-unavailable`, `awards-invalid`, `awards-other-account`
- **Posicionar:** os do mapa, e `unknown-map`, `locked`, `item-changed`, `off-grid`, `no-copies-left`, `map-full`, `layout-full`, `no-position`, `unknown-placement`, `changed-elsewhere`, `retry-expired`, `nothing-to-undo`
- **Rascunho e sessão:** `draft-open`, `draft-busy`, `draft-closed`, `cancelled`, `closed`, `read-only`, `invalid-op-id`, `op-id-reused`
- **Gravar:** `lock-unavailable`, `lock-aborted`, `write-failed`, `write-unconfirmed`, `write-conflict`, `save-too-large`, `save-missing`, `save-rolled-back`, `diverged-save`
- **Só em `dormant`:** `unknown-item`, `over-copies`

## Limites

- 128 peças por mapa e 1.024 por conta. São limites técnicos provisórios, de desenho e de tamanho do save, não de acervo nem decisão de design. Baixar um deles depois faz um save maior não abrir, então pede migração.
- O oráculo de estudo usa um corpo só por mapa. Pokémon maior que `map.body` pode perder uma passagem que o corpo menor ainda usa. Os tamanhos reais são da FIELD-H.
- Água não recebe peça, e o caminho de quem nada ou navega não é conferido.
- Um canto sem ponto de `keep` e sem ninguém dentro pode ser fechado.
- Se uma peça desconhecida volta ao catálogo e outra ocupou o lugar dela, fica a mais antiga, e a outra vai para `dormant`.
- As conferências pegam erro, aba e corrupção, não fraude. Quem edita o próprio `localStorage` consegue montar um save coerente, então isto não serve para prêmio online.

Tempos num servidor, com o maior tamanho de mapa do rancho (1536 × 560) e 127 peças. Não preveem o celular:

| Operação | Mediana |
|---|---|
| Arrastar o fantasma, por posição | 2 a 3 ms |
| Montar o mapa | 2 a 4 ms |
| Mover e confirmar | 9 a 10 ms |
| Montar o mapa quando nenhuma das 127 cabe mais | 0,3 a 0,5 s |

## O que não foi testado

- Navegador, celular, toque e abas de verdade, com o `navigator.locks` e o `localStorage` deles. As threads usam trava e storage sintéticos.
- Mapas, máscaras e Pokémon reais do rancho.
- Tela, arte, sprites e a loja. O contrato deixa a interface para depois.
- Conta real, Firebase e save real: nada disso foi usado.

## Decisões do Dot na revisão da R0

- Conta que não pode editar só olha, e peça bloqueada não pode ser posta.
- Uma cópia por prêmio único e básicas livres servem para o protótipo, sem fixar loja nem economia.
- Peça guardada é preservada, e o futuro editor mostra o motivo.
- Na integração, o oráculo precisa usar as rotas e os perfis reais, água e habilidade, e garantir a passagem.
