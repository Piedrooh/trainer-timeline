# Efeitos de terreno e faixas de desenho (FIELD-F)

Protótipo isolado do sprint paralelo 06. Diz o que o terreno faz com o desenho de cada ator: grama presa ao pé, sombra sobre o ator, poeira ou respingo a cada passo e o que fica acima ou abaixo de quem. É JavaScript puro em módulos ES, sem dependências e sem ligação com o rancho.

Devolve só fila, peças e cor. Quem desenha é a FIELD-A, quem decide chão e colisão é a FIELD-B, e o host não pinta nada.

- **Branch:** `duet/ranger-field-effects`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `636bac86649934d1bd632ed552e314226b676b2e` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção FIELD-F de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Lidas pelo SHA, sem mudar:** FIELD-A-R1 `fea51fc`, FIELD-B-R2 `dcd9f3a`, FIELD-E-R3 `5b54071`

**Nada aqui foi comparado com os jogos Ranger.** As regras seguem a pesquisa F05, que é leitura de código e não foi vista na tela. Recorte da perna, tamanho da moita e tom da sombra são escolhas nossas, todas configuráveis.

## O que ele faz

| Efeito | Regra |
|---|---|
| **Moita no pé** | Duas metades, uma atrás e outra na frente do corpo. Existe só enquanto o material pede, o pé está no chão, o pulo é zero e o perfil aceita. Ao sair ou pular, some no mesmo quadro |
| **Sombra sobre o ator** | Multiplica a cor do sprite, da moita e da poeira dele. Não toca na sombra do chão, que continua da FIELD-A |
| **Passo** | Nasce quando o pé toca o chão, um de cada lado, e fica onde caiu. Conta a distância andada, não o relógio. Parado, empurrando parede ou no ar não sai nada |
| **Água** | Sai o corte da linha d'água: meia perna na rasa, o corpo na funda, enchendo conforme anda. Com a FIELD-A, que já desenha a água, esse número não é usado |
| **Faixas** | `backdrop`, `base`, `detail-low`, `detail-high`, sombra do chão, `sorted`, `over`, `above-over`. Atores disputam só dentro de `sorted`, pela linha do pé |

- **Uma cobertura por vez.** Folha pintada, moita e linha d'água nunca valem juntas, e um mapa com folha pintada onde o material liga a moita é recusado, com a célula (`double-cover`).
- **Fora da grama o sprite volta a ser a mesma peça da FIELD-A**, sem cópia e sem recorte. Dentro dela também não há recorte: as folhas só cobrem.
- **Largura da moita:** repete o miolo em px nativos até cobrir a base do desenho, então serve do Pokémon pequeno ao grande. Nada é esticado. A altura é a maior peça que não passa do limite do perfil (`coverMax`).
- **Sem teto de atores.** O teto de `maxSteps` (2048) é só para poeira viva; ao passar, saem as mais antigas, e `dropped` conta quantas.

## Usar

```js
import {createFieldEffects, createRenderBridge, inputsFromMotion, planFromMap, rulesFromWorld} from './prototypes/ranger-field/effects/index.js';

const rules = rulesFromWorld(mundo.world);                         // terrain da FIELD-E; a velocidade fica de fora
const fx = createFieldEffects({catalog, rules, profiles});
const bridge = createRenderBridge({map: mapaDaA, rules, plan: planFromMap(mapaDaE), image, effectsImage, createCanvas});

// a cada quadro
const actors = inputsFromMotion(field.snapshotView(), {map: mapaDaE, profiles: {trainer: 'pessoa'}, jumps: {trainer: alturaDoPulo}});
const frame = fx.update({mapId, time, actors});
renderer.render(estado, {time, extra: bridge.frame(frame)});       // precisa do encaixe na FIELD-A
```

Entrada de cada ator, para quem não usa a FIELD-B ou a E:

| Campo | O que é |
|---|---|
| `x, y, level` | Pé, em px do mapa, com fração |
| `elevation` | Altura pintada do chão ali, em px. Não é o pulo |
| `jump`, `grounded` | Altura do pulo e se a física diz que está apoiado. Separados da altura do chão |
| `material`, `profile` | Nome do material da física e nome do perfil visual |
| `shaded` | Se o pé está numa zona de sombra do mapa |
| `direction` | 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW |
| `phase` | Opcional, de 0 a 1 por ciclo. Sem ela o ciclo sai da distância, e `frame.actors.get(id).phase` serve para a animação da FIELD-A, com o pé e a poeira juntos |

O **perfil** tem as medidas do desenho: `footWidth`, `leg`, `body`, `coverMax`, `cycle` (px por ciclo), `footfalls` (quando cada pé toca, de 0 a 1), `spread` (distância entre os pés) e `accepts` (`cover`, `steps`, `shade`, `water`). Quem voa recusa o que não vale para ele. Não é o corpo da colisão. Os valores dos testes são inventados; os de cada Pokémon vêm depois, com a FIELD-H.

O **catálogo** tem as medidas das peças na imagem de efeitos, conferidas na montagem. O formato está em `src/check.js`, e o exemplo, em `tests/atlas-sintetico.js`.

Entrada inválida lança `FieldEffectsError` com `code`, antes de mudar qualquer estado. Teletransporte (mais de 64 px num quadro), troca de mapa e volta no tempo recomeçam sem rastro.

## O encaixe que falta na FIELD-A

A FIELD-A-R1 não tem por onde receber efeito de fora. A proposta está em [`hook/field-a.patch`](hook/field-a.patch): 9 linhas entram e 6 saem, em dois arquivos. **Não apliquei em lugar nenhum**; os testes aplicam numa cópia temporária.

1. `render` e `buildDrawList` aceitam `extra`, opcional, com três funções: `actors(peças)`, `items(vista)` e `order(fila)`.
2. As duas primeiras entram antes do corte do tampo. Assim o platô também esconde a moita de quem está atrás dele.
3. Cada peça pode trazer a própria imagem (`b.image || image`). É o que permite outro atlas e o sprite escurecido.

Sem `extra`, nada muda: os 53 testes da FIELD-A passam com o encaixe aplicado.

## Testes

```sh
node --test "prototypes/ranger-field/effects/tests/*.test.js"   # 71 testes
node prototypes/ranger-field/effects/tests/regressao-a.mjs      # os 53 da FIELD-A com o encaixe
```

Node 22.24, sem instalar nada: **71 testes, todos passaram**. As FIELD-A, B e E são lidas do git pelo SHA; num clone raso, são buscadas no `origin`.

| Arquivo | O que prova |
|---|---|
| `cobertura.test.js` | Liga e desliga em todas as combinações, 400 trocas na beirada, larguras de 1 a 220 px sem buraco, altura, água |
| `passos.test.js` | 8 direções, 10 a 240 quadros por segundo nos mesmos lugares, parede, pulo, teletransporte, fase de fora, ordem de chegada |
| `ordem.test.js` | Faixas, dois grupos de andares, empates e exceção, com a fila embaralhada |
| `exatos.test.js` | Posição, recorte, duração e limites com o número exato |
| `entradas.test.js` | Dados ruins recusados com motivo, e nenhum quadro pela metade |
| `pixels.test.js` | Pixel por pixel com a FIELD-A de verdade (abaixo) |
| `mundo.test.js` | Passeio de 1030 quadros pelo mundo da FIELD-E com a FIELD-B de verdade: a física sai igual com e sem efeitos |
| `carga.test.js` | 100, 500, 501 e 1200 atores, sem sumir ninguém |

**Pixels conferidos:**
- em 110 pontos da grama e nas 8 direções, a bota some, a cabeça e o tronco ficam inteiros e a perna fica ao menos 93% coberta, com a moita sintética;
- ao sair ou pular, e em 60 cenas sem grama, a tela é idêntica à da FIELD-A sozinha;
- copa, tronco e platô escondem a moita de quem está atrás;
- zoom de 1 a 5 com câmera quebrada: cada pixel vira um bloco inteiro.

**Chromium de verdade** (`tests/navegador.mjs`, à mão, sem janela): 16 cenas, 792.100 pixels, nenhum diferente do canvas dos testes.

**Custo, só nesta máquina** (ms, mediana / p95). Não é fps e não prevê celular:

| | 100 atores | 500 atores |
|---|---|---|
| Conta dos efeitos | 0,22 / 0,54 | 0,95 / 2,09 |
| Fila da FIELD-A sozinha | 0,26 / 1,04 | 1,22 / 2,45 |
| Fila com o encaixe | 0,57 / 1,36 | 2,37 / 3,39 |
| Quadro inteiro no Chromium sem placa de vídeo, FIELD-A sozinha | 26,2 / 31,9 | 51,1 / 59,4 |
| O mesmo quadro com os efeitos | 33,3 / 39,6 | 81,4 / 106,6 |

O que pesa com 500 é desenhar as peças a mais (moitas e centenas de poeiras), não a conta.

**O quanto os testes percebem:** troquei sinais, condições e arredondamentos do próprio código, um de cada vez, em 470 lugares. Os testes pegaram 387. Dos 83 que passaram, 55 só estragam o texto de uma mensagem de erro; olhei os outros 28, e são empates e limites que não mudam o que é desenhado. Na primeira rodada passavam 145, e foi daí que saiu o `exatos.test.js`.

**Não testado:** celular, navegador com janela e placa de vídeo, toque, mapa real e qualquer comparação com os jogos.

## Limites

- **Não há arte de moita.** As peças dos testes são cores chapadas feitas por conta, e não servem de prévia. As amostras autorizadas não têm grama alta. O tamanho certo só dá para ajustar com a arte escolhida.
- **Zona de sombra por célula de 16 px**, como na FIELD-E. O ator escurece de uma vez quando o pé troca de célula.
- **Tom da sombra:** 207/255, da proporção 26/32, que na F05 é hipótese.
- **Sprites de pixel opaco ou vazio**, como a FIELD-A já exige. Com borda meio transparente, a cor escurecida da borda sai diferente.
- **Material do passo:** vale o do fim do quadro. Com quadro muito longo, um passo na divisa pode sair com o efeito do vizinho.
- **Dois grupos de planos:** a ordem está provada na fila; nenhum mapa com dois grupos foi desenhado.
- **Escala do rancho:** as peças saem em px nativos. O rancho aumenta cada Pokémon por um fator quebrado, e a FIELD-A não faz isso; juntar os dois ainda não foi resolvido.
- **Som de passo** não existe aqui.

## Para o Dot decidir

1. **Encaixe:** pode entrar numa próxima revisão da FIELD-A como está, ou prefere outra forma?
2. **Pulo:** a FIELD-B-R2 não pula. Alguém precisa informar `jump` e `grounded`; aqui supus o host, pela entrada `jumps`.
3. **Medidas por espécie:** a FIELD-H saiu enquanto esta ficava pronta e já traz largura, pé e voo. Faltam nela altura da perna, tamanho do passo e quando cada pé toca o chão. Entram lá ou num arquivo à parte?
4. **Medidas das peças:** o catálogo da FIELD-E guarda só o nome do efeito. As medidas ficam aqui ou passam para lá?

## Arquivos

- `src/field-effects.js`: o estado por ator e o quadro. `cover.js`, `steps.js`, `order.js`: as contas, todas puras.
- `src/bridge.js`, `tint.js`: o lado da FIELD-A. `src/from-world.js`: o lado da FIELD-B e da E. `src/check.js`: a conferência das entradas.
- `hook/field-a.patch`: o encaixe proposto.

Tudo foi escrito nesta tarefa. Não há imagem, áudio, ROM nem arte de jogo ou do rancho nesta pasta.
