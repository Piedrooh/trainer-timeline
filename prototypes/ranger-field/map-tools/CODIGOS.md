# O que o validador detecta

Gerado por `node cli.js codigos`. Erro barra o mapa; alerta pede que alguém olhe.

## formato (16)

O arquivo não está no formato. Enquanto houver um destes, o resto do mapa não é lido.

| Código | Nível | Problema | O que fazer |
|---|---|---|---|
| `bad-format` | erro | Campo com tipo ou valor fora do formato | Acerte o campo conforme o schema. |
| `unknown-field` | erro | Campo que o formato não conhece | Confira o nome do campo; campo escrito errado não passa calado. |
| `entity-without-role` | erro | Entidade sem role | Diga se é npc, target ou scenery. |
| `bad-size` | erro | Tamanho do mapa não fecha em células de 16 px | Use múltiplos de 16. |
| `too-big` | erro | Mapa grande demais para conferir com este corpo | Divida o mapa, peça o corpo em menos mapas ou aumente o limite (--limite, em milhões de pontos) se a máquina tiver memória. |
| `grid-size` | erro | Grade, plano ou máscara com tamanho diferente do mapa | Toda grade precisa de height/16 linhas de width/16 letras; a máscara de água usa a própria célula. |
| `unknown-code` | erro | Letra da grade sem significado declarado | Declare a letra na legenda. O validador não adivinha o que um código quer dizer. |
| `bad-levels` | erro | Lista de andares impossível | Comece em level 0 com rise 0, sem pular nem repetir, com rise crescente. |
| `unknown-level` | erro | Andar que o mapa não declara | Declare o andar em levels ou corrija o número. |
| `duplicate-id` | erro | ID repetido | Um ID só para cada coisa: no mapa, entre os personagens de todos os mapas, entre as missões, entre as etapas de uma missão e entre as partes de um objeto. |
| `reserved-id` | erro | ID igual ao do treinador ou do companheiro | Troque o ID. |
| `duplicate-map` | erro | Dois mapas com o mesmo ID | Troque o ID de um deles. |
| `out-of-bounds` | erro | Posição ou retângulo fora do mapa | O mapa vai de 0 até width e height, sem incluir o fim. |
| `unknown-art` | erro | Tile, sprite ou efeito que não existe no catálogo, ou de outro tipo | Use um nome do catálogo de arte. |
| `unknown-ability` | erro | Habilidade que o mundo não declara | Declare em abilities ou corrija o nome. |
| `body-ref` | erro | Pedido de corpo com ID que não existe | Declare o corpo em bodies, no mundo, ou corrija a porta, o alvo ou o começo. |

## fisica (46)

A física ou o host se comportariam errado.

| Código | Nível | Problema | O que fazer |
|---|---|---|---|
| `wall-walkable` | erro | Parede que se atravessa | Pinte a célula como sólida (#) ou troque o tile. |
| `object-without-body` | erro | Objeto com aparência de sólido e sem corpo | Dê um solid ao objeto. |
| `stair-shape` | erro | Escada malformada | Uma escada liga um andar ao seguinte, cabe no mapa e não cruza outra. |
| `stair-blocked` | erro | Escada com célula sólida | Libere as células da escada. |
| `stair-disconnected` | erro | Escada que não chega ao andar certo | Encoste cada ponta numa célula livre do andar que ela promete. |
| `deep-water-without-access` | erro | Água funda sem regra de acesso | Declare access.deepWater. |
| `shape-invalid` | erro | Polígono de colisão inválido | Use um polígono convexo, com área, dentro do mapa e com pontos em sentido constante. |
| `shape-not-covered` | erro | Polígono em célula livre: a FIELD-B-R2 deixaria passar | Enquanto a física só lê a grade, marque a célula como sólida. |
| `refine-target` | erro | Recorte de algo que não é sólido parado, ou repetido | Recorte uma célula sólida (#) ou um objeto com solid, uma vez só. |
| `refine-outside` | erro | Recorte que sai do sólido que ele substitui | A peça só pode tirar parede, nunca pôr onde não havia. |
| `refine-level` | erro | Recorte que abre para outro andar ou para uma escada | Feche esse lado da peça: ali não há beirada que segure ninguém. |
| `refine-gated` | erro | Recorte em célula de material que pede habilidade | Troque o material da célula ou deixe a parede inteira. |
| `entity-level` | erro | Andar anotado diferente do andar do chão | O host e a física recusam o alvo. Corrija o level ou o lugar. |
| `entity-in-wall` | erro | Alvo dentro de parede ou de outro corpo | Ponha o pé do alvo em chão livre ou dentro do próprio solid. |
| `body-away-from-foot` | erro | Corpo do alvo longe do pé dele | O pé precisa estar dentro do solid; senão o próprio corpo barra a interação. |
| `target-in-gated-material` | erro | Alvo em material que pede habilidade, sem dizer isso | Ponha em requiresAbility a habilidade do material. Para quem só conversa, expectsAbilities basta. |
| `target-unreachable` | erro | Alvo que não se alcança nem com todas as habilidades | Abra um caminho, aproxime o alvo ou tire o que está na frente. |
| `target-needs-ability` | erro | Alvo que só se alcança com uma habilidade não declarada | Declare requiresAbility (o host confere) ou expectsAbilities (só diz que é de propósito). |
| `reach-across-gate` | alerta | Dá para pegar o alvo por cima de água funda, sem a habilidade | Afaste o alvo mais que o alcance, declare requiresAbility ou use o adaptador de interação do Dot. |
| `door-target-missing` | erro | Porta para mapa ou porta que não existe | Corrija to.mapId e to.doorId. |
| `door-no-return` | erro | Porta cujo destino não volta para ela | As duas portas precisam apontar uma para a outra. |
| `door-exit-locked` | erro | Entrada livre com saída trancada | Tire o requisito da saída ou ponha outra porta livre no mesmo trecho. |
| `door-level` | erro | Porta que pega outro andar | O gatilho inteiro e a chegada precisam ser do andar da porta. Encurte o gatilho. |
| `door-arrival-blocked` | erro | Chegada dentro de parede, corpo ou água funda | Mova a chegada para chão livre. |
| `door-arrival-on-trigger` | erro | Chegada em cima de um gatilho | Afaste a chegada do gatilho, senão a pessoa volta sem querer. |
| `door-not-pushable` | erro | Da chegada não se entra de novo na porta | Andando reto na direção enter, o pé precisa chegar ao gatilho em até 64 px. |
| `door-unreachable` | erro | Porta aonde não se chega | Abra um caminho até o gatilho. |
| `safe-point-blocked` | erro | Ponto seguro onde o pé não cabe sem habilidade | Mova o ponto para chão livre. |
| `safe-point-isolated` | erro | Ponto seguro sem saída a pé | Ligue o trecho ao chão principal ou a uma porta livre. |
| `body-arrival-blocked` | erro | Chegada onde o corpo exigido não cabe | Afaste a chegada da parede ou use um corpo menor. |
| `body-door-unusable` | erro | Porta que o corpo exigido não abre | Empurrando reto da chegada, o ponto do pé precisa tocar o gatilho antes de o corpo bater. Aprofunde o gatilho ou alargue o vão. |
| `body-door-unreachable` | erro | Porta aonde o corpo exigido não chega | Alargue o caminho até ela, ou liste em doors só as portas deste corpo. |
| `body-safe-point-blocked` | erro | Ponto seguro onde o corpo exigido não cabe | Mova o ponto para um lugar mais aberto. |
| `body-route-broken` | erro | Corpo exigido sem rota segura | Sem habilidade nenhuma, ele precisa ir do ponto seguro a uma porta livre, e voltar de onde entrou. |
| `body-map-unreachable` | erro | Mapa que exige um corpo que não chega até ele | Peça o corpo nos mapas do caminho ou diga onde ele começa em start. |
| `body-target-unreachable` | erro | Alvo pedido para o corpo, e ele não alcança | Abra espaço em volta do alvo ou tire-o de targets. |
| `body-needs-ability` | alerta | Corpo exigido que só chega com uma habilidade que o treinador dispensa | Alargue o caminho seco, ou declare em expectsAbilities que é de propósito. |
| `start-missing` | erro | Começo do jogo num mapa ou ponto que não existe | Aponte start para um ponto seguro. |
| `map-unreachable` | erro | Mapa aonde nenhuma porta leva | Ligue o mapa ao começo. |
| `quest-target-missing` | erro | Missão aponta para alvo ou mapa que não existe | Corrija o ID na missão ou ponha o alvo no mapa. |
| `quest-target-type` | erro | Missão pede uma ação que o alvo não oferece | Acerte interactions do alvo ou type da etapa. |
| `quest-stuck` | erro | Missão que não dá para terminar | Alguma etapa depende de uma porta que só abre depois dela, ou de um alvo fora de alcance. |
| `unknown-step` | erro | Porta pede etapa que nenhuma missão tem | Corrija requiresSteps, ou dê sentido ao nome na tabela requirements da história. |
| `gate-undefined` | erro | Porta pede requisito que a história não define | Ponha o nome em requirements. Sem isso o host deixa a porta fechada. |
| `requirement-ref` | erro | Condição da história malformada ou com ID que não existe | Use {flagId}, {questId}, {questId, stepId} ou {questId, status}, com IDs que a história declara. |
| `requirement-impossible` | erro | Requisito que se contradiz: a porta nunca abre | As condições de uma lista valem todas juntas. Tire a que nega a outra, ou separe em dois nomes. |

## editorial (31)

Os módulos aceitariam, mas o mapa diz duas coisas diferentes ou ficou pela metade.

| Código | Nível | Problema | O que fazer |
|---|---|---|---|
| `stair-material` | erro | Escada e material não combinam | kind stairs pede material stairs em todas as células, e material stairs só vale dentro de uma escada. |
| `actor-marker` | erro | Grupo sem marcador de atores, ou com mais de um | Um grupo com andares tem exatamente um plano actors; um grupo só de cenário não tem nenhum. |
| `plane-band` | erro | Faixa que não combina com o papel do plano | ground vai em backdrop, base, detail-low ou detail-high; strips, face e surface em sorted; foreground em over. |
| `plane-order` | erro | Planos fora de ordem no grupo | Do fundo para a frente: backdrop, base, detail-low, detail-high, sorted, actors, over. |
| `level-without-group` | erro | Andar sem grupo de planos, ou em dois grupos | Cada andar entra em um grupo só. |
| `plane-level` | erro | Plano num andar que não combina com o papel dele | ground e face ficam no andar de baixo; surface de andar alto ou de escada; o andar precisa ser do grupo. |
| `surface-level-conflict` | erro | Tampo pintado onde o chão é de outro andar | O tampo cobre só as células do próprio andar; a escada, só as dela. |
| `level-without-surface` | erro | Chão alto sem tampo pintado | Pinte a célula numa surface daquele andar. |
| `surface-overlap` | erro | Dois planos altos na mesma célula | Tampo, paredão e escada não repetem célula. |
| `ledge-without-face` | alerta | Beirada sul sem paredão pintado até o chão | Pinte a face nas linhas que a altura do andar ocupa. |
| `front-line-mismatch` | erro | Linha de apoio não bate com a altura do andar | frontY é a última linha do tampo mais a diferença de altura; anchorY é a última linha do paredão. |
| `water-mask-conflict` | erro | Máscara de água discorda do material | No miolo da célula: material seco pede 0, raso pede 1 ou 2, fundo pede 3. |
| `strip-material-conflict` | erro | Folha pintada e cobertura do material discordam | Folha em faixas só em material com cover strips, e toda célula dele com folha. Com foot-effect não se pinta folha. |
| `tile-material-conflict` | erro | Água pintada e material discordam | O tile de cima do base precisa representar o mesmo material da célula. |
| `invisible-wall` | alerta | Célula sólida sem nada pintado que explique | Pinte a parede ou libere a célula. |
| `placeholder-as-final` | erro | Arte provisória em mapa marcado como final | Troque a arte ou volte stage para blockout. |
| `interaction-role` | erro | Papel e interação não combinam | npc conversa; target se olha, pega ou aciona; scenery não tem interação. |
| `body-overlap` | alerta | Dois corpos no mesmo lugar | Separe os dois. |
| `entity-without-art` | erro | Pessoa ou objeto que o renderer não desenha | npc leva sprite de ator e nada de parts; target e scenery levam parts e nada de sprite. |
| `entity-state` | erro | Peça que depende de estado sem estado inicial | Declare state com um dos valores usados em when. |
| `door-entity` | erro | Porta ligada a um objeto que não existe | Corrija entityId. |
| `no-safe-point` | alerta | Mapa sem ponto seguro | Declare um: sem ele, a física usa o maior chão do mapa. |
| `body-door-one-sided` | erro | Porta pedida para um corpo só de um lado | Peça o mesmo corpo e a porta de volta no outro mapa. |
| `body-door-skipped` | alerta | Porta que leva a um mapa que não pede o corpo | Peça o corpo lá também, ou liste em doors só as portas dele. |
| `body-target-missed` | alerta | Alvos que o treinador alcança e o corpo exigido não | Abra espaço, ou liste em targets só os alvos que este corpo precisa alcançar. |
| `body-path-split` | alerta | Passagem em que o treinador cabe e o corpo exigido não | Alargue a passagem, se ela for para ele. Por dentro do mapa, os dois lugares ficam separados. |
| `unreachable-area` | alerta | Chão livre aonde ninguém chega | Feche a área ou abra um caminho. |
| `id-in-two-maps` | alerta | O mesmo ID de alvo em dois mapas | O host guarda o tipo de botão só pelo ID. Use IDs diferentes. |
| `ambiguous-step` | erro | Porta pede etapa que existe em mais de uma missão | O nome sozinho não diz de qual missão é. Diga na tabela requirements da história. |
| `route-needs-ability` | alerta | Alvo atrás de porta que pede habilidade, sem aviso no mapa | Se é de propósito, diga em expectsAbilities do mapa ou do alvo. Não precisa de requiresAbility: ela muda a interação, não o caminho. |
| `route-ability-conflict` | erro | O caminho pede mais habilidades do que o mapa declara | Complete expectsAbilities ou mude a porta. |
