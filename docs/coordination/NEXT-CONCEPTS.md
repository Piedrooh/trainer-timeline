# PokéRanch — concepts da próxima fase

> **17h36 BRT — CON-20 / UI-01:** Midas definiu Pokémon HOME como referência obrigatória única de todos os menus. [Contrato e briefing compartilhado](CON-20-UI-SYSTEM-HOME.md): auditoria, biblioteca comum de tokens/componentes/motion, concept visual e aprovação antes da migração. Preservar Trainer Cards por geração, título e Diário aprovados; jogo/engine e arte da Ilha independentes. Nenhum agente cria um design concorrente. Sem alteração ou deploy de main/beta.

**10:19 BRT — próximo concept:** [Planta navegável e fontes de mapas](CON-07-ILHA-BLOCKOUT.md) apresentada; blockout de 144 × 72, seis setores e dois interiores com alcance validado. Midas sugeriu aproveitar mapas existentes de Pokémon ou de fãs. Avaliar Renbow/Oblivia (referência visual), projetos Essentials e base Tuxemon (licença aberta); decidir fonte editável e autorizada antes de continuar arte ou implementar. O blockout original fica como estudo, nenhum deploy aprovado.

**Biblioteca permanente:** [Referências GameDev](REFERENCIAS.md) — 20 sites, repositórios, skills, assets, MCP e pesquisas; consultar pelo objetivo da tarefa, sem instalar automaticamente.

> **Direção vigente (01/01/2027, 09:54 BRT):** Midas pediu reiniciar o concept de Expedições: rancho cozy como base, destinos independentes grandes e complexos com estruturas próprias, missões e coleta de itens, inspirados em Fallout 76. Consulte [CON-07 — Expedições como destinos independentes](CON-07-EXPEDICOES-DESTINOS.md). Concepts anteriores de salas, andares e progressão/receitas/circuito são histórico não aprovado, **não executar**. Próximo marco: concept visual de um destino regional completo; sem mudança na main, sem alterações no rancho existente. Demais itens do roadmap preservados.

**Concept 04 apresentado:** [Ilha das Marés](CON-07-ILHA-DAS-MARES.md) — região costeira com cais, vila, floresta, estação de pesquisa, ruínas e gruta; missões e exploração livre no mesmo destino, dungeons como estruturas internas. Panorâmica e fluxo apresentados no chat. Midas gostou do conceito (01/01, 10:07 BRT); próximo marco recomendado: planta e blockout no Tiled. Somente concept, sem autorização de implementação ou publicação.

> **Leitura atual:** o [roadmap completo](ROADMAP.md) e a [fila](QUEUE.md) refletem as entregas mais recentes. Os briefs 01–03 e as revisões de Expedições/Dojo abaixo mantêm o histórico de decisões. Na main, Diário com Rivalidades atuais, talentos do companheiro (as 11 ideias aprovadas, mais cenas complementares já integradas), três Expedições e treino de ação manual já existem. O Compêndio de troféus/medalhas e integração de torneio comandado permanecem lacunas a confirmar, e as quatorze ideias CON-04–17 estão a conceitualizar. Não executar protótipos rejeitados nem refazer sistemas publicados; preservar as decisões mais recentes do mantenedor.

Decisões de design de 31/12/2026. Conceitos para aprovação e detalhamento, não código autorizado para publicação. A versão integrada de persistência, desempenho e rotinas está publicada na main (`0f64f4fb5fc53016253d0af603a1fdec15d41520`). A reformulação do Android será uma tarefa independente; preservar interface, Trainer Cards e mapas atuais.

## 01 — Talentos do companheiro

**Decisões confirmadas pelo mantenedor:** retirar Encore; manter os 11 demais golpes úteis; Follow Me convida até os 3 Pokémon elegíveis mais próximos, temporariamente. Os golpes úteis são disponíveis somente quando o Pokémon está seguindo o treinador, acionados por comando do jogador; não são novas atividades autônomas aleatórias. A Nature continua sendo o motor das rotinas já aprovadas. Pokémon sem golpe útil continuam participando normalmente das atividades.

Proposta de fluxo: no menu atual do companheiro, mostrar “Golpes úteis” apenas quando há golpe compatível. Ler a biblioteca de golpes/learnsets e disponibilidade de animação por espécie/forma; não inferir por tipo ou inventar golpes. A cobertura alegada pela auditoria externa precisa ser verificada na biblioteca exata, antes de codificar. Exigir contexto, raio local, duração e recarga; comunicar efeito com sprites de golpe e balões existentes.

| Golpe | Uso proposto |
|---|---|
| Protect | Escudo local temporário para moradores próximos na chuva |
| Sunny Day | Pequena área ensolarada temporária, sem mudar clima global |
| Follow Me | Convida até 3 elegíveis próximos por tempo limitado; não altera origem |
| Helping Hand | Auxílio moderado em treino, sem garantir vitórias |
| Flash | Ilumina o entorno no Pântano à noite |
| Wish | Conforto durante descanso, sem recarregar tudo |
| Water Sport | Refresca a área próxima no calor do Vale |
| Ember | Fogueira temporária em local seguro para descanso |
| Rain Dance | Chuva localizada que faz as flores saudáveis reagirem e o Jardim ficar regado, sem necessidade de manutenção |
| Sing | Interrompe briga momentaneamente; não apaga rivalidade |
| Heal Bell | Recupera uma parcela de ânimo/energia após treino |

O grupo de Follow Me não é uma segunda coleção, não muda o habitat de origem nem cria visita a amigos. Liberar membros quando contexto encerra ou passagem não é segura. Preservar limite de desempenho, sem limitar o elenco. Acompanhar o estado como temporário e verificar a regra existente de companheiro único. Testes com learnsets sintéticos, Pokémon sem golpe útil, formas, cooldown, clima, distância, cancelamento de acompanhamento e ausência de alteração em atividades autônomas.

## 02 — Compêndio do Rancho

Prévia visual e briefing atualizado: [CON-02-COMPENDIO.md](CON-02-COMPENDIO.md). Concept apresentado ao mantenedor; aguardar revisão antes de implementar.

**Direção confirmada:** o Compêndio de colecionista reúne descobertas de Expedições, troféus e medalhas individuais conquistadas jogando. Diário passivo e conquistas triviais, como visitar 13 habitats clicando em botões, foram rejeitados. Não criar tarefas diárias, manutenção, grind, repetição obrigatória ou recompensas por cliques. Recompensas devem exigir escolha, exploração significativa ou habilidade. Persistir com IDs estáveis, deduplicação e isolamento por conta; evolução não apaga o histórico. Exibição dos troféus e categorias exatas ainda em concept.

## 03 — Pequenos acontecimentos

**Revisão do mantenedor:** mesmo sem punição, sinais de necessidade (grama seca, flores murchas, moradores dependendo de ajuda) criam obrigação psicológica. Não transformar o rancho em manutenção, missões ou tarefas. O rancho deve funcionar sozinho, sem estados degradados que peçam intervenção. Em vez de problemas para resolver, oferecer momentos positivos para aproveitar, derivados das rotinas/clima já existentes e sem adicionar novas atividades autônomas aleatórias. O jogador escolhe usar um golpe útil de seu companheiro apenas porque quer ver a reação especial: Rain Dance sobre flores saudáveis, Sunny Day com moradores aproveitando o sol, Wish como efeito agradável junto de Pokémon que descansam, Flash para explorar visualmente o Pântano. Sem ícones de necessidade, prazos, alertas de tarefas, punição ou perdas; nenhum residente depende do jogador para ficar bem. Se o jogador passar sem interagir, não se perde nada.

**Loop:** observar → interagir se quiser → guardar uma memória. O estado natural fornece contexto, a habilidade do companheiro enriquece o momento, e o Diário guarda experiências especiais.

## Ordem de trabalho sugerida

- A: contrato de elegibilidade, menu existente e pequeno piloto de golpes úteis (testes de efeito local, cooldown e companhia antes de ampliar aos 11).
- B: aba Expedições e piloto Dive, armazenamento/consulta de descobertas e medalhas do Compêndio com deduplicação e isolamento de conta.
- C: momentos positivos opcionais que reutilizam o estado existente, sem necessidades visíveis, manutenção ou aumento do volume de atividades autônomas.
- Avaliar em branches isoladas, com testes, sem refazer a UI ou Android. O diagnóstico N5 sobre passeios a recantos locais fica separado e não deve modificar a cadência natural aprovada sem validação.


## Revisão 31/12 — Expedições e Dojo (decisões do mantenedor)

### Expedições (aba própria)

- Regiões independentes dos 13 habitats de origem, dedicadas à exploração. A aba serve de catálogo, prévia, descrição de requisitos, pistas e descobertas; não teletransporta para uma região bloqueada.
- Entrada física por contexto e Pokémon companheiro seguindo o jogador com habilidade específica confirmada no learnset e nas regras de forma/locomoção. Não inferir apenas pelo tipo; admitir tipos diferentes com golpe compatível conforme a regra de cada região. Entrada/saída seguras; não alterar habitat de origem.
- Primeiro piloto aprovado em conceito: Dive no Lago → **Gruta da Nascente**. Ambiente submerso de água doce, com vegetação, rochas, caminhos alternativos, pistas de corrente e abertura natural oculta. Descoberta proposta: pérola de água doce. Sem naufrágio, cronômetro de oxigênio, manutenção, punição, coleta compulsiva ou nova população autônoma. Retorno à superfície a qualquer momento.
- Os conceitos de Pântano e Montanha foram rejeitados e retirados; não construir esses mapas ou incluir placeholders fictícios. Novas expedições devem ter desafios e requisitos próprios, a definir.
- **Briefing Duet:** concept e protótipo navegável da aba em branch isolada `duet/expeditions-concept`, com dados sintéticos e somente primeiro card. Estados compatível/incompatível (motivo), detalhes e pista da entrada, descoberta após completada. Preservar UI, Trainer Cards, Android e trabalho de golpes úteis. Sem implementar o mapa/motor, alterar Firebase, publicar/merge; devolver vídeo ou imagem, branch/SHA, arquivos e testes para revisão. O mantenedor enviará o briefing; esta anotação não autoriza disparar a tarefa automaticamente.

- **Briefing separado de mapas (Duet):** branch `duet/expeditions-maps`, produzir Gruta da Nascente editável, preview navegável isolado e vídeo/GIF; metadados, colisão, retorno e assets separados. Desenvolver concepts (não implementação aprovada) de pelo menos duas outras regiões, ex.: túneis por Dig e bosque escondido por Cut, com desafios próprios, pistas e recompensas coerentes. Não retomar Pântano/Montanha, não interferir na aba, Dojo ou golpes úteis, sem main/Firebase/Android/deploy. Revisar antes de integrar.

### Dojo

- **Concept de turnos ativos aprovado:** treinador dá comandos sem cronômetro na fase de escolha, resolve a ação em animação na arena; até quatro movimentos do repertório real, com esquiva/defesa/reposicionamento. Intenção e alcance de ataque legíveis; contra-ataques e recuperação. Inspirado em Legends Z-A, não uma réplica dos turnos dos jogos.
- Refinar balanceamento usando dados reais dos jogos: atributos de espécie e forma, Nature, nível comum de torneio, ataque físico/especial, defesa, velocidade/ordem, prioridade, categorias, precisão, potência, STAB, tabela de tipos, imunidades, learnset e efeitos. Adaptar recargas, alcance e posicionamento ao motor do rancho. Não inventar golpe ou conceder dano elétrico a tipo Terra. Validar estratégia de Pokémon mais fraco com números e testes antes de integrar torneio.
- Medalha individual permanente por Pokémon campeão de torneio sob comando do jogador. Usar ID estável; evolução preserva medalha; não repetir nem conceder por torneio/luta autônoma. Preservar modalidade existente de espectador/IA e chave. A versão publicada não tem comando direto de movimentos; tem Nature, tipos, RNG e timing de torcida. Novo modo separado.
- Detalhes numéricos, regras adaptadas e traço validado: [DOJO-BALANCE-V3.md](DOJO-BALANCE-V3.md). Em 31/12, o mantenedor aprovou construir um protótipo jogável 1×1 isolado (`codex/dojo-prototype`), sem integrar ao jogo publicado. **Revisão 11h:** o mantenedor rejeitou a esquiva de simplesmente clicar numa casa fora da área sinalizada por ser fácil demais. Refinar para uma ação de Esquivar que consome a rodada e exige precisão no timing da preparação do golpe inimigo. O jogador precisa acionar no intervalo correto; cedo/tarde falha. Preparações e janelas variam conforme o golpe. Não mostrar casas seguras garantidas. O deslocamento real e o alcance ainda determinam o acerto, e golpes que cobrem toda a região ou rastreiam alvo exigem Guard/Protect quando apropriado. Limitar recarga/cargas para evitar spam; sem ataque gratuito. Testar acerto, cedo/tarde e área ampla. Testar com espécies reais, recargas, PP, tipo, esquiva válida/inválida, recuperação e IA. Android permanece tarefa à parte; main e Firebase intocados.


### Feedback do playtest — 11h13 BRT
O mantenedor rejeitou o minigame de esquiva por timing em overlay: quebra o flow da batalha. Não integrar o protótipo atual como está. Também foi rejeitada a esquiva trivial de selecionar casa segura marcada. Proposta para próxima iteração (aguarda alinhamento): movimento contínuo na própria arena, golpes e esquiva com preparação/recuperação/recarga, sem pop-up, barra de timing ou seleção de casas seguras; distância, posicionamento, leitura de padrões, combinações e aberturas definem a habilidade. Preservar atributos/tipos/learnsets reais e o Dojo autônomo. Não alterar main.

## Próximas etapas — revisão do mantenedor

**Nova direção (01/01):** pesquisa e concept de sistema interligado em [Rede de Aventuras](CON-04-07-11-12-REDE-DE-AVENTURAS.md). O [Concept 01 — O Arquivo das Três Relíquias](CON-04-07-ARQUIVO-TRES-RELIQUIAS.md) foi preparado para revisão após autorização de iniciar o concept. CON-04 e CON-07 devem ser concebidos juntos, com campanhas, acesso a dungeons, recompensas e progressão; bosses e raids permanecem etapas futuras. Não retomar as primeiras salas extras rejeitadas ou integrar o Compêndio antes de revisar a expansão. 

Entre 31/12/2026 e 01/01/2027, o mantenedor solicitou quatorze novos **concepts a definir**. Nenhum deles foi detalhado ou autorizado para implementação por esta anotação. Os registros anteriores permanecem como histórico das decisões; o Dojo manual atual já foi publicado e as Expedições Dive/Dig/Cut já existem. Usar a main atual como referência, sem refazer a base.

### 04 — Quests (CON-04)

- **Objetivo:** explorar possibilidades de objetivos voluntários que deem contexto e propósito às interações, ao Compêndio ou à exploração, sem criar manutenção obrigatória do rancho.
- **Briefing do concept:** comparar alguns formatos de quest e um fluxo de exemplo (descobrir, aceitar quando quiser, avançar, concluir), mostrando de onde surge a motivação, quais ações são significativas e como se registra/recompensa a experiência. Decidir com o mantenedor quais tipos, frequência, interface, NPCs e recompensas fazem sentido.
- **Critérios para aprovação:** o jogador pode ignorar, adiar ou interromper sem penalidade; Pokémon e habitats não se degradam por falta de intervenção. Não premiar cliques triviais ou repetição compulsória. Propor uma relação coerente com descobertas/troféus já existentes e uma forma de evitar recompensas duplicadas, preservando identidade e isolamento por conta.
- **Dependências:** inventário do Compêndio, Diário, pistas e registros existentes; contratos de persistência por conta. O concept pode avançar independentemente dos conceitos de combate online.

### 05 — Torneios com bots (CON-05)

- **Objetivo:** estudar um torneio comandado em que adversários sejam desafiadores e justos, com decisões orientadas por Pokémon competitivo ou níveis de dificuldade distintos.
- **Briefing do concept:** comparar pelo menos as duas direções pedidas: bots com estratégia competitiva (incluindo avaliar se realmente vale treinamento de modelos) e IA com níveis de dificuldade. Mostrar um exemplo de duelo e da decisão do adversário; definir com o mantenedor formato da chave, progressão da dificuldade, condições de vitória, recompensa e como aproveita os moradores elegíveis. Não escolher modelo, dados de treinamento, serviço externo, custos ou implementação antes da aprovação.
- **Critérios para aprovação:** adversários têm estratégias legíveis e contrajogo; o nível de desafio não depende de manipular dano, imunidades ou acesso a movimentos ilegais. Usar espécies/formas, learnsets, Natures, tipos e regras de atributos do jogo conforme balanceamento aprovado; distinguir adaptações do rancho (alcance e recarga, por exemplo) das regras oficiais. Propor comparação reproduzível de comportamento e dificuldade, incluindo espécies mais fracas e perfis diferentes, sem tornar vitória garantida ou impossível.
- **Dependências:** auditar e reutilizar o treino de ação manual do Dojo publicado em 31/12 ([documentação da versão atual](https://github.com/Piedrooh/trainer-timeline/blob/8789e18b032fd7e3218db0ee1415d91b0fd44817/docs/dojo-manual.md)), o catálogo de golpes e a modalidade autônoma. O concept do torneio não substitui o Dojo nem reintroduz minigames de esquiva rejeitados; decidir separadamente qualquer alteração nas regras existentes.

### 06 — Batalhas online / modo VS (CON-06)

- **Objetivo:** definir a experiência de batalhar contra outro treinador real, como modalidade separada do treino individual e dos torneios contra bots.
- **Briefing do concept:** apresentar alternativas de entrada/sessão (por exemplo, convite ou pareamento), experiência do duelo, regras comuns entre jogadores, início/resultado/saída e reconexão. Definir depois, com o mantenedor, se haverá partidas privadas, públicas, classificação, recompensas ou outras modalidades; não presumir nenhuma.
- **Critérios para aprovação:** duas contas autenticadas e isoladas; regras consistentes, sincronização da luta e tratamento explícito de latência, desconexão e desistência. Definir validação de ações/resultados e proteção contra manipulação; nenhum resultado duplicado, alteração de save de outra conta ou exposição de dados pessoais. O concept deve descrever um teste controlado com duas sessões sintéticas e falhas de conexão, antes de qualquer lançamento a jogadores reais.
- **Dependências:** contrato de regras e estado de combate compartilhado, decisões do CON-05 onde fizer sentido, autenticação/persistência do beta e desenho de infraestrutura/segurança. Estimar custo e viabilidade de manutenção antes de aprovar backend; nenhuma alteração no Firebase ou serviço de produção apenas para elaborar este concept.

### 07 — Mais modos de exploração e dungeons (CON-07)

- **Objetivo:** ampliar formas de explorar e descobrir coisas sem converter o rancho em grind ou substituir os habitats e Expedições atuais.
- **Briefing do concept:** apresentar alternativas de experiências de exploração, com um fluxo exemplo (pista, preparação, desafio ou escolha, descoberta e retorno). Avaliar como cada alternativa se distingue das três Expedições atuais e como se relaciona com as quests/Compêndio. Definir com o mantenedor locais, habilidades, duração, desafios, recompensas e número de modos; não aprovar automaticamente mapas novos.
- **Critérios para aprovação:** exploração genuína, pistas e ações que façam sentido; entrada e saída claras, acesso por habilidades/forma verificadas quando pertinente, preservação do companheiro e habitat de origem. Nenhuma obrigação diária, recurso degradável, cronômetro punitivo ou coleta forçada. Descobertas únicas persistidas com segurança; reentrada, abandono, evolução/forma e troca de conta considerados no concept.
- **Dependências:** [Expedições existentes](https://github.com/Piedrooh/trainer-timeline/blob/8789e18b032fd7e3218db0ee1415d91b0fd44817/docs/expedicoes-aba.md) (Dive/Gruta da Nascente, Dig/Galerias dos Fósseis, Cut/Bosque Escondido), catálogo de habilidades, fluxo de descobertas e Compêndio. Manter a aba como consulta sem teleporte e não restaurar automaticamente conceitos de Pântano/Montanha que o mantenedor rejeitou.


### 08 — Breeding (CON-08)

- **Objetivo:** permitir criar novas gerações no próprio rancho ou mediante encontro consensual com Pokémon de amigos, sem alterar a história dos Trainer Cards.
- **Concept a definir:** compatibilidade segundo dados de espécie/forma, grupos de ovos e exceções (incluindo Ditto, espécies sem reprodução e casos especiais); como ocorre o encontro, incubação e nascimento, se haverá herança de atributos, naturezas, habilidades ou golpes, e como o filhote passa a integrar o rancho. Não exigir manutenção, tarefas diárias ou grind.
- **Propriedade do ovo (decisão em aberto):** sugestão preferencial: os dois treinadores escolhem e confirmam o destinatário antes de iniciar a reprodução entre ranchos. Opções a comparar: um ovo para o destinatário acordado, novos encontros com alternância voluntária, ou dois ovos independentes (avaliar inflação da coleção). No rancho próprio, o ovo pertence ao dono. Não transferir pais, não duplicar ovos nem conceder propriedade sem consentimento; cancelar/expirar combinação sem perda dos Pokémon.
- **Dependências:** identidade estável, catálogo e compatibilidade, persistência e isolamento de conta; visitas/convites consensuais entre ranchos são uma capacidade nova a definir, não autorização de acesso a dados privados. Propor transação única e idempotente para nascimento e atribuição; considerar tentativas simultâneas, cancelamento, desconexão e troca de conta. Preservar Trainer Cards e habitats.
- **Aceitação:** fluxo opcional local primeiro, depois fluxo entre amigos quando a infraestrutura estiver pronta e as regras forem aprovadas. A decisão sobre quem fica com o ovo continua pendente.

### 09 — Batalha clássica (CON-09)

- **Objetivo:** oferecer um modo clássico de batalha por turnos inspirado em Pokémon Champions, independente do atual Dojo de ação (controle direto) e das batalhas autônomas.
- **Concept a definir:** individuais e/ou duplas, tamanhos de equipe, escolha simultânea de comandos, trocas, previsão, prioridade/velocidade, Pokémon e golpes reais, habilidades, itens, estados, clima/campo e regras de formato; verificar referências oficiais e dados antes de congelar regras. Reutilizar dados e assets do Dojo, não acoplar mecanismos de tempo real ao motor por turnos.
- **Balanceamento proposto:** nível 50 e IVs máximos como baseline do Dojo, tipos/STAB, imunidades e fórmulas coerentes; decidir EVs, natures, sets, regras de espécies e mecânicas especiais por formato. Estratégia e counterplay importam mais que apertar botões rapidamente. Definir o formato com o mantenedor.
- **Dependências:** CON-05 para bots/dificuldade (quando aplicável); primeiro validar duelo local determinístico, depois integrar CON-06 multiplayer. Preservar medalhas e modo atual, sem converter toda batalha em turnos.
- **Aceitação:** testes de regras, espécies/formas em todo catálogo, ordem de ações, trocas, efeitos, empate e finalização; interface adequada ao estilo já aprovado. Separar cálculo de resolução e apresentação.

### 10 — Torneios online (CON-10)

- **Objetivo:** permitir competições online entre jogadores, com inscrição, regras conhecidas e progressão de chave, sem comprometer o rancho casual.
- **Concept a definir:** inicialmente sugerir torneios privados por convite; comparar eliminação simples, grupos/suíço e finais, formatos clássicos e eventual formato Dojo, ranking, premiações simbólicas e calendário. Regras, tamanho da chave, restrições de equipes e critérios de desempate precisam de aprovação.
- **Dependências:** CON-06 (VS online), CON-09 (motor clássico, se escolhido), regras estáveis, identidade de contas, validação autoritativa das partidas, reconexão, autorização de participantes e armazenamento de resultados. Proteger contra alteração de save, manipulação de chave e duplicação de troféus; considerar abandono e desconexão sem penalidade indevida.
- **Aceitação:** simular o torneio completo, incluindo inscrição, pareamento, resultados, avanço, desistência, final e concessão única de troféu. Não misturar competição com obrigações do rancho nem permitir vantagens pagas. Nenhum ranking, backend, custo externo ou torneio real está autorizado por este concept.

**Sequência sugerida:** breeding local pode ser conceitualizado em paralelo. Batalha clássica local → duelo VS online → torneios online, com o breeding entre amigos condicionado à infraestrutura social e à decisão sobre ovos.


### Extensão do CON-07 — Dungeons, recompensas e motivos para explorar

Pedido adicional do mantenedor: mais dungeons (expedições), melhores recompensas nas dungeons e mais motivos para explorar. Tratar como três subentregas explícitas, não apenas mais mapas: **CON-07A** dungeons com ambientes e desafios diferentes; **CON-07B** recompensas relevantes (relíquias, troféus, cosméticos/decoração a avaliar) com registro no Compêndio; **CON-07C** motivos reais para explorar (pistas, segredos, caminhos, habilidades do companheiro e decisões). Em 01/01/2027, o mantenedor gostou da direção de recompensas diversas: personalização, relíquias que revelam segredos/novas dungeons, troféus e, opcionalmente, cosméticos/interações com Pokémon, sem bônus exigidos para competir. Exemplos a detalhar: decoração aquática na Gruta, câmara fóssil secreta nas Galerias e árvore ornamental rara no Bosque. Ver CON-15; não presumir que os exemplos estão prontos ou autorizados para produção. Propor concepts visuais e loop de exemplo antes da implementação. Não criar uma obrigação diária, checklist, ida por menu ou grind. Preservar exploração tranquila e descobertas já publicadas.

### 11 — Boss Battles em dungeons (CON-11)

- **Objetivo:** criar enfrentamentos especiais em determinadas dungeons opcionais com desafio por habilidade/estratégia, identidade e recompensas significativas.
- **Concept:** boss distinto por ambiente, ataques avisados, janelas de reação/recuperação, padrões que mudam entre fases e opções de counterplay. Comparar boss de ação (movimento direto, não minigame de esquiva) e modo clássico por turnos conforme propósito; não decidir antecipadamente. Aumentar vida/ataque por si só não é design de boss. Não obrigar combate em todas as expedições.
- **Dependências:** CON-07A/B/C, dados/controle e balanceamento do Dojo ou CON-09 conforme modo, e Compêndio.
- **Aceitação:** protótipo 1×1 local com comportamento verificável, vitória/derrota/retry/retorno seguro, estratégias viáveis e concessão única de recompensa; sem perda de Pokémon, manutenção ou vantagem paga.

### 12 — Raids (CON-12)

- **Objetivo:** confrontos opcionais de cooperação contra bosses, com jogadores ajudando de verdade e recompensas por participação legítima.
- **Concept:** definir formato, número de participantes, lobby/convite/pareamento, papéis e sinergias, preparação, fase do chefe e regras de vitória/derrota; comparar cooperação síncrona e desafios locais de teste. Não iniciar implementação de backend antes de aprovação.
- **Dependências:** CON-11, CON-06, arquitetura multiplayer autoritativa, isolamento de conta, sincronização, desconexão e reentrada; considerar latência, estado de partida e abandono sem penalidade desproporcional.
- **Aceitação:** testar lobby até finalização, distribuição de recompensa deduplicada, validação de resultados, desconexões e retorno ao rancho. Não virar tarefa diária.

### 13 — Mais atividades online (CON-13)

- **Objetivo:** experiências sociais opcionais além de batalha e torneio. Conceitualizar visitas a ranchos por convite, exploração compartilhada, experiências cooperativas e integração com breeding/raids se fizer sentido.
- **Decisões:** quem participa, quais dados são visíveis, consentimento, como sair/bloquear, quais interações e recompensas. Nenhum acesso aos saves/alterações alheios por padrão; não introduzir visitas autônomas a amigos nem transferência de Pokémon sem decisão específica.
- **Dependências:** infraestrutura social e de sessão, controle de acesso, segurança, leitura/estado do rancho por escopo. Priorizar experiências que tenham gameplay e motivo real, não só presença simultânea.
- **Aceitação:** demonstração com contas sintéticas, convite/aceite/recusa, ações permitidas, desconexão e isolamento.

### 14 — Emojis / expressões no modo online (CON-14)

- **Objetivo:** comunicação leve e não verbal entre jogadores online, com balões/expressões no estilo PMD.
- **Concept:** menu de reações predefinidas; escolher emojis claros para saudar, alegria, comemorar, agradecer e combinar ações (exemplos, não paleta aprovada). Não criar chat livre por padrão. Definir posição, duração, identificação de remetente, quem vê, rate limit, silenciar/bloquear e preferências de movimento reduzido.
- **Dependências:** sessões autenticadas e eventos multiplayer; não compartilhar informações privadas e não permitir spam persistente.
- **Aceitação:** teste com dois jogadores sintéticos, reação visível ao destinatário autorizado, cooldown, bloqueio, desconexão e acessibilidade.


### 15 — Loja/desbloqueio e customização do rancho (CON-15)

- **Objetivo (correção do mantenedor, 01/01/2027):** criar um sistema próprio de loja ou método de desbloqueio de itens que permita decorar o rancho pessoal. Não limitar a customização à vitrine do Compêndio nem a recompensas de dungeons. Explorar decoração de áreas próprias, casa/Posto, espaços editáveis e identidade do jogador.
- **Concept visual:** loja ou catálogo de itens disponíveis e bloqueados, condições de aquisição, acervo/inventário dos itens obtidos, seleção, preview de encaixe, colocar/mover/retirar e salvar, categorias por tema e exibição no mapa. Avaliar opções discretas (pontos de decoração) versus posicionamento livre em áreas designadas; não presumir redesign de mapas ou construção livre. Reaproveitar pixel art PMD com escala e colisões coerentes.
- **Método de aquisição (a conceitualizar):** comparar loja de itens com moeda fictícia do jogo, catálogo por desbloqueio de progressão/conquistas ou combinação dos dois. Definir como se ganha recursos, preço/raridade, estoque, aquisição única ou múltipla, itens básicos e desbloqueios diretos. Dungeons, quests, bosses e eventos podem render itens temáticos especiais ou recursos para a loja, sem serem a única forma de decorar. Sem dinheiro real, vantagem competitiva, grind ou manutenção obrigatória. Nenhuma decisão fixa sobre moeda, preços ou modelo econômico até o mantenedor aprovar o concept.
- **Dependências:** catálogo/acervo per-account, IDs estáveis, aquisição atômica e deduplicação, save por conta e edição de mapa segura. CON-02 Compêndio e CON-07B recompensas especiais são integrações complementares, não pré-requisitos para uma loja básica. Integração com quests/bosses/raids só após seus próprios concepts.
- **Aceitação:** demonstrar com dados fictícios o fluxo loja/desbloqueio → aquisição → inventário → personalização, aquisição/recurso insuficiente e proteção contra duplicação, posição válida/inválida, preview/undo, retirada sem perder item, persistência após recarga e troca de conta; não bloquear entradas, caminhos, NPCs, Pokémon, colisões ou expedições. Verificar viewport mobile, pixel grid e desempenho; definir propriedade, visibilidade e permissão em futuras visitas online. Não tocar na main antes de aprovação e revisão.

### 16 — Treinamento de IVs e EVs (CON-16)

- **Objetivo:** possibilitar evolução dos atributos individuais dos Pokémon por treinamento voluntário, mantendo as diferenças reais entre espécies e a identidade/histórico de cada residente.
- **Concept:** interface de ficha e treino, visualização de atributos base, IV/EV e atributos resultantes; comparar treino de EV por atividade/desafio com alocação direta, e método de melhorar IVs/treinamento equivalente (sem confundir valor original e atributo efetivo). Definir categorias, progressão, limites individuais/totais, redistribuição/redefinição e confirmação de changes; verificar regras dos jogos oficiais pertinentes ao formato antes de fechar fórmulas. Evitar treino repetitivo obrigatório ou vantagens pagas.
- **Integração:** decidir se e como os atributos treinados afetam Dojo de ação, batalha clássica (CON-09), bots, torneios e multiplayer. O Dojo atual preserva o balanceamento e baseline de nível 50/IVs máximos solicitados até aprovação explícita de outro formato. Considerar formato competitivo normalizado/acesso justo, sem obrigar horas de treino para competir. Não alterar dados de espécie, golpes ou histórico.
- **Dados:** salvar por conta e ID permanente do Pokémon, preservar após evolução e mudança de habitat, distinguir valores reais/cálculo de modo, migração de moradores antigos e novos incluindo formas; validação de limites e deduplicação, nenhuma escrita em saves reais durante QA.
- **Aceitação:** protótipo com casos de Pokémon fraco e forte, diferentes espécies/formas, limites, redistribuição, evolução, persistência e isolamento de contas; verificar atributos resultantes e compatibilidade com cada modo de combate antes de publicação.

**Entrega mínima de cada concept:** problema/objetivo, alternativas comparadas, imagem ou vídeo/GIF quando ajudar a decidir, loop e regras propostas, impacto no que já está publicado, riscos/dependências, critérios de sucesso e perguntas ainda abertas. A aprovação do concept antecede qualquer implementação. Conceitos podem ser estudados em paralelo quando independentes; não duplicar a mesma tarefa entre agentes. Android nativo permanece fora deste escopo; redesign transversal web/PWA passa a ter contrato próprio em CON-20, sem alterar telas aprovadas antes da avaliação visual.


### Revisão 01/01/2027 — dungeon piloto aprofundada

Mantenedor considerou o Concept 01 (Arquivo das Três Relíquias) simples demais. **Nova prioridade de concept:** [Concept 02 — Gruta da Nascente: As Profundezas](CON-07-GRUTA-PROFUNDEZAS.md) — três profundezas, rotas opcionais, campanha de quests interligadas, encontros de ação, elite, boss de fases, checkpoints e recompensas que desbloqueiam novo destino. Concept 01 preservado como histórico, não aprovado; não iniciar sua implementação. O concept 02 está em revisão; nenhuma autorização de implementação/merge/deploy. Após validação, executar piloto B1 antes de escalar dungeon e outros arcos; CON-02 Compêndio permanece adiado. Antes de paralelizar, alinhar contratos/arquivos entre Dot/Codex e Duet.


### Direção atual — 01/01/2027: progressão viva

Mantenedor rejeitou a abordagem centrada em quests/dungeons por não ser engajante e pediu aproveitar o sistema de Stardew Valley. **Nova prioridade:** [Concept 03 — Progressão viva inspirada em Stardew Valley](CON-03-04-07-15-PROGRESSAO-VIVA.md). Antes de multiplicar mapas, validar loop interdependente economia → exploração/treino/pedidos → loot/inventário → projetos/loja → mudança física e utilidade → novas possibilidades. Conceito de Gruta replayável de 20 andares, começando com piloto de 5 e dois projetos; checkpoints persistentes, rotas/loot variáveis. Concepts 01 e 02 anteriores ficam como histórico/insumos, sem aprovação. CON-02 Compêndio continua adiado, CON-04 quests complementam o loop, CON-07 expansão, CON-15 loja/customização em conjunto. CON-16 IV/EV, bosses, raids, online, Dojo clássico e demais itens de roadmap continuam preservados. Sem maintenance/grind/energia diária, sem perder Pokémon ou relíquias, sem deploy. Aguardar aprovação do conceito prático e estabelecer fronteiras/contratos para o Duet/Codex antes de implementação.


### Revisão B — ganhos com função (01/01/2027)

Após Midas questionar o propósito da mochila, a [Revisão B — recompensas com função](CON-03-04-07-15-PROGRESSAO-VIVA-REV-B.md) retira mochila, slots/peso, limites de inventário e upgrades do limite; loja básica desde o começo. Economia dá acesso a objetos interativos e personalização, novas atividades opcionais e descobertas que abrem caminhos físicos. Fonte da Nascente como piloto de recompensa: descoberta/material ou moeda após receita → adquirir/colocar → interação coerente com Pokémon, sem manutenção/urgência/benefícios de PvP. Dungeons replayáveis, progressão e checkpoints ficam como propostas, sem inventar restrição para justificar upgrade. Nenhuma implementação/merge/deploy aprovada. Compêndio continua adiado, treino IV/EV e breeding e demais conceitos em suas fases separadas.


### CON-17 — Mega Evolução e transformações temporárias (01/01/2027)

Pedido do mantenedor: permitir Mega Evolução ou formas similares em dungeons e demais atividades adequadas, reaproveitando o botão de evolução existente. [CON-17 — Transformações temporárias](CON-17-TRANSFORMACOES-TEMPORARIAS.md) detalha UX contextual, elegibilidade, transformações temporárias, duração/reversão por formato, dados oficiais e sprites, preservação do Pokémon/Trainer Card, testes de formas e contas, dependências CON-07/11/09/12/16 e proteção contra vantagem/grind PvP. Outras mecânicas são opcionais a validar separadamente. Status: concept a definir, sem implementação ou publicação automática.


### Direção vigente — 01/01/2027: destinos de expedição

Midas pediu reiniciar o concept de Expedições: rancho cozy como base, destinos independentes grandes e complexos com estruturas próprias, missões e coleta de itens, inspirados em Fallout 76. Consulte [CON-07 — Expedições como destinos independentes](CON-07-EXPEDICOES-DESTINOS.md). Concepts anteriores de salas, andares e progressão/receitas/circuito são histórico não aprovado, **não executar**. Próximo marco: concept visual de um destino regional completo; sem mudança na main, sem alterações no rancho existente. Demais itens do roadmap preservados.


### Pesquisa Ranger: gameplay e revisão independente
[Estudo técnico](ranger-tools/GAMEPLAY-STUDY.md) e [briefing Fable](ranger-tools/FABLE-BRIEF.md). 24 missões multiplayer com identificação de bosses e objetivos; 135 grafos de navegação; catálogos de eventos, NPCs, quests, diálogos e dados de combate. Quatro pacotes privados adicionais entregues; análise estática parcial confirma máquina de estados e comando, não fórmulas completas. Fable revisa lacunas em branch `review/fable-ranger-systems`; Dot coordena referências, nenhuma implementação ou deploy automaticamente aprovado.


### Trabalho paralelo ao Fable — 01/01, 11h34 BRT
[CON-07A: Contrato de quests, eventos e expedições](CON-07A-QUESTS-EVENTOS.md). Dot prepara design de módulos, dados versionados, missão vertical e testes isolados; Fable revisa engenharia reversa. Preserva o save v1, a main e o beta. Próximo passo: concept visual e aprovação; protótipo isolado em dados sintéticos, sem integração automática.


### CON-19 — Main Story / Side Quests
[Briefing do concept](CON-19-MAIN-STORY-SIDE-QUESTS.md), pedido Midas 01/01 às 12h52 BRT. História principal em capítulos e missões centrais, estrutura de Ranger adaptada a narrativa original; quests independentes e opcionais; progressão desbloqueia destinos narrativos, nunca obriga o rancho cozy. Status: direção registrada, concept do enredo ainda a definir. CON-18/FIELD e multi-quest V2 são dependências; não bloquear o sprint em curso, nem publicar.


### CON-21 / INPUT-01 — Suporte a controles físicos
[Briefing de gamepad](CON-21-GAMEPAD-RANCHO.md), pedido Midas 02/01 00h28 BRT. Xbox, DualSense e equivalentes no rancho, mantendo teclado/touch. Estados de conexão e foco, oito direções, interação, menu e QA em computador/Android. Concept de mapeamento e protótipo isolado pendentes; integrar via CON-18 e CON-20 sem alterar arte aprovada. 

### 02/01 — Revisão de vida autônoma e relações (F1/F6)
Midas observou ausência de novas rivalidades e passeios em 01/01. Auditoria da main confirmou: simulação pausa em aba oculta/fechada; retorno offline apenas recupera atributos, sem simular viagens; visita autônoma no diário só entra na primeira visita por habitat e passeio com treinador exige caminhar juntos. Encontros espontâneos têm piso de laço -15, enquanto rivalidade dinâmica exige -30, alcançável principalmente via Dojo/treino. Revisar como concept independente (raridade, progressão orgânica, limite e deduplicação da simulação entre sessões, histórico/múltiplos dispositivos, sem grind ou punição pela ausência). Nenhuma alteração de regras aprovada implicitamente. Hotfix do retorno noturno permanece isolado no PR #5.


### CON-22 — Moveset individual editável no Diário de Pokémon

- **Objetivo (pedido Midas, 02/01 10h10 BRT):** escolher e alterar os golpes equipados de cada Pokémon na própria ficha do Diário, em experiência semelhante à dos jogos Pokémon.
- **Experiência proposta:** até quatro slots ordenados, com nome, tipo, categoria, potência, precisão/PP quando pertinentes e explicação de disponibilidade; trocar/remover/reordenar golpes, confirmar ou cancelar; interface HOME e suporte teclado/touch/controle. Pokémon com menos de quatro golpes válidos mantêm apenas os que podem usar.
- **Dados:** ID persistente por indivíduo e conta, não por espécie; usar dados reais de learnset por espécie/forma e política explícita de geração/formato, sem conceder movimentos ilegais. Reusar compêndio existente; auditar quais golpes têm execução/animação suportadas no Dojo. Não oferecer golpe inexequível como opção de combate. Manter moveset padrão atual no caso de saves anteriores, sem perda de progresso; validar quando evolui/muda de forma e conservar escolhas elegíveis.
- **Integração proposta:** Dojo de ação e torneio atual leem a mesma seleção; futuros modos clássicos/dungeons/raids podem usar o contrato conforme regras de cada formato. Não alterar automaticamente talentos utilitários de campo (CON-01), Nature, rotinas nem regras de balanceamento. Dependências CON-09, CON-16 e CON-20 conforme modalidade.
- **Aceitação:** teste de dois Pokémon da mesma espécie com movesets distintos, Magikarp/Ditto e formas especiais, troca/reordenação, persistência após recarregar e evolução, isolamento entre contas, compatibilidade com controles, todos os 900+ Pokémon e regressão de Dojo. Usar dados sintéticos; sem mexer em produção antes de aprovação.
- **Status:** registrado no roadmap, concept a definir, não atribuído nem autorizado a implementar/publicar ainda.


### CON-23 — Gerador procedural de habitats e expedições
- **Objetivo:** ferramenta própria para produzir regiões expansivas e originais com variação por semente, respeitando a estética, escala e colisões do PokéRanch.
- **Piloto:** costa ou ilha privada, com água profunda, água rasa conforme suporte, areia, grama e bordas compatíveis. Ruído/altitude/bioma dirigem formas, mas a gramática de transições vizinhas, costas/quinas e vegetação inteira evita mosaicos e mixels. Usar materiais autorizados do acervo privado em estudo; selecionar/licenciar/produzir arte adequada antes de distribuição. Não copiar mapas nativos.
- **Ferramenta:** gerar e revisar seeds reproduzíveis; dimensões e intensidade/escala do terreno configuráveis; exportar mapa editável no Tiled, camadas, materiais, colisões, pontos seguros e saídas. Não importar Godot para runtime JavaScript, não instalar a referência automaticamente. Pré-visualização e revisão humana obrigatórias antes de migrar mapas existentes.
- **Expedições futuras:** semente nova por viagem ou escolha de destino; armazenar ID/seed/versão e estado da sessão para determinismo e retomada. Geração anterior à entrada, mapa estável até concluir; caminhos acessíveis, pontos de interesse, segredos e objetivos procedurais parametrizados, sem tarefas genéricas vazias, grind ou perda de Pokémon; opções de rota relevantes em vez de aleatoriedade sem propósito. Depende CON-07/19 e validação de motor campo CON-18, sem mexer na sede aprovada.
- **Aceitação inicial:** múltiplas sementes visualmente diferentes, mesma seed/versão gera mesmo resultado, navegação alcança destinos sem cruzar água profunda, camadas/máscaras coerentes e revisão 1×/2× sem emendas picotadas; medir geração, memória e runtime em dimensões maiores. Sem publicação automática. Referência [ProcTileMap2D](https://godotengine.org/asset-library/asset/5709).


### CON-24 — Introdução com Professor Willow e tutoriais
- **Objetivo:** apresentação inicial do PokéRanch com Professor Willow como guia, explicação breve de por que os Pokémon das jornadas moram no rancho e como o jogador interage com seu espaço.
- **Fluxo proposto:** primeiro acesso à sede após o fluxo Google → Trainer Cards → rancho; diálogo curto e navegação por demonstrações reais (andar/interagir, acompanhar Pokémon, consultar Diário, trocar habitat de origem sem alterar indevidamente a coleção). Orientar conforme plataforma (teclado, toque e gamepad), mantendo interface HOME.
- **Tutoriais contextuais:** primeiro uso de Dojo, expedições, movimentos/talentos e novos sistemas (quando disponíveis), sem antecipar menus inexistentes. Pular, fechar, retomar e consultar manual/ajuda; não bloquear o loop cozy nem criar tarefas compulsórias. Preservar coesão com CON-19 Story e NPCs, sem repetir o tutorial para contas existentes automaticamente; permitir consulta voluntária. Narrativa/textos próprios, não reproduzir diálogos dos jogos. Arte/NPC somente conforme autorização de assets já estabelecida.
- **Persistência e QA:** estado por conta/versão de tutorial, sem alterar dados existentes de Trainer Cards, Pokémon ou progressão; testar primeira conta, conta legada, cancelamento, retomar, navegação gamepad/teclado/toque, acessibilidade e reabertura. Critério: jogador novo consegue aprender controles e sistemas essenciais sem instruções externas.
- **Status:** solicitado por Midas em 02/01/2027, 13h02 BRT; concept a definir, sem implementação ou publicação autorizada apenas por esta anotação.

### CON-25 — Ride e Fly exclusivos das Expedições
- **Pedido de Midas (02/01/2027, 13h17 BRT):** montar (Ride) e voar (Fly) com Pokémon, **somente nas expedições**. O rancho e seus 13 habitats mantêm a movimentação normal.
- **Concept:** Ride para percorrer caminhos e superfícies terrestres compatíveis; Fly para sobrevoar ou acessar áreas aéreas autorizadas. Definir elegibilidade respeitando anatomia e capacidades reais de cada espécie/forma, controles, transições de montagem e voo, sprites e tamanho relativo. Não supor que todo Pokémon pode carregar o treinador, nem que Fly é teleporte.
- **Mundo:** colisões por modo, limites e áreas autorizadas, pouso/desmontagem em posição segura, não atravessar barreiras de missão, interiores ou zonas bloqueadas; preservar acesso a pé e habilidades de exploração existentes sem exigir grind. Reutilizar contrato do motor de campo e metadados das sementes procedurais. Definir regras de desbloqueio e acesso com o mantenedor antes de implementar.
- **QA:** Pokémon elegível/incompatível, caminhada→montaria→desmontagem, voo→pouso, limites/obstáculos, retorno ao rancho (desativar modo), troca de companheiro e recarga segura, controles teclado/toque/gamepad, mapas gerados, desempenho mobile e desktop. Preservar dados individuais e progresso. Concept pendente; não publicar por esta anotação.

### CON-26 — Pesca e bicicleta
- **Pesca:** concept de uma atividade opcional contextual (margens, lago, expedições), com interação visual/sonora, leitura de sinais e recompensa útil ou descoberta. Definir com Midas o que pode pescar e como funciona; sem assumir captação de novos Pokémon para o rancho, grind, FOMO, RNG obrigatório ou sistema de fome. Preservar Dive, exploração e catálogo de residentes.
- **Bicicleta (use case a avaliar):** comparar uso como deslocamento em rotas largas pavimentadas/áreas extensas, atividade de percurso opcional e alternativa a Ride/Fly (CON-25). Analisar se agrega valor distinto em relação à caminhada e montaria, onde pode ser usada, como entrar/sair e colisão/velocidade equilibradas. Não assumir bicicleta em todos os habitats, expedições, interiors ou menus, nem implementar se for redundante. Testar frequência de uso, clareza, caminho livre, controles toque/teclado/gamepad e acessibilidade.
- **Status:** solicitado em 02/01/2027, 13h19 BRT; apresentar concept e opções antes de implementar. Depende CON-07/18/23/25 e evolução do motor de campo. Nenhum merge/deploy autorizado.
