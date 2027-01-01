# Rede de Aventuras — concept 01: O Arquivo das Três Relíquias

**Status: CONCEPT PARA REVISÃO.** Mantenedor aprovou iniciar o conceito em 01/01/2027. Não é autorização de implementação, alteração de Firebase, merge ou deploy. Este briefing complementa [pesquisa de MMORPGs e PokéTibia](CON-04-07-11-12-REDE-DE-AVENTURAS.md); substitui a intenção de acrescentar apenas salas com itens. CON-02 Compêndio continua adiado. Mapas, UI, personagens, recompensas e tempos abaixo são propostas a validar.

## 1. Fantasia e loop

PokéRanch é o lar dos Pokémon das jornadas do jogador. As aventuras são um segundo loop, escolhido voluntariamente: **conhecer uma história → investigar → preparar companheiro → entrar fisicamente → explorar/solucionar → receber recompensa útil → abrir outra história**. Não se trata de uma campanha linear obrigatória nem de simulação de manutenção. Os 13 habitats continuam normais. A aventura não se resolve em menus e não exige rotina diária.

Premissa: Lira, cartógrafa visitante no Posto, encontrou três símbolos num fragmento de mapa antigo. Eles correspondem a vestígios do Lago, Vale e Floresta. Ao reconstruí-lo, o jogador descobre um antigo arquivo de exploradores e uma rota para regiões ainda não cartografadas. Lira é nome provisório de um NPC novo, não uma substituição de treinador.

## 2. Interface: como uma quest entra no jogo

- Mural físico no Posto: botão contextual ao chegar perto ("Ler mural"). Também há NPCs que iniciam histórias secundárias em mapas. Nenhuma missão é aceita automaticamente.
- Diálogo curto em caixa no mapa, nome + retrato/sprite + avançar + aceitar/agora não. Recusar deixa o pedido lá; não altera relação, tempo, flora ou saúde dos moradores. NPC fala diferente após descoberta, sem mensagens repetidas.
- Aba **Quests** ao lado de Expedições/Diário, mesma linguagem Pokémon HOME já aprovada. Exibe campanhas conhecidas, secundárias, concluídas; detalhe mostra origem, objetivo, fatos descobertos, recompensa conhecida. Segredo/rota final continua com "?" até ser descoberto. Não exibir percentuais de conteúdos desconhecidos, números de itens sem contexto, dailies, ou teleporte.
- Jogador fixa uma quest, no máximo um objetivo discreto no HUD; oculta/desfixa quando quiser. Acompanhar não realiza etapas. A aba Expedições indica condições de acesso conhecidas e companheiro elegível do acervo; entrada física permanece indispensável.
- Indícios visuais no mapa (forma, cor e som opcionais), ajuda contextual quando solicitada. Sem flecha apontando caminho inteiro nem caixa de quiz bloqueando a exploração. Botões de toque grandes, texto com contraste, feedback sonoro opcional e estados legíveis sem depender apenas de cor. Web desktop/mobile responsivos. Android nativo fora de escopo.

## 3. Campanha principal — 6 capítulos, três ramos em ordem livre, um mapa inédito

| Capítulo | Onde começa | Objetivo e gameplay | Ganho concreto |
| --- | --- | --- | --- |
| 1. O mapa incompleto | Posto, mural + Lira | Aproximar-se do mural; ler mapa quebrado; falar com Lira e decidir investigar. Três hipóteses: águas, pedras, trilha. | Mapa de pesquisa com pistas, não marcador GPS. Abre as três linhas de investigação. |
| 2. O caminho das águas | Lago → Gruta da Nascente | Dive para entrada física. Gruta: bifurcação, corrente e três comportas; observar fluxo pelas inscrições, direcionar água para o canal antigo, atravessar passarela que surge. | Selo de Água, abertura física permanente de atalho; primeira recompensa de expedição. |
| 3. Ecos da pedra | Vale → Galerias dos Fósseis | Dig para entrada física. Câmara com três estratos, vestígios visíveis e paredes frágeis; reconhecer ordem das camadas examinando parede, escavar somente pontos coerentes. | Selo de Pedra, nova passagem atrás da parede; projeto de luminária fóssil exclusivo para customização futura. |
| 4. O rastro perdido | Floresta → Bosque Escondido | Cut para entrada física. Seguir marcas de um pesquisador perdido, reconstruir trilha, encontrar e acompanhar visitante de volta a caminho seguro; interagir com obstáculos do mapa. | Selo de Folha, rota curta revelada; projeto de banco de madeira com inscrições. |
| 5. A porta dos exploradores | Posto e entrada oculta em mapa de acesso | Confrontar três desenhos com a carta de Lira; uma passagem antes irreconhecível é revelada. A entrada tem marca única, não surge como botão de teleporte. | Acesso permanente ao Arquivo Oculto. |
| 6. O Arquivo Oculto | Dungeon inédita com 3 alas | No salão central examinar mapa; resolver três mecanismos usando as pistas conhecidas, em ordem livre, liberar atalhos. Recuperar o atlas na câmara final e sair pela nova passagem. | Atlas de Explorador + acesso ao primeiro destino novo, título cosmético e voucher/projeto para futura loja de decoração. |

Não pedir que o jogador entregue, venda ou consuma Pérola, Amonite ou Folha Dourada. Quem já encontrou relíquia recebe diálogo de reconhecimento e conserva data/companheiro; precisa jogar os novos desafios, não refazer a descoberta antiga. Cada novo selo é consequência do objetivo resolvido, não uma recompensa aleatória. Títulos/projetos podem ser registrados no save de aventura mesmo antes da UI de Compêndio/loja existir; interface não anuncia função indisponível como pronta.

### Planta e mecânicas: não fazer três variações do mesmo puzzle

**Gruta da Nascente – água doce, sem naufrágio.** Entrada → mirante de corrente → bifurcação (sala opcional com pérola existente) → sala das comportas → canal antigo/atalho → retorno. Na proposta, marcas esculpidas indicam o destino da água; girar duas comportas altera direção e som/efeito do fluxo realmente. A terceira abre a passagem quando fluxo chega ao marco correto. Erro só redireciona água; possibilidade de observar e tentar outra vez. Não impor oxigênio, reflexo rápido ou outro golpe obrigatório após Dive.

**Galerias dos Fósseis.** Entrada → paredão estratificado com marcas visíveis → duas galerias opcionais → câmara de estratos → sala de saída. O jogador observa três fragmentos preservados na parede e procura os pontos equivalentes no chão, em ordem dedutível antiga/intermediária/recente. Dig executado pelo companheiro habilitado; pistas opcionais ao examinar. Dig incorreto não destrói coletável nem reseta campanha. A parede revela a inscrição/atalho quando evidências são reunidas. A recompensa não é apenas outro fóssil.

**Bosque Escondido.** Entrada → cruzamento de trilhas → clareira com pistas (folhas cortadas, pegada e fita) → explorador visitante → escolha de rota segura (a curta bloqueada por galhos / a mais longa livre). NPC caminha realmente, espera se jogador se distancia, não morre nem perde prêmio; é possível retomar. Cut abre a rota curta sem espécie obrigatória. Não transformar em obrigação ou arriscar Pokémon residentes. Reconhecimento ao chegar ao mirante; desenho concede terceiro selo.

**Arquivo Oculto (área nova, conceitual).** Planta em hub/alas: entrada física desbloqueada → saguão central → alas Água/Pedra/Folha → sala do Atlas. As alas são desafios de dedução espacial: guiar um fluxo, alinhar marcas de estratos, abrir rota por um símbolo botânico. Empregar apenas interações de cenário (qualquer companheiro pode entrar, não obrigar reaprender três golpes na mesma sessão). Pistas anotadas ficam legíveis junto ao mecanismo. Cada ala abre uma porta de volta ao hub; checkpoints ao entrar ou resolver ala; a câmara final mostra o mapa do próximo destino. Encontro com Guardião do Arquivo em arena lateral **conceito futuro CON-11**; não bloqueia final narrativo neste piloto. O futuro chefe protege o núcleo e alterna áreas de risco e aberturas, sem mero aumento de HP. Ainda não definir espécie, vida ou ataques antes de validar combate/boss.

## 4. Progressão sem grind: valor após concluir

- **Atlas do Explorador**: item-chave permanente, concede acesso físico ao próximo destino (proposta: entrada de um antigo observatório; localização, mapa e aptidão em concept separado). Sinais próximos de passagens já conhecidas, legível só dentro da região, sem revelar todo segredo nem teletransportar. A pessoa sente que o mundo ficou maior.
- Recompensa principal garantida: acesso e história, mais projetos cosméticos exclusivos. Catálogo CON-15 terá outras formas de obter decorações; sem obrigar dungeon para personalização básica. Vouchers/moeda e preços só quando economia aprovada. Sem vantagem competitiva nos modos Dojo/VS.
- Expedições concluídas permanecem livres para explorar. Um quadro de contratos pode oferecer desafios autorais opcionais na mesma área, sem repetir campanha. Ex.: encontrar uma rota alternativa ou resolver mecanismo sem dicas; recompensa secundária distinta, não requisito diário. Se houver loot aleatório futuro, duplicatas têm conversão e aquisição alternativa garantida. Sem temporizador de login nem perda de itens.
- Resgate e investigação envolvem visitantes/NPCs, não moradores negligenciados. O jogador pode sair por qualquer saída alcançada. Persistir etapas já confirmadas e retorno em ponto seguro.

## 5. Duas quests secundárias independentes (para ampliar a rede)

Estas não são pré-requisitos do Arquivo, nem promessas de mapas aprovados:
- **Retratos da chuva**: pesquisadora solicita fotos de três fenômenos distintos (gotas no Lago, arco-íris após chuva, comportamento de um Pokémon durante precipitação). Câmera contextual, fotos com posição/estado válidos, pistas da pesquisadora e possibilidade futura de usar Rain Dance com companheiro que aprenda. Sem esperar dia específico ou clima real. Recompensa: moldura temática e nova história de fotografia.
- **O caminho da volta**: cartógrafo visitante quer documentar saída alternativa de uma expedição já conhecida. O jogador percorre um trajeto real, anota dois marcos e confirma o mapa; não basta visitar pelo menu. Recompensa: atalho permanente; nova entrada inversa só quando geografia e aptidão aprovadas. Sem exigência de farm.

## 6. Contratos técnicos para futura implementação

Exemplo de IDs (a revisar com base no catálogo existente): `arc-arquivo-tres-reliquias`; `q-mapa-incompleto`; `q-caminho-aguas`; `q-ecos-pedra`; `q-rastro-perdido`; `q-porta-exploradores`; `q-arquivo-oculto`. Eventos de jogo: `npc_dialogue_confirmed`, `map_entry_via_skill`, `clue_examined`, `mechanism_solved`, `escort_arrived`, `quest_claimed`. Gerar eventos por interações reais, não pelo HUD. Objetivos atomizados e reutilizáveis, flags de mecanismos e checkpoint persistentes, transições validadas por grafo, sem árvore de ifs por quest. O jogador pode aceitar as três linhas e executar em qualquer ordem; o Arquivo exige o AND dos três selos, sem duplicar prêmio em recarga/abas/sincronização.

Todos os 900+ Pokémon/formas devem continuar jogáveis; aptidão de entrada usa learnset real do catálogo (Dive/Dig/Cut), nunca inventar golpe; nenhum requisito de espécie específica. O jogador pode trocar companheiro no rancho antes de entrar. Rotas internas não exigem outro Pokémon arbitrário. Guardião futuro compatível com atributos e dificuldades do formato escolhido, incluindo Pokémon fracos. Saves por conta/ID persistente; dados existentes são preservados; QA sintética sem Firebase real. Sem sistema de raids online nesta implementação-piloto.

## 7. Escala e critérios de revisão

- Passo 1: conceito visual das cinco telas (Mural, Quests/ramificações, três dungeons e Arquivo), revisar identidade/gameplay/ganhos com Midas.
- Passo 2 após aprovação: engine e primeiro fluxo jogável, Posto → Lago → retorno → salvar/recarregar; documentar contrato p/ Duet e Codex. Definir fronteiras de arquivos antes de duas branches simultâneas.
- Passo 3: Galerias e Bosque em branches independentes, integração após testes de callbacks compartilhados. Arquivo em seguida.
- Passo 4: testar a campanha em ordem diferente, completar com equipes variadas, retornar, salvar em duas janelas, retry e sem duplicação; touch, desktop, acessibilidade, 500 Pokémon no rancho. Medir diversão e duração; meta inicial 5–12 minutos por capítulo e 15–25 para o Arquivo são hipóteses, ajustar com playtest. Expandir para 2–3 campanhas, 10–15 quests diversas e 4–6 dungeons **depois** de validar esta estrutura.
- Futuro: bosses, raids, coop, mais regiões, recompensas específicas e Compêndio. Não criar um monte de mapas sem propósito. Não publicar nada de gameplay até aprovação explícita.

**Perguntas de concept para a revisão:** a história de uma cartógrafa e um mapa secreto motiva? A diferença entre água (fluxo), fósseis (dedução) e bosque (resgate) é suficiente? O Arquivo deve ser uma dungeon de descoberta ou já culminar em boss (CON-11 paralelo)? O valor de abrir outra região, item de exploração e personalização é suficiente para a primeira recompensa?
