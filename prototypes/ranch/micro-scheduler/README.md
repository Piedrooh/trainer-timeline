# Fila justa e índice espacial do rancho (MICRO-A)

Protótipo isolado do sprint paralelo 05. Decide quem anda em cada quadro, quanto tempo cada um recebe e quem está por perto, para o trabalho de um habitat lotado se espalhar entre os quadros. É JavaScript puro em módulos ES, sem tela, sem rede, sem salvamento, sem dependências e sem ligação com o rancho publicado.

Não escolhe destino, não procura caminho, não conhece parede, não escreve posição no jogo e não mexe em Natures, rotinas ou viagens. Quem anda é outro módulo, com o tempo que sai daqui.

- **Branch:** `duet/ranch-micro-scheduler`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `3ce0953e33cdeb0581780acc663db162aa40211e` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção MICRO-A de `docs/coordination/SPRINT-RANCH-MICRO-05.md`, na branch `coordination/pokeranch`

## O resultado em três linhas

- **Pico por quadro:** cai. Com 900 no mesmo habitat, o p95 vai de 0,118 para 0,062 ms no Posto e de 0,132 para 0,065 ms no Lago.
- **CPU total:** só cai quando há espaço e parte do mapa fica fora da vista (24% a menos com 900 no campo aberto). Com o habitat lotado, sobe.
- **Todos têm a vez:** sem teto de quantidade, sem salto e sem mudar viagens, Natures, sorteios ou save.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranch/micro-scheduler/tests/*.test.js"
node --expose-gc prototypes/ranch/micro-scheduler/tools/medir.mjs
```

Resultado com Node 22.24: 111 testes, 111 passaram.

| Arquivo | O que prova |
|---|---|
| `queue.test.js` | 100, 500, 501, 900 e 1500 moradores: todos entram, todos têm a vez no intervalo da faixa, carga espalhada, limite de espera com orçamento quase zero, companheiro primeiro, ordem de chegada sem efeito, entra e sai |
| `time.test.js` | Mesmo tempo para cada um a 60, 30, 20 e 10 quadros por segundo; travada, pausa, tela escondida e relógio repetido não viram salto |
| `hold.test.js` | Esperas: somem da fila, não viram passo e são canceladas por destino, intenção, corpo ou modo novo |
| `grid.test.js` | Vizinhos conferidos contra uma conta sem índice, com todos mudando de célula; corpo grande, fora do mapa, lugar lotado, obstáculo que sai |
| `edges.test.js` | Casos pequenos achados quebrando o código de propósito |
| `state.test.js` | Trocar de habitat ou de conta recomeça igual a uma fila nova; faixas e contagens conferidas à mão |
| `stale.test.js` | Passo antigo recusado depois de mudar intenção, alvo, corpo, modo, posição, habitat ou conta; aviso atrasado de outra conta; entrada ruim |
| `macro.test.js` | O `tools/ranch-v3-engine.js` real, com as 25 Natures e os 13 habitats, rodando com e sem a fila: viagens, humor, rotina, número de sorteios e save idênticos |
| `habitat.test.js` | Chão, água e colisão reais do rancho com até 1200 andantes sintéticos: ninguém pisa onde não pode, ninguém salta |

Também quebrei o código de propósito. Na última rodada foram 200 trocas sorteadas, e os testes acusaram 186. Das 14 restantes, 5 viraram teste novo. As outras 9 só mudam custo, um contador, um desempate ou uma proteção repetida.

**Não testado:** navegador, celular, a junção com a MICRO-B, com o `tt.js` ou com uma conta de verdade.

## Usar

```js
import {createMicroScheduler} from './prototypes/ranch/micro-scheduler/index.js';

const fila = createMicroScheduler({now: () => performance.now()});
fila.enter({scope, sceneSerial, width: D.w, height: D.h});        // ao abrir o habitat

fila.upsert({scope, sceneSerial, actorId, intentVersion, bodyVersion, movementMode: 'walk',
  position: {x, y}, target: {x, y}, radius, speed, space});        // ao nascer e quando algo muda

// a cada quadro
fila.beginFrame({scope, sceneSerial, dt, clock, paused, view: {x, y, w, h}, companionId, budget: {ms: 2}});
for (let vez = fila.next(); vez; vez = fila.next()) {
  const passo = andar(vez);                                        // outro módulo, por exemplo a MICRO-B
  const r = fila.commit(vez, {x: passo.x, y: passo.y, status: passo.status});
  if (r !== 'stale' && r !== 'invalid') aplicar(vez.actorId, passo);
}
fila.endFrame();
```

| Chamada | O que faz |
|---|---|
| `enter({scope, sceneSerial, width, height})` | Abre um habitat. Apaga tudo do anterior |
| `upsert(ator)` | Inclui ou atualiza um. Responde `added`, `updated`, `same`, `stale` ou `invalid` |
| `sync({scope, sceneSerial, actors})` | O mesmo com a lista inteira, e tira quem não veio |
| `touch(quem, x, y)` | Avisa que outro módulo pôs o ator em outro ponto |
| `hold(quem, segundos)` | Deixa quieto: trombada, descanso, cochilo. Até 1 hora |
| `beginFrame(...)`, `next()`, `commit(vez, resultado)`, `endFrame()` | O quadro |
| `ahead(vez, ponto?)` | `moving` ou `blocked`, por quem (`blockedBy`) e a quantos pixels (`hit`) |
| `around(vez, ponto?)` | A lista de corpos em volta do trecho, do primeiro contato ao mais longe |
| `densityAt(x, y, raio)` | Quantos corpos tocam um círculo |
| `remove(quem)`, `leave({scope, sceneSerial})` | Tirar um, fechar o habitat |
| `statusOf(id)`, `stats()` | Só olhar |

`quem` é `{scope, sceneSerial, actorId}`, e a própria vez serve. Chamada atrasada de outra conta ou de outro habitat responde `stale` e não muda nada, mesmo que exista alguém com o mesmo nome.

Cada vez traz os mesmos campos combinados com a MICRO-B: `scope`, `sceneSerial`, `actorId`, `intentVersion`, `bodyVersion`, `movementMode`, `position`, `target` e `dt`. Traz também:

- **`steps` e `stepDt`:** o tempo já dividido em micropassos de no máximo 1/30 s.
- **`ticks`, `band`, `waited`:** o tempo em batidas de 1/60 s, a faixa e quantas batidas passaram da hora.
- **`roll`:** um número de 0 a 1 só daquela vez, para quem precisar de sorte local, como a duração de uma espera. Sai da semente e do nome do ator.

Erro de montagem lança `SchedulerError` com `code`. Entrada ruim durante o jogo nunca lança.

## Regras

- **Faixas:**

| Faixa | Quem | Vez a cada |
|---|---|---|
| `companion` | o companheiro, onde estiver | 33 ms, sempre o primeiro, mesmo sem orçamento |
| `visible` | à vista, com folga para o tamanho do desenho | 33 ms até 96 à vista, 50 ms até 200, 67 ms acima. São os limiares do laço de hoje |
| `near` | até duas células além da vista | 100 ms |
| `far` | o resto do habitat | 267 ms |
| `rest` | parado, sem destino ou que já chegou | 267 ms, ou quando a espera pedida acabar |

- **Espalhar:** cada ator tem um balde, tirado do nome dele, dentro do intervalo da faixa. Depois de um atraso ele volta ao mesmo balde.
- **Justiça:** quem vence entra numa fila por prazo. O prazo não muda enquanto ele espera, e quem acabou de ser atendido volta com prazo maior. Logo, cada outro ator passa na frente no máximo uma vez depois do prazo dele. Com `n` atores e `m` atendidos por quadro, a espera máxima é um intervalo e meio, mais a tolerância da faixa (até 267 ms), mais `n/m` quadros. `m` nunca é menor que 4 (`minPerFrame`).
- **Sem teto:** nenhum Pokémon é recusado por quantidade ou lotação. `densityAt` só informa.
- **Tempo:** quem espera acumula tempo e recebe tudo na vez dele, em micropassos.
  - Um quadro conta no máximo 0,1 s, como hoje.
  - Uma vez entrega no máximo 0,1 s a quem está à vista e 0,4 s aos outros. O que passar é descartado: sob sobrecarga, andam mais devagar em vez de saltar.
  - Pausa, tela escondida, relógio repetido e espera não geram passo.
- **Orçamento:** `ops` conta vezes, micropassos e vizinhos lidos, e dá sempre o mesmo resultado. `ms` usa o relógio injetado em `now` e varia com a máquina. Sem orçamento, todos os que venceram são atendidos. O limite é conferido entre uma vez e outra: se uma única vez for cara, como planejar uma rota longa, ela passa dele.
- **Cancelar:** mudar `intentVersion`, `bodyVersion`, `movementMode`, alvo, posição, habitat ou conta invalida a vez aberta. O `commit` antigo responde `stale` e nada muda. Versão menor que a atual é recusada.
- **Vizinhos:** a posição é a do momento da pergunta, já com quem andou antes no mesmo quadro. Cada corpo está em todas as células que toca, então um grande é achado mesmo com o centro longe.
- **Obstáculo móvel:** treinador, lancha, porta ou caixote entram com `movementMode: 'external'`. Ocupam lugar e nunca entram na fila. Avise com `touch`, ou passe `positionOf` na criação para serem relidos a cada quadro.
- **Modos:** `boat`, `jump`, `fade`, `scripted` e `external` ficam com o anfitrião. `rest` e `sleep` contam como parado. Qualquer outro nome anda.
- **Sorteio:** nada aqui usa `Math.random`, nem para desempatar.

## Medidas

Referência: o laço atual, com `indexaProximos`, `bloqueador`, `pode` e `reto` tirados do `tools/tt.js` na hora de rodar, sem cópia. Mesmo habitat, população, semente, passo e tempos de descanso dos dois lados. O tempo inclui tudo do movimento local: índice, varredura de vizinhos, decidir a vez, conferir o chão e andar. Não inclui desenho, procura de caminho nem rotina.

Máquina: servidor na nuvem, Intel Xeon, 4 núcleos, Node 22.24. Um processo por medida, 60 s simulados a 60 quadros por segundo, mediana de 5 sementes. **Não diz quantos quadros por segundo um celular fará.**

Hoje o trabalho cai todo em um quadro a cada 2, 3 ou 4, e os outros ficam em zero. Por isso o p50 de hoje é 0 e o pico aparece no p95.

**Posto, mapa inteiro à vista**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,33 | 0,000 ms | 0,019 ms | 0,031 ms | 76 KB | 3052 |
| 100 | fila | 0,50 | 0,007 ms | 0,016 ms | 0,040 ms | 364 KB | 2253 |
| 500 | hoje | 0,73 | 0,000 ms | 0,054 ms | 0,080 ms | 121 KB | 21837 |
| 500 | fila | 0,89 | 0,013 ms | 0,025 ms | 0,045 ms | 649 KB | 15570 |
| 501 | hoje | 0,73 | 0,000 ms | 0,054 ms | 0,078 ms | 118 KB | 21927 |
| 501 | fila | 0,90 | 0,014 ms | 0,027 ms | 0,047 ms | 660 KB | 15603 |
| 900 | hoje | 1,53 | 0,000 ms | 0,118 ms | 0,149 ms | 165 KB | 65440 |
| 900 | fila | 2,21 | 0,034 ms | 0,062 ms | 0,083 ms | 939 KB | 44043 |
| 1500 | hoje | 3,07 | 0,000 ms | 0,221 ms | 0,255 ms | 209 KB | 182317 |
| 1500 | fila | 4,82 | 0,077 ms | 0,118 ms | 0,147 ms | 1307 KB | 122204 |

**Lago, vista de celular**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,44 | 0,000 ms | 0,026 ms | 0,040 ms | 104 KB | 2742 |
| 100 | fila | 0,50 | 0,007 ms | 0,017 ms | 0,039 ms | 401 KB | 1166 |
| 500 | hoje | 0,84 | 0,000 ms | 0,065 ms | 0,096 ms | 136 KB | 15739 |
| 500 | fila | 1,15 | 0,017 ms | 0,035 ms | 0,062 ms | 680 KB | 10687 |
| 501 | hoje | 0,79 | 0,000 ms | 0,061 ms | 0,084 ms | 138 KB | 15760 |
| 501 | fila | 1,11 | 0,016 ms | 0,034 ms | 0,062 ms | 687 KB | 10698 |
| 900 | hoje | 1,68 | 0,000 ms | 0,132 ms | 0,170 ms | 173 KB | 43712 |
| 900 | fila | 2,32 | 0,035 ms | 0,065 ms | 0,093 ms | 977 KB | 30537 |
| 1500 | hoje | 3,04 | 0,000 ms | 0,234 ms | 0,307 ms | 211 KB | 118354 |
| 1500 | fila | 4,76 | 0,075 ms | 0,120 ms | 0,152 ms | 1338 KB | 82833 |

**Campo aberto sintético, vista de celular**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,83 | 0,000 ms | 0,049 ms | 0,075 ms | 135 KB | 1440 |
| 100 | fila | 0,58 | 0,008 ms | 0,019 ms | 0,045 ms | 440 KB | 484 |
| 500 | hoje | 2,60 | 0,000 ms | 0,196 ms | 0,262 ms | 299 KB | 9082 |
| 500 | fila | 2,09 | 0,030 ms | 0,067 ms | 0,101 ms | 843 KB | 2997 |
| 501 | hoje | 2,53 | 0,000 ms | 0,189 ms | 0,244 ms | 300 KB | 9100 |
| 501 | fila | 2,01 | 0,029 ms | 0,062 ms | 0,097 ms | 858 KB | 3002 |
| 900 | hoje | 4,69 | 0,000 ms | 0,330 ms | 0,426 ms | 384 KB | 21413 |
| 900 | fila | 3,56 | 0,052 ms | 0,097 ms | 0,130 ms | 1160 KB | 6398 |
| 1500 | hoje | 9,21 | 0,000 ms | 0,745 ms | 0,863 ms | 477 KB | 45853 |
| 1500 | fila | 5,55 | 0,087 ms | 0,133 ms | 0,198 ms | 1626 KB | 12979 |

Distância andada: no Posto e no Lago, com 500 ou mais, quase ninguém sai do lugar, nos dois lados, porque os corpos não cabem. São 0,01 a 0,4 px por segundo em média, e as diferenças entre os lados são desse tamanho. No campo aberto, a fila anda de 3% a 7% menos que hoje: quem chega a um ponto no meio de uma vez para nele, e o resto daquela vez se perde. As vezes são mais longas para quem está longe.

## Onde não compensa

- **CPU total em habitat lotado ou pequeno:** a fila gasta mais que hoje. Com 900, são 45% a mais no Posto e 38% a mais no Lago; com 1500, perto de 57%. O `bloqueador` para no primeiro corpo que encontra, e refazer a grade inteira é muito barato. A fila procura o primeiro contato de verdade e cuida dos prazos.
- **Memória:** de 165 KB para 939 KB com 900 no Posto.
- **Lista inteira todo quadro (`sync`):** 12,1 ms por segundo com 900 no Posto, contra 2,2 avisando só o que mudou e 1,5 de hoje. Não use assim.
- **Tamanho do ganho:** nesta máquina, esta parte do rancho custa hoje 1,5 ms por segundo com 900 moradores. O ganho no pico é real, mas pequeno em valor absoluto. Antes de integrar, vale medir com `?medir` num celular se o peso está aqui, no desenho ou na procura de caminho.

## Junção com o rancho

Nada disto foi feito; é o que sugiro olhar antes.

1. **Separar o `passo(W, dt)`:** hoje ele mistura animação, relógios, decisão e movimento. A animação de quem está à vista precisa continuar em todo quadro. Só o trecho que anda (`st === 'anda'` e `'vai'`) cabe aqui.
2. **Cuidado com o `Math.random` compartilhado:** `passo` também chama `V3.trip` e sorteia destino. Se ele inteiro passar para esta fila, a ordem dos sorteios muda. As chances de cada Nature continuam as mesmas, mas os traces deixam de bater um a um. As decisões devem ficar no laço de hoje, e só o movimento vir para cá.
3. **Avisar só o que mudou:** `upsert` no nascimento, no destino novo e na evolução. Mandar a lista inteira todo quadro com `sync` funciona e custa caro (ver "Onde não compensa").
4. **Quem fica de fora:** treinador, lancha, pulo, sumiço na copa e cama entram como `external`. O companheiro pode entrar por `companionId`, mas `passoSegue` tem regras próprias.
5. **Parede continua com o `tt.js` ou a MICRO-B:** `ahead` só conhece corpos. Depois dele, `reto` ainda precisa aprovar o trecho.
6. **Filtros do `bloqueador`:** ele ignora quem voa, quem está na toca e quem está na boca da trilha. Aqui, tire esses do índice ou filtre a resposta de `around`.

## Pontos do contrato que interpretei

- **`stale/blocked/moving`:** `stale` sai em `commit`, `ahead` e `upsert`. `moving` e `blocked` saem de `ahead`, que só é calculado quando o módulo de passo pergunta. Calcular para todo mundo em toda vez deixava a fila várias vezes mais cara. Há ainda `arrived`, que o módulo de passo informa.
- **"Reservas expansíveis":** entendi como nunca recusar lugar na fila ou no índice. Vagas de parada em volta de um ponto ficaram com a MICRO-B.
- **Alvo que muda com a mesma intenção:** cancela a vez aberta, mas não zera o tempo acumulado. Assim, quem segue um alvo móvel não fica parado.

## Limites

- Os vizinhos são círculos no pé, como no `bloqueador` de hoje.
- Dois atores que andam no mesmo quadro têm ordem. Com outra taxa de quadros, a ordem muda, e um encontro entre eles pode terminar diferente. O tempo recebido por cada um é o mesmo.
- Ao entrar na vista de repente, um distante perde até cerca de 0,25 s de tempo acumulado, para não aparecer saltando.
- `enter` recusa um número de habitat mais velho na mesma conta, mas não sabe qual de duas contas é a atual. Quem abre precisa chamar na ordem certa.
- O módulo não confere se o passo entregue é possível. Quem calcula é responsável por parede e distância.
- A mesma entrada dá o mesmo resultado no mesmo motor de JavaScript. Não comparei navegadores.
