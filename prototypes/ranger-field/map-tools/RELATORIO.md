# Compatibilidade do mapa com FIELD-A, B e C

Gerado por `node cli.js relatorio`. Os módulos foram lidos do git pelo SHA, para uma pasta temporária, e não foram alterados. Mundo: `mundo-prova`.

| Módulo | SHA estudado |
|---|---|
| FIELD-A-R1 | `fea51fc9676c3e990edfab9708af413e5ede926a` |
| FIELD-B-R2 | `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` |
| FIELD-C-R1 | `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a` |
| FIELD-D-R1 | `bd495a21366ce64e801298065b560247c5d8a986` |
| FIELD-G-R2 | `a3a4e5d7d350bee50cc7ca9b4577f879e5d6e1cb` |
| STORY-C-R1 | `c4933aa638b08861f5773a60bd09fd3a5e752739` |

## O mesmo mapa nos três

| Conferência | Resultado | Quanto foi conferido |
|---|---|---|
| A FIELD-A aceita os mapas | sim | 2 mapas, com um atlas só de medidas |
| A FIELD-B aceita os mapas e os corpos dos NPCs | sim | 2 mapas, 1 corpo(s) |
| Validador e FIELD-B alcançam as mesmas células | sim | 1432 perguntas, sem e com todas as habilidades |
| Portas da FIELD-B levam aonde o mapa diz | sim | 5 travessias e recusas |
| Validador, FIELD-B e FIELD-C concordam sobre quem se alcança | sim | 6284 posições em volta dos alvos |
| A FIELD-C lê os mesmos requisitos de porta | sim | 4 portas |
| A FIELD-A desenha por cima quem está no tampo ou na frente do paredão | sim | 33 células |
| B anda, A monta a fila e C põe as pessoas, tudo do mesmo mapa | sim | 470 quadros, 2 mapas |
| Validador e FIELD-G (com a FIELD-B e a FIELD-D) chegam aos mesmos lugares com o corpo redondo | sim | 426024 pontos e 18 portas e pontos seguros, com raios de 3, 5, 7 px |
| O validador e a STORY-C aceitam as mesmas tabelas de requisitos | sim | 28 tabelas, com a da campanha de teste dela |

## Onde os três discordam entre si

A coluna "Visto" diz se a diferença apareceu rodando os módulos agora ou se veio só da leitura do código.

| Assunto | FIELD-A | FIELD-B | FIELD-C | Visto | O que o formato faz |
|---|---|---|---|---|---|
| Mapa de prova | 480 × 320 | 384 × 256 | 384 × 256, outro mapa | rodando | Um mapa só (vale-prova 480 × 320, gruta-prova 192 × 160) sai para os três |
| Andares e escadas | `levels` e `ramps` em px | `rows` e `stairs` em células | matrizes `level` e `stairs` | rodando | `grids.level` e `stairs` em células; cada saída converte |
| Altura de um andar | 32 px pintados | 16 px de `zOffset` | não usa | rodando | São coisas diferentes: `rise` (desenho) e `levelHeight` (física). A recebe `zPerLevel` e desconta |
| Lado da escada | só sobe para o norte | N, S, E ou W | não usa | rodando | O formato aceita as quatro; a saída para A acusa `stair-side` |
| Linha de apoio do platô | `frontY` e `anchorY` são profundidade (já somam a altura do chão embaixo) | não usa | não usa | lendo o código | No mapa vale a linha do chão em px; a saída para A soma a altura. Só muda com dois platôs empilhados |
| Planos e marcador de atores | uma fila única, por profundidade | `layers` é ignorado | não usa | lendo o código | `planeGroups` com um marcador por grupo e a faixa de cada plano em `band`, na ordem que a F05 leu em Guardian; com dois grupos de atores a saída para A acusa `one-queue` |
| Andar da porta | não usa | não recebe: abre para qualquer pé dentro do gatilho | não usa | rodando | `level` na porta; o gatilho inteiro precisa ser desse andar (`door-level`), e a saída para B recusa o mapa que não for |
| Beirada do mapa | até width, sem incluir | aceita alvo em x = width | repassa a B | rodando | O validador recusa posição em width ou height (`out-of-bounds`) |
| `requiresAbility` num objeto | não usa | o corpo some para quem tem a habilidade | só interage quem tem a habilidade | rodando | Dois campos: `solid.opensWith` vai para B e `requiresAbility` vai para C |
| Água funda no meio | não usa | não barra a linha de interação | pega o alvo na outra margem se ele não pedir habilidade | rodando | O validador acusa `reach-across-gate`; em jogo, o adaptador de interação do Dot cobre |
| Grama alta | folhas pintadas em faixas, por linha | só muda a velocidade | não usa | lendo o código | `terrain` separa `speed` (vai para B), `cover` e `stepEffect`. Com `foot-effect`, como a F05 descreve em Almia, a saída para A acusa `no-foot-effect` |
| Sombra | no chão, do pé e dos objetos | não usa | não usa | lendo o código | Três campos: `shade` no objeto e no ator, `shades` no chão e `actorShade` para escurecer quem passa. Nenhum entra na física |
| Portas | `x, y, objectId` | `trigger, enter, arrival, to.mapId, to.doorId` | `x, y, toMapId, toEntry` | rodando | O formato usa os nomes de B e liga a porta ao objeto por `entityId` |
| Tamanho do corpo | só visual | base retangular, com menos de 8 px por lado; o círculo entra pela FIELD-G | não usa | lendo o código | `bodies` no mundo dá a medida e `bodies` no mapa diz quem precisa passar; a saída para a FIELD-G leva os perfis e os recortes |
| Nome em `requiresSteps` | não usa | qualquer nome simples; só repassa a pergunta | etapa da única missão que ela conhece. O host da STORY-C usa a tabela `requirements`, que dá o sentido de cada nome | lendo o código | Com a história, o nome é uma entrada de `requirements`, e nome sem entrada é erro (`gate-undefined`). Sem ela, é o ID de uma etapa: erro se nenhuma missão tem ou se duas têm |
| Onde ficam os alvos | só objetos desenhados | não sabe | precisa de `objects` e `actors` | rodando | `entities` é a única lista; cada saída leva a parte dela |
| Tipo de ação do alvo | não usa | não usa | um por ID, o da primeira etapa, sem olhar o mapa | lendo o código | `interactions` no alvo; avisos `id-in-two-maps` e `one-button` |
| Porta para mapa que não existe | não usa | se algum mapa tem `safePoints`, cai com TypeError em vez do `bad-world` com o nome da porta | não confere | rodando | O validador diz qual porta é (`door-target-missing`) antes de chegar lá |
| Câmera | canto da vista | ponto do pé | repassa | rodando | Não é dado de mapa: o adaptador passa o pé para `followCamera` |
| Água no desenho | máscara de 4 px | material da célula | não usa | rodando | `waterMask` opcional; no miolo da célula ela tem que concordar com o material |
| IDs | camadas, objetos e sombras num espaço; rampas em outro | escadas, objetos e portas | atores e objetos | lendo o código | Um espaço só por mapa, com o ID do treinador e do companheiro reservados |

## O que não coube na saída

| Saída | Código | Onde | Motivo |
|---|---|---|---|
| A | `no-step-effects` | ground, shallowWater, shortGrass, stairs, stone, tallGrass | a FIELD-A-R1 não solta efeito a cada passo |
| A | `no-actor-shade` | vale-prova | a FIELD-A-R1 não escurece o ator por área |
| C | `one-button` | gruta-prova/mecanismo | a FIELD-C-R1 guarda um tipo de botão por alvo, o da primeira etapa; inspect e interact não aparecem os dois |

## Estragos que hoje passariam

De 97 estragos de `fixtures/defeitos.js` que chegam aos módulos, a conferência da FIELD-A ou da FIELD-B recusa 15. Nos outros 82, nenhuma das duas reclama, muitas vezes porque nem recebe essa informação (missões, arte provisória, marcador de atores). A FIELD-C não tem conferência de mapa.

**Passam calados:** buraco na rocha: pintada e livre; paredão livre; árvore sem corpo; material de escada sem escada; escada com chão de pedra; polígono torto; polígono por cima de chão livre; recorte de célula livre; recorte no corpo de um NPC; recorte maior que o objeto; recorte torto; recorte quase sem área; polígono quase sem área; recorte que abre a beirada do platô; recorte que abre para a lateral da escada; recorte numa pedra dentro do lago; grupo sem marcador de atores; dois marcadores; copa na faixa do chão; chão na faixa de cima; detalhe alto antes do baixo; efeito no pé e folha pintada juntos; copa antes dos atores; andar fora de qualquer grupo; tampo pintado fora do platô; chão alto sem tampo; escada e tampo na mesma célula; beirada sem paredão; máscara seca no fundo do lago; grama alta só no desenho; grama alta só na física; água rasa pintada em chão seco; parede invisível; arte provisória em mapa final; placa que conversa; alvo anotado no andar errado; concha dentro da rocha; corpo longe do pé; dois corpos no mesmo lugar; alvo sem desenho; NPC só com parts; NPC sem sprite; placa só com sprite de ator; cenário sem partes; portão sem estado inicial; concha em água funda, sem dizer; pescador em água funda, sem dizer; placa ilhada por pedras; ilha: concha sem habilidade declarada; canal estreito: alcança sem atravessar; andar da porta errado; gatilho do mirante que passa da beirada; porta ligada a objeto que não existe; chegada onde só o treinador cabe; gatilho raso demais para o corpo; árvore na escada: o corpo não sobe; porta pedida só de um lado; porta para mapa que não pede o corpo; ponto seguro colado na rocha; cercado com saída de 12 px; corpo que começa num mapa que não o pede; baú pedido para corpo que não entra; baú que só o treinador alcança; caminho seco estreito: o corpo só chega nadando; escada estreita com volta pela gruta; mapa sem ponto seguro; mapa solto; bolsão fechado; mesmo ID de alvo em dois mapas; gruta atrás de portas com habilidade, sem dizer; gruta diz uma habilidade e o caminho pede outra; portão sem requisito na história; requisito com etapa de outra missão; requisito com flag que não existe; etapa feita e não feita ao mesmo tempo; etapa sem a missão dela; missão com alvo que não existe; missão pede ação que o alvo não tem; portão que só abre depois do que está atrás dele; etapa que depende de outra que vem depois; portão pede etapa inventada; etapa com o mesmo nome em duas missões.

**São recusados:** escada que pula um andar (A e B); célula sólida na escada (B); escada virada ao contrário (B); água funda sem regra de acesso (B); porta para mapa que não existe (B); porta para porta que não existe (B); porta que volta para outra (B); saída trancada com entrada livre (B); chegada dentro da rocha (B); chegada em cima do gatilho (B); chegada torta para a porta (B); NPC tapando a porta (B); porta atrás de parede (B); ponto seguro na água funda (B); ponto seguro na ilha (B).
