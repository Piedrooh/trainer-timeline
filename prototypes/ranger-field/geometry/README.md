# Geometria de colisão de campo (FIELD-D, revisão R1)

Protótipo isolado do sprint paralelo 04. Um círculo no ponto do pé, com raio configurável, anda e desliza em paredes de qualquer ângulo: polígonos convexos e paredes sem espessura. É JavaScript puro em módulos ES, sem tela, sem rede, sem salvamento, sem dependências e sem ligação com o rancho.

É opcional. Não substitui a FIELD-B-R2, não muda nada nela e não conhece velocidade nenhuma: quem chama diz quantos pixels andar.

- **Branch:** `duet/ranger-field-geometry`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `3180bae7da6cd64d538f0c69d42135bef2c81e68` (o commit seguinte só põe este SHA no README)
- **Entrega anterior:** `64877f4512874165d85038f73b28317583a59563`
- **Contrato:** seção FIELD-D de `docs/coordination/SPRINT-PARALELO-04-GEOMETRIA-MAPA-HOST.md`, na branch `coordination/pokeranch`

**Origem:** o código e os mapas são originais. Do estudo F03 vieram só comportamentos descritos em texto: círculo no pé, 7 px de raio para célula de 16, paredes em formas por célula e deslize sem renormalizar. Não há aqui rotina, byte, código de tile, mapa ou arte dos jogos, e não executei nenhum jogo para conferir.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranger-field/geometry/tests/*.test.js"
node prototypes/ranger-field/geometry/tools/medir.mjs
node prototypes/ranger-field/geometry/tools/comparar-b.mjs <checkout da FIELD-B>/prototypes/ranger-field/motion
```

Resultado com Node 22.24: 63 testes, 63 passaram. São os 54 da primeira entrega, sem nenhuma mudança, e 9 da R1.

| Arquivo | O que prova |
|---|---|
| `shapes.test.js` | As 25 peças de célula conferidas ponto a ponto contra uma descrição separada |
| `world.test.js` | Peças e mundos impossíveis recusados, mundo que não muda, ordem de cadastro sem efeito |
| `sweep.test.js` | Posição, normal e ponto do contato; raspão; parede fina; 6000 varreduras conferidas por outro cálculo |
| `slide.test.js` | Paredão, 45°, rampa 2:1, emendas, cantos de 45°, 90° e 135°, canto agudo, corredor de uma célula, afastamento, oito rotações e espelhos, paredes de 5° a 85° |
| `radius.test.js` | Raios de 1 a 64, famílias, andares, peça móvel, começo apertado, centro dentro de parede, mudar de raio no lugar |
| `fast.test.js` | Até 1.048.576 px numa chamada; 12 mil movimentos sorteados com o caminho inteiro conferido |
| `random-walk.test.js` | 48 passeios de 1500 passos: nunca entra, nunca salta, nunca fica preso |
| `recovery.test.js` | R1: corredor de 6 px em 5 montagens, 8 rotações e 5 divisões do mesmo movimento; 4000 começos apertados; 1500 comparações de longo com curto |
| `input.test.js` | Entrada ruim não lança e não anda; mesma pergunta, mesma resposta. R1: listas esparsas, trocadas ou que lançam ao serem lidas |
| `cost.test.js` | O número de peças visitadas não cresce com o tamanho da região |

O fiscal (`tests/helpers.js`) tem contas próprias de distância e confere cada trecho do caminho, não só o ponto final. Na primeira entrega, também quebrei o código de propósito em mais de 50 pontos. Onde nenhum teste reclamou, acrescentei teste ou tirei o que sobrava. Restaram seis trocas que nenhum teste acusa: cinco são equivalentes ou só proteção contra arredondamento e divisão por zero, e a outra só faz o corpo parar um pouco antes num canto feito de peças minúsculas. Na R1 fiz mais 22 trocas nas partes novas: os testes acusaram 21, e a outra só protege contra arredondamento.

**Não testado:** navegador, celular, a junção com FIELD-A, B, C ou E, e qualquer comparação com o movimento real dos jogos.

## O que mudou na R1

1. **Começo apertado:** antes, a folga reduzida valia para todas as paredes até o fim da chamada. Saindo de 2 px de uma parede, um movimento de 90 px atravessava um corredor de 6 px, e movimentos curtos paravam nele. Se o corredor fosse formado pela própria parede, nem os curtos paravam. Agora a folga reduzida vale só para a parede em que ele já está, e o raio inteiro volta assim que cabe, no meio do mesmo movimento.
2. **`extra`:** lista com buraco, item que não veio de `compileShape` ou lista que não é array responde `invalid` com `bad-extra`. Antes, um buraco lançava exceção.
3. **Recusa:** `x` e `y` voltam como estavam se o ponto for válido, e `null` se não for. Antes, um `NaN` ou texto voltava igual.
4. **Montagem:** buraco em `points`, `segment` ou `rows` é erro de montagem. Antes, uma linha faltando em `rows` podia passar despercebida.

**O que muda para quem já usava:** `sweepCircle` pode responder `limit`, e um objeto que lança ao ser lido responde `bad-input`.

## Usar

```js
import {createWorld, intentDelta, moveCircle} from './prototypes/ranger-field/geometry/index.js';

const world = createWorld({
  width: 64, height: 48,                               // pixels, múltiplos da célula
  cells: {rows: ['....', '..aA', '####'], legend: {'.': null, '#': 'full', a: 'wedge-s-e', A: 'slab-s-e'}},
  shapes: [{id: 'cerca', segment: [{x: 8, y: 4}, {x: 20, y: 10}], groups: 4}]   // ou points: [...]
});

const delta = intentDelta(dx, dy, pixelsDestePasso);   // normaliza a diagonal uma vez, fora da colisão
const r = moveCircle(world, {radius: 7}, {x, y}, delta);
// r.x, r.y são a posição nova
```

| Chamada | O que faz |
|---|---|
| `createWorld({width, height, cellSize?, cells?, shapes?})` | Monta o mundo e o índice por célula. Não muda depois |
| `compileShape({id, points \| segment, groups?, level?})` | Prepara uma peça móvel para usar em `extra` |
| `moveCircle(world, body, from, delta)` | Anda e desliza |
| `sweepCircle(world, body, from, delta)` | Um trecho reto: para no primeiro contato |
| `clearanceAt(world, body, from, max?)` | Espaço em volta de um ponto, e se o corpo cabe ali |
| `intentDelta(dx, dy, distance)` | Direção de qualquer tamanho → deslocamento com a distância pedida |
| `shapePoints(nome, x, y, cell?)`, `SHAPE_NAMES` | As peças de célula |

`body`:

- **`radius`:** maior que 0, até 64 px.
- **`mask`:** famílias de parede que barram este corpo (32 bits). Sem informar, todas barram. `GROUPS` sugere `wall`, `low` e `fence`, mas o host pode dar outro sentido.
- **`level`:** andar atual, dado pelo host. Sem informar, peças de qualquer andar barram.
- **`skip`:** `Set` de ids que não contam nesta consulta, como uma porta que o host já liberou.
- **`extra`:** peças móveis desta consulta, como um NPC ou uma porta fechada.

`moveCircle` devolve:

- **`status`:** `free`, `slid`, `blocked`, `still` (nada foi pedido), `inside` (centro dentro de parede) ou `invalid` (com `reason`).
- **`x, y`, `moved`, `remaining`:** posição nova, quanto andou, e o pedido menos o que andou.
- **`contacts`:** paredes tocadas, em ordem. Cada uma tem `id`, `normal`, `point`, `at` (centro do círculo naquele momento) e `feature` (`side` ou `corner`).
- **`overlap`:** quanto o corpo já começou dentro de uma parede.
- **`truncated`:** parou antes do fim. Acontece depois de 16 contatos, num deslocamento enorme dentro de uma curva de muitos lados, ou no limite da saída de aperto.

`sweepCircle` traz `t`, um `contact`, `remaining` (o resto do pedido) e `slide` (esse resto, só com a parte paralela). O `status` é `free`, `hit`, `inside`, `invalid` ou `limit` (parou no limite da saída de aperto).

Erro de montagem lança `GeometryError` com `code`. Entrada ruim durante o jogo nunca lança.

## Regras

- **Contato:** o instante sai de uma conta direta contra lados e vértices, não de passos curtos. Por isso nenhuma distância atravessa uma parede.
- **Folga:** o círculo para a 1/4096 px (0,00024) da parede. É o que evita tropeçar nas emendas. Com raio 7, a distância medida é 7,0002.
- **Deslize:** em cada parede sai só a parte do movimento que entra nela. Nunca é esticado de volta: a 45°, sobra 0,707 do passo.
- **Canto:** para quando o que sobrou entraria em outra parede encostada, ou quando deixaria de ir para o lado pedido. Empurrar para dentro de um canto não treme nem faz subir a parede.
- **Começo apertado:** se o corpo já começa a menos que o raio de uma parede, ninguém o empurra. Ele pode andar ao lado dela e sair, nunca entrar mais.
  - A folga menor vale só para essa parede, incluindo as peças que a continuam na mesma face. Qualquer outra, até um degrau de meio pixel nela, cobra o raio inteiro.
  - O raio inteiro volta assim que cabe, no meio do mesmo movimento. Enquanto não cabe, o módulo mede de novo a cada trecho de 1/16 a 1/4 px.
  - Uma chamada garante ao menos 128 px de saída. Se ainda estiver apertado depois do limite, para e avisa com `truncated`.
- **Centro dentro de parede:** não anda e responde `inside`. Quem decide o que fazer é o host.
- **Borda do mundo:** conta como parede, com ids `world-n`, `world-s`, `world-e` e `world-w`. Nenhuma máscara a tira.
- **Escadas e andares:** o módulo não decide passagem. `level` é só um filtro que o host informa.
- **Peças:** convexas, até 32 vértices, em qualquer ordem. Forma côncava é recusada: divida em peças.

### Peças de célula

`full`, `half-<lado>`, `corner-<canto>` (45°), `wedge-<lado>-<sobe para>` (rampa 2:1 baixa) e `slab-<lado>-<sobe para>` (rampa 2:1 alta). `wedge-s-e` seguida de `slab-s-e` faz uma rampa contínua de duas células. Os nomes são nossos e não correspondem a códigos dos jogos.

`fixtures/patio-prova.json` é um pátio sintético de 384 × 256 com quase todos os casos juntos.

## Medidas

Máquina: servidor na nuvem, Intel Xeon a 2,10 GHz, 4 núcleos, Node 22.24, um processo só. Mundo de 256 × 192 células com 5971 peças, raios de 4 a 14 px, 1200 passos por linha. **É referência desta máquina. Não diz quantos quadros por segundo um celular fará.**

| Corpos | px por passo | Passo, mediana | p95 | Pior | Por corpo |
|---|---|---|---|---|---|
| 100 | 1,5 | 0,11 ms | 0,16 ms | 0,56 ms | 1,1 µs |
| 500 | 1,5 | 0,88 ms | 1,49 ms | 1,88 ms | 1,8 µs |
| 100 | 16 | 0,23 ms | 0,37 ms | 1,17 ms | 2,3 µs |
| 500 | 16 | 1,64 ms | 2,38 ms | 3,91 ms | 3,3 µs |
| 100 | 200 | 0,28 ms | 0,38 ms | 0,97 ms | 2,8 µs |
| 500 | 200 | 1,99 ms | 2,95 ms | 3,78 ms | 4,0 µs |

Quem começa apertado custa mais: a 2 px de uma parede reta, com raio 7, cerca de 9 µs por passo de 1,5 px, contra 0,5 µs com espaço. Num movimento de 90 px sem sair do aperto, cerca de 0,55 ms.

Cada consulta olhou de 1 a 3 peças, das 5971. Com 500 corpos o tempo por corpo sobe cerca de 1,5 vez, embora o número de peças visitadas seja parecido; não investiguei a causa. A medida não inclui corpo contra corpo, caminho, IA nem desenho.

## Comparação com a FIELD-B-R2

Feita com o código dela em `dcd9f3a7be309682d9efd9efe8f80d5889278ecb`, num checkout separado, só para leitura. Os 127 testes dela passaram antes.

Distância do ponto do pé até a parede, em pixels:

| Parede | FIELD-B-R2 (10 × 6) | raio 3 | raio 5 | raio 7 |
|---|---|---|---|---|
| à direita ou à esquerda | 5 | 3 | 5 | 7 |
| abaixo | 2 | 3 | 5 | 7 |
| acima | 4 | 3 | 5 | 7 |

Nenhum raio reproduz a base dela, que é mais larga que alta e não é centrada no pé. O raio 5 tem a mesma largura, mas para 3 px antes da parede de baixo e 1 px antes da de cima.

Chão alcançável nas duas fixtures dela, sem habilidade:

| Mapa | raio 3 | raio 5 | raio 7 |
|---|---|---|---|
| `campo-prova` | 103% | 96% | 90% |
| `casa-prova` | 106% | 92% | 79% |

Com raio 7, as duas portas continuam alcançáveis e as chegadas cabem. Em `casa-prova`, as células 8,3 e 8,4, entre a mesa e a parede da direita, deixam de ser alcançadas: o vão tem 14 px, e o raio 7 precisa de 14,0005.

Custo na mesma máquina, no `campo-prova`, só a colisão: a 1,33 px por passo, 0,21 µs na FIELD-B-R2 e 0,59 µs aqui; a 16 px, 1,71 e 0,81; a 200 px, 18,4 e 2,1. No passo normal a dela é mais barata.

## Adaptador e migração

Nada disto foi feito; é o caminho que sugiro para quem for integrar.

1. **Adaptador de mapa:** `tools/comparar-b.mjs` já tem um rascunho (`toWorld`). Cada caixa da FIELD-B vira um polígono, cada borda de penhasco vira uma parede fina, e o que pede habilidade vai para outra família.
2. **Habilidade e retorno seguro:** habilidade confirmada tira a família da `mask`. O corredor de retorno (`returnPath`) libera células específicas: use `skip` com os ids delas, não a máscara, para não abrir a água toda.
3. **Rodar lado a lado:** primeiro com a FIELD-B mandando e o círculo só calculando, para registrar as diferenças.
4. **Trocar por perfil:** depois, um mapa e um corpo por vez. Conferir `clearanceAt(...).fits` em toda chegada de porta, `safePoint` e posição salva. Posição salva pela FIELD-B junto da parede começa com `overlap` de até 5 px no raio 7: o corpo sai andando, sem salto, e não entra em corredor onde o raio não cabe.
5. **O que continua na FIELD-B:** altura, materiais, portas, toque, A* e companheiro. O A* dela usa a base de 10 × 6 e precisaria do mesmo raio, senão planeja caminhos em que o círculo não cabe.

## Pontos do contrato que interpretei

- **"Restante após slide":** em `moveCircle`, `remaining` é o pedido menos o que andou. O resto já projetado na parede está em `sweepCircle(...).slide`.
- **"Interiores inválidos":** centro dentro da parede não anda e avisa. Só o corpo encostado demais pode sair andando. Não há correção automática, porque ela seria um salto.
- **Raio 7 e FIELD-B-R2:** o contrato pede os dois, mas eles discordam de onde o pé para. Deixei o raio por conta de quem chama e não escolhi um padrão.
- **Peças de vários tamanhos:** os raios dos testes são exemplos. Nenhuma espécie foi classificada.

## Limites

- Um corpo posto já dentro de um corredor estreito demais pode andar por ele até sair, pelos dois lados, enquanto as paredes forem retas. Só não entra em outro.
- No começo apertado, um movimento longo e a soma de curtos param na mesma parede, mas o ponto pode diferir em centésimos de pixel. O maior desvio que vi foi 0,03 px, em 6000 sorteios.
- Corpo contra corpo não é resolvido: dá para passar outro corpo como `extra`, mas ele é tratado como parede parada.
- Peça móvel não empurra ninguém. Se uma porta fecha em cima de um corpo, ele começa apertado ou `inside`.
- Um corredor de 16 px aceita raio até 7,999. Raio 8 exato não entra.
- Contornando uma quina num passo longo, o corpo segue a tangente em linha reta, então passos de tamanhos diferentes podem terminar em lugares um pouco diferentes. Nenhum atravessa parede. Passo fixo evita a diferença.
- A mesma entrada dá sempre o mesmo resultado no mesmo motor. Igualdade bit a bit entre navegadores diferentes não foi testada, porque `Math.hypot` pode variar na última casa.
- Um mundo por andar ou `level` por peça: não há altura contínua, ponte nem pulo.
