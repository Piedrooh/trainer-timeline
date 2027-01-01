# Ponte entre movimento e geometria (FIELD-G)

Protótipo isolado do sprint paralelo 06. Liga o círculo no pé da FIELD-D-R1 ao movimento da FIELD-B-R2. A base retangular antiga continua sendo o padrão; o círculo só existe para quem pede, com o raio que pedir. É JavaScript puro em módulos ES: sem tela, sem rede no uso normal, sem salvamento, sem dependências e sem ligação com o rancho.

**Nenhum raio foi escolhido para ninguém.** Os raios daqui, de 3 a 64, são só de teste.

- **Branch:** `duet/ranger-field-geometry-bridge`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** R2, commit `95145916db144ff4fcdd8bceb30f173739a15a0e` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção FIELD-G de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Usadas só para leitura:** FIELD-B-R2 `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` e FIELD-D-R1 `bd495a21366ce64e801298065b560247c5d8a986`. Nenhum arquivo delas está aqui, e as branches não foram tocadas

## R1: o que mudou depois da revisão do Dot

A R0 (`b9ccbdd`) tinha dois defeitos. Os dois foram reproduzidos antes de qualquer mudança.

- **Recuperação presa:** o plano conferia um trecho na diagonal e depois reto, e o passo ia pela reta direta. Agora há uma lista só de trechos, e o passo anda exatamente por ela. Toda parada do plano precisa do raio mais a folga da FIELD-D (1/4096 px).
- **Travas abertas demais durante a volta:** `locks` somava todos os portões do mapa. Agora vale só a célula que está em `returnPath` **e** é coberta por `returnPermit`, a mesma regra de `move`. Durante a volta tudo fica travado, e a única porta citada é a `returnDoorId` que a FIELD-B garantiu.
- **Travas da recuperação:** por decisão do Dot, ficam até o ponto seguro confirmado. Na R0 elas saíam assim que o raio cabia.
- **Achado meu, na mesma procura:** quem passava a exatos um raio de uma quina podia parar no meio de um toque. O percurso agora exige a folga inteira.

Em 120 mil mapas apertados sorteados, 9657 recuperações aceitas terminaram e 21478 toques completos chegaram. Nenhum ficou preso. Uma amostra de 6 mil mapas está nos testes.

## R2: o maior raio

O Dot aceitou as duas correções da R1 e achou um limite: no raio 64, o máximo da FIELD-D, todo toque e toda recuperação eram recusados. A folga era conferida com um corpo um pouco maior, que passava desse máximo. Agora a conta é pela distância até a parede, com o corpo de verdade. Nos raios comuns nada mudou: as tabelas abaixo saem iguais e o sorteio de 120 mil mapas dá os mesmos números.

## O que falta na FIELD-B

A FIELD-B não tem onde encaixar outra colisão. A proposta mínima está em [`proposta/field-b-collider.patch`](proposta/field-b-collider.patch): 7 linhas novas e 1 trocada, em dois arquivos.

- **`collision.js`:** se o corpo trouxer um `collider`, `readFootprint`, `moveBody`, `overlapsSolid`, `hullFree` e `stepToward` repassam a pergunta a ele.
- **`index.js`:** passa a exportar `moveBody` e `overlapsSolid`.

Só isso basta porque portas, toque, companheiro, retorno seguro e conferência de mundo já perguntam tudo a essas funções. **Ela não foi aplicada em lugar nenhum:** os testes a aplicam numa cópia temporária. Com ela, os 127 testes da FIELD-B passam, e 40 sessões sorteadas saem idênticas à versão original, quadro a quadro.

Sem a proposta, `move`, `locks`, `validate` e `recovery` já funcionam. O que não funciona é andar com o círculo dentro do `createField`: ele recusa com `bad-footprint`, em vez de andar com um quadrado.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranger-field/geometry-bridge/tests/*.test.js"
node prototypes/ranger-field/geometry-bridge/tools/comparar.mjs
node prototypes/ranger-field/geometry-bridge/tools/medir.mjs
```

Os três leem a FIELD-B e a FIELD-D do git, pelo SHA. Num clone que não as tenha, buscam os dois commits no `origin`.

Resultado com Node 22.24: 77 testes, 77 passaram.

| Arquivo | O que prova |
|---|---|
| `legacy.test.js` | O padrão é a FIELD-B-R2: os 127 testes dela, 40 sessões idênticas, recusa sem o encaixe |
| `world.test.js` | 12 mil pontos conferidos por outra conta; peça autorada errada não monta; as quatro perguntas uma a uma |
| `passages.test.js` | Corredores de 4 a 22 px em seis perfis, vão de 14 px, quinas, diagonais, bordas, encosta de 45°, obstáculo móvel |
| `journey.test.js` | Portas, portões, escadas, água, atalho, perda de habilidade, toque e companheiro |
| `recovery.test.js` | Saída andando, travas até o fim, recusas, 700 pontos sorteados em cada um dos três mapas, e as regressões da R1 e da R2 |
| `walk.test.js` | 96 passeios de 1500 quadros e 36 com a habilidade indo e vindo, com cada quadro conferido |
| `input.test.js` | Entrada ruim não lança nem anda; nada do que entra é alterado; `move` dá o mesmo passo que o campo |

O fiscal (`tests/helpers.js`) lê a fixture e mede distâncias por conta própria. Também quebrei o código de propósito: 53 pontos nos três arquivos que a R1 mudou, antes da R2, mais os de `world.js`, que é o mesmo da R0. Onde nenhum teste reclamou, acrescentei teste ou tirei o que sobrava; restou um que só afeta velocidade.

**Não testado:** navegador, celular, a junção com FIELD-A, C ou E, mapa real e o movimento dos jogos.

## Usar

```js
import * as motion from '<FIELD-B com a proposta>/index.js';
import * as geometry from '<FIELD-D>/index.js';
import {createBridge} from './prototypes/ranger-field/geometry-bridge/index.js';

const bridge = createBridge({motion, geometry, maps: [campoProva, casaProva], refine: {}});
const profile = {kind: 'circle', radius: 5};           // ou {kind: 'footprint'}, o padrão

if (bridge.validate(profile).length === 0) {
  const field = motion.createField({maps, start, player: {footprint: bridge.footprint(profile)}});
}
```

| Chamada | O que faz |
|---|---|
| `footprint(profile)` | O que entra em `player.footprint` ou `companion.footprint`. Sem perfil, a base antiga |
| `validate(profile)` | Problemas deste corpo nos mapas: `arrival-does-not-fit`, `door-out-of-reach`, `safe-point-does-not-fit`, `stair-too-narrow` |
| `move({mapId, profile, from, intent, distance, state})` | Um passo avulso, sem campo. Devolve posição, nível, altura, escada, material e `status` |
| `locks({mapId, profile, at, state})` | `fits`, `doors`, `interaction`, `progress`, `returnDoorId` e `reason`. Dúvida é `false` |
| `companionFits(hero, pal)` | O corpo do companheiro cabe dentro do do treinador? |
| `recovery({mapId, profile, at, state})` | Recuperação de posição em que o círculo não cabe |

`state` é o que `field.status()` já devolve (`abilities`, `returnPath`, `returnPermit`, `returnDoorId`), mais `blockers`. É só lido. Erro de montagem lança `BridgeError` com `code`; entrada ruim durante o jogo volta com `ok: false` e `reason`.

## Regras

- **Uma fonte só:** o mundo do círculo sai das caixas que a própria FIELD-B montou, com bordas de penhasco e laterais de escada. Nível, altura, material e acesso vêm dela; nada é calculado de novo.
- **Habilidades:** cada uma vira uma família de parede. O corredor de retorno seguro libera só as células que a FIELD-B anunciou e que a permissão de volta cobre.
- **Velocidade:** é da FIELD-B, ou do host em `move`. A ponte não conhece nenhuma.
- **Toque e companheiro:** usam o mesmo círculo para planejar e para andar, na diagonal e depois reto, como na FIELD-B.

### Peças autoradas

`refine` troca um sólido que já existe no mapa por uma forma menor dentro dele:

```js
refine: {'encosta-prova': [
  {cell: [3, 8], shape: 'corner-sw'},                                  // peça da FIELD-D numa célula #
  {objectId: 'toco', pieces: [{points: [...]}, {segment: [a, b]}]}     // polígonos convexos ou paredes finas
]}
```

Uma peça só tira parede, nunca acrescenta. Assim a base antiga nunca atravessa algo que só o círculo enxerga. A ponte recusa peça que sai do sólido, que abre para outro nível ou escada, ou que abre célula de água funda. Cerca na diagonal: ponha no mapa um objeto sólido do tamanho dela e refine.

### Recuperação

Serve para um save feito com a base antiga, encostado numa parede onde o raio novo não cabe. Ela roda **antes** do campo existir.

1. O plano procura a saída reta mais curta, de até 48 px, para um chão ligado a pé a um ponto seguro: um `safePoint` declarado ou a chegada de uma porta sem requisito.
2. `step(distância, obstáculos)` anda exatamente pelos trechos conferidos. Não aceita direção de quem joga, não salta e nunca entra mais na parede.
3. Alguém na frente faz esperar, com `blocked: true`. Parede que não estava no plano vira recusa, `path-blocked`, sem espera sem fim.
4. `released` só vira `true` em `done`, com o pé no ponto seguro. Até lá, as `locks` **da própria sessão** negam porta, interação e progresso. Use essas, e não `bridge.locks()`, enquanto a recuperação durar.
5. Sem caminho, recusa com motivo e não anda. O host continua com a base antiga.

**O host não deve gravar a posição antes de `done`.** Se a recuperação for recusada no meio, volte ao save que já existia.

Motivos: `path-blocked`, `inside-wall`, `no-short-exit`, `no-safe-point`, `gated-ground` (água ou atalho fechado), `returning` (o retorno seguro da FIELD-B já cuida) e os de entrada ruim.

## Onde os dois perfis diferem

**Distância do pé até a parede:** a base antiga para a 5 px dos lados, 2 px da parede de baixo e 4 px da de cima. O círculo para à distância do raio em todos.

**Corredor mais estreito que passa:** 10 px em pé e 6 px deitado na base antiga; 7, 11, 15 e 21 px nos raios 3, 5, 7 e 10.

**Vão de 14 px da casa:** a base antiga, r3 e r5 passam. O raio 7 não passa andando nem por toque, porque o vão é justo o dobro dele. Há um caso-limite: quem já está no pixel exato do meio (x = 137) cabe, e atravessa.

**Chão alcançável sem habilidade**, em pontos de 1 px, e centros de célula que o toque alcança:

| Mapa | Base antiga | r3 | r5 | r7 | r10 |
|---|---|---|---|---|---|
| `campo-prova`, chão | 77164 | 103% | 96% | 90% | 80% |
| `campo-prova`, toque | 335 | 335 | 335 | 335 | o campo recusa |
| `casa-prova`, chão | 8140 | 106% | 92% | 79% | 62% |
| `casa-prova`, toque | 37 | 37 | 37 | 35 | o campo recusa |
| `encosta-prova`, chão | 40107 | 110% | 103% | 97% | 87% |
| `encosta-prova`, toque | 175 | 178 | 177 | 171 | 125 |

Os números de chão das duas fixtures da FIELD-B batem com os que a FIELD-D e o Dot mediram.

- **Portas:** de 3 a 7,5 px, as duas portas funcionam. De 8 px em diante o pé não alcança o gatilho; `validate` avisa e a FIELD-B recusa o mundo.
- **Escada de uma célula:** passa raio menor que 8.
- **Quinas:** com o pé um pouco para fora do bloco, a base antiga prende e o círculo contorna.
- **Encosta de 45° com peças:** o círculo desliza sem parar; a base antiga para no degrau da célula.
- **Percurso do toque:** em três trajetos do `campo-prova`, r3, r5 e r7 deram os mesmos passos e pixels da base antiga, a até 0,1 px da trilha dela.

**Para o editor de mapas (FIELD-E):** o validador de hoje confere com a base de 10 × 6. Um mapa aprovado por ele pode ter porta, vão ou alvo fora do alcance de um raio maior. Falta ele conferir por perfil e validar `refine`; `validate` só olha portas, escadas e pontos seguros, não cada alvo.

## Custo

Servidor na nuvem, Intel Xeon a 2,10 GHz, Node 22.24, um processo só, no `campo-prova`. **É referência desta máquina. Não diz quantos quadros por segundo um celular fará.**

Só a colisão de um passo, dentro do campo:

| Perfil | px por passo | 100: mediana / p95 | 500: mediana / p95 / pior | Por consulta |
|---|---|---|---|---|
| base antiga | 1,33 | 0,04 / 0,16 ms | 0,11 / 0,37 / 1,09 ms | 0,22 µs |
| r3 | 1,33 | 0,15 / 0,71 ms | 0,87 / 2,20 / 3,43 ms | 1,75 µs |
| r5 | 1,33 | 0,16 / 0,25 ms | 0,95 / 2,03 / 2,24 ms | 1,91 µs |
| r7 | 1,33 | 0,17 / 0,26 ms | 0,98 / 1,96 / 5,51 ms | 1,96 µs |
| base antiga | 16 | 0,20 / 0,31 ms | 1,13 / 1,56 / 2,03 ms | 2,26 µs |
| r7 | 16 | 1,33 / 1,70 ms | 7,20 / 9,25 / 10,87 ms | 14,39 µs |

`move()` avulso, a 1,33 px: 500 consultas em 0,66 ms na base antiga e 1,26 ms no raio 7.

No passo normal o círculo custa cerca de nove vezes a base antiga. A 16 px ele é varrido de 1 em 1 px, para conferir porta e terreno como a FIELD-B.

Uma vez só, num mapa de 128 × 128 células: abrir o campo leva 45 ms na base antiga e 135 ms no raio 7; um toque de ponta a ponta, 9 e 39 ms; o plano de recuperação, 34 ms.

**Esses números são da R0.** O passo comum não mudou na R1. O que roda uma vez só, sim: numa máquina mais lenta, R0 e R1 alternadas três vezes, o plano de recuperação foi de 51 a 88 ms para 81 a 128 ms, e o toque de ponta a ponta, de 56 a 79 ms para perto de 74 ms.

## Limites

- **Toque com raio de 8 px ou mais:** o caminho passa pelo centro das células, então um corredor de uma célula fica fechado, e um de duas também, embora o círculo coubesse pelo meio. Com o direcional ele passa onde cabe.
- **Interação perto de peça autorada:** `clearInteractionPath` é da FIELD-B e enxerga o sólido inteiro. Quem está na metade aberta de uma célula refinada não alcança ninguém. Erra para o lado seguro.
- **Encostado a menos de 1/4096 px da folga:** quem está colado e só sairia por uma quina a exatos um raio tem o toque recusado na hora. Um ponto seguro nessa distância também não serve de chegada. Com o direcional a pessoa sai.
- **`move` e `locks` durante a volta:** só conhecem as células de `returnPath`. A folga de uma célula em volta delas só existe dentro do campo.
- **Trocar de raio com o campo aberto:** não há como. Evoluir ou montar pede outro campo, e a trilha de portas recomeça.
- **Companheiro retangular com treinador circular:** só acompanha exato se a quina couber no círculo; a base antiga pede raio 6,5. Fora disso ele procura outro caminho, e `companionFits` avisa.
- **Obstáculo em cima de alguém:** a FIELD-B confere com o quadrado em volta do círculo. Perto da quina ela pode recusar um obstáculo que caberia.
- **Até 31 habilidades por mapa.**
- Os limites da FIELD-B e da FIELD-D continuam valendo: uma altura por ponto, sem ponte, e corpo contra corpo não é resolvido.

## Decidido pelo Dot na issue 4

1. **Encaixe na FIELD-B:** entra num pino ou branch isolado de integração. A FIELD-B-R2 original não muda.
2. **Recuperação:** porta, fato, coleta e missão ficam travados até o fim confirmado. Sem solução, recusa o movimento e preserva o save.
3. **FIELD-E:** o validador precisa conferir portas, gatilhos, corredor e rota segura nos perfis que o mapa exigir, além de `refine` e capacidade. Não é toda espécie em todo vão.
4. **Raio 7 não liga para todos.** O raio de cada personagem continua em aberto, com vocês e com a FIELD-H.
