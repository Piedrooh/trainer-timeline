# Caminho local e seguidores (MICRO-B)

Protótipo isolado do sprint paralelo 05. Recebe um destino que o motor atual já escolheu e responde por onde andar: caminho varrido pelo corpo inteiro, estados explícitos e fila de seguidores. É JavaScript puro em módulos ES, sem tela, sem relógio, sem sorteio, sem gravar nada e sem dependências.

É opcional e não está ligado ao rancho. Não escolhe destino, Nature, âncora, companhia nem viagem, e não altera posição: devolve o passo, e quem aplica é o host.

- **Branch:** `duet/ranch-micro-path`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `ed8beb91ba4800792f36c93424b0573f66616b71` (o commit seguinte só põe este SHA no README)
- **Versão:** R1, depois da revisão do Dot na issue 4. O que mudou está na seção seguinte
- **Contrato:** seção MICRO-B de `docs/coordination/SPRINT-RANCH-MICRO-05.md`, na branch `coordination/pokeranch`

**Origem:** código original. Do estudo F06 vieram ideias descritas em texto (fila com conforto e duas marchas, campo de distância, migalhas) e os números sintéticos dos cenários. O verificador dele e a busca do rancho não foram copiados. A comparação lê `tools/tt.js` na hora de rodar.

## O que mudou na R1

1. **Chegada só em lugar válido.** A ocupação é conferida antes. Em cima do destino, mas dentro de um obstáculo, a resposta é `blocked / unsafe-start`, nunca `arrived`.
2. **Pedido atrasado não toca na fila viva.** De outra conta ou cena, a resposta é `stale`, e tamanho, rastro e caminho ficam iguais. Dentro da mesma cena, `queueVersion` (opcional) recusa a lista ou o treinador de antes.
3. **Papéis separados.** O pedido da fila e o do host para o mesmo Pokémon têm registros diferentes. Antes, a contagem da fila começava em 0 e podia ser recusada por uma intenção maior do host, e sair da fila apagava o registro dele. A contagem nova nunca volta atrás.
4. **Trabalho caro medido e limitado por quadro.** `beginFrame({work})` conta tudo o que é planejamento, não só as casas abertas, e uma fila por ordem de espera divide o resto entre os quadros seguintes. **É um alvo, não um teto:** veja "O que o limite não segura".

Da suíte da primeira entrega, mudei um teste: ele exigia que o pedido de outra conta ou cena esvaziasse a fila, justamente o erro 2.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranch/micro-path/tests/*.test.js"
node --expose-gc prototypes/ranch/micro-path/tools/medir.mjs lago dividido   # ou longe, perto, andando, fila, memoria, limite, pedacos
```

Resultado com Node 22.24: 93 testes, 93 passaram, nenhum pulado. Dois leem a FIELD-D-R1 do próprio git, pelo SHA; num clone sem esse commit, eles avisam que foram pulados.

| Arquivo | O que prova |
|---|---|
| `oracle.test.js` | Um lugar vale aqui exatamente quando vale no `pode` do motor, nos 13 mapas, com corpos de 17 a 78 e na lava. Parede de 1 px e sem espessura. Mesmas respostas com a FIELD-D-R1 por baixo |
| `path.test.js` | H07 e H08, bolsão fechado, quinas, corredor fora do compasso da grade, aberturas para cada largura de 17 a 78, 13 mapas contra a busca atual |
| `states.test.js` | Os cinco estados, pedido antigo, entrada ruim, mapa que muda, evolução, pausa, orçamento, volta pelo rastro, 12 mil pedidos sorteados |
| `crowd.test.js` | Alguém parado, corredor tapado, quem cruza, destino ocupado, H06 com 80 moradores |
| `followers.test.js` | H04, H05, quina com corpos diferentes, salto do treinador, troca de cena, lancha, evolução, 4 mapas reais |
| `slots.test.js` | H09 com 30, e 300 no mesmo lugar, sem sobrepor e sempre alcançáveis a pé |
| `population.test.js` | 100, 500, 501, 900 e 1500, teto de memória, atores esquecidos |
| `review.test.js` | As contraprovas da revisão: chegada em lugar ocupado, pedidos atrasados no meio de cada passo com a fila idêntica a outra que não os ouviu, papéis, troca de conta e volta, nado, voo e cama, e o limite por quadro com 300 pedidos juntos |
| `cache.test.js` | Custo do campo conferido por outra conta, e nenhuma resposta velha depois de mudar o mapa |

Também quebrei o código de propósito em 75 pontos, um por vez: 53 na primeira entrega e 22 na R1. Os testes acusaram 62. Os outros 13 são proteções dobradas, em que uma segura a falta da outra (o passo é varrido outra vez antes de sair, por exemplo), ou mudam só o custo.

**Fora da suíte:** 19.500 pares sorteados nos 13 mapas, cada um perguntado quatro vezes. Nenhum caminho bom da busca atual faltou, nenhuma resposta mudou entre a busca e o campo guardado, nenhum trecho encostou. Foi com a primeira entrega. Na R1, 3.250 pares com e sem limite por quadro deram o mesmo estado, e nenhum trecho encostou.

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
});   // antes de todos, uma vez por quadro: nav.beginFrame({work: 4000})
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
- **`work`:** unidades de trabalho caro gastas nesta chamada. Andar por um caminho pronto gasta 0.
- **Opções:** `approach` (parar até tantos px de um destino ocupado por cenário), `arriveRadius`, `budget` (casas abertas por chamada, como na primeira entrega; não cobre o resto do trabalho), `role` (separa dois pedidos do mesmo Pokémon).
- `token` devolve os campos do pedido, para o host descartar resposta antiga.

**Fila:** `createFollowQueue(nav).update({scope, sceneSerial, queueVersion, dt, leader, followers})`, com os seguidores na ordem da fila. `queueVersion` sobe quando muda o treinador ou a lista. `leader: null` na cena viva encerra a fila. **Vagas:** `createSlots(nav, ancora).claim(actorId, body, position)`.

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

Servidor na nuvem, Intel Xeon a 2,30 GHz, Node 22.24, um processo, mapa do Lago (o maior, 1536 × 560), corpos de 17 a 78. Mediana de 3 rodadas, mesmos pedidos para os dois lados, tudo refeito com a R1. **É referência desta máquina e não diz quantos quadros por segundo um celular fará.** "Quente" é a quinta vez que as mesmas perguntas são feitas.

**12 destinos divididos por todos**, no mapa inteiro, todas as consultas somadas:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 124 ms | 168 ms | 224 mil / 265 mil |
| 100 | quente | 60 ms | 39 ms | 224 mil / 150 mil |
| 500 | frio | 383 ms | 440 ms | 1,18 mi / 1,48 mi |
| 500 | quente | 312 ms | 58 ms | 1,18 mi / 46 mil |
| 900 | frio | 683 ms | 642 ms | 2,21 mi / 2,37 mi |
| 900 | quente | 587 ms | 90 ms | 2,21 mi / 1,1 mil |
| 1500 | frio | 1081 ms | 883 ms | 3,72 mi / 3,27 mi |
| 1500 | quente | 986 ms | 149 ms | 3,72 mi / 512 |

**Um destino por ator, a até 128 px**, o passeio comum do rancho:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 55 ms | 11 ms | 5,2 mil / 4,5 mil |
| 100 | quente | 2 ms | 11 ms | 5,2 mil / 11,3 mil |
| 500 | frio | 66 ms | 39 ms | 18,9 mil / 22,2 mil |
| 500 | quente | 6 ms | 19 ms | 18,9 mil / 33,2 mil |
| 900 | frio | 73 ms | 50 ms | 31,2 mil / 32,8 mil |
| 900 | quente | 13 ms | 23 ms | 31,2 mil / 44,1 mil |
| 1500 | frio | 91 ms | 77 ms | 59,4 mil / 57,2 mil |
| 1500 | quente | 18 ms | 34 ms | 59,4 mil / 68,1 mil |

**Um destino por ator, no mapa inteiro**, sem nada para dividir:

| Consultas | Estado | Busca atual | Navegador | Casas abertas: atual / navegador |
|---|---|---|---|---|
| 100 | frio | 148 ms | 200 ms | 275 mil / 333 mil |
| 100 | quente | 71 ms | 59 ms | 275 mil / 212 mil |
| 500 | frio | 451 ms | 523 ms | 1,36 mi / 1,60 mi |
| 500 | quente | 354 ms | 344 ms | 1,36 mi / 1,47 mi |
| 900 | frio | 656 ms | 740 ms | 2,25 mi / 2,68 mi |
| 900 | quente | 580 ms | 581 ms | 2,25 mi / 2,53 mi |
| 1500 | frio | 1093 ms | 1207 ms | 3,92 mi / 4,62 mi |
| 1500 | quente | 1008 ms | 1018 ms | 3,92 mi / 4,45 mi |

Aqui a busca atual deixou de achar caminho em 3, 9, 13 e 16 pedidos (100, 500, 900 e 1500). O navegador achou todos.

O ganho está em destinos divididos e no primeiro uso do mapa, porque a grade só é preenchida onde alguém passa. **Com a grade pronta, para um passeio curto e sozinho, a busca atual é de 2 a 3 vezes mais barata, e mais ainda com pouca gente.** Num destino longe que só um pediu, ela gasta de 9% a 26% menos a frio, e a quente os dois empatam. Por isso não sugiro trocar `iniciarPasseio`.

**Trabalho caro limitado por quadro.** Todos pedem caminho no mesmo quadro, cada um para um destino próprio no mapa inteiro, com tudo frio. É o pior caso que consegui montar:

| Atores | Unidades por quadro | Pior quadro | p95 dos quadros com conta | Última resposta no quadro | Tempo somado |
|---|---|---|---|---|---|
| 100 | sem limite | 206 ms | 206 ms | 1 | 206 ms |
| 100 | 8000 | 2,8 ms | 2,2 ms | 140 | 197 ms |
| 100 | 4000 | 1,8 ms | 1,1 ms | 277 | 205 ms |
| 100 | 1000 | 1,1 ms | 0,3 ms | 1091 | 220 ms |
| 500 | sem limite | 483 ms | 483 ms | 1 | 483 ms |
| 500 | 8000 | 2,8 ms | 2,2 ms | 326 | 550 ms |
| 500 | 4000 | 4,5 ms | 1,3 ms | 653 | 608 ms |
| 500 | 1000 | 4,8 ms | 0,6 ms | 2569 | 963 ms |
| 900 | sem limite | 759 ms | 759 ms | 1 | 759 ms |
| 900 | 8000 | 5,3 ms | 2,8 ms | 486 | 954 ms |
| 900 | 4000 | 6,9 ms | 1,8 ms | 967 | 1142 ms |
| 900 | 1000 | 6,8 ms | 1,0 ms | 3818 | 2169 ms |

O preço é a espera: com 900 e limite de 8000, o último sai no quadro 486, uns 8 segundos a 60 quadros por segundo. Até lá ele fica parado, com `blocked / planning`. Limite menor não baixa mais o pior quadro e soma mais tempo, porque todos os que esperam perguntam de novo a cada quadro. Chamar só quem tem a vez, como a MICRO-A faz, evita essa parte.

**O que a conta das casas abertas não via**, cada pedaço sozinho:

| Pedaço | Mediana | Pior | Unidades: mediana / pior | Com `beginFrame` |
|---|---|---|---|---|
| Abrir a grade de um tamanho novo | 0,04 ms | 0,08 ms | 210 / 210 | contado, de uma vez |
| Entrar na grade | 0,006 ms | 0,02 ms | 20 / 97 | contado, de uma vez |
| Esticar o caminho achado | 0,14 ms | 0,35 ms | 276 / 670 | contado, de uma vez |
| Campo do mapa inteiro | 2,1 ms | 27 ms | 14 mil / 162 mil | fatiado |
| Marcar o pedaço inteiro do mapa | 17 ms | 21 ms | 116 mil / 145 mil | fatiado no planejamento; de uma vez em `reaches` e nas vagas |
| Procurar lugar até 512 px do destino | 3,8 ms | 8,1 ms | 86 mil / 186 mil | fatiado |
| Volta em torno de 25 pessoas | 3,7 ms | 6,0 ms | 11 mil / 18 mil | fatiado |
| Obstáculo entra ou sai, 900 andando, sem limite | 21 ms | 68 ms | 59 mil / 339 mil | |
| Obstáculo entra ou sai, 900 andando, limite de 4000 | 11 ms | 11 ms | 4,0 mil / 4,0 mil | a conferência dos caminhos não é adiada |

**O que o limite não segura:**

- O gasto passa do alvo pelo último pedaço. Nas medidas acima foram até 1.230 unidades a mais, e fora delas vi 1.274. É o que vi, não um máximo garantido.
- Conferir o passo de quem anda e, quando o mapa muda, o caminho de cada um. Adiar isso deixaria alguém atravessar um obstáculo novo.
- `reaches` e `createSlots().claim`, que respondem na hora. São para fora do laço do quadro.
- O resto do quadro: motor, desenho, som e coleta de memória do navegador.

**Todos andando**, 300 passos de 33 ms, já com a colisão de cada passo, sem limite por quadro:

| Atores | Por passo, mediana | p95 | Pior passo, todos pedindo juntos | Pior passo, 12 novos por vez |
|---|---|---|---|---|
| 100 | 0,27 ms | 0,64 ms | 164 ms | 46 ms |
| 500 | 1,44 ms | 2,55 ms | 445 ms | 46 ms |
| 900 | 2,65 ms | 3,61 ms | 634 ms | 46 ms |
| 1500 | 4,52 ms | 6,05 ms | 843 ms | 45 ms |

Cerca de 3 µs por ator andando. Limitar só a quantidade de atores por vez não basta, como a última coluna mostra: é preciso limitar o trabalho.

**Fila de seguidores:** mediana de 0,005 ms por passo com 1, 0,021 com 6, 0,080 com 30 e 0,201 com 100. Pior passo: 0,9 ms.

**Memória, 12 destinos:** a busca atual guarda de 3,2 a 3,8 MB de grades. O navegador usa 2,5 MB com 100 atores e chega ao teto de 12 MB a partir de 500. Cada ator custa de 3 a 8 KB.

## O que achei no motor atual

- **Trechos que cortam canto:** em 38 de 1732 caminhos sorteados, a busca atual aprova um trecho que entra menos de 2 px em obstáculo, porque amostra de 2 em 2 px. Aqui esses trechos são recusados.
- **Postes finos e corpos grandes:** o motor confere seis pontos do pé, e um obstáculo de 4 px cabe entre eles. Os seis são o padrão, por decisão do Dot na issue 4, para todo lugar válido hoje continuar válido na prova de compatibilidade. `body.footprint: 'full'` enche a pegada. Ele recusaria 0,01% dos lugares válidos para a largura 17 e 3,6% para a 78. Só deve ser ligado depois de conferido contra os mapas e os perfis.
- **Seguidor:** `passoSegue` anda no rastro do treinador sem conferir o corpo de quem segue, como a auditoria do contrato já dizia.

## Como ligar, quando for a hora

Nada disto foi feito. É o que sugiro para quem integrar.

1. **Cena:** `setScene` onde `sceneSerial` muda, com o uid da conta em `scope`.
2. **Primeiro uso:** só `rota` e `caminhoAte` (camas, saídas, treino), em protótipo, por decisão do Dot. `iniciarPasseio` continua como está.
3. **Quadro:** `beginFrame({work})` uma vez por quadro, antes de qualquer `navigate`, com um valor medido no aparelho.
4. **Destino:** `lugar`, `alvo`, `intencao` e os demais continuam escolhendo. `target` recebe o ponto pronto, e `intentVersion` sobe a cada escolha.
5. **Evolução:** `bodyVersion` sobe onde `W.r` e `W.h` são recalculados.
6. **Seguir:** só depois de a R1 ser aceita. A fila entra no trecho final de `passoSegue`, com `queueVersion` subindo a cada troca. Lancha, nado, pulo e espera na margem ficam como estão.
7. **Lado a lado antes:** primeiro só calcular e registrar diferenças, com os mesmos traces e seeds dos testes de `tests/open-world/`.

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
- `setScene` é ordem do host: o navegador não tem como saber se ela chegou atrasada.
- Sem `queueVersion`, um pedido antigo da mesma cena com outro treinador ainda recomeça a fila.
- Um caminho mais curto que se abre no meio do trajeto só é usado no próximo destino.
- Com a FIELD-D-R1, o raio vai até 61, e quem começa apertado recebe `unsafe-start` em vez de andar.
- A mesma sequência de pedidos dá sempre a mesma resposta no mesmo motor. Igualdade bit a bit entre navegadores não foi testada.
