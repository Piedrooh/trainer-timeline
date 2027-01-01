# Fila justa e índice espacial do rancho (MICRO-A, R2)

Protótipo isolado do sprint paralelo 05. Decide quem anda em cada quadro, quanto tempo cada um recebe e quem está por perto, para o trabalho de um habitat lotado se espalhar entre os quadros. É JavaScript puro em módulos ES, sem tela, sem rede, sem salvamento, sem dependências e sem ligação com o rancho publicado.

Não escolhe destino, não procura caminho, não conhece parede, não escreve posição no jogo e não mexe em Natures, rotinas ou viagens. Quem anda é outro módulo, com o tempo que sai daqui.

- **Branch:** `duet/ranch-micro-scheduler`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `e283c07e3c24489bec1f4ccb040b4c9658d8aacb` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção MICRO-A de `docs/coordination/SPRINT-RANCH-MICRO-05.md`, na branch `coordination/pokeranch`

## O resultado em três linhas

- **Pico por quadro:** cai. Com 900 no mesmo habitat, o p95 vai de 0,139 para 0,083 ms no Posto e de 0,144 para 0,081 ms no Lago.
- **CPU total:** só cai quando há espaço e parte do mapa fica fora da vista (22% a menos com 900 no campo aberto). Com o habitat lotado, sobe quase 70%.
- **Todos têm a vez:** sem teto de quantidade, sem salto e sem mudar viagens, Natures, sorteios ou save.

**Não é o padrão de nada.** Só deve ser ligada depois de medir num celular de verdade e de uma prova integrada, com desenho, caminho e rotina juntos.

## O que mudou na R2

Na [segunda revisão](https://github.com/Piedrooh/trainer-timeline/issues/4#issuecomment-8290284735), o Dot achou mais uma falha. Um ator saía e voltava com o mesmo nome e as mesmas versões, e uma vez antiga ainda valia em `touch`, `hold` e `remove` contra quem voltou.

- **`actorSerial`:** cada entrada no habitat recebe um número novo. Ele vem em toda vez e em `statusOf`, e não muda enquanto o ator estiver presente.
- **Mensagem:** precisa trazer o `actorSerial` certo. Com versão ou alvo, mas sem ele, responde `stale`.
- **`upsert` e `sync`:** aceitam o campo, mas não o exigem. Se vier de alguém que já saiu, respondem `stale` e não trazem o ator de volta.
- **Ordem direta:** continua igual, só com conta, habitat e nome.

## O que mudou na R1

A revisão do Dot na [issue 4](https://github.com/Piedrooh/trainer-timeline/issues/4#issuecomment-8289126417) achou falhas de verdade. Escrevi 11 contraprovas, e 9 falhavam no código anterior (`497b05b`). Estão em `tests/review.test.js`.

- **Nada muda antes de conferir:** `beginFrame` recusado deixa o quadro, a vez, o companheiro e a vista como estavam. `sync` confere a lista inteira antes de tocar em alguém. Um item de outra conta, velho, repetido, vazio ou estragado recusa tudo.
- **Relógio:** só vale tempo quando passa do maior já visto. Em 100, 90, 100, o último não conta de novo. Quadro em pausa também conta como visto.
- **A vez é imutável:** ela, a posição e o alvo são congelados, e `ahead` usa o tempo guardado aqui dentro. Mudar velocidade ou distância pessoal cancela a vez aberta.
- **Mensagem velha:** `touch`, `hold` e `remove` com a versão de um plano antigo respondem `stale`. Ver "Quem pode mandar o quê".
- **`enter`:** o número do habitat precisa ser maior que todos os já vistos, também entre contas e depois de `leave`.
- **Modos:** só `walk` e `lava` andam pela fila, os mesmos da MICRO-B. Antes, qualquer nome desconhecido andava.
- **`around`:** devolve `id`, `x`, `y`, `r` e `moving`, os nomes que a MICRO-B espera em `blockers`.

**Testes antigos que mudaram:** os de quadro recusado, relógio, lista com item ruim, reabertura com o mesmo número e modo `swim` fixavam o comportamento que a revisão pediu para trocar.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranch/micro-scheduler/tests/*.test.js"
node --expose-gc prototypes/ranch/micro-scheduler/tools/medir.mjs
```

Resultado com Node 22.24: 130 testes, 130 passaram.

| Arquivo | O que prova |
|---|---|
| `queue.test.js` | 100, 500, 501, 900 e 1500 moradores: todos entram, todos têm a vez no intervalo da faixa, carga espalhada, limite de espera com orçamento quase zero, companheiro primeiro, ordem de chegada sem efeito, entra e sai |
| `time.test.js` | Mesmo tempo para cada um a 60, 30, 20 e 10 quadros por segundo; travada, pausa, tela escondida e relógio repetido não viram salto |
| `hold.test.js` | Esperas: somem da fila, não viram passo e são canceladas por destino, intenção, corpo ou modo novo |
| `grid.test.js` | Vizinhos conferidos contra uma conta sem índice, com todos mudando de célula; corpo grande, fora do mapa, lugar lotado, obstáculo que sai |
| `edges.test.js` | Casos pequenos achados quebrando o código de propósito |
| `state.test.js` | Trocar de habitat ou de conta recomeça igual a uma fila nova; faixas e contagens conferidas à mão |
| `stale.test.js` | Passo antigo recusado depois de mudar intenção, alvo, corpo, modo, posição, habitat ou conta; aviso atrasado de outra conta; entrada ruim |
| `review.test.js` | As falhas achadas na revisão do Dot e as que achei quebrando a R1 |
| `macro.test.js` | O `tools/ranch-v3-engine.js` real, com as 25 Natures e os 13 habitats, rodando com e sem a fila ao lado: viagens, humor, rotina, número de sorteios e save idênticos |
| `habitat.test.js` | Chão, água e colisão reais do rancho com até 1200 andantes sintéticos: ninguém pisa onde não pode, ninguém salta |

Também quebrei o código de propósito. Antes da R1 foram 200 trocas sorteadas: os testes acusaram 186, 5 viraram teste novo e 9 não mudam o resultado. Na R1 foram 29 trocas escolhidas nas linhas novas. Sete passaram despercebidas e viraram teste; agora as 29 são acusadas. Na R2 foram 14, e as duas que passaram também viraram teste.

**Conferência avulsa com a MICRO-B** (`4cf2a325` e a R1 dela, `89e61e6a`, com o mesmo resultado; fora desta pasta): 60 andantes, um minuto, uma parede sintética, com `around` indo direto para `blockers`. Nenhuma entrada recusada, nenhum passo na parede, nenhum salto, ninguém preso. Não é um teste de integração.

**Não testado:** navegador, celular, a junção com o `tt.js` ou uma conta de verdade. O `macro.test.js` roda o motor real ao lado da fila; não existe um adaptador do `tt.js`.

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
  const passo = andar(vez, fila.around(vez));                      // outro módulo, por exemplo a MICRO-B
  const r = fila.commit(vez, {x: passo.x, y: passo.y, status: passo.status});
  if (r !== 'stale' && r !== 'invalid') aplicar(vez.actorId, passo);   // só depois do sim
}
fila.endFrame();
```

| Chamada | O que faz |
|---|---|
| `enter({scope, sceneSerial, width, height})` | Abre um habitat e apaga o anterior. Número que não cresce responde `stale` |
| `upsert(ator)` | Inclui ou atualiza um. Responde `added`, `updated`, `same`, `stale` ou `invalid` |
| `sync({scope, sceneSerial, actors})` | O mesmo com a lista inteira, e tira quem não veio. Tudo ou nada; lista vazia esvazia |
| `touch(quem, x, y)` | Avisa que outro módulo pôs o ator em outro ponto |
| `hold(quem, segundos)` | Deixa quieto: trombada, descanso, cochilo. Até 1 hora |
| `beginFrame(...)`, `next()`, `commit(vez, resultado)`, `endFrame()` | O quadro |
| `ahead(vez, ponto?)` | `moving` ou `blocked`, por quem (`blockedBy`) e a quantos pixels (`hit`) |
| `around(vez, ponto?)` | A lista de corpos em volta do trecho, do primeiro contato ao mais longe |
| `densityAt(x, y, raio)` | Quantos corpos tocam um círculo |
| `remove(quem)`, `leave({scope, sceneSerial})` | Tirar um, fechar o habitat |
| `statusOf(id)`, `stats()` | Só olhar |

### Quem pode mandar o quê

- **Ordem direta:** `quem` só com `{scope, sceneSerial, actorId}`. É para o anfitrião, na hora, falando do ator como ele está agora.
- **Mensagem:** `quem` com `actorSerial` e, se quiser, `intentVersion`, `bodyVersion`, `movementMode` e `target`; a própria vez serve. Tudo o que vier precisa ser igual ao de agora, senão a resposta é `stale` e nada muda. Use este jeito para qualquer coisa que possa chegar atrasada.
- **Outra conta ou outro habitat:** sempre `stale`, mesmo que exista alguém com o mesmo nome.
- **`enter`:** é só do anfitrião. O número deve vir de um contador único da página, que nunca volta, e não de um por conta.
- **`sync`:** também é ordem direta, porque tira gente. Se um item vier com versão velha, a lista inteira é velha.

### O que fica com o anfitrião

- **Aplicar a posição:** só quando `commit` não responder `stale` nem `invalid`, e só depois de o anfitrião conferir o trecho inteiro contra paredes. A fila não sabe se o passo é possível.
- **`swim`, `fly`, `bed`, `fade`, `boat`, `jump`, `scripted`:** e qualquer modo desconhecido. Entram no índice como corpo, nunca recebem vez. `walkModes` na criação muda a lista.
- **Planejar rota longa:** não faça dentro de uma vez. O orçamento é conferido entre uma vez e outra e não interrompe ninguém.
- **Ligar com a MICRO-B:** `body: {r: raio}`, `speed` do ator e `blockers: fila.around(vez)`. `around` cobre o trecho desta vez; se o plano precisar enxergar mais longe, passe o ponto: `around(vez, ponto)`.

### `hold` durante a vez

Não cancela a vez: o `commit` dela continua valendo, e a espera conta desde o pedido. Se a entrega for inválida ou nunca vier, a posição não muda e a espera vale do mesmo jeito. Intenção, alvo, corpo ou modo novo cancelam as duas.

Cada vez traz os mesmos campos combinados com a MICRO-B: `scope`, `sceneSerial`, `actorId`, `intentVersion`, `bodyVersion`, `movementMode`, `position`, `target` e `dt`. Traz também:

- **`actorSerial`:** qual entrada deste nome no habitat é esta. Não influi na ordem nem no tempo.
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
- **Justiça:** quem vence entra numa fila por prazo. O prazo não muda enquanto ele espera, e quem acabou de ser atendido volta com prazo maior. Logo, cada outro ator passa na frente no máximo uma vez depois do prazo dele. Com `n` atores e `m` atendidos por quadro, a espera máxima é um intervalo e meio, mais a tolerância da faixa (até 267 ms), mais `n/m` quadros. `m` nunca é menor que 4 (`minPerFrame`), mesmo com `ops: 0`. É uma escolha: a justiça vem antes do orçamento, que por isso não é um teto rígido.
- **Sem teto:** nenhum Pokémon é recusado por quantidade ou lotação. `densityAt` só informa.
- **Tempo:** quem espera acumula tempo e recebe tudo na vez dele, em micropassos.
  - Um quadro conta no máximo 0,1 s, como hoje.
  - Uma vez entrega no máximo 0,1 s a quem está à vista e 0,4 s aos outros. O que passar é descartado: sob sobrecarga, andam mais devagar em vez de saltar.
  - Pausa, tela escondida, relógio repetido ou atrasado e espera não geram passo.
- **Orçamento:** `ops` conta vezes, micropassos e vizinhos lidos, e dá sempre o mesmo resultado. `ms` usa o relógio injetado em `now` e varia com a máquina. Sem orçamento, todos os que venceram são atendidos. O limite é conferido entre uma vez e outra: se uma única vez for cara, como planejar uma rota longa, ela passa dele.
- **Cancelar:** mudar `intentVersion`, `bodyVersion`, `movementMode`, alvo, posição, velocidade, distância pessoal, habitat ou conta invalida a vez aberta. O `commit` antigo responde `stale` e nada muda. Versão menor que a atual é recusada.
- **Vizinhos:** a posição é a do momento da pergunta, já com quem andou antes no mesmo quadro. Cada corpo está em todas as células que toca, então um grande é achado mesmo com o centro longe.
- **Obstáculo móvel:** treinador, lancha, porta ou caixote entram com `movementMode: 'external'`. Ocupam lugar e nunca entram na fila. Avise com `touch`, ou passe `positionOf` na criação para serem relidos a cada quadro.
- **Modos:** `walk` e `lava` andam. `rest` e `sleep` contam como parado. Qualquer outro nome fica com o anfitrião.
- **Sorteio:** nada aqui usa `Math.random`, nem para desempatar.

## Medidas

Referência: o laço atual, com `indexaProximos`, `bloqueador`, `pode` e `reto` tirados do `tools/tt.js` na hora de rodar, sem cópia. Mesmo habitat, população, semente, passo e tempos de descanso dos dois lados. O tempo inclui tudo do movimento local: índice, varredura de vizinhos, decidir a vez, conferir o chão e andar. Não inclui desenho, procura de caminho nem rotina.

Máquina: servidor na nuvem, Intel Xeon, 4 núcleos, Node 22.24. Um processo por medida, 60 s simulados a 60 quadros por segundo, mediana de 5 sementes. A máquina é compartilhada e oscila: repetindo a mesma medida, o tempo variou até 40%. Compare os dois lados da mesma tabela, não com a versão anterior deste arquivo. **Não diz quantos quadros por segundo um celular fará.**

Hoje o trabalho cai todo em um quadro a cada 2, 3 ou 4, e os outros ficam em zero. Por isso o p50 de hoje é 0 e o pico aparece no p95.

**Posto, mapa inteiro à vista**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,42 | 0,000 ms | 0,024 ms | 0,037 ms | 67 KB | 3052 |
| 100 | fila | 0,66 | 0,010 ms | 0,022 ms | 0,041 ms | 375 KB | 2253 |
| 500 | hoje | 1,01 | 0,000 ms | 0,080 ms | 0,105 ms | 127 KB | 21837 |
| 500 | fila | 1,35 | 0,021 ms | 0,042 ms | 0,067 ms | 662 KB | 15570 |
| 501 | hoje | 0,92 | 0,000 ms | 0,072 ms | 0,095 ms | 123 KB | 21927 |
| 501 | fila | 1,37 | 0,021 ms | 0,041 ms | 0,061 ms | 660 KB | 15603 |
| 900 | hoje | 1,88 | 0,000 ms | 0,139 ms | 0,173 ms | 162 KB | 65440 |
| 900 | fila | 3,15 | 0,049 ms | 0,083 ms | 0,107 ms | 959 KB | 44043 |
| 1500 | hoje | 3,90 | 0,000 ms | 0,274 ms | 0,368 ms | 208 KB | 182317 |
| 1500 | fila | 7,09 | 0,112 ms | 0,177 ms | 0,220 ms | 1320 KB | 122204 |

**Lago, vista de celular**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,57 | 0,000 ms | 0,038 ms | 0,054 ms | 82 KB | 2742 |
| 100 | fila | 0,75 | 0,011 ms | 0,024 ms | 0,041 ms | 377 KB | 1166 |
| 500 | hoje | 1,02 | 0,000 ms | 0,078 ms | 0,102 ms | 133 KB | 15739 |
| 500 | fila | 1,59 | 0,024 ms | 0,044 ms | 0,064 ms | 687 KB | 10687 |
| 501 | hoje | 1,04 | 0,000 ms | 0,081 ms | 0,103 ms | 142 KB | 15760 |
| 501 | fila | 1,55 | 0,024 ms | 0,043 ms | 0,062 ms | 693 KB | 10698 |
| 900 | hoje | 1,86 | 0,000 ms | 0,144 ms | 0,171 ms | 167 KB | 43712 |
| 900 | fila | 3,15 | 0,050 ms | 0,081 ms | 0,104 ms | 994 KB | 30537 |
| 1500 | hoje | 3,19 | 0,000 ms | 0,225 ms | 0,271 ms | 213 KB | 118354 |
| 1500 | fila | 6,30 | 0,102 ms | 0,150 ms | 0,177 ms | 1351 KB | 82833 |

**Campo aberto sintético, vista de celular**

| Moradores | | CPU total, ms por segundo de jogo | p50 por quadro | p95 | p99 | Memória | Corpos lidos por segundo |
|---|---|---|---|---|---|---|---|
| 100 | hoje | 0,97 | 0,000 ms | 0,054 ms | 0,081 ms | 139 KB | 1440 |
| 100 | fila | 0,79 | 0,011 ms | 0,028 ms | 0,048 ms | 456 KB | 484 |
| 500 | hoje | 3,31 | 0,000 ms | 0,245 ms | 0,305 ms | 293 KB | 9082 |
| 500 | fila | 2,61 | 0,040 ms | 0,070 ms | 0,097 ms | 856 KB | 2997 |
| 501 | hoje | 3,16 | 0,000 ms | 0,234 ms | 0,278 ms | 293 KB | 9100 |
| 501 | fila | 2,54 | 0,039 ms | 0,067 ms | 0,094 ms | 849 KB | 3002 |
| 900 | hoje | 5,70 | 0,000 ms | 0,391 ms | 0,494 ms | 378 KB | 21413 |
| 900 | fila | 4,47 | 0,071 ms | 0,106 ms | 0,129 ms | 1169 KB | 6398 |
| 1500 | hoje | 9,25 | 0,000 ms | 0,618 ms | 0,755 ms | 472 KB | 45853 |
| 1500 | fila | 7,61 | 0,122 ms | 0,165 ms | 0,210 ms | 1635 KB | 12979 |

Distância andada: no Posto e no Lago, com 500 ou mais, quase ninguém sai do lugar, nos dois lados, porque os corpos não cabem. São 0,01 a 0,4 px por segundo em média, e as diferenças entre os lados são desse tamanho. No campo aberto, a fila anda de 3% a 7% menos que hoje: quem chega a um ponto no meio de uma vez para nele, e o resto daquela vez se perde. As vezes são mais longas para quem está longe.

## Onde não compensa

- **CPU total em habitat lotado ou pequeno:** a fila gasta mais que hoje. Com 900, são 68% a mais no Posto e 69% a mais no Lago; com 1500, 82% e 97%. O `bloqueador` para no primeiro corpo que encontra, e refazer a grade inteira é muito barato. A fila procura o primeiro contato de verdade e cuida dos prazos.
- **Custo da R1:** perto de 10% a mais de CPU que a versão anterior da fila, medida alternada na mesma máquina com 900 moradores. É o preço de copiar, conferir e congelar. A R2 não mudou o custo além da oscilação da máquina, por isso as tabelas acima são as da R1.
- **Memória:** de 162 KB para 959 KB com 900 no Posto.
- **Lista inteira todo quadro (`sync`):** 24 ms por segundo com 900 no Posto, contra 3,2 avisando só o que mudou e 1,9 de hoje. Não use assim.
- **Tamanho do ganho:** nesta máquina, esta parte do rancho custa hoje 1,9 ms por segundo com 900 moradores. O ganho no pico é real, mas pequeno em valor absoluto. Antes de adotar, meça com `?medir` num navegador e num celular de verdade se o peso está aqui, no desenho ou na procura de caminho. Se estiver nos outros dois, esta fila não resolve.

## Junção com o rancho

Nada disto foi feito; é o que sugiro olhar antes.

1. **Separar o `passo(W, dt)`:** hoje ele mistura animação, relógios, decisão e movimento. A animação de quem está à vista precisa continuar em todo quadro. Só o trecho que anda (`st === 'anda'` e `'vai'`) cabe aqui.
2. **Cuidado com o `Math.random` compartilhado:** `passo` também chama `V3.trip` e sorteia destino. Se ele inteiro passar para esta fila, a ordem dos sorteios muda. As chances de cada Nature continuam as mesmas, mas os traces deixam de bater um a um. As decisões devem ficar no laço de hoje, e só o movimento vir para cá.
3. **Avisar só o que mudou:** `upsert` no nascimento, no destino novo e na evolução. Mandar a lista inteira todo quadro com `sync` funciona e custa caro (ver "Onde não compensa").
4. **Quem fica de fora:** treinador, lancha, pulo, sumiço na copa e cama entram como `external`. O companheiro pode entrar por `companionId`, mas `passoSegue` tem regras próprias.
5. **Parede continua com o `tt.js` ou a MICRO-B:** `ahead` só conhece corpos. Depois dele, `reto` ainda precisa aprovar o trecho.
6. **Filtros do `bloqueador`:** ele ignora quem voa, quem está na toca e quem está na boca da trilha. Aqui, tire esses do índice ou filtre a resposta de `around`.

## Pontos do contrato que interpretei

- **`stale/blocked/moving`:** `stale` sai em todas as chamadas que mudam algo e em `ahead`. `moving` e `blocked` saem de `ahead`, que só é calculado quando o módulo de passo pergunta. Calcular para todo mundo em toda vez deixava a fila várias vezes mais cara. Há ainda `arrived`, que o módulo de passo informa.
- **"Reservas expansíveis":** entendi como nunca recusar lugar na fila ou no índice. Vagas de parada em volta de um ponto ficaram com a MICRO-B.
- **Alvo que muda com a mesma intenção:** cancela a vez aberta, mas não zera o tempo acumulado. Assim, quem segue um alvo móvel não fica parado.

## Limites

- Os vizinhos são círculos no pé, como no `bloqueador` de hoje.
- Dois atores que andam no mesmo quadro têm ordem. Com outra taxa de quadros, a ordem muda, e um encontro entre eles pode terminar diferente. O tempo recebido por cada um é o mesmo.
- Ao entrar na vista de repente, um distante perde até cerca de 0,25 s de tempo acumulado, para não aparecer saltando.
- `enter` confia no número do habitat. Se o anfitrião der um número novo a uma abertura velha, ela vale.
- Uma ordem direta atrasada, só com o nome, ainda vale se a conta e o habitat forem os mesmos. Por isso ela só serve para chamadas na hora.
- O módulo não confere se o passo entregue é possível. Quem calcula é responsável por parede e distância.
- A mesma entrada dá o mesmo resultado no mesmo motor de JavaScript. Não comparei navegadores.
