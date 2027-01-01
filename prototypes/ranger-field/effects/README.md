# Efeitos de terreno e faixas de desenho (FIELD-F, revisão R1)

Protótipo isolado do sprint paralelo 06. Diz o que o terreno faz com o desenho de cada ator: grama presa ao pé, sombra sobre o ator, poeira ou respingo a cada passo e o que fica acima ou abaixo de quem. É JavaScript puro em módulos ES, sem dependências e sem ligação com o rancho.

Devolve só fila, peças e cor. Quem desenha é a FIELD-A, quem decide chão e colisão é a FIELD-B, e o host não pinta nada.

- **Branch:** `duet/ranger-field-effects`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `055c29e6c960080507b718f657afb831eada99f6` (o commit seguinte só põe este SHA no README)
- **Entrega anterior:** `079a2e01c6f7d68fb454c00c459500222e1d0f86`
- **Contrato:** seção FIELD-F de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Lidas pelo SHA, sem mudar:** FIELD-A-R1 `fea51fc`, FIELD-B-R2 `dcd9f3a`, FIELD-E-R3 `5b54071`

**Nada aqui foi comparado com os jogos Ranger.** As regras seguem a pesquisa F05, que é leitura de código e não foi vista na tela. Recorte da perna, tamanho da moita e tom da sombra são escolhas nossas, todas configuráveis.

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

O **perfil** tem as medidas do desenho: `footWidth`, `leg`, `body`, `coverMax`, `cycle` (px por ciclo), `footfalls` (quando cada pé toca, de 0 a 1), `spread` (distância entre os pés) e `accepts` (`cover`, `steps`, `shade`, `water`). Quem voa recusa o que não vale para ele. Não é o corpo da colisão. Os valores dos testes são inventados; os de cada Pokémon vêm depois, com a FIELD-H.

O **catálogo** tem as medidas das peças na imagem de efeitos, conferidas na montagem. O formato está em `src/check.js`, e o exemplo, em `tests/atlas-sintetico.js`.

Entrada inválida lança `FieldEffectsError` com `code`, antes de mudar qualquer estado. Teletransporte (mais de 64 px num quadro) recomeça o passo; troca de mapa ou de sessão recomeça tudo, sem rastro.

`session` é um texto qualquer que o host troca quando troca a conta ou o save. Quem não passa nada fica sem essa proteção e precisa chamar `reset()` na troca. Redesenhar o mesmo quadro (câmera, pausa) pode, enquanto ele for o último.

## O encaixe que falta na FIELD-A

A FIELD-A-R1 não tem por onde receber efeito de fora. A proposta está em [`hook/field-a.patch`](hook/field-a.patch): 12 linhas entram e 9 saem, em dois arquivos. **Não apliquei em lugar nenhum**; os testes aplicam numa cópia temporária. Pela decisão do Dot, ele entra só num pin ou numa branch isolada da integração, e a FIELD-A-R1 fica como está.

1. `render` e `buildDrawList` aceitam `extra`, opcional, com quatro funções: `dry(id)`, `actors(peças)`, `items(vista)` e `order(fila)`.
2. `dry` é perguntada antes de medir a água de cada ator. `actors` e `items` entram antes do corte do tampo. Assim o platô também esconde a moita de quem está atrás dele.
3. Cada peça pode trazer a própria imagem (`b.image || image`). É o que permite outro atlas e o sprite escurecido.

Sem `extra`, nada muda: os 53 testes da FIELD-A passam com o encaixe aplicado.

## Testes

```sh
node --test "prototypes/ranger-field/effects/tests/*.test.js"   # 84 testes
node prototypes/ranger-field/effects/tests/regressao-a.mjs      # os 53 da FIELD-A com o encaixe
```

Node 22.24, sem instalar nada: **84 testes, todos passaram**. As FIELD-A, B e E são lidas do git pelo SHA; num clone raso, são buscadas no `origin`.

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
| `carga.test.js` | 100, 500, 501 e 1200 atores, sem sumir ninguém |

**Pixels conferidos:**
- em 110 pontos da grama e nas 8 direções, a bota some, a cabeça e o tronco ficam inteiros e a perna fica ao menos 93% coberta, com a moita sintética;
- ao sair ou pular, e em 60 cenas sem grama, a tela é idêntica à da FIELD-A sozinha;
- copa, tronco e platô escondem a moita de quem está atrás;
- zoom de 1 a 5 com câmera quebrada: cada pixel vira um bloco inteiro.

**Chromium de verdade** (`tests/navegador.mjs`, à mão, sem janela): 17 cenas, 811.300 pixels. Com o desenho pelo SwiftShader, nenhum diferente do canvas dos testes. No modo padrão, 30.771 pixels ficam a 1 tom de distância por canal, e nenhum passa disso: a multiplicação da sombra arredonda de outro jeito. O Dot viu o mesmo num canvas nativo. Ou seja, as formas são iguais, mas a cor exata na sombra depende do navegador.

**Custo, só nesta máquina** (ms, mediana / p95). Não é fps e não prevê celular:

| | 100 atores | 500 atores |
|---|---|---|
| Conta dos efeitos | 0,30 / 0,82 | 1,10 / 2,61 |
| Fila da FIELD-A sozinha | 0,32 / 2,58 | 1,24 / 3,80 |
| Fila com o encaixe | 0,71 / 5,28 | 2,44 / 6,91 |
| Quadro inteiro no Chromium com SwiftShader, FIELD-A sozinha | 28,8 / 34,1 | 58,0 / 64,6 |
| O mesmo quadro com os efeitos | 36,3 / 40,4 | 86,5 / 97,8 |

O que pesa com 500 é desenhar as peças a mais (moitas e centenas de poeiras), não a conta.

**O quanto os testes percebem:** na R1, troquei sinais, condições e arredondamentos dos três arquivos que mais mudaram, um de cada vez, em 216 lugares. Os testes sem canvas mais o `identidade.test.js` pegaram 179. Dos 37 que passaram, rodei a suíte inteira nos 12 que trocam conta ou condição do encaixe e da pose, e ela pegou 11; o outro só vale quando os dois atlas são a mesma imagem, o que nenhum teste usa. Os demais eu só li: mudam texto de erro ou são empates e limites sem efeito no desenho.

**Não testado:** celular, navegador com janela e placa de vídeo, toque, mapa real e qualquer comparação com os jogos.

## Limites

- **Não há arte de moita.** As peças dos testes são cores chapadas feitas por conta, e não servem de prévia. As amostras autorizadas não têm grama alta. O tamanho certo só dá para ajustar com a arte escolhida.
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

- `src/field-effects.js`: o estado por ator e o quadro. `cover.js`, `steps.js`, `order.js`: as contas, todas puras.
- `src/bridge.js`, `tint.js`: o lado da FIELD-A. `src/from-world.js`: o lado da FIELD-B e da E. `src/check.js`: a conferência das entradas.
- `hook/field-a.patch`: o encaixe proposto.

Tudo foi escrito nesta tarefa. Não há imagem, áudio, ROM nem arte de jogo ou do rancho nesta pasta.
