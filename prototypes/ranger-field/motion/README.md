# Movimento de campo (FIELD-B)

Protótipo isolado do sprint paralelo 02. É JavaScript puro em módulos ES: sem tela, sem rede, sem salvamento, sem dependências e sem ligação com o rancho. Tudo aqui é original, com mapas sintéticos em células de 16 px. Nenhum dado, código ou arte dos jogos Ranger foi usado, e nenhum número daqui foi medido neles.

- **Branch:** `duet/ranger-field-motion`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `dca0ebfdc39574599adb669c1a14049f2b46fd5f` (o commit seguinte só põe este SHA no README)
- **Contrato:** `docs/coordination/SPRINT-FIELD-PARALELO-02.md`, na branch `coordination/pokeranch`

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranger-field/motion/tests/*.test.js"
```

Resultado com Node 22.24: 73 testes, 73 passaram.

| Arquivo | O que prova |
|---|---|
| `movement.test.js` | 8 direções com a mesma velocidade, quadros de 30 a 144 por segundo no mesmo lugar, dt longo limitado, entrada estranha ignorada |
| `collision.test.js` | Contato no pixel exato, quinas, deslize na parede, emendas, até 4000 px/s sem atravessar nada |
| `elevation.test.js` | Escada com altura contínua, penhasco e lateral de escada fechados, grama alta atravessável, água rasa e funda, mapas impossíveis recusados |
| `abilities.test.js` | Água funda e atalho só com habilidade, e saída garantida ao perdê-la |
| `doors.test.js` | Ida e volta, sem vaivém, uma vez só com dt longo, mundo sem volta recusado |
| `path.test.js` | Toque, recálculo com obstáculo móvel, cancelamento, 200 labirintos conferidos por outra busca |
| `companion.test.js` | Trilha, desvio, espera, porta, água |
| `random-walk.test.js` | 60 passeios sorteados, com todas as regras conferidas a cada quadro |

O fiscal de colisão dos testes (`tests/helpers.js`) lê a fixture por conta própria, sem usar nada de `src/`. Também quebrei o código de propósito em mais de 20 pontos (borda do penhasco, diagonal, portas, companheiro transportado etc.). Onde nenhum teste reclamou, acrescentei um teste ou tirei o código que sobrava. A exceção é uma saída antecipada do companheiro, que não muda o resultado.

**Não testado:** navegador, celular, toque real, a junção com FIELD-A e FIELD-C, e qualquer comparação com o movimento dos jogos Ranger.

## Usar

```js
import {createField} from './prototypes/ranger-field/motion/index.js';

const field = createField({
  maps: [campoProva, casaProva],                       // todas as fixtures ligadas por portas
  start: {mapId: 'campo-prova', x: 184, y: 136, direction: 0},
  player: {id: 'trainer'},                             // speed (px/s) e footprint são opcionais
  companion: {id: 'companion'},                        // ou null
  abilities: []                                        // só o que o host já confirmou
});

const {events} = field.tick(dtEmSegundos, {dx, dy});   // uma vez por quadro
renderer.draw(field.snapshotView());
```

| Chamada | O que faz |
|---|---|
| `tick(dt, {dx, dy})` | Avança. Devolve `{steps, droppedTime, ignored, events}` |
| `moveTo({x, y})` ou `moveTo({doorId})` | Toque: anda até lá. `complete: false` quer dizer que só chega perto |
| `cancelMove()` | Para o caminho do toque |
| `setAbilities(lista)` | Troca as habilidades confirmadas. Só o host chama |
| `setBlocker(id, {x, y, w, h}, mapId?)` | Põe ou move um obstáculo (NPC, pedra). `null` tira |
| `regroupCompanion()` | Junta o companheiro ao treinador. Só a pedido do host |
| `snapshotView()` | Estado para desenhar, no formato do contrato |
| `status()` | Habilidades, permissões de retorno e caminho atual, para teste e depuração |

Eventos: `map-changed` (com `sequence`), `level-changed`, `material-changed`, `door-refused`, `return-permit`, `path-replanned`, `path-ended` (`arrived`, `partial`, `blocked`, `cancelled`, `replaced`, `map-changed`) e `companion-regrouped`.

Erro de montagem lança `FieldError` com `code`. Entrada ruim durante o jogo nunca lança.

## Regras

- **Posição:** `x, y` é o ponto do pé, em pixels do mapa e com fração. Arredondar é do renderizador.
- **Direção:** 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW. A lista está em `DIRECTIONS`.
- **Passo:** 1/60 s, e no máximo 15 passos por tick. O resto do tempo é descartado e informado em `droppedTime`.
- **Base dos pés:** 10 × 6 px em volta do ponto. Ela é varrida inteira a cada trecho de até 1 px, um eixo por vez, então não pula parede nem corta quina. No contato a posição é a da face, sem correção depois.
- **Altura:** cada célula tem um nível. Entre níveis diferentes há uma parede sem espessura, mesmo sem nada desenhado. Só a escada liga dois níveis, pelas pontas; as laterais são fechadas. `zOffset` sobe de forma contínua e `level` troca na metade da escada.
- **Materiais:** mudam a velocidade e são informados. Grama alta nunca bloqueia; quanto ela cobre é do FIELD-A. Camadas e objetos sem `solid` não têm efeito nenhum aqui.
- **Habilidades:** `access` no mapa diz o que cada material pede, e um objeto sólido com `requires` é um atalho. Água funda sem regra de acesso é recusada na leitura.
- **Saída segura:** quem perde a habilidade dentro da água, numa ilha ou atrás de uma porta recebe uma permissão de retorno, que acaba assim que existe saída sem ela. Vale também para quem abre um save nesse lugar. Ninguém é transportado.
- **Portas:** abrem ao empurrar na direção `enter` com o pé no `trigger`. Depois de chegar há 0,25 s de espera, e a porta de chegada só abre de novo se a direção for solta ou mudada. O resto do tick é descartado. Toda porta precisa de volta, e toda chegada precisa estar livre: senão o mundo é recusado.
- **Toque:** A* comum em 8 direções. Se o caminho fecha, recalcula de onde o pé está; sem rota, espera e depois termina como `blocked`.
- **Companheiro:** anda pela trilha real do treinador, com colisão. Não bloqueia o treinador. Se a trilha fecha, procura outro caminho; sem nenhum, espera (`waiting: true`). Ao trocar de mapa ele chega no mesmo ponto que o treinador e fica com `together: true` até andar.

## Formato da fixture

`fixtures/campo-prova.json` (384 × 256) tem grama curta e alta, árvore, casa com porta, penhasco com escada, água rasa e funda com ilha, e um atalho. `fixtures/casa-prova.json` é o outro lado da porta.

- `collision.rows`: `#` sólido, `.` livre
- `elevation`: `levelHeight`, `rows` com o nível de cada célula e `stairs` (`up`, `from`, `to` e retângulo em células)
- `materials`: `rows` e `legend`, com os sete materiais do contrato
- `access`: material → habilidade
- `objects`: `solid` em pixels, livre da grade, e `requires` opcional
- `doors`: `trigger`, `enter`, `arrival`, `to` e `requires` opcional

Os códigos são nossos. Nada foi deduzido dos bytes de colisão ou atributos dos jogos.

## Pontos do contrato para o Dot decidir

1. **`height` aparece duas vezes** na fixture do contrato: como altura do mapa em pixels e como dados de elevação. Num objeto só cabe um. Usei `height` para o tamanho e `elevation` para o relevo.
2. **Água funda só com habilidade × saída sempre segura:** os dois se chocam quando a habilidade some no meio da água. A permissão de retorno resolve, mas enquanto ela vale dá para nadar livremente. O host deve validar coleta e missão por `abilities`, nunca por `returnPermit`.
3. **`zOffset`:** vai de 0 a 16 por nível. Se a arte do mapa já desenha o platô mais alto, o FIELD-A não deve somar de novo.
4. **`actors`:** traz só os outros. O treinador está em `actor`, para não ser desenhado duas vezes.
5. **`camera`:** é só o ponto de foco (o pé) com zoom 1. Limite e escala são do FIELD-A.
6. **Ordem das direções:** o contrato pede 0 a 7 sem dizer qual. Se o FIELD-A usar outra, basta uma tabela de troca.
7. **CON-18 cita `loadMap` e `queryLocalInteraction`:** o sprint não pede, então ficaram de fora. Todos os mapas entram no `createField`.

## Limites

- Uma altura por ponto: não há ponte com passagem por baixo, nem pulo de borda.
- Velocidade (80 px/s), fator de cada terreno, base dos pés e distância do companheiro são ajustes nossos, para o playtest.
- O A* anda pelo centro das células: passagem fora da grade e mais estreita que uma célula pode não ser achada pelo toque, embora dê para passar com o direcional.
- O núcleo não sabe se uma habilidade é legítima; confia no que o host confirmou.
- Um NPC que o host largar num corredor pode fechar a passagem. Só as chegadas de porta são protegidas.
- Medida em Node, só como referência: cerca de 2 µs por passo com companheiro, e cerca de 10 ms para um caminho que percorre um mapa de 128 × 128 células. Não é medida de celular.
