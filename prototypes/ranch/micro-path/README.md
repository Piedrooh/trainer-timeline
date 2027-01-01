# Caminho local e seguidores (MICRO-B)

Protótipo isolado do sprint paralelo 05. Recebe um destino que o motor atual já escolheu e responde por onde andar: caminho varrido pelo corpo inteiro, estados explícitos e fila de seguidores. É JavaScript puro em módulos ES, sem tela, sem relógio, sem sorteio, sem gravar nada e sem dependências.

É opcional e não está ligado ao rancho. Não escolhe destino, Nature, âncora, companhia nem viagem, e não altera posição: devolve o passo, e quem aplica é o host.

- **Branch:** `duet/ranch-micro-path`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `dc37d7d9c06f799b71719e606db4004e5325a99d` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção MICRO-B de `docs/coordination/SPRINT-RANCH-MICRO-05.md`, na branch `coordination/pokeranch`

**Origem:** código original. Do estudo F06 vieram ideias descritas em texto (fila com conforto e duas marchas, campo de distância, migalhas) e os números sintéticos dos cenários. O verificador dele e a busca do rancho não foram copiados. A comparação lê `tools/tt.js` na hora de rodar.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranch/micro-path/tests/*.test.js"
node --expose-gc prototypes/ranch/micro-path/tools/medir.mjs lago dividido   # ou longe, perto, andando, fila, memoria
```

Resultado com Node 22.24: 74 testes, 74 passaram, nenhum pulado. Dois leem a FIELD-D-R1 do próprio git, pelo SHA; num clone sem esse commit, eles avisam que foram pulados.

| Arquivo | O que prova |
|---|---|
| `oracle.test.js` | Um lugar vale aqui exatamente quando vale no `pode` do motor, nos 13 mapas, com corpos de 17 a 78 e na lava. Parede de 1 px e sem espessura. Mesmas respostas com a FIELD-D-R1 por baixo |
| `path.test.js` | H07 e H08, bolsão fechado, quinas, corredor fora do compasso da grade, aberturas para cada largura de 17 a 78, 13 mapas contra a busca atual |
| `states.test.js` | Os cinco estados, pedido antigo, entrada ruim, mapa que muda, evolução, pausa, orçamento, volta pelo rastro, 12 mil pedidos sorteados |
| `crowd.test.js` | Alguém parado, corredor tapado, quem cruza, destino ocupado, H06 com 80 moradores |
| `followers.test.js` | H04, H05, quina com corpos diferentes, salto do treinador, troca de cena, lancha, evolução, 4 mapas reais |
| `slots.test.js` | H09 com 30, e 300 no mesmo lugar, sem sobrepor e sempre alcançáveis a pé |
| `population.test.js` | 100, 500, 501, 900 e 1500, teto de memória, atores esquecidos |
| `cache.test.js` | Custo do campo conferido por outra conta, e nenhuma resposta velha depois de mudar o mapa |

Também quebrei o código de propósito em 53 pontos, um por vez. Os testes acusaram 43. Os outros dez são proteções dobradas, em que uma segura a falta da outra (o passo é varrido outra vez antes de sair, por exemplo), ou mudam só o custo.

**Fora da suíte:** 19.500 pares sorteados nos 13 mapas, cada um perguntado quatro vezes. Nenhum caminho bom da busca atual faltou, nenhuma resposta mudou entre a busca e o campo guardado, nenhum trecho encostou.

**Não testado:** navegador, celular, o rancho de verdade, a junção com a MICRO-A e com o laço do `tt.js`.

## Usar

```js
import {createFollowQueue, createNavigator, createSlots, ranchOracle} from './prototypes/ranch/micro-path/index.js';

const nav = createNavigator();
nav.setScene({scope: conta, sceneSerial, mapId: 'lago', oracle: ranchOracle(reserva.cenas.lago)});   // a cada troca de cena ou de conta

const r = nav.navigate({
  scope: conta, sceneSerial, actorId, intentVersion, bodyVersion, movementMode: 'walk',
  position: {x, y}, target: {x, y}, dt,
  body: {r: W.r, h: W.h},
  speed: 24 * ritmoDaNature,      // px por segundo; sem ele, não há `step`
  blockers: [{id, x, y, r, moving}]
});
if (r.status === 'moving') { x = r.step.x; y = r.step.y; }
```

| `status` | Quer dizer |
|---|---|
| `moving` | Há caminho. Traz `step` (posição deste dt), `nextWaypoint` e `path` |
| `arrived` | Chegou. `exact: false` quando parou no ponto livre mais perto, com `approach` |
| `blocked` | Não anda agora, mas pode mudar: `crowded`, `yield`, `planning`, `unsafe-start`, `no-entry`, `stalled`, `step`, `mode-excluded`, `bad-input`, `bad-body` |
| `unreachable` | O mapa não deixa este corpo chegar: `no-route`, `target-solid`, `target-tight`. Só muda se mudar o mapa, o corpo ou o destino |
| `stale` | O pedido é de outra conta, cena, intenção ou corpo |

- **`replanReason`:** por que o caminho foi refeito nesta chamada: `start`, `intent`, `target`, `body`, `map`, `moved`, `blocker`, `stalled`, `step`, `recovery`, `recovered`.
- **`blockedBy`, `retryIn`:** quem está no caminho e quando vale tentar de novo.
- **`lastSafe`:** último lugar bom, só como informação. **Não é ordem de mover:** com `unsafe-start`, o host decide, com as regras dele, e não libera porta nem quest enquanto o corpo não couber.
- **`handled: false`:** barco, nado, voo, pulo, cama e roteiro não são daqui. O motor segue com as regras dele. Só `walk` e `lava` entram.
- **Opções:** `approach` (parar até tantos px de um destino ocupado por cenário), `arriveRadius`, `budget` (casas por chamada; estourou, responde `planning` e continua na próxima).
- `token` devolve os campos do pedido, para o host descartar resposta antiga.

**Fila:** `createFollowQueue(nav).update({scope, sceneSerial, dt, leader, followers})`, com os seguidores na ordem da fila. **Vagas:** `createSlots(nav, ancora).claim(actorId, body, position)`.

## Regras

- **Colisão contínua.** Na máscara do rancho, cada ponto do pé é varrido por todas as casas que atravessa. Nas formas e na FIELD-D-R1, vale a distância do trecho inteiro. Ponta livre nunca basta.
- **Nada de teleporte.** Um passo nunca passa de `speed × dt`, com dt até 0,1 s, e a reta entre o começo e o fim dele também é varrida. O que passar de 0,1 s é descartado, não compensado.
- **Dois jeitos de procurar, uma resposta.** O primeiro e o segundo que vão a um lugar fazem uma busca própria. Do terceiro em diante o lugar ganha um campo de distância, que todos usam. Com a memória cheia, só entra quem é mais pedido. O desenho do caminho pode variar um pouco entre os dois; o estado, não.
- **Cache** por mapa, revisão, corpo e destino, com teto (12 MB por padrão). Obstáculo que entra ou sai apaga os campos do mapa e só o pedaço mexido da grade. Quem já andava confere o próprio caminho e refaz só se ele foi cortado.
- **Gente no caminho.** Parado: dá a volta. Andando: espera de 0,35 a 0,75 s, até quatro vezes, e depois dá a volta. Sem volta possível: `blocked`, com nova tentativa em 0,5, 1, 2 e 4 s. Quem já está encostado pode sair, não entrar mais.
- **Beco.** A volta é pelo próprio rastro, só por trechos varridos, e só até um ponto de onde há saída. Sem isso, fica parado e diz.
- **Seguidores.** Cada um anda pelo rastro do da frente, conferido de novo com o próprio corpo. Conforto padrão: `max(24, (r₁ + r₂) × 1,25 + 4)`. Atrasado, acelera aos poucos até 1,8 vez. Quem não tem caminho diz `unreachable`, e os de trás seguem o próximo da frente.
- **Sem teto** de moradores, de seguidores ou de vagas.

## Medidas

Servidor na nuvem, Intel Xeon a 2,10 GHz, Node 22.24, um processo, mapa do Lago (o maior, 1536 × 560), corpos de 17 a 78. Mediana de 3 rodadas, mesmos pedidos para os dois lados. **É referência desta máquina e não diz quantos quadros por segundo um celular fará.** "Quente" é a quinta vez que as mesmas perguntas são feitas.

**12 destinos divididos por todos**, no mapa inteiro, todas as consultas somadas:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 157 ms | 208 ms | 224 mil / 265 mil |
| 100 | quente | 72 ms | 46 ms | 224 mil / 145 mil |
| 500 | frio | 376 ms | 452 ms | 1,18 mi / 1,47 mi |
| 500 | quente | 292 ms | 69 ms | 1,18 mi / 142 mil |
| 900 | frio | 746 ms | 739 ms | 2,21 mi / 2,32 mi |
| 900 | quente | 637 ms | 110 ms | 2,21 mi / 3,5 mil |
| 1500 | frio | 1274 ms | 989 ms | 3,72 mi / 3,28 mi |
| 1500 | quente | 1168 ms | 178 ms | 3,72 mi / 445 |

**Um destino por ator, a até 128 px**, o passeio comum do rancho:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 58 ms | 10 ms | 5,2 mil / 4,5 mil |
| 100 | quente | 3 ms | 11 ms | 5,2 mil / 9,0 mil |
| 500 | frio | 90 ms | 37 ms | 18,9 mil / 22,2 mil |
| 500 | quente | 8 ms | 20 ms | 18,9 mil / 29,4 mil |
| 900 | frio | 88 ms | 59 ms | 31,2 mil / 32,8 mil |
| 900 | quente | 14 ms | 28 ms | 31,2 mil / 40,3 mil |
| 1500 | frio | 105 ms | 80 ms | 59,4 mil / 57,2 mil |
| 1500 | quente | 22 ms | 40 ms | 59,4 mil / 64,4 mil |

**Um destino por ator, no mapa inteiro**, sem nada para dividir:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 194 ms | 237 ms | 275 mil / 333 mil |
| 100 | quente | 89 ms | 82 ms | 275 mil / 211 mil |
| 500 | frio | 580 ms | 631 ms | 1,36 mi / 1,60 mi |
| 500 | quente | 510 ms | 415 ms | 1,36 mi / 1,47 mi |
| 900 | frio | 696 ms | 894 ms | 2,25 mi / 2,68 mi |
| 900 | quente | 581 ms | 725 ms | 2,25 mi / 2,52 mi |
| 1500 | frio | 1120 ms | 1437 ms | 3,92 mi / 4,62 mi |
| 1500 | quente | 1296 ms | 1237 ms | 3,92 mi / 4,44 mi |

Aqui a busca atual deixou de achar caminho em 3, 9, 13 e 16 pedidos (100, 500, 900 e 1500). O navegador achou todos.

O ganho está em destinos divididos e no primeiro uso do mapa, porque a grade só é preenchida onde alguém passa. **Com a grade pronta, para um passeio curto e sozinho, a busca atual é de 1,5 a 3 vezes mais barata.** Num destino longe que só um pediu, ela gasta de 8% a 22% menos a frio, e a quente os dois ficam perto. Por isso não sugiro trocar `iniciarPasseio`.

**Todos andando**, 300 passos de 33 ms, já com a colisão de cada passo:

| Atores | Por passo, mediana | p95 | Pior passo, todos pedindo juntos | Pior passo, 12 novos por vez |
|---|---|---|---|---|
| 100 | 0,32 ms | 0,80 ms | 192 ms | 55 ms |
| 500 | 1,75 ms | 3,36 ms | 535 ms | 55 ms |
| 900 | 3,30 ms | 4,56 ms | 750 ms | 53 ms |
| 1500 | 5,82 ms | 7,49 ms | 1020 ms | 55 ms |

Cerca de 3,5 µs por ator andando. O pior passo é o planejamento. Mesmo com 12 novos por vez ele passa de um quadro, então a fila da MICRO-A precisa limitar por tempo, ou usar `budget`.

**Fila de seguidores:** mediana de 0,006 ms por passo com 1, 0,023 com 6, 0,089 com 30 e 0,246 com 100. Pior passo: 1,4 ms.

**Memória, 12 destinos:** a busca atual guarda cerca de 3,2 MB de grades. O navegador usa 2,5 MB com 100 atores e chega ao teto de 12 MB a partir de 500. Cada ator custa de 3 a 7 KB.

## O que achei no motor atual

- **Trechos que cortam canto:** em 38 de 1732 caminhos sorteados, a busca atual aprova um trecho que entra menos de 2 px em obstáculo, porque amostra de 2 em 2 px. Aqui esses trechos são recusados.
- **Postes finos e corpos grandes:** o motor confere seis pontos do pé, e um obstáculo de 4 px cabe entre eles. Mantive os seis por padrão, para todo lugar válido hoje continuar válido. `body.footprint: 'full'` enche a pegada. Ele recusaria 0,01% dos lugares válidos para a largura 17 e 3,6% para a 78.
- **Seguidor:** `passoSegue` anda no rastro do treinador sem conferir o corpo de quem segue, como a auditoria do contrato já dizia.

## Como ligar, quando for a hora

Nada disto foi feito. É o que sugiro para quem integrar.

1. **Cena:** `setScene` onde `sceneSerial` muda, com o uid da conta em `scope`.
2. **Primeiro uso:** `rota` e `caminhoAte` (camas, saídas, treino), que são destinos divididos. O passeio comum continua na busca atual.
3. **Destino:** `lugar`, `alvo`, `intencao` e os demais continuam escolhendo. `target` recebe o ponto pronto, e `intentVersion` sobe a cada escolha.
4. **Evolução:** `bodyVersion` sobe onde `W.r` e `W.h` são recalculados.
5. **Seguir:** a fila entra só no trecho final de `passoSegue`. Lancha, nado, pulo e espera na margem ficam como estão.
6. **Lado a lado antes:** primeiro só calcular e registrar diferenças, com os mesmos traces e seeds dos testes de `tests/open-world/`.

## Pontos do contrato que interpretei

- **`blocked` e `unreachable`:** o primeiro é temporário; o segundo é do mapa. Corredor tapado por alguém é `blocked`.
- **Conforto da fila:** usei a fórmula de `espacoEu` somando os dois raios. É configurável.
- **Quem segue um grande vai com ele:** se o da frente contorna, o de trás contorna junto, mesmo cabendo na porta.
- **Limite de 8 por mapa:** não aparece aqui. Este módulo não conta moradores.

## Limites

- A grade guarda um ponto por casa de 4 px. Com 1 px de sobra a passagem é sempre achada nos testes; com menos que isso, pode responder `unreachable` havendo uma fresta.
- Dois que se encontram de frente num corredor de um corpo só ficam `blocked`. Ninguém recua para dar passagem: a decisão é do motor.
- Seguidores não se empurram e podem se sobrepor ao alcançar a fila.
- Muitos nascendo empilhados demoram a se soltar. No H06, com 80 em três montes, houve 71 desistências de 2 s para 372 chegadas, 49 delas nos primeiros 7 s.
- Um caminho mais curto que se abre no meio do trajeto só é usado no próximo destino.
- Com a FIELD-D-R1, o raio vai até 61, e quem começa apertado recebe `unsafe-start` em vez de andar.
- A mesma sequência de pedidos dá sempre a mesma resposta no mesmo motor. Igualdade bit a bit entre navegadores não foi testada.
