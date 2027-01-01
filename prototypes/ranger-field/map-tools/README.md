# Ferramentas de mapa de campo (FIELD-E)

Protótipo isolado do sprint paralelo 04. Um formato único de mapa, um validador que aponta erro antes de o mapa entrar no jogo, e as saídas que FIELD-A, B e C leem. JavaScript puro em módulos ES, sem dependências, sem rede no uso normal e sem ligação com o rancho.

Não desenha nada, não anda com ninguém e não substitui a FIELD-A, B ou C.

- **Branch:** `duet/ranger-field-map-tools`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Versão:** R5. A R2 (`5df200e`) corrigiu a revisão da R1, a R3 (`5b54071`) recusa requisito que se contradiz, a R4 (`fc12698`) confere os mapas pelo tamanho de corpo que cada um exige, e a R5 recusa peça que a FIELD-D não monta e mapa grande demais para conferir
- **Código e testes:** commit `459ae9762bee546bdd1e024174a61c22a43d6656` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção FIELD-E de `docs/coordination/SPRINT-PARALELO-04-GEOMETRIA-MAPA-HOST.md`, na branch `coordination/pokeranch`
- **Estudadas, só leitura:** FIELD-A-R1 `fea51fc`, FIELD-B-R2 `dcd9f3a`, FIELD-C-R1 `9ad6e07` e, na R4, FIELD-D-R1 `bd495a2`, FIELD-G-R2 `a3a4e5d` e FIELD-H `dc54d66`. Nenhum código delas está aqui
- **Complemento:** faixas de desenho, sombra do ator e material em três partes seguem a pesquisa F05 (`f99d60d`), registrada na coordenação em `012c18d`

O contrato cita a FIELD-A em `5860553`. A R1 saiu durante esta tarefa e mudou o formato do platô, então os adaptadores seguem a R1.

## Usar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
cd prototypes/ranger-field/map-tools
node cli.js validar fixtures/mundo-prova/mundo.json
node cli.js exportar fixtures/mundo-prova/mundo.json --saida /tmp/mapas
node cli.js relatorio fixtures/mundo-prova/mundo.json
```

Um erro sai assim:

```text
ERRO wall-walkable [fisica] vale-prova/terra (célula 8,1)
  Parede que se atravessa: 1 célula(s)
  → Pinte a célula como sólida (#) ou troque o tile.
Não entra: 1 erro(s), 0 alerta(s).
```

- **Erro** barra o mapa. **Alerta** deixa passar, mas pede que alguém olhe; `--estrito` barra também.
- **Categoria:** `formato` (o arquivo não segue o formato), `fisica` (a física ou o host se comportariam errado) e `editorial` (os módulos aceitariam, mas o mapa diz duas coisas diferentes).
- **Saída do comando:** 0 certo, 1 o mapa tem problema, 2 uso errado ou arquivo ilegível. `--json` serve para automação.
- **História:** `--historia arquivo.json` traz missões, flags e a tabela `requirements`. Aceita o formato daqui ou o catálogo da STORY-B com `requirements` ao lado.
- **Missões de fora:** `--missoes arquivo.json` aceita a definição do D01 ou o catálogo da STORY-B e confere contra o mapa.

Pelo código: `loadWorld`, `withStory`, `validateWorld`, `exportRender` (A), `exportMotion` (B), `exportHost` (C), `exportBridge` (G), em `index.js`.

## O que ele detecta

São 93 tipos de problema, todos em [CODIGOS.md](CODIGOS.md), cada um com um estrago de propósito nos testes. O que foi pedido:

| Pedido | Como é conferido |
|---|---|
| Paredes atravessáveis | Parede pintada em célula livre, paredão livre, objeto com cara de sólido e sem corpo. E o contrário: célula sólida sem nada pintado |
| Escadas inválidas | Pula andar, não encosta no andar certo, tem célula sólida, cruza outra, ou o material não combina |
| Portas sem saída | Destino que não existe ou não volta, entrada livre com saída trancada, chegada em parede, água funda ou gatilho, porta que não se alcança, gatilho que pega outro andar em qualquer ponto |
| Objetos inacessíveis | Inunda o mapa com a base do pé e pergunta, para cada alvo, se existe um lugar de onde se interage. Diz se falta uma habilidade e qual |
| Caminho com habilidade | Soma o chão e as portas até cada alvo. Porta com habilidade no caminho, sem aviso no mapa, é alerta; aviso que não bate com o caminho é erro |
| IDs repetidos | No mapa, entre personagens de mapas diferentes, entre missões, entre etapas da mesma missão, entre partes do mesmo objeto, e treinador com companheiro |
| Quem é desenhado | `npc` precisa de `sprite` e não leva `parts`; `target` e `scenery` precisam de `parts` e não levam `sprite` |
| Corpos maiores ou menores | Para cada corpo que o mapa pede: chegada, gatilho, ponto seguro, rota sem habilidade, corredor, alvo e habilidade a mais |
| Recortes de parede | Cada um troca um sólido que existe por algo menor, convexo, sem abrir para outro andar, escada ou material com habilidade |
| Conflito de planos | Faixa que não combina com o plano, ordem, marcador de atores, tampo fora do andar, dois planos altos na mesma célula, linha de apoio que não bate com a altura, água ou folha pintada que discorda do material |
| Missões e história | Requisito de porta sem definição ou que se contradiz, condição com missão, etapa ou flag que não existe, alvo que não existe ou não oferece a ação, portão que só abre depois do que está atrás dele, etapa que ninguém tem |

## Formato

Três tipos de arquivo, com schema em `schema/`. Campo desconhecido é erro.

- **Mundo** (`mundo.json`): mapas, começo, habilidades que existem, o que cada material faz, base do pé, alcance e o que os mapas precisam saber das missões.
- **Mapa** (um por lugar): a fonte única.
- **Catálogo de arte:** nomes e medidas de tiles e sprites, os efeitos que existem, e se cada um é provisório. Nenhum pixel.

O mapa:

| Campo | O que é |
|---|---|
| `width`, `height` | Tamanho em px, em células de 16 |
| `levels`, `levelHeight` | `rise` é quanto a arte desenha o andar mais alto; `levelHeight` é a altura física. São números diferentes |
| `grids` | Colisão, andar e material, uma letra por célula. É a física, e nada nela depende do que está pintado |
| `access` | Material que pede habilidade |
| `waterMask` | Lâmina d'água fina, só visual |
| `stairs` | Escada ou rampa, com o lado para onde sobe |
| `planeGroups` | Planos na ordem de desenho, cada um com a sua faixa (`band`), e um marcador de atores por grupo |
| `actorShade` | Onde o ator fica mais escuro, como embaixo de copa. Só visual |
| `entities` | NPCs, alvos e cenário numa lista só, sempre com `role` e o ponto do pé |
| `doors` | Gatilho, direção de entrar, chegada e destino. `requiresAbility` e `requiresSteps` são separados |
| `safePoints` | Chão onde se fica sem habilidade nenhuma |
| `bodies` | Corpos que precisam passar por este mapa |
| `refine` | Recortes de parede, que só o corpo redondo enxerga |
| `collisionShapes` | Reservado. Nenhum módulo lê; para o círculo, use `refine` |

Numa entidade, três campos falam de habilidade e cada um quer dizer uma coisa:

- **`requiresAbility`:** o host confere na hora de interagir.
- **`solid.opensWith`:** o corpo sai do caminho de quem tem a habilidade. É o atalho.
- **`expectsAbilities`:** só editorial. Diz ao validador que é de propósito que só se chega ali com a habilidade. Pode ficar no alvo ou no mapa inteiro.

O caminho nunca vira requisito do alvo. `validateWorld` devolve `routes`, com as habilidades que cada alvo pede de quem vai até ele, e nenhuma saída muda por causa disso.

`fixtures/mundo-prova/` tem dois mapas sintéticos ligados por duas portas: um vale de 480 × 320 (platô, escada, lago com ilha, grama alta, atalho, portão de missão) e uma gruta de 192 × 160.

### História e portões

A tabela `requirements` é da história, e nenhum mapa a repete. A porta guarda só um nome, que é o que a FIELD-B aceita. A história diz o que ele significa, com a mesma tabela e as mesmas condições da STORY-C, e a etapa vem sempre junto da missão dela:

```json
"requirements": {"achar-concha": [{"questId": "concha-perdida", "stepId": "achar-concha"}]}
```

- Duas missões podem ter etapas de mesmo nome. Dentro de uma missão, não.
- Com a história, nome que não está na tabela é erro (`gate-undefined`), mesmo que alguma etapa tenha esse nome. No jogo, a porta ficaria fechada.
- Sem arquivo de história, o nome vale como ID de etapa, e é erro se duas missões tiverem essa etapa.
- Lista que pede e nega a mesma coisa, ou estados da mesma missão que não se cruzam, é erro (`requirement-impossible`): a porta nunca abriria. Não é prova geral. Etapa feita junto com missão largada, por exemplo, ainda passa, e no jogo a porta fica fechada.
- O validador joga as missões no papel, com flags, capítulos e estados. `not` conta como possível, porque vale no começo; portão que se fecha depois não é simulado.

`fixtures/mundo-prova/historia-prova.json` é um exemplo com duas missões e a mesma etapa nas duas.

### Corpos que o mapa exige

O mundo dá a medida de cada corpo, e cada mapa diz quais precisam passar por ele. **Corpo que o mapa não pede não é conferido**, então nenhuma espécie é obrigada a caber em todo vão.

```json
"bodies": [{"id": "montaria", "kind": "circle", "radius": 7}]
```

```json
"bodies": [{"id": "montaria", "doors": ["boca-gruta"], "targets": ["placa"]}]
```

O primeiro vai no mundo, e o segundo, no mapa. O nome e o raio são exemplos: **nenhuma medida foi escolhida para ninguém**, e os raios dos testes são só de prova.

- **`kind`:** `circle` é o círculo da FIELD-D no pé, de 1 a 64 px. `footprint` é uma base retangular, com os limites da FIELD-B (menos de 8 px por lado).
- **`doors`:** sem o campo, valem todas as portas que levam a um mapa que também pede o corpo. Porta para um mapa que não pede vira alerta. Com o campo, só as listadas, e os dois lados precisam pedir.
- **`targets`:** sem o campo, alvo que o treinador alcança e o corpo não vira alerta. Com o campo, os listados são obrigatórios, e dos outros não se fala.
- **`start`**, no corpo: onde ele começa, quando não é no começo do mundo.

Para cada corpo pedido, o validador confere:

1. **Chegada e gatilho:** ele cabe na chegada e, empurrando reto, o ponto do pé toca o gatilho antes de o corpo bater. Numa quina, o círculo escorrega, como na FIELD-D.
2. **Rota segura:** sem habilidade nenhuma, ele vai de cada ponto seguro a uma porta livre. Se entrou por uma porta livre e a volta é trancada, precisa haver outra saída livre em que ele caiba.
3. **Corredor:** se o treinador liga dois lugares por dentro do mapa e o corpo só por fora, sai o alerta `body-path-split`.
4. **Habilidade:** se ele só chega com uma habilidade que o treinador dispensa, sai o alerta `body-needs-ability`.
5. **Alvos**, como dito acima.

O que já está errado para o treinador sai uma vez só. `validateWorld` devolve `bodies`, com as portas e os alvos de cada corpo em cada mapa.

**Um vão de exatamente dois raios não é passagem.** O círculo precisa do raio mais 1/4096 px, que é a folga da FIELD-D no contato. Uma chegada a exatos um raio da parede também é recusada aqui, embora a FIELD-G a aceite parada: afaste 1 px.

### Recortes de parede

`refine` tem o sentido da FIELD-G: troca uma célula `#` ou o corpo de um objeto por peças menores.

```json
"refine": [
  {"cell": [2, 0], "shape": "corner-se"},
  {"entityId": "arvore-sul", "pieces": [{"segment": [[177, 256], [191, 265]]}]}
]
```

`shape` aceita as 25 peças da FIELD-D. `pieces` aceita polígono convexo ou parede fina, em px do mapa. Valem os mínimos da FIELD-D-R1: cada lado com 1/64 px ou mais, e o dobro da área acima de (1/64)² px². Os mesmos mínimos valem para `collisionShapes`. Três pontos em linha são recusados aqui, embora a FIELD-D aceite. A base retangular, a linha de interação e a FIELD-B continuam vendo o sólido inteiro.

### Faixas de desenho

Do fundo para a frente. A última coluna é a ordem que a F05 encontrou em Guardian Signs. Ela veio de análise estática, não foi vista na tela, e serve de referência, não de regra para qualquer mapa. O arquivo usa os nomes, nunca os números do jogo.

| `band` | O que é | Papéis que aceita | Na F05 |
|---|---|---|---|
| `backdrop` | Visto pelos vãos do chão | `ground` | `0x80` |
| `base` | O chão | `ground` | plano base |
| `detail-low` | Detalhe sobre o chão, sob os atores | `ground` | `0x10` |
| `detail-high` | Detalhe sobre o anterior, ainda sob os atores | `ground` | `0x20` |
| `sorted` | Paredão, tampo e folhas: disputam a ordem com os atores | `strips`, `face`, `surface` | sem par: é da FIELD-A |
| marcador `actors` | Atores pela linha do pé | | atores comuns |
| `over` | Por cima dos atores comuns | `foreground` | `0x40` |

Um ator que foge da ordem do pé leva `drawAs: "above-over"`. A FIELD-A-R1 não tem isso, e a saída avisa.

### Sombra não é colisão

São três campos, e nenhum chega à física: `shade`, no ator e no objeto, é a sombra que ele leva; `shades` são sombras soltas no chão; `actorShade` escurece quem passa por uma área. Um teste troca os três e confere que a saída para a FIELD-B fica igual. O corpo é só `solid`, e o pé do treinador é só `player.footprint`.

### O que cada material faz

`terrain`, no mundo, separa três coisas. Mudar uma não muda as outras.

- **`speed`:** fator de velocidade. É a única que vai para a FIELD-B.
- **`cover`:** o que cobre o corpo. `strips` são folhas pintadas no mapa. `foot-effect` é um efeito preso ao ator, que liga quando o pé entra e desliga quando sai, como a F05 descreve na grama alta de Almia. `waterline` afunda o corpo na água, e `none` não cobre.
- **`stepEffect`:** efeito solto a cada passo, como poeira ou respingo.

Com `foot-effect`, folha pintada no mapa é erro, porque a perna seria coberta duas vezes. O recorte exato da perna não foi visto no jogo, então o formato não promete nenhum. Som de passo ainda não tem campo.

## FIELD-A, B e C

[RELATORIO.md](RELATORIO.md) tem as 21 diferenças entre os três, com o que apareceu ao rodar e o que só foi lido no código. Ele é gerado com os módulos de verdade, extraídos do git pelo SHA para uma pasta temporária. As que mais importam:

1. **`requiresAbility` tem dois sentidos:** num objeto da FIELD-B o corpo some; num alvo da FIELD-C, só interage quem tem. Copiar o campo de um para o outro abriria uma parede.
2. **Água funda no meio:** com B e C juntas, dá para pegar um alvo na outra margem. É o furo que o Dot já fechou no adaptador dele. O validador avisa antes.
3. **Escada de lado:** a FIELD-B aceita as quatro direções e a FIELD-A só a que sobe para o norte.
4. **FIELD-B com porta para mapa que não existe:** se algum mapa tem `safePoints`, ela cai com `TypeError` em vez de dizer qual é a porta. O mapa não entra do mesmo jeito; só o aviso é ruim.
5. **Andares e grupos:** a FIELD-A tem uma fila de desenho só. Com dois marcadores de atores, como a F03 descreve em alguns mapas, a saída para ela avisa `one-queue`.
6. **Andar da porta:** a FIELD-B não recebe o andar e abre para qualquer pé dentro do gatilho. Com um gatilho que passa da beirada do platô, quem está embaixo entra. O validador recusa, e `exportMotion` também, com `ExportError`.
7. **Grama, passo e sombra:** a FIELD-A cobre a perna só com folhas em faixas. Efeito preso ao pé, efeito de passo e escurecer o ator por área não cabem nela, e a saída avisa os três.

Quando algo do mapa não cabe num dos módulos, a saída traz o motivo em `issues` e não aproxima.

## Testes

```sh
node --test "prototypes/ranger-field/map-tools/tests/*.test.js"
```

Resultado em 1 de janeiro de 2027, com Node 22: **275 testes, 275 passaram, nenhum pulado**. Os 263 da R4 estão entre eles, sem mudança.

| Arquivo | O que prova |
|---|---|
| `defeitos.test.js` | O mundo de prova passa limpo; cada estrago dá exatamente os códigos esperados, nem um a mais; todo código tem estrago; mais de mil campos trocados por lixo não derrubam o validador |
| `regras.test.js` | Casos válidos que um validador apressado recusaria, as contas de geometria e os schemas |
| `bordas.test.js` | O último pixel, o vão justo, os quatro lados, o alcance exato |
| `saidas.test.js` | As saídas para A, B e C, o que não cabe nelas, a linha de comando e arquivos ruins |
| `r2.test.js` | As regressões da R2: gatilho inteiro, IDs, desenho, caminho com habilidade e história, com a FIELD-B e a STORY-C de verdade |
| `r3.test.js` | Requisito que se contradiz: recusado aqui e nunca aberto pela STORY-C, em todos os estados de uma missão, uma etapa e uma flag |
| `r4.test.js` | Corpos e recortes: quem pede e quem não pede, corredores no limite, quinas, peças e a saída para a FIELD-G |
| `r4-ponte.test.js` | As comparações com a FIELD-G, a FIELD-B e a FIELD-D de verdade |
| `r5.test.js` | Peças no limite de lado e de área, 40 mil peças sorteadas contra a FIELD-D de verdade, e o limite de tamanho |
| `compat.test.js` | O mesmo mapa nas FIELD-A, B e C de verdade, e 40 mundos sorteados comparados com a FIELD-B célula por célula |

O `compat.test.js` lê os três módulos do git. Se os commits não estiverem no clone, ele os busca no `origin`; sem rede, esses testes são pulados e dizem isso.

**O quanto os testes percebem (medido na R1):** troquei sinais e condições do próprio código, uma de cada vez, em 408 lugares de alcance, geometria, mapa e saídas. Os testes pegaram 313. Dos 95 que passaram, acrescentei teste para os que mostravam falta de verdade (área alcançada pela metade, miolo da água, chegada e sombra fora do mapa, papéis de alvo). O resto é quase todo limite de laço e tolerância, que não muda a resposta, mas não revisei um a um. A parte menos coberta é o alerta de beirada de platô sem paredão (`ledge-without-face`). Na R2 fiz o mesmo em 82 lugares do código novo: 65 foram pegos, e cobri depois os que mostravam falta de teste. Na R4, em 252 lugares do código dos corpos e dos recortes: 198 pegos, e mais um caso real coberto depois. O resto é, pela leitura, limite de laço, tolerância ou conta repetida.

**Não testado:** navegador, celular, desenho de verdade (a FIELD-A monta a fila, mas nenhum pixel é pintado aqui), UI, D01 e STORY-B rodando, o host da STORY-C inteiro (só a leitura das tabelas dela roda aqui), o adaptador de interação do Dot, e qualquer mapa real. Nada foi comparado com os jogos Ranger.

## FIELD-G, FIELD-D e FIELD-H

`exportBridge` entrega à FIELD-G os perfis (`profiles`), os recortes (`refine`) e em que mapas cada corpo foi pedido (`mapsOf`). Os mapas são os da saída para a FIELD-B. Na linha de comando, `field-g.json` sai quando algum mapa fala de corpos ou recortes, ou com `--para g`.

**As respostas batem.** O validador faz a conta por conta própria, e os testes andam com a ponte de verdade por cada trecho da mesma malha:

| Comparação | Quanto | Diferenças |
|---|---|---|
| Chão alcançado no mundo de prova, raios 3, 5 e 7, sem e com habilidade | 426.024 pontos | nenhuma |
| Chão em 24 mapas sorteados com 413 recortes, raios 3,5, 6 e 9 | 2.035.910 pontos | nenhuma |
| Recorte aceito ou recusado | 465 | nenhuma, e o motivo é o mesmo |
| Chegada e gatilho de portas sorteadas, cinco raios | 9.565 | em 189 a chegada está a exatos um raio da parede, e só o validador recusa; em 1, raspando o canto do gatilho, também |

Nenhuma porta ou passagem que a FIELD-G recusa foi aprovada. As linhas dos mapas e das portas sorteadas vêm de uma rodada à parte; uma amostra delas fica nos testes.

O que continua sendo escolha de quem monta o mundo, e não deste validador:

- **Que raio cada um usa.** A FIELD-H sabe a largura de cada espécie, e a base 10 × 6 segue sendo o padrão.
- **Encaixar o círculo na FIELD-B.** A proposta está na FIELD-G, para uma branch de integração.
- **Portas de fora da lista.** `validate()` da FIELD-G e a FIELD-B olham todas as portas dos mapas que recebem. Com `doors`, a saída avisa `every-door`.
- **Toque.** Com raio de 8 px ou mais, o toque não entra em corredor de uma ou duas células, e a saída avisa `tap-needs-room`.

Os polígonos daqui são escritos por nós. Não são os de Guardian nem os de Almia, e um não serve de modelo para o outro: a F05 não localizou a geometria das paredes parciais de Guardian, e a tabela de formas de Almia não pode ser reaproveitada nele. O validador não traduz nenhuma das duas.

## Pontos do contrato para o Dot decidir

1. **FIELD-A:** o contrato foi escrito com a R1 ainda aberta. Usei a R1 `fea51fc`.
2. **"Posição de quest em água funda sem política":** a política é `requiresAbility` igual à habilidade do material. Para quem só conversa, `expectsAbilities` basta, porque dá para falar da margem.
3. **"Inacessível pelo perfil esperado":** o perfil é a base do pé do treinador mais as habilidades que o alvo declara. Desde a R4, outros corpos entram quando o mapa os pede em `bodies`.
4. **Faixa `sorted`:** a F05 não tem uma faixa assim. Ela existe porque a FIELD-A põe tampo, paredão e folhas na mesma fila dos atores. Se a FIELD-A passar a usar as faixas da F05, platôs precisam de outra solução, provavelmente um grupo de planos por andar, que o formato já aceita.

Já decididos pelo Dot: a FIELD-A desenhará o efeito preso ao pé, e a tabela de requisitos mora na história.

## Próximas melhorias, já combinadas

- **Pessoa que muda de mapa:** por enquanto o mesmo ID de `npc` em dois mapas é recusado. Depois, um `actorId` estável com um ID de lugar por mapa, e regras de presença que nunca valem juntas, conferidas contra `scenes` e flags.
- **Porta que pode se fechar:** alerta quando uma condição deixa de valer com alguém do outro lado. A volta precisa ser sem requisito ou ter outra saída que se possa conferir.

## Limites

- **Uma altura por ponto:** como na FIELD-B, não há ponte com passagem por baixo.
- **NPC conta como parado:** o corpo dele entra na conta onde está no arquivo. Rotina e movimento não são simulados.
- **Quem está no mapa:** o validador conta todas as entidades como presentes. No host da STORY-C, pessoas e objetos aparecem conforme a história (`scenes`), e isso não é conferido aqui.
- **Toque e direcional:** em passagem estreita fora da malha, feita por corpos de objetos, o validador pode achar caminho onde o toque da FIELD-B não acha, porque ela anda pelo centro das células. Com o direcional dá para passar. Um vão do tamanho exato do pé pode contar como passagem, e na prática é justo demais.
- **Corpos sozinhos no mapa:** o corpo pedido não divide espaço com o treinador nem com outro corpo, e as missões são jogadas no papel só com o treinador. A recuperação de posição é da FIELD-G.
- **Encosta muito justa:** numa passagem diagonal entre recortes com menos de 1 ou 2 px de sobra, a malha pode não achar o caminho. O erro é para o lado de recusar.
- **Gatilho sobre parede:** o andar conta também nas células sólidas debaixo do gatilho. Encurtar o gatilho resolve.
- **Portas de história contam como abertas** ao calcular as habilidades do caminho. O caminho das missões é conferido à parte, com os portões abrindo conforme as etapas saem.
- **Nada é adivinhado:** letra sem legenda é erro. Não há tradução de códigos, prioridades ou planos dos jogos.
- **Chave repetida no JSON** não é percebida: o Node fica com a última.
- **Mapa grande demais:** a conferência aceita até 32 milhões de pontos de malha para o treinador, somando os mapas, e outros 32 milhões para cada corpo pedido. A conta sai do documento, antes de reservar memória, e passa pouco do tamanho real. Acima disso sai `too-big`, sem conferir aquela parte. Num mapa quadrado e vazio, cabem uns 1400 × 1400 células para o treinador, 560 × 560 com um raio de 7 e 310 × 310 com um raio de 1. `--limite` (ou `maxPoints`) muda o número. Nenhum raio nem tamanho de mapa saiu do formato.
- **Perto do limite demora:** 500 × 500 células com três corpos e 21 pontos seguros levaram cerca de 1 minuto e 520 MB.
- Um mapa de 128 × 128 células leva cerca de 0,35 s para conferir na máquina de teste. É ferramenta de edição, não roda no jogo.

## Origem

Tudo foi escrito nesta tarefa. Os mapas são sintéticos e o catálogo só tem nomes e medidas. Não há imagem, áudio, ROM, mapa, código de piso ou arte de jogo, nem arte do rancho.

## Arquivos

- `cli.js`, `index.js`: uso pela linha de comando e pelo código.
- `schema/`: o formato. `src/schema.js` lê esses arquivos; não há segunda cópia das regras.
- `src/codes.js`: a lista de problemas. `check-map.js` (um mapa), `check-world.js` (portas, alcance e missões), `reach.js` (aonde o pé chega), `check-bodies.js` (os corpos pedidos), `refine.js` (os recortes), `model.js`, `geometry.js`.
- `src/export.js`: as quatro saídas. `compat.js`, `study.js`, `report.js`: a comparação com os módulos de verdade.
- `fixtures/`: o mundo de prova, `defeitos.js` (os estragos) e `sorteio.js` (mundos sorteados).
