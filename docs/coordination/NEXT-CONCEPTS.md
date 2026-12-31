# PokéRanch — concepts da próxima fase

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
