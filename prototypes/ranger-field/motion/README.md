# Movimento de campo (FIELD-B, revisão R2)

Protótipo isolado do sprint paralelo 02. É JavaScript puro em módulos ES: sem tela, sem rede, sem salvamento, sem dependências e sem ligação com o rancho. Tudo aqui é original, com mapas sintéticos em células de 16 px. Nenhum dado, código ou arte dos jogos Ranger foi usado, e nenhum número daqui foi medido neles.

- **Branch:** `duet/ranger-field-motion`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `5ba6231bc973f799d9e386691922c83d5a27cec0` (o commit seguinte só põe este SHA no README)
- **Entregas anteriores:** `6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4` e a R1 em `b3774d39cce14c19a0ab1aae265b049e8ec2e32f`
- **Contrato:** `docs/coordination/SPRINT-FIELD-PARALELO-02.md` e `FIELD-B-C-INTEGRACAO-REVISAO.md`, na branch `coordination/pokeranch`

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranger-field/motion/tests/*.test.js"
```

Resultado com Node 22.24: 127 testes, 127 passaram. São os 103 da R1, sem nenhuma linha alterada, e 24 da R2: 14 da consulta de interação e 10 das três travas.

| Arquivo | O que prova |
|---|---|
| `movement.test.js` | 8 direções com a mesma velocidade, quadros de 30 a 144 por segundo no mesmo lugar, dt longo limitado, entrada estranha ignorada |
| `collision.test.js` | Contato no pixel exato, quinas, deslize na parede, emendas, até 4000 px/s sem atravessar nada |
| `elevation.test.js` | Escada com altura contínua, penhasco e lateral de escada fechados, grama alta atravessável, água rasa e funda, mapas impossíveis recusados |
| `abilities.test.js` | Água funda e atalho só com habilidade, e saída garantida ao perdê-la |
| `doors.test.js` | Ida e volta, sem vaivém, uma vez só com dt longo, mundo sem volta recusado |
| `path.test.js` | Toque, recálculo com obstáculo móvel, cancelamento, 200 labirintos conferidos por outra busca |
| `companion.test.js` | Trilha, desvio, espera, porta, água |
| `evacuation.test.js` | Retorno seguro: ilhotas, mapas sem portas, outra porta fechada, save restaurado, 40 lagos sorteados |
| `gates.test.js` | Habilidade e etapas separadas, portão fechado sem resposta do host, escadas repetidas, entradas inválidas |
| `interaction.test.js` | `clearInteractionPath`: paredes, diagonais, quinas, níveis, portas, retorno, e 4000 pares conferidos por outro cálculo |
| `hardening.test.js` | R2: obstáculo mexido de dentro do portão, promessa rejeitada, `safePoints` inválidos |
| `random-walk.test.js` | 60 passeios sorteados, com todas as regras conferidas a cada quadro |

O fiscal de colisão dos testes (`tests/helpers.js`) lê a fixture por conta própria, sem usar nada de `src/`. Também quebrei o código de propósito em mais de 50 pontos, somando as entregas. Onde nenhum teste reclamou, acrescentei um teste ou tirei o código que sobrava; restaram três atalhos internos que não mudam o resultado.

As contraprovas do Dot (`field-b-probes.mjs` em `b4e4692`) rodaram sem mudança: eram 10 certas e 4 falhas na primeira entrega, agora são 14 certas. As 6 extras dele sobre a R1 (`field-b-r1-extra.mjs`) também passam. O harness genérico dele continua em 5 certas, 4 falhas e 12 puladas; ele já registrou que essas 4 vêm do teto de 0,25 s por tick, e não da física.

**Não testado:** navegador, celular, toque real, a junção com FIELD-A e FIELD-C, e qualquer comparação com o movimento dos jogos Ranger.

## O que mudou na R1

1. **Retorno seguro:** antes, perder a habilidade liberava a água inteira, e num mapa sem portas não liberava nada. Agora abre só um corredor até o chão normal, também em ilhota sem porta. Ninguém é transportado.
2. **Permissão que não é habilidade:** o corredor é uma lista de células, não uma habilidade. Não abre porta, não deixa subir em outra ilha e acaba ao chegar. Quem nunca teve a habilidade não recebe nada em chão normal.
3. **Escadas:** IDs repetidos são recusados, e a lateral de uma escada não se liga a nada.
4. **Entradas:** tick inválido não toca em nada, destino recusado não derruba a rota, `direction` só aceita inteiro de 0 a 7, e dt ou coordenada enorme não estoura.
5. **Portões:** `requiresAbility` e `requiresSteps` são campos separados. Etapas são perguntadas ao host na hora.

**O que isso muda para quem já usava:** `door-refused` traz `reason` (`ability`, `steps` ou `returning`), `requiresAbility` e `requiresSteps` no lugar de `requires`. Na fixture, `requires` como texto continua valendo como `requiresAbility`; como lista, é recusado.

## Usar

```js
import {createField} from './prototypes/ranger-field/motion/index.js';

const field = createField({
  maps: [campoProva, casaProva],                       // todas as fixtures ligadas por portas
  start: {mapId: 'campo-prova', x: 184, y: 136, direction: 0},
  player: {id: 'trainer'},                             // speed (px/s) e footprint são opcionais
  companion: {id: 'companion'},                        // ou null
  abilities: [],                                       // só o que o host já confirmou
  canPassQuestGate: ({mapId, doorId, requiresSteps}) => true   // opcional; só `true` abre, e precisa ser síncrono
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
| `setBlocker(id, {x, y, w, h}, mapId?)` | Põe ou move um obstáculo (NPC, pedra). `null` tira. De dentro da resposta do portão, tudo responde `busy` |
| `clearInteractionPath({mapId, from, to, targetId})` | `true` se dá para interagir daqui até ali. `from` e `to` são pés: `{x, y, level}` |
| `regroupCompanion()` | Junta o companheiro ao treinador. Só a pedido do host |
| `snapshotView()` | Estado para desenhar, no formato do contrato |
| `status()` | Habilidades, `returnPermit`, `returnPath` (células do corredor), `returnDoorId` e caminho atual |

Eventos: `map-changed` (com `sequence`), `level-changed`, `material-changed`, `door-refused`, `return-permit`, `path-replanned`, `path-ended` (`arrived`, `partial`, `blocked`, `cancelled`, `replaced`, `map-changed`) e `companion-regrouped`.

Erro de montagem lança `FieldError` com `code`. Entrada ruim durante o jogo nunca lança.

## Regras

- **Posição:** `x, y` é o ponto do pé, em pixels do mapa e com fração. Arredondar é do renderizador.
- **Direção:** 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW. A lista está em `DIRECTIONS`.
- **Passo:** 1/60 s, e no máximo 15 passos por tick. O resto do tempo é descartado e informado em `droppedTime`.
- **Base dos pés:** 10 × 6 px em volta do ponto. Ela é varrida inteira a cada trecho de até 1 px, um eixo por vez, então não pula parede nem corta quina. No contato a posição é a da face, sem correção depois.
- **Altura:** cada célula tem um nível. Entre níveis diferentes há uma parede sem espessura, mesmo sem nada desenhado. Só a escada liga dois níveis, pelas pontas; as laterais são fechadas. `zOffset` sobe de forma contínua e `level` troca na metade da escada.
- **Materiais:** mudam a velocidade e são informados. Grama alta nunca bloqueia; quanto ela cobre é do FIELD-A. Camadas e objetos sem `solid` não têm efeito nenhum aqui.
- **Habilidades:** `access` no mapa diz o que cada material pede, e um objeto sólido com `requiresAbility` é um atalho. Água funda sem regra de acesso é recusada na leitura.
- **Chão normal:** é o chão de onde a sessão começou. Se ela começou numa ilha ou com `restored: true`, valem os `safePoints` dos mapas e, sem nenhum, o maior chão livre.
- **Retorno seguro:** se, ao perder uma habilidade já confirmada, não há caminho a pé e por portas abertas até o chão normal, abre um corredor até lá: o caminho mais curto e o de volta por onde veio, com uma célula de folga na água. Outras ilhas ficam fechadas. Quando o único caminho passa por uma delas, dá para atravessar, mas a porta dela não abre.
- **Save restaurado:** dentro da água ou numa ilha cercada só por água, a volta abre sozinha. Nos outros casos o núcleo não adivinha: passe `start.restored: true` se o save foi feito com `returnPermit` ativo ou se a habilidade sumiu depois, e `start.returnDoorId` com o valor que estava em `status()`.
- **Saída não herda a entrada:** quem entrou cumprindo o requisito volta sempre pela mesma porta, mesmo sem ele. Ao sair, a entrada pede tudo de novo. As outras portas do lugar não mudam.
- **Portão de missão:** sem callback, com erro, promessa ou qualquer resposta diferente de `true`, fica fechado. Promessa nunca abre, nem quando termina em `true`; se for rejeitada, a falha é consumida e não vira erro solto na página. Enquanto a pessoa empurra, a pergunta se repete a cada 0,5 s e nada fica guardado. De dentro da resposta não dá para mexer no campo.
- **Interação:** `clearInteractionPath` traça a linha entre os dois pés, com 2 px de folga de cada lado. A conta é exata e não muda nada no campo.
  - Barram: parede, objeto sólido, obstáculo móvel, atalho fechado, penhasco, lateral de escada e a soleira de uma porta fechada (o lado do `trigger` na direção `enter`).
  - Não barram: água funda, grama, copa e camada. Alvo na água ou do outro lado dela precisa de `requiresAbility`, que o host confere.
  - Os dois pés precisam estar no mesmo nível, e o nível informado precisa ser o do mapa naquele ponto.
  - O corpo do próprio alvo (obstáculo ou objeto com o mesmo `targetId`) não conta, desde que o pé do alvo esteja nele.
  - Enquanto `returnPermit` não estiver vazio, a resposta é sempre `false`, também para alvo sem requisito.
  - Distância não entra na conta: o alcance é do host. Pergunta inválida responde `false`, sem lançar.
- **Portas:** abrem ao empurrar na direção `enter` com o pé no `trigger`. Depois de chegar há 0,25 s de espera, e a porta de chegada só abre de novo se a direção for solta ou mudada. O resto do tick é descartado. Toda porta precisa de volta, e toda chegada precisa estar livre: senão o mundo é recusado.
- **Toque:** A* comum em 8 direções. Se o caminho fecha, recalcula de onde o pé está; sem rota, espera e depois termina como `blocked`.
- **Companheiro:** anda pela trilha real do treinador, com colisão. Não bloqueia o treinador. Se a trilha fecha, procura outro caminho; sem nenhum, espera (`waiting: true`). Ao trocar de mapa ele chega no mesmo ponto que o treinador e fica com `together: true` até andar.

## Formato da fixture

`fixtures/campo-prova.json` (384 × 256) tem grama curta e alta, árvore, casa com porta, penhasco com escada, água rasa e funda com ilha, e um atalho. `fixtures/casa-prova.json` é o outro lado da porta.

- `collision.rows`: `#` sólido, `.` livre
- `elevation`: `levelHeight`, `rows` com o nível de cada célula e `stairs` (`up`, `from`, `to` e retângulo em células)
- `materials`: `rows` e `legend`, com os sete materiais do contrato
- `access`: material → habilidade
- `objects`: `solid` em pixels, livre da grade, e `requiresAbility` opcional
- `doors`: `trigger`, `enter`, `arrival`, `to`, e opcionais `requiresAbility` (texto) e `requiresSteps` (lista)
- `safePoints`: opcional, pontos de chão normal. Vale declarar quando o maior chão do mapa não é o certo. São conferidos ao abrir, como se ninguém tivesse habilidade nem etapa; ponto ruim recusa o mapa com `bad-world` e diz qual é:
  - a base de quem joga precisa caber inteira ali: fora de parede, objeto sólido, borda, água funda e atalho fechado;
  - ilha cercada de água não serve;
  - trecho separado do chão principal só serve com uma porta livre nele. Num mapa sem nenhuma porta livre, a margem declarada vale, desde que só a água (ou outro material com habilidade) separe as duas; bolsão fechado por parede não

Os códigos são nossos. Nada foi deduzido dos bytes de colisão ou atributos dos jogos.

## Para a integração

1. **`returnPermit` não é habilidade.** Enquanto a lista não estiver vazia, `clearInteractionPath` recusa tudo. O adaptador só precisa repassar a consulta ao host.
2. **`clearInteractionPath`** usa o mesmo formato da FIELD-C-R1 e pode ser ligada direto: `world.clearInteractionPath = field.clearInteractionPath`. Alvo apoiado numa célula `#` é recusado: nesse caso, o móvel precisa ser um objeto sólido com o ID do alvo.
3. **`loadMap`** também não existe: todos os mapas entram no `createField`.
4. **`zOffset`** vai de 0 a 16 por nível. Se a arte já desenha o platô mais alto, o FIELD-A não deve somar de novo.

## Limites

- Uma altura por ponto: não há ponte com passagem por baixo, nem pulo de borda.
- Velocidade (80 px/s), fator de cada terreno, base dos pés e distância do companheiro são ajustes nossos, para o playtest.
- O A* anda pelo centro das células: passagem fora da grade e mais estreita que uma célula pode não ser achada pelo toque, embora dê para passar com o direcional.
- O corredor de volta também anda pelo centro das células. Um vão de água mais estreito que isso, fora da grade, pode não ser achado.
- Num save restaurado sem `restored: true`, uma margem comum conta como chão normal, mesmo que a pessoa tenha chegado nela nadando.
- O núcleo não sabe se uma habilidade é legítima; confia no que o host confirmou.
- Um NPC que o host largar num corredor pode fechar a passagem. Só as chegadas de porta são protegidas.
- Medida em Node, só como referência: cerca de 2 µs por passo com companheiro, cerca de 14 ms para um caminho que percorre um mapa de 128 × 128 células, e cerca de 40 ms, uma vez, ao perder a habilidade num lago desse tamanho. Não é medida de celular.
