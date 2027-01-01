# FABLE-REVIEW-06 — Comportamento e navegação dos Pokémon (Almia e Guardian)

Revisão F06 do Fable. Estudo e documentação apenas: nenhum arquivo do jogo, da engine, da `main`, da `beta`, do Firebase ou dos módulos dos Duets foi alterado. A `main` foi apenas lida.

- **Base:** `f99d60d` na branch `review/fable-ranger-systems`.
- **Método:** análise estática das cópias locais do mantenedor. Sem emulador.
- **Cópias (SHA-1):** Almia `ca9c27752547e4d31fe5560265d9b7e09f9f83eb`, Guardian `4a59c624ec69c5fc4eb76b7653af47047e106567`.
- **PokéRanch lido em:** `main` @ `bf9b922` (testes em `tests/open-world/` e lista de funções de `tools/ranch-v3-engine.js`).
- **Fica privado:** código descompactado, scripts e listagens. Os algoritmos abaixo estão descritos com minhas palavras; nenhum script foi copiado.

Convenção: `A:ov00+0x…` = RAM `0x0211C9E0` + deslocamento; `A:arm9`/`G:arm9` = RAM `0x02000000` + deslocamento; `G:ov02+0x…` = RAM `0x020D1B80` + deslocamento.

## Conclusão

1. **Não há evidência de busca de caminho em nenhum dos dois jogos.** Almia não tem camada de navegação nos mapas; os Pokémon andam em linha reta com uma sonda de colisão. Guardian tem pontos ligados à mão, mas o único consumidor escolhe o melhor vizinho, um passo por vez (F01). Nenhuma classe dos dois jogos tem nome de rota, caminho ou busca.
2. **Em Almia o comportamento é script, não código fixo.** Cada Pokémon selvagem roda um de 52 scripts de comportamento; o companheiro Pokémon e o NPC parceiro têm um script cada. O motor oferece 25 ações primitivas e 11 tipos de locomoção; o script decide.
3. **O padrão de Almia é: vagar, notar, perseguir, voltar.** Anda numa direção sorteada; se a sonda bate, para e sorteia outra. Nota o jogador por raio e cone de visão. Persegue em linha reta. Além de um raio da origem, desiste e volta.
4. **Longe do jogador, o Pokémon não pensa.** No script base, nada roda se o jogador está a mais de 250 px.
5. **Seguir é uma fila.** O primeiro segue o jogador; cada um dos outros segue o anterior. Param dentro de um raio de conforto, andam em velocidade normal quando perto e mudam para um deslocamento cronometrado quando longe. Seguidores de índice par e ímpar agem em ticks alternados.
6. **Guardian evita empilhar com vagas.** Ao chegar a um ponto, o Pokémon reserva uma de 9 vagas: o centro e 8 em volta, com desvio aleatório (F01).
7. **Rotas de NPC são roteiro.** Em Almia, NPCs andam porque um script manda "vá até (x, y)" e espera; não há rota autônoma.
8. **Os jogos não garantem contorno de obstáculo.** Eles contam com mapas desenhados para isso, coleira curta e pontos postos à mão. Um dos meus cenários mostra o limite: só com direção e desvio aleatório, 12 de 20 atores voltam para casa atrás de um muro longo.
9. **O PokéRanch já resolve o nível macro.** O motor atual decide rotina, viagens entre os 13 habitats, lotação e companheiro, para 25 Natures, sem teto de moradores. As propostas desta revisão ficam todas no nível micro, dentro do habitat, e só recebem o que Nature e rotina decidiram.
10. **Para populações grandes, a parte que não vem dos jogos é nossa:** um campo de distância por âncora para o caminho de volta, teto suave por célula, atualização escalonada e modo estacionado longe da câmera. Os 12 cenários sintéticos passam; quatro controles negativos derrubam exatamente os cenários esperados.

## Como reproduzir

```
# Almia: ações do motor, grafo de transições e tipos de locomoção
python fable-review/almia_behaviour_table.py /private/code/almia
# Almia: estatísticas dos 54 scripts de comportamento (operações, limiares, velocidades, sorteios)
python fable-review/almia_actor_script_stats.py /private/Almia-FSB-raw/field
# Guardian: pontos de fuga (F01)
python fable-review/gs_runaway_stats.py /private/Guardian-Gameplay
# Cenários sintéticos (não dependem de nenhum jogo)
python fable-review/habitat_scenarios_check.py fable-review/habitat-scenarios.synthetic.json --metrics
```

## 1. Almia — Pokémon selvagens

### Fatos

**Camadas do motor**

- **Ações.** Um seletor de 25 casos (`A:ov00+0x36124`) executa a ação corrente do ator. 15 das 25 rotinas pedem a ação 1 ao terminar, e a ação 1 é "parado": o desenho é de estrela, com a ação 1 no centro. A ação 1 não escolhe a próxima; só assenta o ator no chão ou o faz flutuar, conforme o tipo.
- **Locomoção.** Outro seletor (`A:ov00+0x3A150`) escolhe entre 7 rotinas de passo para 11 tipos de locomoção. Todas terminam na rotina comum de movimento com colisão (F03).
- **Comando.** O script fala com o motor por duas funções: uma de comando com 39 operações (`A:ov00+0x2C760`) e uma de propriedades com 77 identificadores.

**Scripts de comportamento** (54 arquivos: 52 de Pokémon selvagem, 1 de Pokémon parceiro, 1 de NPC parceiro)

| Uso | Scripts |
|---|---:|
| ler a própria posição | 54 |
| "ir até um ponto" | 54 |
| sondar colisão antes de andar e ler o ponto corrigido | 53 |
| "ir na direção de um alvo com velocidade dada" | 17 |
| sortear ângulo de 0 a 359 | presente em 70 chamadas |
| sortear de 0 a 99 (rolagem de chance) | 52 chamadas |

- Os scripts leem 37 propriedades distintas do ator: o comportamento é **um molde de script mais parâmetros por espécie**.
- Velocidades de aproximação vistas: 1,9 px por tick em 16 chamadas; 2,0; 0,4; 2,8; 3,5 e 2,6 nas demais.

**Algoritmo do script base**, a cada tick:

1. Calcula a distância ao jogador e à própria origem.
2. Se o jogador está a mais de 250 px, não faz nada neste tick.
3. **Vagando:** avança 0,5 px na direção atual. Antes, sonda o deslocamento com raio de 5 px. Se a sonda bate, fica no ponto corrigido e passa a "pausa". Depois de 150 ticks vagando, também pausa.
4. **Pausa:** após 60 ticks, sorteia um ângulo novo e volta a vagar.
5. **Notar:** vagando, testa se o jogador está a menos de 50 px, num teste que também recebe a direção do ator (leitura: cone de visão à frente). Se sim, passa a perseguir.
6. **Perseguir:** anda na direção do jogador a 0,4 px por tick. Se estiver a mais de 200 px da origem, passa a voltar.
7. **Voltar:** anda na direção da origem a 0,4 px por tick até ficar a menos de 10 px; então volta a vagar.

**Molde dos scripts numerados** (lido em um deles): espera o ator terminar de aparecer, depois roda uma máquina de 6 estados em que cada estado é uma sub-rotina que devolve o próximo. Raios de detecção, ângulos de visão e tempo de espera vêm das propriedades; o estado corrente é gravado de volta numa propriedade a cada tick.

### Hipóteses

- Os 51 scripts numerados são variações do mesmo molde (fugir, investir, ficar parado). *Confiança média:* tamanhos de 1,9 a 9,0 kB e o mesmo conjunto de operações; li um por inteiro.
- O limite de 250 px do script base vale, em espírito, para os demais por meio dos raios de detecção. *Confiança média.*
- Das 25 ações do motor, parte é animação de reação (susto, ataque) e parte é deslocamento. *Confiança baixa:* não as nomeei uma a uma.

## 2. Almia — NPCs e quem segue o jogador

### Fatos

- **NPCs.** As funções de script com ator e coordenadas somam 2.939, 2.532 e 4.086 chamadas; a que pergunta "ainda está andando?" soma 5.368. A maior parte está nos scripts de capítulo.
- **Fila de seguidores** (script do NPC parceiro):
  - o líder de cada um é o jogador, para o primeiro, ou o seguidor anterior;
  - o seguidor só age nos ticks cuja paridade casa com a do seu índice;
  - se a distância ao líder é menor que o limiar de conforto, para;
  - senão, pede ao motor um ponto de seguimento; se esse ponto está mais longe do que o próprio líder, ou coincide com ele, para;
  - ponto próximo: anda na direção dele a 2,0 px por tick; ponto distante: usa "ir até o ponto" com duração de 30 ticks.
- **Modo reunir:** o mesmo script tem um segundo modo em que cada um anda até ficar a menos de 192 px do alvo e então é posicionado.
- **Pokémon parceiro:** usa as mesmas operações de "ir até" e de sonda de colisão, com dois modos escolhidos por uma propriedade.
- Medido na F03: o NPC parceiro fica 30 a 40 px atrás, acelera e freia suavemente e continua andando depois que o jogador para.

### Hipóteses

- As três funções de NPC são "ir até", "ir até com outra animação" e "colocar em". *Confiança média:* lidas pelo uso, não pelo tratador (a de "colocar" foi conferida na F04).
- Na troca de mapa, os seguidores são recolocados junto ao jogador: os dois scripts começam movendo o ator para a posição do jogador quando ele está na origem do mapa. *Confiança média.*
- O "ponto de seguimento" fica atrás do líder, na direção oposta à que ele olha. *Confiança baixa:* não li a função que o calcula.

## 3. Guardian

### Fatos

- **Pontos de fuga** (F01): 135 grafos, 1.272 pontos, 2.122 ligações, um quarto de mão única. Fuga: pontua cada vizinho por `distância(ponto, perseguidor) − distância(ponto, si)` e vai ao melhor. Ronda: sorteia um vizinho. Perseguição: no máximo 120 ticks e só dentro de uma coleira medida da origem.
- **Vagas** (F01): 9 por ponto, reservadas ao chegar; a procura da vaga livre começa em posição sorteada.
- **Parâmetros por espécie** (F01): raio interno, raio externo e velocidade numa tabela de 770 registros.
- **Seguidor.** A rotina do acompanhante e do Pokémon parceiro (`G:ov02+0x19348`) calcula o ângulo até o alvo e consulta a camada de parede num ponto (`G:arm9+0x409C4`). É direção mais sonda, como em Almia.
- **Nomes de classe:** nada com rota, caminho, busca ou nó; só a camada de pontos de fuga.

### Hipóteses

- Não existe busca de caminho em Guardian. *Confiança média-alta:* o único consumidor dos pontos é guloso e não há classe nem estrutura típica; não provei a ausência no binário inteiro.
- Os pontos de fuga existem para que a fuga pareça inteligente sem busca: quem desenhou o mapa já pôs os pontos em lugares livres. *Confiança média.*

## 4. Algoritmo comprovado × hipótese, por tema

| Tema | Almia | Guardian |
|---|---|---|
| Grafo de navegação | não existe (fato) | pontos de fuga ligados à mão (fato) |
| Seleção de destino | ângulo sorteado; jogador; origem (fato, script base) | vizinho de melhor pontuação ou sorteado (fato) |
| Busca de rota | nenhuma encontrada | nenhuma encontrada |
| Replanejamento | sonda bateu → pausa → novo sorteio (fato) | reavalia vizinhos a cada chegada (fato) |
| Seguir o jogador | fila, conforto, duas marchas, paridade (fato) | direção mais sonda de parede (fato); fila não lida |
| Obstáculo | ponto corrigido pela colisão e troca de direção (fato) | sonda de um ponto na grade de parede (fato) |
| Troca de mapa | seguidor recolocado no jogador (hipótese) | não estudado |
| Fora da tela | script base não roda além de 250 px (fato) | ativação por raios por espécie (fato); limite de distância não lido |
| Não travar | pausa e novo sorteio; coleira e volta à origem (fato) | perseguição com prazo de 120 ticks (fato) |
| Não acumular | paridade na fila; raio de conforto (fato) | 9 vagas por ponto (fato) |

## 5. O PokéRanch hoje (só leitura)

Pelo que os testes da `main` afirmam:

- **13 habitats** num grafo com trechos recíprocos, portais e viagens de vários saltos.
- **25 Natures**, cada uma com um perfil numérico; a rotina depende da hora e do clima.
- **Lotação sem teto de moradores:** há medida de "lotado", dispersão e reunião, e os testes exigem que habitat cheio não vire pingue-pongue e que não haja rajadas de viagens.
- **Companheiro:** fora da contagem de população, sem viagens enquanto segue, caminho normal para casa.
- **Determinismo:** os testes comparam ocupação, sorteios, trajeto e saves com referências exatas.

Consequência para esta revisão: **nada aqui deve tocar nesse nível.** O que proponho é uma camada de movimento dentro do habitat, que recebe do motor "onde mora, o que está fazendo, com que ritmo" e devolve só posições para desenhar.

## 6. Aplicações

### Para os 13 habitats

- **Duas camadas com fronteira rígida.** Macro: o motor atual, intacto. Micro: posição dentro do habitat. A micro nunca decide atividade, viagem ou lotação, e usa um gerador de sorteio próprio para não alterar a sequência que os testes conferem.
- **Nature vira parâmetro, não regra.** Ritmo, tempo de pausa, raio de passeio e sociabilidade saem do perfil existente. Nenhuma Nature é removida, fundida ou reinterpretada.
- **Âncora de origem por morador em cada habitat.** Coleira em torno dela, como a origem de Almia. Voltar ao habitat de origem continua sendo decisão do motor; a camada micro só cuida do trecho final até a âncora.
- **Pontos de interesse com vagas em anéis.** Centro, depois 8, depois 16. Quem chega pega a próxima vaga; ninguém é recusado. Vem das 9 vagas de Guardian, estendido para não ter teto.
- **Pontos ligados à mão por habitat** para fuga, ronda e travessias estreitas, como em Guardian. Poucos por habitat; o resto é passeio livre.
- **Seguir o treinador em fila**, com raio de conforto e duas marchas. Companheiro continua fora da contagem, como já é.

### Para populações de 100 a 500

- **Atualização escalonada.** Cada morador é atualizado a cada B ticks, em baldes fixos pelo identificador. O custo por tick fica perto de N/B. Vem da paridade da fila de Almia.
- **Estacionado longe da câmera.** Fora do raio ativo, o morador não anda nem sonda; o motor macro continua sabendo onde ele mora e o que faz. Vem do limite de 250 px.
- **Teto suave por célula.** Entrar numa célula cheia conta como sonda que bateu: o morador escolhe outra direção. Não é limite de moradores; é espalhamento.
- **Campo de distância para voltar.** Uma varredura por âncora numa grade grossa, calculada uma vez e compartilhada. Cada morador lê só a própria célula. **Isto não vem dos jogos**: é o que proponho no lugar de busca por ator.
- **Recuo por migalhas.** Cada morador guarda os últimos pontos livres por onde passou; bloqueado três vezes, recua um. Também não vem dos jogos.

### O que não proponho

- Busca de caminho por morador a cada passo.
- Limite de moradores por habitat ou por ponto de interesse.
- Qualquer mudança em Nature, rotina, lotação ou companheiro do motor atual.

## 7. Cenários sintéticos

`fable-review/habitat-scenarios.synthetic.json` traz 3 mundos inventados e 12 cenários; `habitat_scenarios_check.py` é um modelo de referência determinístico que os confirma. Não é protótipo nem deve ser importado.

| Cenário | O que fixa | Origem |
|---|---|---|
| H01 | 100 moradores num habitat: no fim, nenhuma célula acima do teto suave; trabalho por tick limitado | proposta |
| H02 | 500 moradores: no máximo 50 atualizações por tick com 10 baldes; cada um atualizado 40 vezes em 400 ticks | Almia (paridade), estendido |
| H03 | 500 moradores, câmera num canto: só os próximos andam; os distantes não se movem | Almia (250 px) |
| H04 | seis seguidores mantêm a fila, entre 10 e 40 px uns dos outros | Almia (fila) |
| H05 | seguidores alcançam o treinador depois que ele se afasta muito | Almia (duas marchas) |
| H06 | com paredes: ninguém entra em parede nem fica bloqueado mais de 6 passos | Almia (sonda e novo sorteio) |
| H07 | bolsão côncavo não prende quem vaga | proposta (migalhas) |
| H08 | 20 moradores atrás de um muro longo voltam todos à âncora | proposta (campo de distância) |
| H09 | 30 moradores num comedouro: vagas em anéis, nenhuma repetida, todos atendidos | Guardian (vagas), sem teto |
| H10 | atividade "dormir": deslocamento zero mesmo com lotação máxima | fronteira macro e micro |
| H11 | ritmo maior cobre mais chão; o modelo não reordena ritmos | Nature como parâmetro |
| H12 | o morador 501 é aceito | sem limite artificial |

**Controles negativos** (cada um desliga uma regra e roda tudo de novo):

| Regra desligada | Cenários que passam a falhar |
|---|---|
| teto suave por célula | H01, H02, H12 |
| atualização escalonada | H01, H02, H03, H12 |
| marcha de alcance dos seguidores | H05 |
| campo de distância na volta | H08 (12 de 20 chegam em 4.000 ticks) |

O último controle é a evidência prática do item 8 da conclusão: o método dos jogos não basta para "voltar para casa" em mapa com muro longo.

## 8. Limitações

- **Só estático.** Nenhum comportamento foi observado em execução nesta rodada.
- **Um script numerado lido por inteiro**, mais o base e os dois de seguidor. Os outros 50 entram só nas estatísticas.
- **Ausência de busca de caminho é "não encontrada", não "provada inexistente".**
- **Guardian:** a fila do grupo, a ativação por distância e a troca de mapa dos seguidores não foram lidas; o que há vem da F01 e de uma rotina.
- **Nascimento, remoção e limite de inimigos por mapa em Almia não foram estudados.** Sei apenas que o registro persistente aceita até 48 atores por tipo e mapa (F04).
- **Li o PokéRanch pelos testes e pela lista de funções**, não pelo código do motor. Se alguma proposta esbarrar numa regra que os testes não mostram, vale a regra existente.
- **Os números dos cenários são do modelo de referência**, em mundos pequenos e inventados. Não são medida de desempenho do PokéRanch.

## 9. Próximos passos

1. O Duet portar os 12 cenários para a camada de movimento do protótipo de campo, com os mesmos controles negativos.
2. Medir no protótipo real o custo por tick com 500 moradores e baldes de tamanhos diferentes.
3. Ler a função que calcula o ponto de seguimento em Almia, para decidir a geometria da fila.
4. Em Guardian, ler o gerente do grupo para confirmar se a fila existe e como trata parede entre seguidor e líder.
