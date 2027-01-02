# Efeitos de terreno e faixas de desenho (FIELD-F, revisão R2)

Protótipo isolado do sprint paralelo 06. Diz o que o terreno faz com o desenho de cada ator: grama alta, sombra sobre o ator, poeira ou respingo a cada passo e o que fica acima ou abaixo de quem. É JavaScript puro em módulos ES, sem dependências e sem ligação com o rancho.

Devolve só fila, peças e cor. Quem desenha é a FIELD-A, quem decide chão e colisão é a FIELD-B, e o host não pinta nada.

- **Branch:** `duet/field-f-r2-tall-grass`
- **Base:** a entrega da R1, `5dd9e6133f11c1817a13f773a6a2fb0324d33431` (`duet/ranger-field-effects`)
- **Código e testes:** commit `e2d9e3cab749bb737e0432fe6ba5042420734114` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção FIELD-F de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Lidas pelo SHA, sem mudar:** FIELD-A-R1 `fea51fc`, FIELD-B-R2 `dcd9f3a`, FIELD-E-R3 `5b54071`

**Só a grama alta foi comparada com o jogo**, e só com o GIF de Almia aprovado pelo mantenedor. O resto segue a pesquisa F05, que é leitura de código: recorte da perna na água e tom da sombra são escolhas nossas, todas configuráveis.

## O que mudou na R2: grama alta

**O quadrado que andava com o personagem era a moita da R1.** Ela é um retângulo de folhas preso ao pé: as folhas mudavam de lugar junto com o ator, por cima de um mapa que não muda. Um teste da R1 até exigia isso. Aumentar, diminuir ou redesenhar a moita não resolve.

**O que o GIF de referência mostra**, medido quadro a quadro em px nativos, com um treinador de 33 px de altura e 16 de largura:

| | Medida |
|---|---|
| Corpo | As 13 linhas de baixo deixam de ser desenhadas. O mapa aparece ali, parado |
| Folhas | Um tufo de 16 x 16 por cima da linha do corte, com as pontas 21 px acima do pé e a base 5 px acima |
| Animação | 3 quadros, 8 tiques a 30 Hz cada um, contados de quando o pé entra |
| Entrada e saída | De uma vez, quando o pé troca de célula |
| Sombra do pé | Não aparece dentro da grama |

O catálogo do Piloto 04 põe o mesmo tufo em `offsetY: -10`. Na referência ele está em `-5`.

**É isso que a cobertura `grass` faz.** Nenhum pixel do terreno é lido, copiado ou redesenhado. Só o tufo pequeno acompanha o ator, como no original. A moita da R1 (`foot-effect`) continua no código, para quem já a usa, com o mesmo comportamento.

**Comparação com o GIF:** refiz os 12 quadros dentro da grama com este código, o mapa e o treinador tirados do próprio GIF e o tufo nativo. Em 10, a janela de 48 x 44 px em volta do ator sai igual, com até 8 tons de folga por canal para a paleta do GIF. Nos outros 2, a referência põe o tufo 1 px para o lado do corpo, e aqui ele fica centrado. O relógio usado foi de 100 ms por quadro: o GIF diz 50, mas as folhas dele só batem com os tiques do catálogo nesse ritmo.

**O que é escolha nossa**, porque a referência só mostra um treinador de 16 px andando para a direita:

- **Altura por Pokémon:** as pontas vão até o ombro (`shoulder`), sem passar da altura da grama (`height`), e o corte segue a proporção 13/21. `measureShoulder` mede o ombro no desenho, e quem tem medida própria passa no perfil.
- **Largura do tufo:** 16, 32 ou 48 px, conforme o corpo (`width`). Mais largo que isso, tufos lado a lado.
- **Corpo largo na beirada:** some inteiro até 16 px do pé para cada lado. Além disso, só nas células com grama, para não cortar uma asa por cima de chão limpo.
- **Calcanhar erguido:** fora do tufo o corte sobe até 3 px.
- **Entrada pelo norte:** o corte espera a linha dele entrar na grama. Sem isso a cabeça ficava solta acima do canteiro.

**Parado**, o tufo segue trocando de quadro. A referência não tem um trecho parado: falta confirmar.

```js
const rules = rulesFromWorld(mundo.world, {grass: {tallGrass: {tuft: 'alto', height: 21}}});
// catálogo:  tufts: {alto: {frames: 3, frameMs: 8000 / 30, h: 16, rise: 21, cut: 13, pieces: [{x, y, w: 16}, {x, y, w: 32}, {x, y, w: 48}]}}
// perfil:    shoulder (px do pé ao ombro) e width (largura do corpo perto do corte); os dois são opcionais
```

## O que mudou na R1

1. **Nome dos efeitos não se repete.** Antes, quem saísse da cena e voltasse logo soltava outra `trainer~0` com a primeira ainda viva. Agora o número é um só para a instância inteira e nunca volta: nem ao sair e entrar, nem ao trocar de mapa ou de sessão, nem no `reset()`.
2. **A composição vale só para o quadro, a pose e a sessão de agora.** Antes, um quadro velho do mesmo mapa punha a moita no lugar antigo, longe do sprite. Agora o encaixe recusa, sempre antes do primeiro pixel, e a tela anterior fica:

   | Erro | Quando |
   |---|---|
   | `stale-frame` | Não é o último quadro de `update()`: atrasado, copiado, de outra instância ou de antes do `reset()` |
   | `wrong-session` | O quadro é de outra sessão (conta, save) |
   | `wrong-map` | O quadro é de outro mapa |
   | `pose-mismatch` | O corpo que a FIELD-A vai desenhar não está no pé, no andar ou no pulo do quadro, ou falta ou sobra ator |
   | `late-input` | Em `update()`: o tempo voltou dentro da mesma sessão. Nada muda, e o quadro atual segue valendo |

3. **A configuração não muda por baixo.** Catálogo, regras, perfis e plano são copiados e congelados na montagem. O encaixe usa as regras do próprio `createFieldEffects`, então as duas pontas não têm como discordar.
4. **Quem voa não é cortado pela água.** Com `accepts.water: false`, a FIELD-A cortava o corpo mesmo assim (13 px na funda, na folha da fixture). O encaixe ganhou `dry(id)`: o corpo sai inteiro, sem anéis e com a sombra. Com `accepts.cover: false`, `cover` é sempre `null`, também na folha pintada.

**O que muda para quem já usava:** `createRenderBridge` recebe `effects` no lugar de `rules`; todo ator desenhado precisa passar por `update()`, NPC parado inclusive; voltar o tempo agora pede sessão nova ou `reset()`; e o patch da FIELD-A é outro.

## O que ele faz

| Efeito | Regra |
|---|---|
| **Grama alta** | A da R2, acima |
| **Moita no pé (R1)** | Duas metades, uma atrás e outra na frente do corpo. Existe só enquanto o material pede, o pé está no chão, o pulo é zero e o perfil aceita. Ao sair ou pular, some no mesmo quadro |
| **Sombra sobre o ator** | Multiplica a cor do sprite, da moita e da poeira dele. Não toca na sombra do chão, que continua da FIELD-A |
| **Passo** | Nasce quando o pé toca o chão, um de cada lado, e fica onde caiu. Conta a distância andada, não o relógio. Parado, empurrando parede ou no ar não sai nada |
| **Água** | Sai o corte da linha d'água: meia perna na rasa, o corpo na funda, enchendo conforme anda. Com a FIELD-A, que já desenha a água, esse número não é usado |
| **Faixas** | `backdrop`, `base`, `detail-low`, `detail-high`, sombra do chão, `sorted`, `over`, `above-over`. Atores disputam só dentro de `sorted`, pela linha do pé |

- **Uma cobertura por vez.** Folha pintada, grama alta, moita e linha d'água nunca valem juntas, e um mapa com folha pintada onde o material liga a grama alta ou a moita é recusado, com a célula (`double-cover`).
- **Fora da grama o sprite volta a ser a mesma peça da FIELD-A**, sem cópia e sem recorte. Na moita da R1 também não há recorte: as folhas só cobrem. Na grama alta o recorte é por retângulos da própria folha, sem rascunho.
- **Largura da moita:** repete o miolo em px nativos até cobrir a base do desenho, então serve do Pokémon pequeno ao grande. Nada é esticado. A altura é a maior peça que não passa do limite do perfil (`coverMax`).
- **Sem teto de atores.** O teto de `maxSteps` (2048) é só para poeira viva; ao passar, saem as mais antigas, e `dropped` conta quantas.

## Usar

```js
import {createFieldEffects, createRenderBridge, inputsFromMotion, planFromMap, rulesFromWorld} from './prototypes/ranger-field/effects/index.js';

const rules = rulesFromWorld(mundo.world);                         // terrain da FIELD-E; a velocidade fica de fora
const fx = createFieldEffects({catalog, rules, profiles});
const bridge = createRenderBridge({effects: fx, map: mapaDaA, plan: planFromMap(mapaDaE), image, effectsImage, createCanvas});

// a cada quadro
const actors = inputsFromMotion(field.snapshotView(), {map: mapaDaE, profiles: {trainer: 'pessoa'}, jumps: {trainer: alturaDoPulo}});
const frame = fx.update({session, mapId, time, actors});           // session: de quem é o jogo; opcional
renderer.render(estado, {time, extra: bridge.frame(frame, session)});       // precisa do encaixe na FIELD-A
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

O **perfil** tem as medidas do desenho: `footWidth`, `leg`, `body`, `coverMax`, `cycle` (px por ciclo), `footfalls` (quando cada pé toca, de 0 a 1), `spread` (distância entre os pés), `shoulder` e `width` (opcionais, para a grama alta) e `accepts` (`cover`, `steps`, `shade`, `water`). Quem voa recusa o que não vale para ele. Não é o corpo da colisão. Os valores dos testes são inventados; os de cada Pokémon vêm depois, com a FIELD-H.

O **catálogo** tem as medidas das peças na imagem de efeitos, conferidas na montagem. O formato está em `src/check.js`, e o exemplo, em `tests/atlas-sintetico.js`.

Entrada inválida lança `FieldEffectsError` com `code`, antes de mudar qualquer estado. Teletransporte (mais de 64 px num quadro) recomeça o passo; troca de mapa ou de sessão recomeça tudo, sem rastro.

`session` é um texto qualquer que o host troca quando troca a conta ou o save. Quem não passa nada fica sem essa proteção e precisa chamar `reset()` na troca. Redesenhar o mesmo quadro (câmera, pausa) pode, enquanto ele for o último.

## O encaixe que falta na FIELD-A

A FIELD-A-R1 não tem por onde receber efeito de fora. A proposta está em [`hook/field-a.patch`](hook/field-a.patch): 13 linhas entram e 9 saem, em dois arquivos. **Não apliquei em lugar nenhum**; os testes aplicam numa cópia temporária. Pela decisão do Dot, ele entra só num pin ou numa branch isolada da integração, e a FIELD-A-R1 fica como está.

1. `render` e `buildDrawList` aceitam `extra`, opcional, com cinco funções: `dry(id)`, `shadow(id, peça)`, `actors(peças)`, `items(vista)` e `order(fila)`.
2. `dry` é perguntada antes de medir a água de cada ator, e `shadow`, antes de pôr a sombra do pé na fila: se volta vazia, não há sombra. `actors` e `items` entram antes do corte do tampo. Assim o platô também esconde a moita de quem está atrás dele.
3. Cada peça pode trazer a própria imagem (`b.image || image`). É o que permite outro atlas e o sprite escurecido.

Sem `extra`, nada muda: os 53 testes da FIELD-A passam com o encaixe aplicado.

## Testes

```sh
node --test "prototypes/ranger-field/effects/tests/*.test.js"   # 102 testes
node prototypes/ranger-field/effects/tests/regressao-a.mjs      # os 53 da FIELD-A com o encaixe
```

Node 22.24, sem instalar nada: **102 testes, todos passaram**. As FIELD-A, B e E são lidas do git pelo SHA; num clone raso, são buscadas no `origin`.

| Arquivo | O que prova |
|---|---|
| `cobertura.test.js` | Liga e desliga em todas as combinações, 400 trocas na beirada, larguras de 1 a 220 px sem buraco, altura, água |
| `passos.test.js` | 8 direções, 10 a 240 quadros por segundo nos mesmos lugares, parede, pulo, teletransporte, fase de fora, ordem de chegada |
| `ordem.test.js` | Faixas, dois grupos de andares, empates e exceção, com a fila embaralhada |
| `exatos.test.js` | Posição, recorte, duração e limites com o número exato |
| `identidade.test.js` | A R1: nomes únicos em cinco voltas de saída, mapa, conta e reset; quadro velho, copiado, de outra conta ou de outra pose recusado com a tela anterior intacta; configuração alterada depois; voo sobre a água |
| `entradas.test.js` | Dados ruins recusados com motivo, e nenhum quadro pela metade |
| `pixels.test.js` | Pixel por pixel com a FIELD-A de verdade (abaixo) |
| `mundo.test.js` | Passeio de 1030 quadros pelo mundo da FIELD-E com a FIELD-B de verdade: a física sai igual com e sem efeitos |
| `grama.test.js` | A grama alta da R2 (abaixo) |
| `carga.test.js` | 100, 500, 501 e 1200 atores, sem sumir ninguém |

**Pixels conferidos:**
- em 110 pontos da grama e nas 8 direções, a bota some, a cabeça e o tronco ficam inteiros e a perna fica ao menos 93% coberta, com a moita sintética;
- ao sair ou pular, e em 60 cenas sem grama, a tela é idêntica à da FIELD-A sozinha;
- copa, tronco e platô escondem a moita de quem está atrás;
- zoom de 1 a 5 com câmera quebrada: cada pixel vira um bloco inteiro.

**Chromium de verdade** (`tests/navegador.mjs`, à mão, sem janela): 17 cenas, 811.300 pixels. Com o desenho pelo SwiftShader, nenhum diferente do canvas dos testes. No modo padrão, 30.771 pixels ficam a 1 tom de distância por canal, e nenhum passa disso: a multiplicação da sombra arredonda de outro jeito. O Dot viu o mesmo num canvas nativo. Ou seja, as formas são iguais, mas a cor exata na sombra depende do navegador.

**Grama alta, com a câmera parada:**
- em 352 quadros nas 8 direções, cada pixel é o do mapa no lugar dele, o do ator no lugar dele ou o do tufo no ponto medido. Nenhum outro. A moita da R1 tem 5.632 pixels estranhos em 32 quadros;
- em 220 pontos do campo, nada do corpo sobra abaixo do corte, e acima das folhas nada some;
- entrada e saída mudam no pixel exato, parado só o tufo mexe, e no pulo e no voo a tela é a da FIELD-A sozinha;
- **Pokémon:** fora do repositório, 1.715 folhas de andar do PMD Sprite Collab (979 pastas de espécie), cada uma em 8 direções paradas: 0 pixel estranho, 0 sobra de corpo a até 16 px do pé, 0 folha alterada;
- **Chromium 158, `tests/navegador.mjs --grama`:** 17 cenas, 811.300 pixels, 21.523 a 1 tom de distância e nenhum além disso.

**Custo, só nesta máquina** (ms, mediana / p95). Não é fps e não prevê celular:

| | 100 atores | 500 atores |
|---|---|---|
| Conta dos efeitos | 0,30 / 0,82 | 1,10 / 2,61 |
| Fila da FIELD-A sozinha | 0,32 / 2,58 | 1,24 / 3,80 |
| Fila com o encaixe | 0,71 / 5,28 | 2,44 / 6,91 |
| Quadro inteiro no Chromium com SwiftShader, FIELD-A sozinha | 28,8 / 34,1 | 58,0 / 64,6 |
| O mesmo quadro com os efeitos | 36,3 / 40,4 | 86,5 / 97,8 |

Grama alta contra a moita, quadro inteiro no Chromium sem janela e sem placa de vídeo, 960 x 640 em 2x (a tabela de cima foi medida antes, com o SwiftShader):

| | FIELD-A sozinha | R1, moita | R2, grama alta |
|---|---|---|---|
| 100 atores espalhados | 2,7 / 6,2 | 3,5 / 7,8 | 3,4 / 7,2 |
| 500 atores espalhados | 6,1 / 9,9 | 10,0 / 16,1 | 9,2 / 15,3 |
| 500 atores, todos na grama | 5,4 / 8,7 | 18,3 / 19,6 | 7,3 / 11,7 |

O que pesa com 500 é desenhar as peças a mais (moitas e centenas de poeiras), não a conta.

**O quanto os testes percebem:** na R1, troquei sinais, condições e arredondamentos dos três arquivos que mais mudaram, um de cada vez, em 216 lugares. Os testes sem canvas mais o `identidade.test.js` pegaram 179. Dos 37 que passaram, rodei a suíte inteira nos 12 que trocam conta ou condição do encaixe e da pose, e ela pegou 11; o outro só vale quando os dois atlas são a mesma imagem, o que nenhum teste usa. Os demais eu só li: mudam texto de erro ou são empates e limites sem efeito no desenho.

**Não testado:** celular, navegador com janela e placa de vídeo, toque, mapa real do PokéRanch, e a grama alta com o Pokémon andando (só parado, nas 8 direções; andando, só o treinador e o Pikachu).

## Limites

- **Não há arte aqui.** As peças dos testes são cores chapadas feitas por conta, e não servem de prévia. Os tufos nativos e os GIFs ficam no estudo privado.
- **Canteiro arredondado em célula quadrada:** o material vale por célula de 16 px. Marque como `tallGrass` só as células cheias de folhas; no Almia sobram uns 16 px de folha para cada lado da área que cobre.
- **Zona de sombra por célula de 16 px**, como na FIELD-E. O ator escurece de uma vez quando o pé troca de célula.
- **Tom da sombra:** 207/255, da proporção 26/32, que na F05 é hipótese.
- **Sprites de pixel opaco ou vazio**, como a FIELD-A já exige. Com borda meio transparente, a cor escurecida da borda sai diferente.
- **Material do passo:** vale o do fim do quadro. Com quadro muito longo, um passo na divisa pode sair com o efeito do vizinho.
- **Dois grupos de planos:** a ordem está provada na fila; nenhum mapa com dois grupos foi desenhado.
- **Escala do rancho:** as peças saem em px nativos. O rancho aumenta cada Pokémon por um fator quebrado, e a FIELD-A não faz isso; juntar os dois ainda não foi resolvido.
- **Folha pintada e voo:** onde o mapa usa as faixas da FIELD-A (`strips`), elas ainda passam na frente de quem voa baixo, porque são do mapa e não do ator. Com a moita no pé isso não acontece. Na mesma célula os dois continuam proibidos.
- **Trocar o mapa ou a imagem no lugar** não é percebido, como na FIELD-A: mapa novo pede encaixe novo.
- **Som de passo** não existe aqui.

## Decidido na revisão do Dot

1. **Encaixe:** só em pin ou branch isolada da integração; a FIELD-A-R1 original não muda.
2. **Pulo:** `grounded` e `jump` vêm do estado do ator que o host entrega. Com a FIELD-B, que não pula, no chão é `grounded`.
3. **Medidas por espécie:** a FIELD-H dá a âncora e a locomoção. Tamanho do passo e altura visual são dados de arte, à parte, e nunca saem de Nature ou velocidade.
4. **Medidas das peças:** ficam no catálogo de efeitos. A FIELD-E guarda só o nome do material e do efeito.

Ligar com a FIELD-G e a H, a arte de verdade e o Android são etapas seguintes.

## Arquivos

- `src/field-effects.js`: o estado por ator e o quadro. `grass.js`, `cover.js`, `steps.js`, `order.js`: as contas, todas puras.
- `src/bridge.js`, `tint.js`: o lado da FIELD-A. `src/from-world.js`: o lado da FIELD-B e da E. `src/check.js`: a conferência das entradas.
- `hook/field-a.patch`: o encaixe proposto.

Tudo foi escrito nesta tarefa. Não há imagem, áudio, ROM nem arte de jogo ou do rancho nesta pasta.
