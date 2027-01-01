# Revisão independente Fable — sistemas da trilogia Ranger

**Status:** revisão de estudo, 01/01/2027. Branch `review/fable-ranger-systems`, baseada em `coordination/pokeranch` @ `48e2385` conforme o briefing; contém só documentação e ferramentas de estudo. Nenhuma mudança no PokéRanch, na `main`, no beta, no Firebase ou em dados de jogadores. Sem merge e sem deploy. Este arquivo e as ferramentas em [`fable-review/`](fable-review/) são originais; não contêm código do jogo, bytecode, diálogo, imagem, áudio nem links privados.

**Entrada usada:** somente as três ROMs fornecidas pelo mantenedor e as ferramentas desta branch. Os quatro ZIPs de gameplay e o relatório interno **não estavam acessíveis** nesta sessão; por isso os dados foram regerados a partir das ROMs e as afirmações do relatório interno só puderam ser conferidas pelo resumo do [GAMEPLAY-STUDY.md](GAMEPLAY-STUDY.md).

## 1. Conclusões

1. **Os "135 grafos de navegação" de Guardian Signs não são navegação geral.** A camada tipo 6 é carregada pela classe `CMapPlacementDataLayerRunawayPoint`: são pontos de fuga de Pokémon selvagens. O código que a consome faz uma **escolha gulosa local** entre no máximo 4 vizinhos; não há busca A*/BFS nesse caminho.
2. **O combate de captura de Guardian é uma máquina de 12 estados com IDs**, trocados por uma única função de pedido. As transições Normal → Vitória, Normal → Derrota e os ramos exclusivos do modo solo e do cooperativo estão localizados por endereço.
3. **O comportamento de combate não está em tabelas: está em scripts.** Almia e Guardian usam a mesma máquina virtual de bytecode (palavras de 32 bits). O enquadramento das instruções, a chamada de função nativa e a instrução de espera foram confirmados contra o interpretador. Almia tem 346 scripts de Pokémon de batalha com esperas explícitas (mediana de 8 ticks).
4. **Guardian Signs tem 1.695 scripts no mesmo formato**, que o estudo anterior não catalogou.
5. **A tabela das 24 missões cooperativas guarda mais do que boss e alvo:** limite de tempo em formato MMSS, quatro faixas de recompensa e pesos que somam 10.000.
6. **O multiplayer é feito de variantes finas das classes single-player** sobre uma camada de transporte abstrata. Isso descreve a arquitetura local; não prova protocolo, autoridade nem taxa de sincronização.
7. **Não confirmados:** fórmula de dano ou de captura, hitboxes, semântica da maioria das funções nativas, fases específicas de bosses, protocolo de rede.

## 2. Método reproduzível

**Entradas** (cópias locais do mantenedor, fora do checkout):

| Jogo | Código | SHA-1 da ROM usada |
|---|---|---|
| Ranger | ARGE | `b45be8df861a8bc8e2361ff02b9b0f08c0498ac6` |
| Shadows of Almia | YP2E | `ca9c27752547e4d31fe5560265d9b7e09f9f83eb` |
| Guardian Signs | B3RE | `4a59c624ec69c5fc4eb76b7653af47047e106567` |

**Ambiente:** Python 3, `ndspy` e `capstone` (`pip install ndspy capstone`). Análise estática apenas; nada é executado.

**Convenção de endereços:** `G:arm9+0x3FB18` significa deslocamento dentro do ARM9 descomprimido de Guardian (RAM = `0x02000000` + deslocamento). `G:ov03+0x504` é deslocamento dentro do overlay 3 descomprimido. Bases de RAM: Guardian ov02 `0x020D1B80`, ov03 `0x020D00C0`; Almia ov00 e ov01 `0x0211C9E0`. Prefixos: `G` Guardian, `A` Almia, `R` Ranger.

**Passos** (`/private` é uma pasta local fora do repositório):

```sh
# dados (ferramentas já existentes na branch)
python guardian_gameplay.py /private/guardian.nds /private/Guardian-Gameplay
python guardian_gameplay_analysis.py /private/Guardian-Gameplay
python guardian_battle_joins.py /private/Guardian-Gameplay
python catalog_fsb.py /private/almia.nds /private/Almia-FSB
python ranger1/events_extract.py /private/ranger1.nds /private/Ranger1-Dados

# código (ferramentas desta revisão)
python fable-review/unpack_code.py /private/guardian.nds /private/code/guardian
python fable-review/rtti_names.py /private/code/guardian
python fable-review/private_listing.py /private/code/guardian 2 203fb18      # fábrica de camadas
python fable-review/gs_runaway_stats.py /private/Guardian-Gameplay
python fable-review/private_listing.py /private/code/guardian 2 20fd5d4 900  # decisão de fuga
python fable-review/const_calls.py /private/code/guardian 3 20d3d80 r1       # pedidos de estado
python fable-review/switches.py /private/code/guardian 3 CCapturePokemon
python fable-review/big_switches.py /private/code/guardian 2 24 30           # interpretador: 29 casos
python fable-review/override_diff.py /private/code/guardian 2 CCommu

# scripts
python fable-review/gs_scripts.py /private/guardian.nds /private/Guardian-Scripts
python fable-review/fsb_vm_stats.py /private/Guardian-Scripts
python fable-review/almia_fsb_extract.py /private/almia.nds /private/Almia-FSB-raw
python fable-review/almia_battle_stats.py /private/Almia-FSB-raw/battle
python fable-review/almia_quest_natives.py /private/Almia-FSB-raw
```

`private_listing.py` imprime código do jogo na tela para leitura local. Sua saída nunca deve ser commitada ou colada.

**Graus de confiança:** **Alta** = lido diretamente no código ou reproduzido em 100% dos dados. **Média** = padrão forte nos dados ou leitura estrutural do código, sem confirmação do significado. **Baixa** = só compatível com os dados.

## 3. Conferência dos números do estudo

| Afirmação do estudo | Resultado desta revisão |
|---|---|
| 32.231 registros de texto (4.269 + 13.485 + 14.477) | Ranger 4.269 e Guardian 14.477 reproduzidos. Almia não reexecutado (ver última linha). |
| Guardian: 135 grafos, 1.272 nós, 2.122 conexões, 100% resolvidas | Reproduzido. 1.580 conexões são recíprocas e 542 são de mão única. |
| Guardian: 2.549 posições de Pokémon, 2.547 com espécie | Reproduzido. |
| Guardian: 24 missões, boss em 24/24, 21 alvos correlacionados | Reproduzido. |
| Guardian: 1.944 retângulos, 1.647 marcadores | Reproduzido. Agora com nome de classe: `EventRect` e `StartPoint`. |
| Almia: 3.832 scripts, 549 de batalha | Reproduzido. |
| Ranger: 335 eventos, 237 zonas, 33 tabelas de missão | Reproduzido. |
| Ranger: 515 conexões e 524 spawns | A ferramenta imprime 715 e 724. A diferença é uma linha sentinela `NONE` por mapa (200 mapas): 715 − 200 = 515 e 724 − 200 = 524. Números corretos; vale registrar a subtração no README. |
| Almia: 1.667 regiões, 1.766 atores, 1.163 encontros, 1.501 objetos, seis matrizes | **Não reproduzido.** `export_system_data.py` para na linha 72: depende de `mapas/*.tsv` e de três arquivos de colisão gerados com o JAR de terceiros, que não estão na branch. |

## 4. Tabela principal

| # | Sistema | Evidência confirmada | Hipótese | Teste reproduzível | Recomendação | Confiança |
|---|---|---|---|---|---|---|
| B1 | Camadas de mapa (G) | Fábrica com 11 casos em `G:arm9+0x3FB18`: 1 Enemy, 2 Npc, 3 Object, 4 EventRect, 5 StartPoint, 6 RunawayPoint, 8 FloorAttribute, 9 WallAttribute, 10 Shadow; 0 e 7 sem classe | — | `private_listing.py … 203fb18` | Corrigir a nomenclatura do estudo | Alta |
| B2 | "Grafos" tipo 6 (G) | 135 camadas, 1–24 pontos (mediana 9), até 4 vizinhos; 36 camadas desconexas; 130 de 135 coexistem com camada Enemy; 429 layouts com inimigos não têm camada 6 | São rotas de fuga autorais, não malha de caminhada | `gs_runaway_stats.py` | Não usar como referência de pathfinding geral | Alta |
| B3 | Algoritmo executado (G) | Função `G:ov02+0x2BA54` (2.684 bytes): escolha por pontuação entre vizinhos diretos; sem lista aberta, sem conjunto de visitados | — | `private_listing.py … 20fd5d4 900` | Adotar versão própria: decisão O(4) | Alta |
| B4 | Vagas por ponto (G) | Cada ponto tem 9 vagas: 1 central e 8 em anel; reserva em `G:arm9+0x401AC`, posição em `G:arm9+0x403F8` | Raio do anel fixo | `private_listing.py` nos dois endereços | Vagas evitam empilhamento sem física | Alta |
| B5 | Parâmetros de campo (G) | Registro FPKD lido como raio em +0x0C, +0x10 e +0x14 e velocidade em +0x34 | +0x0E e +0x12 são ângulos de visão em graus | Perfil de colunas de `FPKD` (770 registros) | Dois raios + coleira + velocidade por espécie | Média |
| A1 | Estados de captura (G) | 12 IDs; seletor em `G:ov03+0x504`; pedido em `G:ov03+0x3CC0`; 22 pontos de chamada | Condições exatas de vitória e derrota | `const_calls.py … 20d3d80 r1` | Máquina com IDs e um único ponto de troca | Alta |
| A2 | Comandos do Pokémon (G) | Método virtual 30 de `CCapturePokemon` com 27 casos, 22 tratadores, em `G:ov03+0x22668` | São os comandos que os scripts acionam | `switches.py … CCapturePokemon` | — | Alta (estrutura) |
| A3 | Máquina virtual (A e G) | Interpretador em `G:arm9+0x65A80` e `A:arm9+0x44C9C`, 29 posições de opcode; palavra de 32 bits, opcode no byte baixo | — | `big_switches.py`, `fsb_vm_stats.py` | Scripts próprios com `esperar(n)` | Alta |
| A4 | Tempos (A) | 8.234 esperas em 549 scripts de batalha; mediana 8, p90 60 | 1 tick = 1 quadro | `almia_battle_stats.py` | Janelas de reação declaradas em dados | Alta (contagem), Média (unidade) |
| A5 | Cena de batalha (A) | `CBattleScene`: 12 casos em `A:ov01+0x2750`; 39 casos em `A:ov01+0x33EC` | Fases e comandos da batalha | `switches.py /private/code/almia 1 CBattleScene` | — | Alta (estrutura) |
| C1 | Scripts de Guardian | 1.695 contêineres (ACF 1–1695), 1.456.091 palavras, 858 nativas em 16 módulos | — | `gs_scripts.py`, `fsb_vm_stats.py` | Incluir no catálogo | Alta |
| C2 | Condição × ação (A) | 469 nativas; 19 usadas quase só como condição, 262 quase só como ação | As 19 são os predicados de flags e estado | `almia_quest_natives.py` | API própria separando predicados de ações | Média |
| C3 | Chave das quests (A) | Nenhuma nativa recebe o número da própria quest em mais de 7 de 62 scripts | Progresso usa IDs de flag independentes | `almia_quest_natives.py` | Não assumir "quest N = flag N" | Alta (resultado negativo) |
| D1 | Tabela de missões (G) | QSTD: 25 linhas de 108 bytes; boss, alvo e quantidade conferidos | Ver D2–D4 | `guardian_battle_joins.py` | Modelo de registro de missão | Alta |
| D2 | Tempo limite (G) | Campo +0x06: os 24 valores terminam em 00, 15, 30 ou 45 | Formato MMSS, de 1:00 a 11:00 | Perfil de colunas de `QSTD` | Tempo como bônus, não como falha | Média |
| D3 | Recompensa (G) | Quatro valores decrescentes em +0x0E a +0x14, de (5, 4, 3, 2) a (4500, 1750, 1250, 750) | Faixas por rank ou por tamanho do grupo | Idem | Faixas declaradas na missão | Média |
| D4 | Pesos (G) | +0x3C, +0x3E e +0x40 somam 10.000; +0x2A e +0x2E somam 9.000 | Sorteio de variantes em pontos-base | Idem | Variantes por peso | Baixa |
| D5 | Arquitetura co-op (G) | `CCommuWireless` → `CCommuDataManager` → `CCommuConnectBase`; `CCommuPokemon` troca 4 de 26 métodos | Mesma simulação nos dois modos | `override_diff.py … CCommu` | Co-op como variante fina do solo | Alta (estrutura) |

## 5. Detalhes por frente

### A. Combate

**Classes.** As três ROMs têm nomes de classe C++ nos binários: 236 em Ranger, 333 em Almia e 472 em Guardian (`rtti_names.py`). Isso dá uma taxonomia verificável sem interpretar símbolos por semelhança: em Guardian o campo fica no overlay 2 (`CField…`), a captura no overlay 3 (`CCapture…`) e os menus de multiplayer no overlay 26. Em Almia a batalha fica no overlay 1 (`CBattleScene`, `CBattleEnemy`, 17 classes `CBattleAssist…`).

**Máquina de estados da captura (Guardian).** Os estados são objetos únicos criados na carga do overlay (tabela de inicializadores estáticos de 44 entradas em `G:ov03+0x4A5EC`). A troca acontece em dois passos: um estado chama a função de pedido com um ID, e a cena aplica o pedido no seletor.

| ID | Estado | ID | Estado |
|---:|---|---:|---|
| 1 | Normal | 7 | saída da cena |
| 2 | Win | 8 | Before |
| 3 | Lose | 9 | Result |
| 4 | Runaway | 10 | AddBrowser |
| 5 | Reward | 11 | CheckRelease |
| 6 | Intrusion | 12 | DataChange |

Transições localizadas (deslocamentos em `G:ov03`):

| De | Para | Ponto de chamada |
|---|---|---|
| Before | Normal | `+0x298AC` |
| Normal | Win | `+0x2A9D0` |
| Normal | Lose | `+0x2A9F8` |
| Normal | Intrusion | `+0x2AA38` (só no modo cooperativo) |
| Normal | DataChange | `+0x2AA70`, `+0x2AAA0` (só no modo solo) |
| Win | Result ou Reward | `+0x2ABD8`, `+0x2AC00` |
| Result | AddBrowser ou CheckRelease | `+0x2B570`, `+0x2B58C` |
| AddBrowser | CheckRelease | `+0x2BC58` |
| Intrusion | Normal | `+0x2D090` |
| DataChange (rotina vizinha; dono não resolvido) | Normal | `+0x2D67C` |
| Reward | saída | `+0x2AF90` |
| Contexto | Reward | 6 pontos entre `+0x2EF0` e `+0x3098` |

Os dois ramos exclusivos dependem de um byte do contexto (+0x4F): o contexto solo grava 0 (`G:ov03+0x3438`) e o contexto cooperativo grava 1 (`G:ov03+0x2F7B4`). Com 1, Normal pode pedir Intrusion; com 0, pode pedir DataChange.

O estado Normal tem três subetapas internas antes do laço principal. A leitura estrutural das condições é: lista de Pokémon restantes vazia leva a Win; um predicado sobre o objeto do jogador leva a Lose. O significado exato desse predicado (por exemplo, energia zerada) é hipótese. Lose, Runaway e CheckRelease pedem o próximo estado por valor não constante; esses destinos não foram resolvidos.

**Scripts e tempo.** O interpretador busca uma palavra de 32 bits, usa o byte baixo como opcode e despacha por uma tabela de 29 posições (27 implementadas). Confirmado por leitura direta:

| Opcode | Comportamento | Confiança |
|---|---|---|
| `0x01` | chama função nativa: quantidade de argumentos no segundo byte; ID nos 16 bits altos, em que módulo = ID ÷ 1024 e índice = ID mod 1024; o resultado fica guardado | Alta |
| `0x02` | família de pausa: espera N ticks (N embutido ou retirado da pilha) ou cede um tick | Alta |
| `0x08` | desvio relativo; 111.027 de 111.030 alvos caem dentro do código em Guardian e 100% nos scripts de batalha de Almia | Alta |
| `0x10`, `0x11` | empilha constante de 16 ou de 32 bits | Alta |
| `0x06` | fim de rotina | Média |
| demais | não lidos | — |

O contador de espera é decrementado uma vez por chamada do passo do interpretador. Que cada chamada corresponda a um quadro é hipótese.

Scripts de batalha de Almia (549 contêineres, 676.890 palavras):

| Grupo | Arquivos | Mediana de palavras | Esperas por arquivo | Chamadas nativas por arquivo |
|---|---:|---:|---:|---:|
| pokemon | 346 | 1.733 | 20,8 | 305,6 |
| effect | 139 | 38 | 2,2 | 12,6 |
| start | 47 | 234 | 7,6 | 72,9 |
| tutorial | 9 | 655 | 38,6 | 157,9 |
| sequence | 7 | 27 | 1,9 | 9,9 |
| teamAI | 1 | 21 | 1,0 | 1,0 |

Esses scripts usam 78 funções nativas: 73 do módulo de batalha e 5 de uso geral. Cinco delas aparecem quase só como condição de desvio. As durações de espera mais comuns são 8, 30, 2, 4, 50, 16 e 60 ticks; o máximo é 2.000. Em Guardian são 22.544 esperas, dominadas por 30 e 60.

**O que isso significa para "padrões de ataque, tempos e fases de boss":** cada Pokémon de batalha de Almia é um programa próprio, com pausas declaradas. A estrutura está provada; o significado de cada nativa (mover, atacar, telegrafar) ainda não. Sem isso não é possível afirmar fases de um boss específico.

**Não presumir equivalência:** nada aqui é combate por turnos. Captura Ranger e a batalha clássica do PokéRanch são sistemas distintos.

### B. Navegação

**Estrutura dos dados.** Histograma de vizinhos por ponto: 0 → 102, 1 → 494, 2 → 480, 3 → 116, 4 → 80. Comprimento mediano de ligação: 128 px. Um quarto das ligações é de mão única, o que só faz sentido em rotas desenhadas à mão.

**Algoritmo efetivamente executado.** A função de comportamento de campo tem 7 casos. Dois usam os pontos de fuga:

- **Fuga.** Se o perseguidor está além do raio interno, o Pokémon apenas se vira. Caso contrário, sem ponto atual, ele pega os 2 pontos mais próximos de si e escolhe o de maior `distância(ponto, perseguidor) − distância(ponto, si)`. Já em um ponto, aplica a mesma pontuação aos até 4 vizinhos e vai para o melhor.
- **Ronda.** Sem perseguidor, começa no ponto mais próximo e depois sorteia um vizinho de forma uniforme.

Os outros casos observados: vigiar entre os dois raios; perseguir por no máximo 120 ticks enquanto o alvo estiver dentro de um raio de coleira medido a partir da origem; esperar o fim do movimento e virar-se.

**Vagas.** Ao chegar a um ponto, o Pokémon reserva uma de 9 vagas. A vaga 0 é o centro; as outras 8 ficam em passos de 45° com um desvio aleatório de 0 a 39°. A busca da vaga livre começa em posição sorteada.

**Parâmetros por espécie (FPKD, 88 bytes, 770 registros).** Raio interno (+0x0C) e externo (+0x10) em pixels; o interno é menor ou igual ao externo em 742 registros. Velocidade (+0x34) em ponto fixo 20.12, com valores típicos de 1,0 a 2,4 px por tick.

**Colisão.** As grades tipo 8, 9 e 10 são atributo de piso, atributo de parede e sombra (235, 775 e 125 grades). O significado dos códigos não foi decodificado.

**Limite desta frente.** Mostrei que o consumidor da camada 6 não faz busca. Não provei que não exista nenhuma rotina de busca no jogo inteiro; apenas não localizei uma. Movimento de NPC por script não foi analisado.

### C. Eventos e quests

**O que é tabela:** posições de inimigos, NPCs, objetos, pontos de entrada, retângulos de evento e grades de atributo (camadas 1 a 10 de Guardian); espécies e parâmetros de campo (FPKD); missões (QSTD); em Ranger, os blocos de missão.

**O que exige script:** condições, flags, requisitos, recompensas e o disparo de diálogo. Em Almia isso passa por 317 funções nativas do módulo de campo e evento, com 151.717 chamadas.

**Retângulos de evento (Guardian).** Registro de 10 bytes: x, y, largura, altura e um ID. Os 1.944 retângulos ficam dentro do mapa. O destino do ID (qual script ou rotina) não foi resolvido.

**Registros de 12 bytes dos contêineres.** Os dois primeiros campos se comportam como hashes (o primeiro é constante por arquivo). O terceiro não é início de rotina de forma consistente. Semântica em aberto.

**Scripts de campo de Almia.** Uma parte dos 3.102 arquivos `field` tem palavras fora do conjunto de opcodes e 648 desvios fora do código. Há um subformato ou dados embutidos que o leitor simples não trata.

### D. Multiplayer

**Registro de missão (QSTD), deslocamentos em bytes:**

| Campo | Conteúdo | Confiança |
|---|---|---|
| +0x00, +0x02 | par que sobe de (67, 66) a (72, 71) em seis degraus; a missão 24 repete o primeiro | Média: grupo ou mapa de templo |
| +0x04 | boss (índice FPKD) | Alta |
| +0x06 | tempo limite | Média |
| +0x08, +0x0A | alvo (índice FPKD) e quantidade | Alta |
| +0x0C | ID da missão no byte alto | Alta |
| +0x0E a +0x14 | quatro recompensas decrescentes | Média |
| +0x18 a +0x20 | até cinco índices FPKD; 516 funciona como vazio | Média |
| +0x3C a +0x40 | três pesos que somam 10.000 (missão 24: 4.000, 3.000, 3.000) | Baixa |

**Mecanismos ambientais.** Existem 33 classes `CFieldTargetObject…`: interruptor de uso único, interruptor de pressão, porta ligada a interruptor, zona de boss, piso elétrico, piso de magma, piso que desaba, pedra que cai, estalactite, baú, entre outros. São nomes de classe; o comportamento de cada uma não foi lido.

**Arquitetura cooperativa.** A captura em grupo troca 17 de 22 métodos do contexto e 11 de 17 do jogador, mas o gerenciador de comandos troca só construtor e destrutor. No campo, o contexto troca 31 de 36 métodos, enquanto o Pokémon selvagem troca 4 de 26. O estado `Intrusion` só é pedido no modo cooperativo e `DataChange` só no modo solo (ver o byte +0x4F na frente A). Que Intrusion represente a entrada de outro jogador numa captura em andamento é hipótese.

**O que não dá para afirmar:** quem é autoridade, o que trafega, em que frequência e como divergências são corrigidas. As rotinas locais não provam protocolo.

## 6. Correções sugeridas ao estudo

- Trocar "grafos de navegação" por "camada RunawayPoint (pontos de fuga)".
- Trocar "marcadores XY" por "StartPoint" e "retângulos candidatos" por "EventRect".
- Nomear as camadas 2 (Npc, 396 registros) e 3 (Object, 3.335 registros).
- Acrescentar os 1.695 scripts de Guardian.
- Registrar a subtração das 200 sentinelas nos totais de Ranger.
- Documentar a dependência do exportador de Almia ou fornecer um leitor próprio de mapas.

## 7. Recomendações para o PokéRanch

Todas são desenhos próprios; nada a copiar.

1. **Pontos de refúgio em expedições.** Uma camada autoral pequena por mapa, com até 4 ligações por ponto, escolha por pontuação e vagas 1 + 8. Custa poucas comparações por decisão e combina com o orçamento leve. O pathfinding dos moradores do rancho continua como está.
2. **Comportamento por dados.** Dois raios, coleira, tempo máximo de perseguição e velocidade por espécie. Um Pokémon tímido foge; um curioso vigia; ninguém persegue para sempre.
3. **Padrões de boss e Dojo como roteiros.** Rotinas com `esperar(n)` e chamadas a ações nomeadas, em geradores JS ou numa VM mínima. As janelas de aviso ficam declaradas e testáveis sem renderizar.
4. **Estados com ID e um único ponto de troca.** Facilita log, teste e replay.
5. **Eventos: predicados separados de ações.** Tabelas para onde e quem; roteiros para quando e o quê. IDs de flag independentes de IDs de quest.
6. **Ficha de missão para expedições e raids.** Objetivo (alvo e quantidade), clímax, recompensa em faixas, variantes por peso e nível sugerido. Tempo apenas como bônus, para preservar o tom cozy.
7. **Co-op como variante do solo.** Mesma simulação, com uma camada de transporte isolada. Solo sempre completo.

## 8. Limitações

- Análise estática, sem execução. Unidade de tempo e condições de transição ficam como hipótese até um teste dinâmico.
- Os quatro ZIPs e o relatório interno não foram lidos.
- As contagens de mapa de Almia não foram reproduzidas.
- Ranger (2006) recebeu só a conferência de contagens e o inventário de classes.
- O leitor de bytecode cobre o enquadramento e cinco opcodes; cerca de 0,02% das palavras de Guardian não se encaixam.
- Os nomes de classe indicam intenção do autor original, não comportamento comprovado; onde só há nome, a tabela diz "estrutura".

## 9. Três próximos experimentos

1. **Rotular as funções nativas mais usadas.** Localizar o registro das tabelas de módulos e ler as 30 nativas mais chamadas nos scripts de batalha de Almia. Critério de sucesso: linha do tempo de três Pokémon (ação, espera, ação) que bata com uma sessão jogada na cópia do mantenedor.
2. **Teste dinâmico da fuga e do tick.** Em ambiente próprio, registrar 50 decisões de fuga e comparar com a regra da pontuação; medir quantos quadros dura uma espera de 30. Critério: 50 de 50 e uma razão constante.
3. **Leitor próprio dos mapas de Almia.** Reproduzir 1.667, 1.766, 1.163 e 1.501 sem JAR de terceiros e ligar cada retângulo ao seu script. Critério: as quatro contagens idênticas e 100% dos retângulos ligados.
