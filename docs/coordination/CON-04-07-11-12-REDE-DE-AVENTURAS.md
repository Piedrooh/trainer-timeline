# PokéRanch — Pesquisa e expansão do sistema de aventuras (CON-04 / 07 / 11 / 12)

Pesquisa de 01/01/2027 a pedido do mantenedor: quests de PokéTibia, Tibia, MMORPGs em geral, dungeons e raids. **Mudança de direção:** o jogador não deve receber apenas relíquias por entrar numa sala secreta. Precisamos de um sistema capaz de sustentar aventuras, cadeias de quests, novos acessos, desafios ambientais, dungeons com identidade e, posteriormente, bosses e cooperação. O Compêndio vem depois como registro das conquistas. Os candidatos anteriores ficam isolados; nenhum código de gameplay ou novo mapa está autorizado para publicação por este documento.

## 1. O que aprendemos com PokéTibia

PokéTibia abriga diferentes projetos; os primeiros exemplos são do PokéXGames (PXG), consultados na wiki do próprio servidor. PokeStorm/PBR são referências distintas, não regras universais.

| Referência real | Mecânica observada | O que aproveitar para o PokéRanch |
| --- | --- | --- |
| [Perrin Quest](https://wiki.pokexgames.com/index.php/Perrin_Quest) e [Photography Challenge](https://wiki.pokexgames.com/index.php/Mystery_Dungeon_-_Photography_Challenge) | Fotografia de alvos em ordem livre; investigação de portal evolui para missão em dungeon, libera um desafio repetível e loja temática. | Quest introdutória de pesquisa; câmera ou ferramenta narrativa; pistas em habitats e fotografar fenômenos/comportamentos; primeira conclusão desbloqueia uma aventura alternativa e itens temáticos da futura loja. |
| [Sphinx Quest](https://wiki.pokexgames.com/index.php/Sphinx_Quest) | Mistério sobre espécie fora do habitat, pesquisadores, procura por companheiro perdido, mecanismos, labirinto, enigmas e boss; retorno facilitado após etapas. | Uma hipótese interessante leva a investigação, várias etapas e resgate; usar mecanismos diegéticos e atalhos permanentes. Evitar grandes quantidades de drops e exigência de capturar/entregar Pokémon específico. |
| [Hans Investigation](https://wiki.pokexgames.com/Hans_Investigation) | Investigar desaparecimento, documentar evidências fotográficas em rota escolhida pelo jogador. | Investigar pistas em diferentes habitats, com mais de uma ordem de resolução, sem um caminho obrigatório mostrado em checklist. |
| [Johto Puzzles](https://wiki.pokexgames.com/Johto_Puzzles) + [Brooke Quest](https://wiki.pokexgames.com/index.php/Brooke_Quest) | Enigmas espalhados desbloqueiam uma cadeia maior; sequência de símbolos, caminhos/baús ocultos; desafios de memória e tipos. | Segredos pequenos e conectados por uma narrativa/campanha; conhecimento de tipos e learnsets gera vantagens reais, sem minigames que interrompam o combate. |
| [Kenny Quest](https://wiki.pokexgames.com/index.php/Kenny_Quest) | Reconhece um registro pré-existente; puzzles e fontes desbloqueiam uma dungeon e boss que exige execução tática. | Aproveitar a coleção e Trainer Cards existentes; usar companheiros pelas capacidades, não forçar uma espécie específica ou cadastro duplicado. |
| [Cosmic Quest](https://wiki.pokexgames.com/Cosmic_Quest) | A história conduz a duas dungeons temáticas complementares, com chefes próprios e objetivo comum. | Uma campanha pode ter duas áreas com regras diferentes cuja conclusão converge em uma etapa final. |
| [A Chord of Hope](https://wiki.pokexgames.com/index.php/A_Chord_of_Hope) | História de reencontro com personagens separados, pistas e objetos de memória. | Quests relacionadas às histórias, amizades e jornadas dos Pokémon que habitam o rancho, com recompensa emocional e efetiva. Não importar exigências numerosas/repetitivas de abates ou itens. |
| [Mystery Dungeons](https://wiki.pokexgames.com/index.php/Mystery_Dungeons) | Missões importantes já concluídas reaparecem como desafios com dificuldades e recompensas próprias; outras quests liberam acesso. | Conteúdo narrativo de primeira visita + modo desafio opcional posterior, usando as mesmas áreas com objetivos/condições diferentes. Não importar as travas tradicionais de energia, horário ou reset compulsório. |

Outras referências de PokéTibia: [PokeStorm – Quests Iniciais](https://wiki.pokestorm.com.br/index.php/Quests_Iniciais) apresenta uma entrada liberada por golpe de um Pokémon; [Quests Lendários](https://wiki.pokestorm.com.br/index.php/Quests_Lend%C3%A1rios) descreve acessos encadeados e artefatos de diferentes desafios; [PBR](https://pokemonbr.com/) apresenta exploração com habilidades, puzzles/dungeons e raids (apresentação do servidor, não verificação de cada quest). A documentação de PokeStorm é comunitária. As ideias de gates, artefatos e habilidades são úteis; grind de centenas/milhares de inimigos, chance de shiny, perda de XP e horários obrigatórios não combinam com o rancho.

**Lição de produto:** a recompensa mais importante às vezes é o acesso à próxima aventura. O mundo deve abrir novas possibilidades em resposta ao jogador, e não apenas acrescentar ícones de conquistas.

## 2. O que aprendemos com Tibia

| Referência real | Mecânica observada | Aplicação |
| --- | --- | --- |
| [Secret Library — anúncio CipSoft](https://www.tibia.com/news/?id=4668&subtopic=newsarchive), [guia comunitário](https://www.tibiawiki.com.br/wiki/The_Secret_Library_Quest) | Rumores, pistas, localizações ocultas, investigações por regiões, enigmas e encontros que liberam novos acessos; a exploração revela informação sobre a região. | Rede de pistas: um evento no Lago revela uma pista que leva a outro ambiente. Descobertas permanentes desbloqueiam atalhos e áreas, não uma lista de lugares clicados. |
| [Dream Courts — wiki comunitária](https://www.tibiawiki.com.br/wiki/The_Dream_Courts_Quest) | Vários desafios ambientais e chaves, com soluções diferentes; preparação pode favorecer o confronto posterior. | Ramos de puzzles: a habilidade certa ou uma descoberta anterior abre caminho/guardião alternativo. A preparação muda a estratégia, não só stats. |
| [Pits of Inferno — wiki comunitária](https://tibiawiki.com.br/wiki/The_Pits_of_Inferno_Quest) | Área central com várias alas, mecanismos específicos, recompensa intermediária, escolha de continuar e atalho liberado. | Uma dungeon extensa pode ter alas e checkpoints que respeitam sessões curtas, permitindo saída segura ou aprofundamento. |
| [Ferumbras' Ascendant — wiki comunitária](https://www.tibiawiki.com.br/wiki/Ferumbras%27_Ascendant_Quest) | Partes de um artefato em desafios distintos abrem uma área final; chefe é vencido usando mecânicas que exigem coordenação, não só dano. | Um arco maior conecta várias expedições, com descoberta-chave que abre o final. Bosses futuros devem ter regras próprias e desafios que mudam fases da luta. |
| [Djinn War — wiki comunitária](https://www.tibiawiki.com.br/wiki/The_Djinn_War_Quest) | Escolha de facção muda serviços e acessos. | Rotas e relações com personagens trazem consequências; evitar bloquear permanentemente coleções ou obrigar criar outra conta para explorar alternativa. |
| [Rotten Blood — registro dos bosses](https://www.tibia.com/news/?id=7442&subtopic=newsarchive), [sistema de loot](https://www.tibia.com/news/?id=7356&subtopic=newsarchive) | Progresso registrado em cadeia de bosses; recompensas com mecanismos contra azar prolongado e obtenção garantida via recursos acumulados. | Primeiro clear fixo, progresso por desafio, loot raro puramente complementar, duplicatas convertidas e prêmio garantido pela dedicação sem exigir sorte. |
| [Make Believe — atualização oficial CipSoft](https://www.cipsoft.com/en/press/press-releases/438-tibia-summer-update-2026) | Modo de prática e dificuldade com mecânicas adicionais. | Aprender padrão sem perder prêmio/progresso, desafios avançados opcionais; não aumentar só vida/dano. |
| [World Quests — site oficial](https://www.tibia.com/library/?subtopic=worldquests) | Distingue eventos de mundo e ações coletivas. | Eventos cooperativos opcionais futuros, sem exigir entrar às 20h ou punir ausência. |

**Lição de produto:** investir em desenho de progressão, mistérios, interdependência de áreas e NPCs. O mapa é um espaço onde existe uma história que pode ser descoberta.

## 3. Quests de MMORPG em geral

| Referência | Padrão de quest | Adaptação |
| --- | --- | --- |
| [WoW – Secrets of Azeroth](https://worldofwarcraft.blizzard.com/pt-br/news/23991795/desvende-os-segredos-de-azeroth) | Rumores, pistas e investigação; conteúdo pode ser descoberto sem presença diária. | Mistérios permanentes iniciados por NPC/objeto, com pistas ambientais e solução investigativa. |
| [WoW – Ratts/Incógnitro, análise dos desenvolvedores](https://worldofwarcraft.blizzard.com/pt-br/news/24179881) | Enigmas encadeados e sinais visuais de progresso no próprio mundo. | Mural de símbolos e alterações diégéticas, sistema de pistas que o jogador pode solicitar; não depender de guia externo. |
| [RuneScape – Elite Treasure Trails](https://rs.runescape.com/news/3260-elite-treasure-trails-and-new-rewards) | Pistas em sequência, direção/proximidade e baú de recompensa. | Caça ao tesouro com pistas decifráveis, guarda opcional, prêmio fixo e resultado verificável. |
| [RuneScape – Elemental Workshop III](https://rs.runescape.com/pt/news/2956-the-elemental-workshop-iii) | Explorar oficina, resolver um mecanismo e desbloquear uma possibilidade de produção. | Ruína/oficina que revela uma função inédita ou receita para a futura loja/customização; recompensa altera o que se pode fazer. |
| [Guild Wars 2 – Dynamic Events](https://www.guildwars2.com/en-gb/the-game/dynamic-events/) | Eventos locais reagem aos jogadores, com ganho individual por participação; [Auric Basin](https://wiki.guildwars2.com/wiki/Auric_Basin) (wiki comunitária) exemplifica cadeias locais e objetivos simultâneos. | Acontecimentos opcionais nas instâncias, resgates e cooperação, rotas que mudam localmente com resultado, sem risco ao rancho do jogador. |
| [GW2 – A New Friend](https://wiki.guildwars2.com/wiki/A_New_Friend) (wiki comunitária), [Secrets of the Obscure](https://www.guildwars2.com/en-gb/news/a-new-chapter-begins-in-guild-wars-2-secrets-of-the-obscure/) | Uma série de objetivos variados culmina em uma montaria que tem utilidade pelo mundo. | Campanhas por vínculo com companheiro, que desbloqueiam novas formas de explorar ou cosméticos; não exigir rotinas diárias/incubação compulsória. |
| [ESO – Antiquities, notas oficiais](https://forums.elderscrollsonline.com/en-gb/discussion/528633/pc-mac-patch-notes-v6-0-5-greymoor-update-26) | Encontrar pistas, localizar e escavar objetos; alguns em partes, com recompensas de decoração. | Arqueologia e história, pistas obtidas em outras missões e relíquias expostas; sem transformar todos os achados em minigame artificial. |
| [FFXIV – Variant Dungeon, notas 6.25](https://na.finalfantasyxiv.com/lodestone/topics/detail/0210a35806ead4c80482b12a3edd9eb5e4db5bb0) | Caminhos ramificados, dificuldades e narrativa revelada por exploração, participação flexível. | Escolher entre rotas reais com desafios distintos, caminhos físicos e retorno futuro com outros companheiros. |

## 4. Dungeons: arquitetura, não apenas mapas

- [GW2 — Instanced Combat](https://www.guildwars2.com/en/the-game/instanced-combat/): rotas exploráveis com ambientes e adversários diferentes. [Fractals of the Mists, update histórico](https://www.guildwars2.com/en/news/upcoming-changes-for-the-fractals-of-the-mists/): escala e mudanças de regras. Usar áreas autorais distintas, trechos variáveis e desafios que mudam estratégia.
- [WoW — Delves](https://worldofwarcraft.blizzard.com/en-us/news/24104270/uncover-the-secrets-of-delves-in-the-war-within): aventuras curtas que admitem solo ou grupo, companhia NPC e dificuldades, com puzzles, combates e chefes. Referência especialmente forte para sessões breves do celular. Não copiar cronogramas sazonais, requisitos de gear ou sistemas de chaves se isso virar obrigação.
- [WoW — atualizações de Mythic+](https://worldofwarcraft.blizzard.com/en-us/news/24174877): o próprio estúdio discutiu complexidade, punição e mudanças de dificuldade. Não sobrecarregar o jogador com 10 sistemas de afixos ou recompensas dependentes de cronômetro.
- [FFXIV — Sil'dihn Subterrane](https://na.finalfantasyxiv.com/lodestone/topics/detail/0210a35806ead4c80482b12a3edd9eb5e4db5bb0): história com caminhos diferentes e flexibilização de papéis. Em PokéRanch, diferentes learnsets podem abrir alternativas equivalentes; a rota não precisa estar marcada previamente.
- Referência de identidade visual/lúdica: [Pokémon Mystery Dungeon Rescue Team DX](https://mysterydungeon.pokemon.com/en-us/world/) e [gameplay](https://mysterydungeon.pokemon.com/en-us/gameplay/). Missões de resgate, preparação de equipe, movimentos relevantes e exploração. Adaptar o espírito de missão e companheirismo; não carregar punição de perder dinheiro/itens ou substituir o jogo inteiro pela mecânica de turnos.

**Classificação proposta de conteúdo:**
1. Exploração livre: cavernas/bosques/submerso, pistas, desvios, achados, sem necessidade de combate.
2. Dungeon narrativa: etapas e NPCs, puzzle/rota, revelações, encontro de clímax; checkpoints/atalhos e retorno livre.
3. Dungeon de desafio: revisita com objetivos alternativos, chefe ou regra diferente; modo de prática, sem obrigação ou prazo.
4. Ruínas/masmorras profundas: múltiplas alas, rotas e decisões de companheiro, segredos opcionais, encontro final. Conectar a uma campanha, não inventar sala aleatória.
5. Incursão cooperativa: etapa online futura, grupo pequeno com objetivos simultâneos e recompensa individual.

## 5. Bosses e raids: fases e cooperação

- [Lost Ark — Valtan Legion Raid](https://www.playlostark.com/en-gb/news/articles/lost-ark-academy-valtan?tag=academy): portões/checkpoints salvam progresso e dão recompensa por etapa; grupo pode parar e retomar. O [material de treino Inferno](https://www.playlostark.com/en-gb/news/articles/lost-ark-academy-inferno-legion-raids) ilustra ataques sinalizados e coordenação entre jogadores. Não copiar conteúdo ou exigências de item level/trava semanal.
- [Lost Ark — Inferno](https://www.playlostark.com/en-gb/news/articles/spells-in-spades-release-notes?language-picker=true) e [solo mode](https://www.playlostark.com/en-us/game/releases/cool-retreat): dificuldade de prestígio/tributo cosmético, possibilidade de aprender mecanicamente antes de competir em grupo.
- [GW2 — Emboldened](https://www.guildwars2.com/en/news/arenanet-studio-update-june-2022/): assistência opcional e grupos de aprendizagem enquanto se mantêm mecânicas fundamentais. 
- [FFXIV — manual de grupo](https://na.finalfantasyxiv.com/game_manual/pp/): ferramentas de prontidão, substituição/reentrada e controle do grupo. 
- [Pokémon Scarlet/Violet — Tera Raids](https://press.pokemon.com/pt-BR/releases/NEW-DETAILS-REVEALED-FOR-POKEMON-SCARLET-AND-POKEMON-VIOLET-INCLUDING-): combate cooperativo entre quatro treinadores e suporte para colegas. Referência Pokémon, não MMORPG.

**Conceito original de boss:** cada chefe tem identidade e comportamento: ensina um padrão, combina mecânicas em fase seguinte, dá oportunidade de resposta, altera arena ou condição na última fase. Exemplos de ações: desviar de investida, proteger aliado, interromper escudo, ativar mecanismos, usar golpe compatível, trocar de posicionamento. Não criar boss que só tenha HP alto/pancada forte, minigame desconectado ou sinais visuais impossíveis de perceber.

**Raids futuras:** começar com pequeno grupo (proposta 2–4, tamanho a validar), cada pessoa controla Pokémon escolhido; funções flexíveis de dano, suporte e exploração, sem classe/espécie obrigatória. Lobby por convite, sessão isolada, sinais acessíveis, confirmação dos participantes, tratamento de desconexão e retorno, prêmio individual validado, checkpoints. Modo solo/prática com NPCs como alternativa a discutir; não depende de jogadores entrando em horário fixo. Normalizar atributos competitivos conforme formato aprovado; vitória por coordenação. Sem loot roubável ou perda permanente de posse/coleção.

## 6. Proposta de sistema: Rede de Aventuras

O rancho continua sendo o lar dos Pokémon. A camada de aventuras é **opcional** e tem uma vida própria. O jogador escolhe quando sair, qual companheiro levar e que história seguir. Não colocar urgências ou necessidades degradantes no mundo tranquilo.

### Loop

**Rumor/pedido/objeto misterioso → aceitar a quest → investigar e preparar companheiro → pista/entrada física → expedição/dungeon → decisões e desafios → descoberta/boss opcional → recompensa → novas oportunidades → voltar ao rancho.**

### Camadas

| Camada | Papel |
| --- | --- |
| Mural/Diário de Aventuras no Posto | Consultar histórias, quests aceitas e pistas, sem virar teleporte/tarefa diária. NPCs e segredos também iniciam quests diretamente no mundo. |
| Campanhas / arcos | Cadeias narrativas com capítulos, personagens e objetivos que se conectam, desbloqueando dungeons/atalhos ou novas mecânicas. |
| Quests secundárias | Histórias menores e opcionais em regiões, que usam tipos diferentes de gameplay e podem revelar segredos da campanha principal. |
| Expedições e dungeons | Mapas isolados, autorais, físicos, conectados por entradas/saídas e trilhas; caminhos alternativos e desafios próprios, checkpoints. |
| Desafios / bosses / raids | Combates estratégicos, fases, prática e dificuldades opcionais; cooperação posterior. |
| Loja, acervo e customização | Receber itens e recursos concretos, desbloquear catálogo e decorar o espaço próprio (CON-15). |
| Compêndio / Diário | Registro do que foi efetivamente conquistado, não motivo único para jogar. |

### Biblioteca reutilizável de quests

| Tipo de objetivo | Interação significativa (exemplo original) |
| --- | --- |
| Investigação | Conversar com moradores/NPCs, observar evidências e relacionar pistas provenientes de regiões diferentes. |
| Cartografia | Registrar passagens naturais, descobrir sala lateral, encontrar saída alternativa em mapa real. |
| Fotografia / pesquisa | Fotografar fenômenos, pegadas, plantas ou comportamentos de Pokémon; escolher roteiro com o companheiro apropriado. |
| Relíquia / arqueologia | Decifrar inscrições ou reconhecer vestígios em camadas distintas, usar Dig/Cut/Dive em contexto. |
| Resgate | Localizar personagem, orientar a volta por um caminho seguro e resolver obstáculos; sem perda permanente por falha. |
| Escolta | Proteger ou ajudar um personagem durante expedição, escolhendo caminhos e usando aptidões; não ameaçar moradores reais se ignorar. |
| Puzzle ambiental | Alterar água, mecanismos, clima local, interruptores, luz ou passagens em sequência lógica; feedback e caminhos alternativos. |
| Portal/Chave de aventura | Reunir evidências obtidas em diferentes quests que revelem acesso a uma nova região; não consumir relíquias da coleção. |
| Desafio de habilidade | Superar um circuito/encounter com o Pokémon que o jogador usa, respeitando learnsets e atributos; sem minigame que interrompa o fluxo. |
| História de companheirismo | Reencontro de amigos, memória de jornada ou momento de vínculo que surge do histórico/espécie/Nature, sem forçar a relação. |
| Defesa/dinâmica local | Atividade opcional durante uma expedição para defender equipamento, investigador ou passagem, com alternativas. |
| Boss/raid | Vencer fases com mecânicas, coordenação e suporte. Apenas após os conceitos CON-11/12 e infraestrutura adequada. |

### Recompensas que abrem possibilidades

- **Primeira conclusão:** recompensa fixa, previsível e significativa (acesso a nova área, projeto de decoração, ferramenta de exploração, título, moeda/recurso de aquisição futuro), além da memória/relíquia.
- **Desbloqueios:** passagem física permanente, atalho, nova rota, nova quest ou capítulo; jogador percebe uma mudança de possibilidades.
- **Loot de aventura:** itens úteis em expedições (instrumentos/pistas/chaves, consumíveis não competitivos a avaliar), projetos/decoração e acessórios. A raridade não pode ser o único caminho de progressão.
- **Loja/CON-15:** catálogo próprio com aquisição/desbloqueios a decidir; aventuras são fontes complementares de itens únicos ou recursos, sem obrigar exploração repetitiva para decorar.
- **Desafio opcional:** troféu individual, títulos cosméticos, bônus simbólicos; se houver aleatoriedade de prêmio secundário, proteger contra azar, converter duplicatas e permitir aquisição determinística. Nenhum loot de poder obrigatório para PvP.
- **Treino e vínculo:** possíveis recompensas ligadas a história, amizade e treinamento. CON-16 IV/EV requer regras e formatos aprovados; não alterar balanceamento atual ou forçar grind.

## 7. Exemplo original de uma campanha interligada — ainda concept

**O Arquivo das Três Relíquias**: um explorador no Posto encontra desenhos indicando que três lugares distantes guardam símbolos complementares. Isso abre uma investigação opcional. Quem já encontrou Pérola de Água Doce, Amonite ou Folha Dourada mantém a descoberta; não precisa repetir a mesma missão nem perder itens.

1. **Um mapa incompleto (quest de investigação):** encontrar o explorador, examinar pistas no Posto e no Lago. Ele apresenta duas hipóteses; o jogador escolhe que região investigar primeiro. A descoberta anterior pode dar uma pista imediatamente.
2. **A origem das correntes (dungeon aquática):** chegar fisicamente com companheiro que aprenda Dive. Rotas e correntes oferecem evidências de um símbolo. Escutar/observar permite descobrir um atalho e uma ferramenta decorativa; a pérola original continua preservada.
3. **Marcas na pedra (dungeon fóssil):** Chegar com companheiro que aprenda Dig; rotas e interações internas distintas a avaliar; procurar estratos/inscrições, distinguir pistas válidas e encontrar uma câmara sem exigir dezenas de escavações. A evidência esclarece o significado de outro símbolo.
4. **O guardião do bosque (expedição de rota e encontro):** trilha interativa, obstáculo de Cut e NPC perdido ou sala escondida. Escolha de companheiro permite alternativas, sem exigir um Pokémon único. A terceira evidência revela o destino final.
5. **Arquivo oculto (nova dungeon):** os símbolos registrados liberam entrada física; ela contém múltiplos caminhos, um enigma com pistas das três etapas e um encontro de clímax. Um boss opcional futuro pode ter sua defesa desativada por uma pista bem interpretada (CON-11, design a aprovar), em vez de lutar só contra vida alta.
6. **Recompensa:** mapa/atalho para uma nova região, escolha de projeto ornamental temático para a loja/acervo futuro, título/troféu do arco e registro do companheiro. Nenhum item consumido; todos os capítulos persistem.

Outros arcos a conceitualizar: **Estação Abandonada** (energia e circuito em Usina, rotas e pesquisa; golpe compatível confirmado nos dados), **Fendas de Gelo** (pistas, travessia e resgate em Neve), **Estratos de Obsidiana** (geologia e caminhos na região do Vulcão). Estes exemplos não são mapas aprovados nem reintroduzem Pântano/Montanha rejeitados. Substituir nomes/temas conforme revisão visual e de gameplay.

## 8. Escalar o sistema de verdade: base técnica independente do conteúdo

Não programar uma `if` nova no motor para cada quest. Proposta de framework baseada em dados e eventos, compatível com JS atual:

- Catálogo versionado com ID estável de campanha/quest/etapa, título, personagem, diálogo, pré-requisitos, entrada, objetivos, ramos, contrato de descoberta e recompensas. Usar estados claros (oculta, disponível, aceita, em andamento, concluída); não revelar spoiler em objeto não descoberto.
- Grafo de etapas e pré-requisitos: permitir ordem livre quando a história permite, desbloqueios sem perder estado, validar ciclos ou destinos inalcançáveis na build.
- Componentes de objetivo reutilizáveis (entrar por habilidade, investigar, interagir, fotografar, resgatar, escoltar, resolver puzzle, concluir encontro/boss); eventos gerados pelo jogo, não por clique no menu. Ações do companheiro consultam learnsets forma a forma; qualquer espécie pode participar de conteúdo adequado, não inventar golpes.
- NPC/diálogo modular, pistas e feedback opcional. Mural lista quests conhecidas/aceitas, origem, fase e objetivo atual. Sem spoiler de segredos ou cronômetro compulsório.
- Companheiro atualmente segue treinador no rancho; equipe de expedição de 2–3 Pokémon pode ser **conceito futuro** se necessário para campanhas/co-op. Não mexer no acompanhamento aprovado sem decisão. Usar capacidades/estratégia que deem função a Pokémon fracos, não só stats.
- Persistência por conta, ID de quest e do residente, progresso/checkpoint, eventos idempotentes, primeira conclusão com prêmio único, histórico após evolução. Desbloqueios funcionais validados, coleção e moeda fictícia não duplicáveis. Integrar ao save existente com testes de versão, duas janelas, backup e recuperação, sem escrever em Firebase real durante QA.
- Backend autoritativo, autenticação, sessão, reconexão, lobbies e permissões ficam para multiplayer; não confiar em resultado/recompensa enviado por cliente em partida online. Não ativar arquitetura cara sem aprovação.
- Conteúdo e engine separados: designer cria campanha por dados+mapas Tiled, revisa roteiro, valida transições e recompensas em testes, sem modificar vários milhares de linhas por quest.

### Sequência proposta (não autorizada para implementação ainda)

| Marco | Entrega |
| --- | --- |
| A | Concept e engine/contrato de quests + mural + NPC e primeiro fluxo de investigação. Protótipo de 1 campanha com 4–6 capítulos e 2–3 dungeons, pelo menos uma área nova e rota abre o mapa seguinte. |
| B | Overhaul autoral das 3 existentes e ampliação de exploração com campanhas interligadas. Primeiro lote sugerido (meta de conteúdo para validação, não compromisso): 10–15 quests variadas, 4–6 dungeons no total, 2–3 arcos; medir tempo, diversão e acesso com Pokémon diferentes. |
| C | Recompensas/acervo e customização (CON-15), Compêndio retomado quando existir conteúdo suficiente, e maior variedade de contratos opcionais. |
| D | Boss Battles e dificuldades (CON-11); reaproveitar engine de ação quando faz sentido, ou modalidade clássica se aprovada. Testar padrões, sinais, retry e vitória por habilidade. |
| E | Multiplayer, raids (CON-12), atividades sociais e reações, após fundação online (CON-06/13/14); grupos pequenos, recompensa individual/validada, reconexão/testes de segurança. |

### O que não copiar de MMORPGs

Monstros em quantidade arbitrária, penalidades por morrer que removem Pokémon/itens de jornada, timers em dungeons normais, limite de energia, semana de FOMO, loot com sorte obrigatória, farming compulsório, várias moedas sem propósito, travas de aquisição que forçam grind para competir e objetivos que parecem tarefas de manutenção do rancho.

### Critérios de aprovação antes de implementar

1. Cada quest tem motivação, ação significativa, consequência observável e prêmio; sem cumprir a missão clicando menus.
2. Cada dungeon tem identidade mecânica e propósito, entrada/retorno seguros, pelo menos uma descoberta/desbloqueio real. Diferentes dungeons não podem reusar a mesma sequência com outro fundo.
3. O jogador pode ignorar e voltar depois, abandonar sem punição ao rancho; desafios de habilidade opcionais. 
4. Recompensas interessam antes e depois da aventura, e a primeira conclusão é garantida. O Compêndio registra, não fabrica valor.
5. Playtest real: tela de quest, diálogo/pista, entrada, desafio, conclusão, recompensa, saída, recarga, retry, outra conta, rede e touch, Pokémon diversos; definir métricas de duração e diversidade a partir de testes, não números inventados.
6. Branches isoladas, sem mexer na main ou nos saves reais; concept visual validado com o mantenedor, depois implementação. Candidato anterior de Compêndio permanece isolado e candidato das três salas adicionais não é publicado.

**Próxima decisão:** escolher o primeiro arco completo e a maneira de aceitar/acompanhar quests. Não criar dezenas de mapas isolados antes de definir o sistema e validar uma aventura que seja realmente divertida.
