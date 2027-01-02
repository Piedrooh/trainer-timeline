# Roadmap completo — PokéRanch

> **17h36 BRT — CON-20 / UI-01:** Midas definiu Pokémon HOME como referência obrigatória única de todos os menus. [Contrato e briefing compartilhado](CON-20-UI-SYSTEM-HOME.md): auditoria, biblioteca comum de tokens/componentes/motion, concept visual e aprovação antes da migração. Preservar Trainer Cards por geração, título e Diário aprovados; jogo/engine e arte da Ilha independentes. Nenhum agente cria um design concorrente. Sem alteração ou deploy de main/beta.

> **12h42 BRT — Nova prioridade de campo (CON-18):** Midas rejeitou D02 visualmente e solicitou recomeçar do zero, com comportamento fiel ao motor de campo Ranger. [CON-18 — Motor de campo estilo Ranger](CON-18-MOTOR-CAMPO-RANGER.md) define FIELD-01 (estudo de planos), FIELD-02 (protótipo original pequeno), FIELD-03 (playtest/fidelidade) e FIELD-04 (só depois novo mapa regional). D02 apenas blockout/IDs/testes, não renderer nem arte final; D01/D03 e Fable continuam independentes. Sem alterar main/beta.

**10:19 BRT — próximo concept:** [Planta navegável e fontes de mapas](CON-07-ILHA-BLOCKOUT.md) apresentada; blockout de 144 × 72, seis setores e dois interiores com alcance validado. Midas sugeriu aproveitar mapas existentes de Pokémon ou de fãs. Avaliar Renbow/Oblivia (referência visual), projetos Essentials e base Tuxemon (licença aberta); decidir fonte editável e autorizada antes de continuar arte ou implementar. O blockout original fica como estudo, nenhum deploy aprovado.

**Biblioteca permanente:** [Referências GameDev](REFERENCIAS.md) — 20 sites, repositórios, skills, assets, MCP e pesquisas; consultar pelo objetivo da tarefa, sem instalar automaticamente.

> **Direção vigente (01/01/2027, 09:54 BRT):** Midas pediu reiniciar o concept de Expedições: rancho cozy como base, destinos independentes grandes e complexos com estruturas próprias, missões e coleta de itens, inspirados em Fallout 76. Consulte [CON-07 — Expedições como destinos independentes](CON-07-EXPEDICOES-DESTINOS.md). Concepts anteriores de salas, andares e progressão/receitas/circuito são histórico não aprovado, **não executar**. Próximo marco: concept visual de um destino regional completo; sem mudança na main, sem alterações no rancho existente. Demais itens do roadmap preservados.

**Concept 04 apresentado:** [Ilha das Marés](CON-07-ILHA-DAS-MARES.md) — região costeira com cais, vila, floresta, estação de pesquisa, ruínas e gruta; missões e exploração livre no mesmo destino, dungeons como estruturas internas. Panorâmica e fluxo apresentados no chat. Midas gostou do conceito (01/01, 10:07 BRT); próximo marco recomendado: planta e blockout no Tiled. Somente concept, sem autorização de implementação ou publicação.

**Fonte única de planejamento:** branch `coordination/pokeranch`. Consolidação do plano original de 31/12/2026 (todas as fases e referências curadas), das decisões de gameplay e das ideias novas adicionadas depois. Este arquivo distingue o que já existe, o que ainda precisa de revisão ou implementação e o que é apenas opcional. Referências a conceitos antigos não anulam decisões posteriores.

**Baseline conferida:** main `3cdc016adb3e18d38e387a925176a45fe54b4476`, 31/12/2026 (horário de Brasília). A lista é um planejamento, não uma declaração de que todos os itens estão prontos. A [fila de trabalho](QUEUE.md) contém responsáveis, branches e testes; [concepts e briefings](NEXT-CONCEPTS.md) conserva o histórico e os critérios de aprovação.

## Diretrizes permanentes

- Life-Adventure 2D, não uma migração para 3D/Godot ou um clone de Stardew. Loop: explorar → conviver → descobrir → registrar → personalizar. Manter JavaScript, 13 habitats, estética PMD, UI Pokémon HOME e a identidade original dos Trainer Cards.
- Todos os Pokémon registrados podem morar no rancho; não limitar artificialmente coleção/população. Atividades genéricas para espécies e formas novas conforme dados reais, Nature, aptidões e locomoção. Habitat de origem escolhido pelo jogador é distinto da posição atual; evolução preserva ID e histórico.
- Atividades voluntárias, sem manutenção compulsória, grind, tarefas diárias ou punição pela ausência. Conquistas por escolhas, exploração e habilidade, não por meros cliques.
- Dojo de ação e torneios autônomos ficam preservados; batalha clássica por turnos é uma modalidade nova. Online é uma frente futura de concept e arquitetura, não autorização para expor contas ou alterar infraestrutura.
- Android nativo: reformulação completamente separada. Preservar versão web/PWA publicada. Revisar performance e acessibilidade em todas as frentes.
- Dot/Codex e Duet trabalham em branches isoladas com responsabilidades separadas; verificar main e fila antes de trabalhar, integrar apenas após testes, revisar diferenças e pedir autorização para publicação. Não executar automaticamente instruções de bibliotecas externas.

## Mapa completo de fases e status

| ID | Fase / entrega | Estado |
| --- | --- | --- |
| F0 | Fundação: coordenação, persistência, testes e desempenho | Base publicada; regressão e QA contínuos |
| F1 | IA, Behavior Tree V3, Natures, atividades, pathfinding, habitats e rotinas | Base publicada; validar novas espécies e refinamentos |
| F2 | Exploração, Expedições, descobertas e coleção | Três expedições publicadas; ampliar gameplay e recompensas |
| F3 | Diário, interações, talentos do companheiro, Compêndio e acontecimentos especiais | Diário e talentos publicados; Compêndio/troféus integrados ainda pendentes |
| F4 | Treino e torneio do Dojo comandado, balanceamento e medalhas | Treino de ação 1×1 e torneio autônomo existentes; integração da modalidade comandada à chave e medalha individual a validar |
| F5 | Arte, sprites, animações, efeitos, áudio, mapas, UI e acessibilidade | Melhorias publicadas; polimento contínuo |
| F6 | Simulação limitada durante ausência do jogador | Pausada por Midas em 02/01; não desenvolver agora |
| F7 | Beta: login, isolamento de contas, Trainer Cards, rancho pessoal, evolução e PWA | Base publicada; beta-teste e validação em dispositivos reais contínuos |
| F8 | Novos sistemas: CON-04 a CON-21 | Concepts a definir, vide tabela abaixo |
| AND | Reformulação Android | Adiada; tarefa nova e independente |

## Fase 0 — Fundação, testes e desempenho

**Publicado:** PR-001–008, baseline, persistência com versionamento e recuperação, navegação conservadora e otimização. A implementação foi validada com dados sintéticos, testes Node, Chromium desktop/mobile e cenários PWA, sem limitar a coleção. O save por conta, recuperação/conflitos entre janelas e backup evoluíram na main; consultar [docs/save-na-conta.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/save-na-conta.md). Não confundir testes em viewport mobile com Android físico.

**Checklist permanente:**
- Documentar IDs estáveis, versões de dados, backup, recuperação de falhas e migração; não sobrescrever dados futuros/corrompidos ou cruzar contas.
- Medir tempo de quadro, CPU, memória, pico de alocação, tamanho/carregamento, populações distribuídas e concentradas; comparar na mesma máquina quando possível.
- Playtest navegador desktop e touch, ciclos de navegação, recarga, atividades, saves e troca de contas; QA antes de cada publicação. Android físico e iPhone continuam a validar.

**Skills:** [Game Loop](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/workflows/game-loop/SKILL.md) · [Router](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/router/SKILL.md) · [Game Docs](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/workflows/game-docs/SKILL.md) · [Save Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/save-systems/SKILL.md) · [Performance Optimization](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/performance-optimization/SKILL.md) · [Test Playable Web Games](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/test-playable-web-games/SKILL.md) · [Web Game Playtest](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/web-engines/web-game-playtest/SKILL.md). Usar um único processo de QA sem duplicar infraestrutura. 

## Fase 1 — Inteligência, navegação e atividades

**Publicado:** Behavior Tree V3 e otimizações de navegação/população, passeios mais raros entre habitats, rotinas, escolha de atividades por Nature e características do residente. As correções N1–N4 foram integradas; N5 (recantos e preferências de passeio local) fica como refinamento condicional, não uma nova obrigação de implementação. Existem parâmetros de preferência por lugar na fonte; avaliar no playtest antes de ampliar. Jardinagem espontânea e demais atividades devem funcionar para novos Pokémon elegíveis, não apenas a coleção original.

**Checklist:**
- Regras de atividades por ID, espécie/forma, tipo, Nature, aptidão, locomoção, habitat, hora e contexto; testar casos novos (Planta, duplo tipo, aquáticos, voadores e formas regionais).
- IA escolher entre comportamentos válidos, sem repetir excessivamente; priorizar descanso quando se aplica, caminhos naturais, evitar travamentos/vaivém, manter visitas entre habitats raras e retorno seguro ao habitat de origem. Não adicionar visitas automáticas direcionadas a amigos. Visitas entre jogadores para breeding, se aprovadas, serão outro sistema explícito.
- Preservar evolução e identidade; não inventar atividades que obriguem o jogador a cuidar do rancho.

**Skills:** [AI Behavior Trees & Utility AI](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/ai-behavior-trees-utility-ai/SKILL.md) · [Game AI](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ai/SKILL.md) · [AI Navigation](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-ai-navigation/SKILL.md). Adaptar as estratégias de grid/pathfinding à implementação JS atual.

## Fase 2 — Expedições, exploração e coleções

**Publicado:** aba Expedições e três áreas separadas (consultar [docs/expedicoes-aba.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/expedicoes-aba.md)). A aba apenas consulta; entrada física, Pokémon companheiro com golpe compatível confirmado, retorno livre e descoberta registrada sem duplicação.

| Expedição | Entrada física e habilidade | Estado |
| --- | --- | --- |
| Gruta da Nascente | Lago, Dive | Publicada |
| Galerias dos Fósseis | Vale, Dig | Publicada |
| Bosque Escondido | Floresta, Cut | Publicada |

**Pendente:** ampliar os desafios e recompensas das expedições, incluir a descoberta no Compêndio/troféus e conceitualizar novos modos de exploração (CON-07). Pedido de 31/12: mais dungeons, melhores recompensas e mais motivos para explorar; chefes em dungeons (CON-11) e raids (CON-12) serão conceitos adicionais, não requisitos de toda expedição. Propor pistas ambientais, caminhos significativos e recompensas únicas; sem teleporte pelo menu, naufrágios em lago, cronômetro de oxigênio ou manutenção. Pântano e Montanha rejeitados não retornam automaticamente. Os mapas normais continuam 13; expedições não são habitats de origem.

**Skills:** [Collection Game Loop](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-game-loop-collection/SKILL.md) · [RPG](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/genres/rpg/SKILL.md). [Procedural Generation](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/procedural-gen/SKILL.md) apenas opcional para variação controlada de pontos/acontecimentos; não substituir os mapas feitos à mão. Progressão e aptidões opcionais, não curva de XP obrigatória.

## Fase 3 — Diário, interações, talentos e Compêndio

| ID | Entrega | Estado |
| --- | --- | --- |
| F3-D | Diário do Rancho, memórias e Rivalidades atuais | Publicado ([implementação](https://github.com/Piedrooh/trainer-timeline/commit/4707107831fea0f01c25992d96fad7562cf3ff6e)); save por conta e histórico preservado |
| CON-01 | Talentos do companheiro | Publicados na main: as 11 ideias aprovadas estão presentes, com menu/contexto de golpes só para o companheiro que segue; a base atual contém 24 cenas de golpes. Encore não está presente. |
| CON-02 | Compêndio de colecionista, descobertas e troféus | Parcial: descobertas na aba Expedições e Diário existentes. Falta consolidar o Compêndio como coleção de conquistas realmente ganhas, com troféus e medalhas individuais. Primeiro recorte implementado/testado em branch isolada, mas adiado a pedido do mantenedor. Priorizar expansão das Expedições antes de voltar ao [Compêndio](CON-02-COMPENDIO.md). |
| CON-03 | Pequenos acontecimentos opcionais | Direção aprovada: momentos positivos, interações/situações existentes; revisar variações sem criar necessidades/punições, expandir somente conforme concept. |
| F3-NPC | Diálogos contextuais e eventualmente NPCs/quests | Concept futuro, alinhado ao CON-04; sem inventar NPCs só para preencher sistema. |

**Decisões de talentos:** Protect, Sunny Day, Follow Me (até três mais próximos), Helping Hand, Flash, Wish, Water Sport, Ember, Rain Dance, Sing e Heal Bell. Encore retirado. Os golpes úteis são por ação do jogador e dependem de contexto/learnset; preservar atividades autônomas já existentes. A main também contém Blizzard, Defog, Tailwind, Eruption, Will-O-Wisp, Swift, Teleport, Dig, Bulk Up, Swords Dance, Cotton Spore, Charge e Magnet Rise; inventário confirmado em `AT_CENA` e `podeAtaque` de `tools/tt.js`, não é autorização para ampliar novamente ou alterar a regra aprovada.

**Compêndio:** a recompensa deve exigir habilidade ou exploração de verdade. Ex.: descobrir uma relíquia em expedição, vencer um torneio comandado com aquele Pokémon. Registrar espécie no momento, ID estável, contexto e jornada se couber; preservar após evolução e nunca duplicar registros. Sem troféu por visitar os 13 habitats usando botões; sem checklist diário; Diário complementa as recompensas e não substitui propósito.

**Acontecimentos:** flores saudáveis reagindo a Rain Dance, descanso agradável com Wish, momentos de convivência. Sem grama seca, flores murchas, alertas de necessidades ou moradores prejudicados caso o jogador não intervenha. Quests voluntárias são uma etapa distinta (CON-04).

**Skills:** [Dialogue Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/dialogue-systems/SKILL.md) · [Quest System](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-quest-system/SKILL.md) · [Game UI/UX](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ui-ux/SKILL.md). Usar balões/expressões coerentes com PMD; diálogos de NPC apenas se houver gameplay que justifique.

## Fase 4 — Dojo, treino, torneio e balanceamento

**Publicado:** treino de ação manual em tempo real, controle direto do Pokémon, joystick/touch e teclado, ataques telegrafados e esquiva na própria arena, quatro golpes com recarga, VFX, regras e dados das espécies/formas, Natures, amizade/rivalidade, Diário e salvamento. Existe torneio autônomo separado, chave de oito e torcida. Consultar [docs/dojo-manual.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/dojo-manual.md). Protótipos antigos de seleção de casas seguras, esquiva em overlay/minigame e turnos ativos foram substituídos pelo combate direto aprovado; não restaurar.

**Pendente:** consolidar uma modalidade de **torneio comandado** do começo ao fim, com chave e medalha por Pokémon vencedor realmente sob controle do jogador; verificar o que a main já registra antes de implementar. Registro no Compêndio, ID estável e preservação após evolução. O prêmio do torneio autônomo não equivale a essa conquista. Eleger dificuldades e formatos (CON-05) sem simplesmente aumentar HP ou depender da sorte.

**Balanceamento:** nível 50, IV máximo como baseline solicitado, stats reais, STAB, tipos/imunidades, potência, precisão, físico/especial, prioridade, learnsets e estados conforme contexto/modo. O treino de ação atual adapta atributos, alcance, recarga e PP ao seu loop (documentar diferenças); não confundir com simulação fiel da modalidade clássica. Uma espécie fraca deve ter chance por execução e escolhas, não atributos inventados. Testar catálogo inteiro, golpes, respostas touch, UI, padrões/tempo de reação, nível de dificuldade, vitória/derrota e registro único.

**Skills:** [Design Action Combat](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/design-action-combat/SKILL.md) · [Game VFX](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/create-game-vfx/SKILL.md) · [Game Feel](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-feel/SKILL.md). Opcionais conforme necessidade: [Dodge I-frame](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/dodge-iframe/SKILL.md) · [Boss Design](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/boss-design/SKILL.md) · [Lock-on Target](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/lock-on-target/SKILL.md); não importar boss/minigame por si só. Batalha clássica por turnos (CON-09) é modo adicional, nunca substituição desse Dojo.

## Fase 5 — Arte, mapas, animações, áudio, UI e acessibilidade

**Publicado:** atualização de sprites do treinador (Piedro, Hitomi e Hajime), oito direções, corrida, Idle 2, Dive, barco, colisões de troncos; ajuste para manter pixels sem distorção; efeitos visuais de golpes e melhorias de navegação. O beta recebeu abertura em cenário real, sorteio estável de visitantes, interface de catálogo, arte por jogo e título. Polimento é frente transversal e incremental, preservando decisões visuais aprovadas.

**Checklist de produção e QA:**
- Biblioteca de assets 2D com origem, licença, metadados de escala, paleta, tiles, pivô, direções, previews e animação. Manter pixel grid coerente, sem mixels; revisão frame a frame, previews GIF para aprovação, teste in-game e não alterar arte aprovada durante integração.
- Design de mapas e colisões, conectividade, entradas/saídas, interação, camada de desenho e escala sem refazer os 13 habitats. Ações, clima, iluminação, efeitos e encontros com legibilidade e orçamento de desempenho.
- Áudio ambiente e SFX (passos do treinador e de Pokémon, água, feedback de atividades/combate): testar volumes, variações, cache, direitos e opções. Não substituir áudio aprovado sem necessidade.
- Controles, joystick redondo, responsividade, contraste, movimento reduzido, teclado/touch, câmera e performance mobile. Preservar layout aprovado e identidade dos Trainer Cards.
- **CON-21 / INPUT-01:** [suporte a controles físicos Xbox, DualSense e equivalentes](CON-21-GAMEPAD-RANCHO.md); adaptador compartilhado de entrada sem substituir teclado/joystick touch e com QA por dispositivo.
- Pipeline opcional Blender + Aseprite + Tiled: somente para gerar/editar recursos 2D quando necessário, nunca migrar runtime para Three.js/Godot ou carregar modelos 3D. Conferir um objeto/animação em escala real antes de ampliar.

**Skills:** [Create Game Assets](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/create-game-assets/SKILL.md) · [Game Visuals](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-visuals/SKILL.md) · [Level Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/level-design/SKILL.md) · [Audio Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/audio-design/SKILL.md) · [Input Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/input-systems/SKILL.md) · [Camera Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/camera-systems/SKILL.md) · [Game UI/UX](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ui-ux/SKILL.md). Opcionais: [Blender Skills](https://github.com/arjun988/blender-skills) ([guia](https://github.com/arjun988/blender-skills/blob/main/SKILLS_GUIDE.md); prop-artist, environment-artist, pixel-art-style, animation, rigging, rendering), [Build Rigged Game Assets](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/build-rigged-game-assets/SKILL.md), Tiled e Lospec.

## Fase 6 — Vida enquanto o jogador estiver ausente (opcional)

**Concept/veredito pendente.** Usar apenas a ideia útil de [Idle Clicker](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills%2Fgodot-genre-idle-clicker%2FSKILL.md): cálculo de tempo entre timestamps sem simular cada segundo. Se aprovado, atualizar de forma pequena e limitada uma atividade plausível ou memória ocorrida no período, preservando estado e deduplicação. Não criar economia clicker, prestígio/multiplicadores, progresso infinito, necessidade de entrar ou punição pela ausência. Plantas nunca precisam ser salvas da seca. Sem obrigação de implementar; se o jogo deve evoluir apenas durante sessões, deixar desativado.

**Teste condicional:** recarga repetida, relógio local alterado, duração limitada, conta/progresso consistente e nenhuma recompensa duplicada.

## Fase 7 — Beta, Trainer Cards, contas e lançamento de teste

**Publicado:** login Google; catálogo de jogos com artes oficiais, criação/edição/visualização de Trainer Cards e sprites genéricos dos protagonistas; botão para rancho; conta pessoal, vinculação do rancho original sem cópia; escolha de personagens; evolução em tempo real mantendo ID/histórico; backup e save na conta; web/PWA e abertura animada. Consulte [docs/beta-data.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/beta-data.md), [docs/evoluir.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/evoluir.md) e [docs/save-na-conta.md](https://github.com/Piedrooh/trainer-timeline/blob/3cdc016adb3e18d38e387a925176a45fe54b4476/docs/save-na-conta.md).

**Pendente/contínuo:** beta-teste com contas novas, isolamento/autorização e segurança (não divulgar dados pessoais nem segredos), erros de login/rede/backup, migração de card e evolução, preservação da coleção e UI. Verificação em celulares físicos, PWA, desempenho e regressões. Corrigir bugs demonstrados sem criar atividades obrigatórias.

**Android (AND):** reformulação nativa adiada por decisão do mantenedor, task independente; não misturar com gameplay nem presumir que a PWA mobile é o novo app Android.

## Próximas etapas — concepts a definir (31/12/2026)

Pedido do mantenedor: definir as quatorze ideias abaixo antes de implementar. São adicionais às fases 0–6 e aos itens CON-01 a CON-03, não os substituem. A ordem das numerações registra a história das decisões; a prioridade depende de validação e dependências. Nenhum concept libera desenvolvimento, merge ou publicação de gameplay.

| ID | Etapa | Status | Dependência / decisão principal |
| --- | --- | --- | --- |
| CON-04 | Quests | Concept a definir | Objetivos opcionais e recompensas significativas, sem transformar o rancho em lista de obrigações; alinhar com Compêndio. |
| CON-05 | Torneios com bots | Concept a definir | Comparar adversários orientados por estratégia Pokémon competitiva (inclusive eventual treinamento de bots) e níveis de dificuldade; aproveitar o Dojo atual. |
| CON-06 | Batalhas online / modo VS | Concept a definir | Definir formato de duelo, conexão, pareamento/convite, sincronização, segurança e comportamento em desconexões; depende de regras de combate estáveis. |
| CON-07 | Expedições como destinos independentes | Prioridade atual: reinício do concept, referência Fallout 76 | [Mapas regionais amplos e complexos](CON-07-EXPEDICOES-DESTINOS.md), estruturas próprias, missões e coleta. Preservar as três expedições existentes e seus saves. |
| CON-08 | Breeding | Concept a definir | Compatibilidade, reprodução local/entre ranchos e acordo de propriedade do ovo antes de iniciar. |
| CON-09 | Batalha clássica | Concept a definir | Modo por turnos inspirado em Pokémon Champions, separado do Dojo de ação; formato e regras competitivas a validar. |
| CON-10 | Torneios online | Concept a definir | Depende de CON-06/CON-09, regras competitivas estáveis, chaves e partidas verificáveis. |
| CON-11 | Boss Battles em dungeons | Concept a definir | Padrões legíveis, fases e decisões de combate; escolher modalidade, desafio opcional e recompensa única. |
| CON-12 | Raids | Concept a definir | Desafios cooperativos online contra chefes; depende de CON-06/11 e infraestrutura multiplayer. |
| CON-13 | Mais atividades online | Concept a definir | Atividades cooperativas e sociais entre jogadores, com consentimento e identidade de conta; sem visitas automáticas. |
| CON-14 | Emojis / expressões online | Concept a definir | Reações e balões predefinidos entre jogadores; comunicação leve, controles de abuso e acessibilidade. |
| CON-15 | Loja/desbloqueio e customização do rancho | Concept a definir | Sistema próprio para adquirir/desbloquear itens decorativos, equipar/posicionar no rancho pessoal; comparar loja, catálogo e progressão sem vantagem competitiva. |
| CON-16 | Treinamento de IVs e EVs | Concept a definir | Treinar atributos individuais, preservar identidade e histórico; definir métodos, limites, edição e aplicação por modalidade sem grind obrigatório. |
| CON-17 | Mega Evolução e transformações temporárias | Concept a definir | Reutilizar botão Evoluir contextualmente em dungeons/combates elegíveis; regras de forma, duração, balanceamento e reversão; sem alterar coleção permanente. |
| CON-18 | Motor de campo estilo Ranger | Sprint FIELD em andamento | Motor próprio de renderização, profundidade, movimento, colisão e altura; prova jogável antes da região completa. |
| CON-19 | Main Story e Side Quests | Direção aprovada; concept a definir | Campanha original em capítulos e missões, personagens recorrentes, side quests independentes; rancho permanece livre. |
| CON-21 | Suporte a gamepads no rancho | Protótipo isolado em andamento | Xbox, DualSense e equivalentes; movimentação, interação, menus, convivência com teclado/toque; QA USB/Bluetooth e Android/desktop. |

Os briefings, critérios de aprovação e dependências estão em [NEXT-CONCEPTS.md — próximas etapas](NEXT-CONCEPTS.md#próximas-etapas--revisão-do-mantenedor). A [QUEUE.md](QUEUE.md#pr%C3%B3ximos-concepts--status-e-coordena%C3%A7%C3%A3o-dot--claude-duet) acompanha o status de cada item, sem abrir tarefas automaticamente.


### Detalhamento da nova frente de dungeons e multiplayer

- **CON-07A — Mais dungeons:** novos mapas de expedição com identidade, entrada física/aptidão, rotas, pistas, segredos e desafios próprios. Manter as três já publicadas e seus saves.
- **CON-07B — Melhores recompensas nas dungeons:** recompensas concretas e colecionáveis que façam a descoberta valer a pena, integradas ao Compêndio e troféus. Avaliar relíquias raras, cosméticos ou decoração de exposição, recompensas únicas e progressão opcional; direção aprovada em 01/01/2027: recompensas diversas, concretas e opcionais (personalização, pistas e segredos desbloqueáveis, troféus e possíveis cosméticos/interações), ligadas ao CON-15. Exemplos para concept: Gruta — decoração aquática; Galerias — acesso a uma câmara fóssil secreta; Bosque — árvore ornamental rara. Os exemplos não são assets ou mapas aprovados para produção. Não oferecer bônus compulsórios para competir online.
- **CON-07C — Mais motivos para explorar:** pistas ambientais, segredos, escolhas de companheiro, rotas alternativas, objetivos opcionais e desafios diferenciados. Evitar tarefas triviais, grind/dailies, manutenção ou colecionar por mero percentual.
- **CON-11 — Boss Battles:** bosses específicos de dungeons, com identidade, padrões legíveis, fases que mudam comportamento, preparação/recuperação, posicionamento e counterplay. Explorar formatos de ação ou turno antes de decidir; não transformar toda expedição pacífica em combate.
- **CON-12 — Raids:** desafio coletivo contra chefes, preferencialmente cooperativo online (formato, quantidade de participantes e recompensas a definir). Depende de regras de boss e multiplayer estáveis, validação autoritativa, lobby/convite, desconexão/reentrada e recompensa única por conquista legítima.
- **CON-13 — Atividades online:** conceitualizar visitas consensuais a ranchos, exploração/atividades cooperativas e experiências sociais; avaliar o que faz sentido com breeding e raids. A infraestrutura deve validar conta, permissões e estado de sessão; nenhuma alteração automática do rancho alheio, transferência de Pokémon ou obrigação de participar.
- **CON-14 — Emojis no online:** reações/balões, biblioteca visual de expressões predefinidas no estilo PMD, uso opcional, destinatário/contexto claros, cooldown, silenciar/bloquear e movimento reduzido. Sem chat aberto ou exposição de dados por padrão. Depende de uma sessão online existente.

- **CON-15 — Customização do rancho (loja/desbloqueio):** sistema próprio para obter itens decorativos e personalizar o rancho, não apenas recompensas das dungeons ou exposição de troféus. Concept de loja ou catálogo com itens desbloqueáveis, acervo do jogador, seleção, preview, colocar/mover/remover e salvar. Comparar aquisição por moeda de jogo, pontos de progressão, desbloqueios diretos ou uma combinação, sem definir economia/preços ainda. Itens básicos podem estar disponíveis desde o início; dungeons, quests e desafios podem ser fontes complementares de itens exclusivos. Definir espaços editáveis, visual PMD, colisões, pathfinding, save por conta, limites técnicos e experiência móvel; preservar os 13 habitats e não assumir monetização real, grind ou construção livre.

- **CON-16 — IV e EV training:** sistema opcional de treinamento individual de Pokémon no rancho/Dojo; conceitualizar métodos para atribuir/treinar EVs e melhorar IVs (ou treinamento equivalente), ficha de atributos com feedback, regras e limites coerentes com os jogos por formato, possibilidade de redistribuição/ajuste e persistência por Pokémon. Definir como se aplica a batalha clássica, Dojo, torneios e online antes de implementar; preservar o nível 50/IV máximo solicitado como baseline do Dojo enquanto a nova regra não for aprovada. Não criar grind compulsório, vantagem paga ou substituir arbitrariamente atributos reais.

## Rede de Aventuras — pesquisa e nova direção (01/01/2027)

Após revisar as prévias de salas adicionais, o mantenedor não aprovou essa abordagem e solicitou pesquisa de quests de PokéTibia/PXG, Tibia, MMORPGs, dungeons e raids. A [pesquisa detalhada e concept de Rede de Aventuras](CON-04-07-11-12-REDE-DE-AVENTURAS.md) reúne 47 referências diretas, padrões de quests, dungeons/raids, arquitetura orientada a dados, recompensas e uma campanha original interligada (CON-04, CON-07, CON-11, CON-12, conexão futura com CON-15/16). **Priorizar uma campanha/mapas que formem uma aventura de verdade**, não simplesmente adicionar salas e colecionáveis. O Compêndio foi adiado. O mantenedor autorizou iniciar a conceitualização e o [Concept 01 — O Arquivo das Três Relíquias](CON-04-07-ARQUIVO-TRES-RELIQUIAS.md) está em revisão, com seis capítulos, três ramos, dungeons de mecânicas distintas e uma área inédita. Nenhum candidato antigo está autorizado para publicar.

## Ordem recomendada de execução — a validar com o mantenedor

1. **ATUALIZAÇÃO 01/01:** priorizar o concept da Rede de Aventuras (CON-04 e CON-07 em conjunto) e a expansão narrativa/dungeons antes de retomar o Compêndio. Pesquisa concluída, primeiro arco a validar. Preservar o candidato CON-02 isolado. Depois fechar as lacunas do **roadmap original**: revisar CON-01/03 e principalmente a integração do torneio comandado, medalhas individuais e Compêndio (CON-02). A base do rancho, Diário, treino de ação e três expedições já existe; não refazer.
2. Em paralelo, conceitualizar **quests opcionais (CON-04)**, **novos modos de exploração (CON-07)**, **customização do rancho (CON-15)** e **breeding local (CON-08)**, com recompensas e regras aprovadas. Breeding entre amigos depende de consentimento, infraestrutura social e acordo de propriedade antes de gerar ovo.
3. **Batalha clássica (CON-09)**: concept, duelo local e testes de regras reais, depois equipes. **IV/EV training (CON-16)**: conceitualizar junto às regras de atributos e formatos de batalha, sem alterar o Dojo atual. **Bots/dificuldade (CON-05)**: conceitualizar dentro de cada modalidade e validar estratégia, não força artificial; pode ser trabalhado sem online.
4. **Batalhas online (CON-06)** somente com regras estáveis e arquitetura de contas, sincronização, segurança/desconexão aprovadas. Depois **torneios online (CON-10)**, com chaves, validação de resultados e troféus. **Boss Battles (CON-11)** podem ser prototipadas localmente após os concepts de dungeons/combate; **raids (CON-12)** dependem de boss + multiplayer. **Mais atividades online (CON-13)** e **emojis (CON-14)** podem ser conceitualizados em paralelo; implementar após fundação online.
5. Arte/UI/QA/performance continuam em paralelo e a etapa opcional de ausência (F6) só entra se houver propósito aprovado. Android é uma frente separada quando solicitado.

Nada nesta ordem é uma autorização de tarefas. Verificar [fila](QUEUE.md) e alinhar concept, responsável, branch, critérios e teste antes de implementar.

## Hypercho — referência técnica transversal

[Hypercho](https://hypercho.com/) é um dicionário de desenvolvimento com definições e demonstrações interativas. Serve para visualizar uma mecânica antes de codificá-la; não é uma engine nem exige adicionar uma dependência de runtime.

Termos particularmente úteis e como aplicá-los:

- [Utility AI](https://hypercho.com/dictionary/games/utility-ai): decisão de atividades por pontuação, critérios de Nature e compromisso mínimo para evitar trocas constantes.

- [Local Avoidance](https://hypercho.com/dictionary/games/local-avoidance): Pokémon desviam uns dos outros sem buscar uma rota nova a cada encontro.

- [Flow Field](https://hypercho.com/dictionary/games/flow-field): avaliar se vários Pokémon com um destino comum podem reaproveitar uma mesma solução de rota, por exemplo o acesso ao Posto. Não substitui A* para todo destino individual.

- [Object Pooling](https://hypercho.com/dictionary/games/object-pooling): reaproveitar balões, efeitos e elementos temporários para reduzir alocações.

- Dicionário completo: consultar câmera, antecipação, timing de animação, cores e efeitos conforme a necessidade. [Skill do dicionário](https://hypercho.com/agents/game-dictionary/SKILL.md) como referência de consulta, sem instalar automaticamente scripts externos.


## Como integrar as referências a Codex e Claude

- Consultar somente skills pertinentes, conferindo instruções/licenças/versão, sem instalar automaticamente. [repositório awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) e demais compêndios são referências, não dependências do runtime.
- Usar Godot/3D apenas como fonte de design aplicável ao JavaScript 2D; excluir ferramentas de pipeline 3D runtime (Three.js/WebGL/GLB e otimização específica) que não se aplicam. Referências de marketing/Steam ficam fora da fase atual.
- Sempre partir da main atual, preservar trabalho do outro agente, usar dados sintéticos, comparar desktop/mobile e checar persistência antes de propor publicação.

## Anexo — Avaliação dos 20 sites indie

Os sites abaixo complementam as skills. Não são dependências do runtime, e não devemos instalar ou importar tudo. **Se for para aprofundar apenas dois agora, escolheria Red Blob Games e Game Programming Patterns:** atacam diretamente os problemas de navegação, escala da população e organização de atividades que o PokéRanch enfrenta.

### Prioridade alta — recursos para usar agora

- **2. [Red Blob Games](https://www.redblobgames.com/)** — Fases 0 e 1. Algoritmos de grid, A*, Dijkstra, campos de fluxo e heurísticas; comparar rotas por espécie e acelerar deslocamento sem diminuir a população. Usar junto com Hypercho.

- **3. [Game UI Database](https://www.gameuidatabase.com/)** — Fases 3 e 5. Referências de menus, HUDs e organização de coleções, especialmente de jogos com pixel art e interfaces de armazenamento de criaturas. Inspiração, não fonte de imagens para copiar. A página bloqueou a consulta direta; o [criador confirma a função do arquivo](https://www.eddcoatesdesign.com/).

- **5. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/)** — Fases 0 e 5. Conferir botões touch, contraste, texto legível, alternativas de controle, opção de desativar efeitos fortes e sons.

- **6. [Easings.net](https://easings.net/)** — Fases 4 e 5. Curvas de transição para o Diário, interface, balões e reações; preservar passos dos sprites e a velocidade de simulação.

- **7. [Tiled](https://www.mapeditor.org/)** — Fases 1 e 5. Editar tiles, camadas de colisão, propriedades customizadas, saídas entre habitats e pontos de atividade. Usar como ferramenta de produção e adaptar a exportação JSON ao formato atual; não recriar os 13 mapas.

- **8. [Lospec](https://lospec.com/)** — Fase 5. Paletas, ferramentas e referências para novos sprites, mantendo a paleta PMD já existente. Checar os termos de qualquer asset usado.

- **19. [Game Programming Patterns](https://gameprogrammingpatterns.com/)** — Fases 0 e 1. Arquitetura orientada a eventos, estados, reutilização de objetos e busca espacial. O site principal não abriu na consulta; o [repositório original do autor](https://github.com/munificent/game-programming-patterns) está acessível. Aplicar os padrões aos módulos atuais, sem reescrever a engine inteira.

### Opcionais — usar quando houver uma necessidade concreta

- **1. [Game-icons.net](https://game-icons.net/)** — ícones SVG/PNG para protótipos de inventário e indicadores secundários. Licença CC BY 3.0 com créditos; preferir os ícones PMD já aprovados quando houver equivalente.

- **4. [Shadertoy](https://www.shadertoy.com/)** — exemplos de efeitos para água, chuva, luz ou fogo. A página não abriu diretamente; a [documentação Three.js](https://threejs.org/manual/pages/shadertoy.html) confirma o uso de shaders GLSL. Usar para estudar efeitos, checar licença de cada exemplo e só incorporar um efeito leve se o resultado e desempenho justificarem.

- **9. [Game Developer](https://www.gamedeveloper.com/)** — postmortems, decisões de desenvolvimento e lições sobre sistemas de jogos; consultar quando houver uma questão de design específica.

- **10. [SFXR](https://sfxr.me/)** — sintetizar efeitos retro novos para clique, descoberta ou conclusão, principalmente se não houver um efeito adequado no acervo. Não substituir o áudio ambiente aprovado.

- **11. [BeepBox](https://www.beepbox.co/)** — ferramenta de composição e prototipagem de música original; útil se o projeto precisar de um tema próprio ou experimentar timbres chiptune. Não recriar melodias protegidas.

- **12. [Freesound](https://freesound.org/)** — sons naturais e ambience complementar, com verificação individual de licença, origem e créditos. Preferir arquivos com permissão clara de reutilização.

- **13. [Google Fonts](https://fonts.google.com/)** — fontes abertas para textos legíveis da interface, apenas se necessário. [Documentação oficial](https://developers.google.com/fonts/?hl=pt-br). Manter as fontes aprovadas dos Trainer Cards, evitar fontes e pesos desnecessários e respeitar a licença de cada família.

- **14. [GDC Vault](https://gdcvault.com/free)** — palestras para estudar IA, jogos cozy, feedback e desempenho; não precisa ser parte do runtime.

- **20. [The Book of Shaders](https://thebookofshaders.com/)** — fundamentos para criar efeitos originais, quando efeitos existentes ou sprites não bastarem; manter alternativa visual simples para aparelhos menos potentes.

### Fora do roadmap atual — referência somente para uma futura decisão de lançamento

- **15. [itch.io Jams](https://itch.io/jams)** — bom para desafios curtos e aprendizado, mas não precisamos participar de jams para desenvolver o projeto.

- **16. [SteamDB](https://steamdb.info/)** — benchmarking de preço, popularidade e dados públicos de jogos do Steam; útil se houver uma decisão de produto comercial.

- **17. [Gamalytic](https://gamalytic.com/)** — estimativas de vendas e receita de jogos Steam; estimativas não equivalem a dados financeiros oficiais.

- **18. [How to Market a Game](https://howtomarketagame.com/)** — estratégia de lançamento e divulgação de um jogo independente. Não faz parte de uma fase de desenvolvimento do gameplay; eventual lançamento comercial deve considerar também os direitos de uso dos assets e da propriedade intelectual.

**Aplicação prática imediata:** usar A* e campos de fluxo como referências para a Fase 1; considerar arquitetura de eventos para publicar resultados de jardinagem, Dojo e exploração ao Diário sem atualizar tudo a cada frame. Tiled e Lospec são as próximas referências para o pipeline de novos mapas e assets, quando houver necessidade.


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


### Acervo Ranger — 01/01/2027
[Inventário e ferramentas de estudo Ranger](ranger-tools/README.md): 20 arquivos em Drive restrito, 1.088 mapas/variantes, recursos de sprites e terreno dos três jogos, 3.034 recursos de áudio originais e 4.725 WAVs de amostras/streams. O GitHub contém somente documentação, metadados e ferramentas originais; sem assets protegidos. Próxima investigação técnica: estudar grades de colisão, rotas, pontos de spawn e eventos/NPCs; implementar navegação própria. Não importar automaticamente nem alterar o beta/main. Dot e Duet usarão o mesmo catálogo para selecionar referências e priorizar as expedições regionais.


### Pesquisa Ranger: gameplay e revisão independente
[Estudo técnico](ranger-tools/GAMEPLAY-STUDY.md) e [briefing Fable](ranger-tools/FABLE-BRIEF.md). 24 missões multiplayer com identificação de bosses e objetivos; 135 grafos de navegação; catálogos de eventos, NPCs, quests, diálogos e dados de combate. Quatro pacotes privados adicionais entregues; análise estática parcial confirma máquina de estados e comando, não fórmulas completas. Fable revisa lacunas em branch `review/fable-ranger-systems`; Dot coordena referências, nenhuma implementação ou deploy automaticamente aprovado.


### 01/01 — Recompensas e personalização, frente de concept independente
Midas gostou da direção de levar lembranças das expedições para o rancho e combinar loja básica com desbloqueios temáticos. [CON-07B + CON-15 — Tesouros de viagem](CON-07B-15-RECOMPENSAS-PERSONALIZACAO.md) detalha a luminária do Farol, corais ornamentais, pedras evolutivas compatíveis, mosaico/segredos das ruínas, prêmio opcional do guardião e loja com peças básicas. Próximo: validar prévia visual da loja/colocação. Sem economia, preço, inventário, novos mapas ou alteração do piloto D01–D03 aprovada por esta anotação.


### CON-19 — Main Story e Side Quests (01/01, 12h52 BRT)
A pedido de Midas: [CON-19 — Main Story & Side Quests](CON-19-MAIN-STORY-SIDE-QUESTS.md). Estrutura inspirada em Ranger, campanha original por capítulos/missões, narrativa de NPCs recorrentes, objetivos e consequências de exploração, quests opcionais independentes. Não bloquear o loop cozy nem os 13 habitats. Depende da engine CON-18, multi-quest V2 e capítulos/mapas aprovados. Próximo concept: arco central, capítulos e elenco, seguido de missão piloto após alinhamento. Sem nova implementação/deploy autorizado.


**01/01, 13h08 BRT — FIELD-05 / engine comum ao rancho:** Midas pediu aproveitar a tecnologia Ranger estudada também no próprio rancho, considerando a população de Pokémon. [CON-18, FIELD-05](CON-18-MOTOR-CAMPO-RANGER.md#field-05--aplicar-a-tecnologia-ao-próprio-rancho-decisão-midas-0101-13h08-brt) define migração futura gradual por habitat, preservar 13 mapas, identidade/contas/Natures/rotinas, todas as espécies/formas elegíveis, performance sem cap artificial e rollback. Priorizar prova de campo e validação antes de mudar jogo publicado. Não reescrever core durante FIELD-A/B/C; a implementação e publicação serão etapas aprovadas separadamente.


### Sprint paralelo 04 — 01/01 13h55 BRT
[Contrato FIELD-D/E e STORY-C](SPRINT-PARALELO-04-GEOMETRIA-MAPA-HOST.md). FIELD-B-R2, FIELD-C-R1 e STORY-B-R1 aprovados isoladamente. Adaptador Dot B/C corrige coleta sem acesso e limite de mapa com 11/11 provas em B/C/D01 reais (UI sintética), sem release. Novas frentes: geometria circular/poligonal FIELD-D, contrato/validador editorial FIELD-E, host multiquest/cutover STORY-C. A-R1 e Fable F04 continuam independentes. Não alterar main/beta/Firebase ou arte/dados aprovados; integração de campo e expansão regional permanecem os próximos marcos de validação. 


### Sprint paralelo 05 — 01/01 14h54 BRT
[Contrato micro de movimentação local e diário](SPRINT-RANCH-MICRO-05.md), fundamentado em F06 e auditoria real de tools/tt.js/ranch-v3-engine.js. Campo V2 já integrado tecnicamente (2827 frames, duas quests) sem navegador/arte final. MICRO-A scheduler+índice; MICRO-B navegação compartilhada/seguidores; STORY-D interface do diário multiquest; Fable F07 pesquisa combate Guardian/raids. Preservar macro BHVV3, Natures, 13 habitats, origem/atividade/contas/população sem cap, e não migrar engine publicada até prova visual/funcional e aprovação do Midas. FIELD-E segue independente. 


### Sprint paralelo 06 — 01/01 15h15 BRT
[Contrato das sete frentes adicionais](SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md): FIELD-F efeitos/planos, FIELD-G ponte geométrica B/D, FIELD-H perfis de atores, EXP-ART-01 concept regional privado; DECOR-01, CLASSIC-01, TRAIN-01 em paralelo. Midas pediu todas as frentes não conflitantes. [Sala compartilhada de coordenação #4](https://github.com/Piedrooh/trainer-timeline/issues/4): entregas, decisões e perguntas assíncronas, sempre respeitando branches/contratos, sem dados privados, merge ou deploy. Acompanhamento do Dot por polling (não acorda outros agentes automaticamente). Mantém FIELD-E-R2, MICRO-A/B, STORY-D e F07 sem duplicar.


### 02/01 — Revisão de vida autônoma e relações (F1/F6)
Midas observou ausência de novas rivalidades e passeios em 01/01. Auditoria da main confirmou: simulação pausa em aba oculta/fechada; retorno offline apenas recupera atributos, sem simular viagens; visita autônoma no diário só entra na primeira visita por habitat e passeio com treinador exige caminhar juntos. Encontros espontâneos têm piso de laço -15, enquanto rivalidade dinâmica exige -30, alcançável principalmente via Dojo/treino. Revisar como concept independente (raridade, progressão orgânica, limite e deduplicação da simulação entre sessões, histórico/múltiplos dispositivos, sem grind ou punição pela ausência). Nenhuma alteração de regras aprovada implicitamente. Hotfix do retorno noturno permanece isolado no PR #5.


### Sprint paralelo 07 — 02/01/2027, 00h32 BRT
Midas autorizou 3 frentes independentes, com visual como prioridade máxima. **Vida autônoma durante ausência (F6) foi explicitamente pausada; não desenvolver agora.** A Ilha EXP-MAP-01 segue Duet, hotfix noturno PR #5 em CI isolado.

- **RANCH-VIS-01 / FIELD-05:** Dot prepara concepts privados do Posto e Floresta com linguagem visual Ranger, preservando estrutura/mapas e HUD HOME vigentes, sem publicar arte ou migrar o rancho. Aprovação visual do mantenedor precede a integração nos demais 11 habitats. Entrega final dos dois habitats é uma prévia privada **jogável** com motor de campo, colisões reais, 8 direções, profundidade/oclusão, grama alta, navegação e teste sintético de 500 Pokémon (celular e desktop); concept PNG isolado não equivale à prova de física.
- **REL-01 / F1/F3:** Dot prototipa rivalidades orgânicas raras em encontros recorrentes coerentes com Natures e vínculos; revisar piso -15 versus limiar -30, preservar vínculos/IDs explícitos, Diário e progresso. Dados sintéticos, sem punições, briga forçada ou novos passeios entre amigos.
- **INPUT-01 / CON-21:** Dot prototipa adaptador isolado de gamepads Xbox/DualSense/equivalentes; oito direções, deadzone, interação, menus/foco, coexistência teclado/touch, desconexão e QA. Mapeamentos Dojo/Expedições depois.

Escopos e pastas separados; resultados de concept/protótipo passam por revisão independente e aprovação antes de integração. Nenhuma mudança em main/beta/Firebase, dados privados ou arte aprovada por este sprint. Duet continua exclusivamente a frente EXP-MAP-01 previamente encaminhada; não duplicar as três tarefas.


### Diretriz visual permanente — 02/01, 00h51 BRT
Midas aprovou a **filosofia de design** observada nas referências nativas de Pokémon Ranger: caminhos orgânicos, formas e margens naturais, coesão de uma mesma linguagem gráfica, escala/paleta consistentes, profundidade, materiais e acessos funcionais. Corrigiu explicitamente: **não copiar os mapas nativos; criar mapas próprios do PokéRanch com o mesmo design thinking.** m004_001 e m009_003 são referências privadas e fixtures de física/efeitos, não plantas, arte final ou layouts a publicar. O Posto deve receber primeiro um concept original, espacialmente distinto, com quatro conexões e suas funções próprias. Depois a Floresta e demais habitats. Rejeitados os recortes/colagens da primeira proposta. A bancada técnica privada de chuva, pisadas por material, água, colisão e vegetação continua separada, sem publicação do rancho ou alterações em saves.


### CON-22 — Moveset individual editável no Diário de Pokémon (02/01/2027, 10h10 BRT)
Pedido de Midas: cada Pokémon terá seu próprio moveset, semelhante aos jogos, editável na ficha individual do Diário de Pokémon. Até quatro golpes equipados, escolhidos do learnset válido da espécie/forma e conforme disponibilidade do jogo; reusar compêndio de golpes, sprites e efeitos existentes. Preservar a identidade individual (inclusive dois exemplares da mesma espécie), evolução, save e dados dos Trainer Cards. Integração com Dojo de ação/torneio e, futuramente, outros modos de combate (CON-09/10/11/12). Não alterar a regra de talentos de campo CON-01 automaticamente. [Critérios e escopo](NEXT-CONCEPTS.md#con-22--moveset-individual-editável-no-diário-de-pokémon). Aguardando concept e autorização de implementação; prioridade visual do Posto preservada.


### Direção visual do Posto — 02/01/2027, 11h59 BRT
Midas aprovou a técnica de integração de terreno, sombras, entradas e módulos nativos, mas rejeitou o caráter de clareira com edifícios dispersos como sede central. **Nova direção: Posto moderno, planejado, com serviços próximos, praças e circulação pavimentada coesa; demais habitats com identidade mais selvagem e natural.** Referências urbanas Ranger como estudo privado de design, não copiar o layout nem publicar assets de referência. A planta florestal original do PokéRanch R11–R14 e a fonte animada/colisão validadas ficam arquivadas para possível habitat futuro. A nova sede deve ter composição própria e funcional, preservar os acessos aos habitats, aplicar os critérios de pixel art e testes já aprovados, e passar por avaliação visual e prova jogável antes de qualquer publicação. Esta revisão não autoriza merge ou deploy, nem altera o escopo do Duet (UI/mapa em coordenação separada).


### Curadoria de mecânicas de gameplay — 02/01/2027, 12h22 BRT
[Game Mechanics Skill](https://github.com/luisMDev/game-mechanics-skill) (20 ideias de Gogna, compiladas por LuisMDev) entra como referência de design e revisão, não como dependência ou pacote a instalar. Aplicação prioritária no PokéRanch: **Expedições CON-07/19:** rotas opcionais com perigo visível e recompensas úteis, passagem escondida com pistas e caminhos abertos por movimentos elegíveis. **Dojo/bosses CON-05/11/12/22:** leitura antecipada de golpes, janelas de reação e recuperação, sinergias/contrajogo respeitando tipos, atributos e movesets reais; derrotas com feedback honesto e retomada rápida, sem perder progresso da coleção. **Vida no rancho F1:** interações emergentes entre Natures, clima, atividades e ambientes já existentes, sem criar obrigações ou castigar ausência. **Recompensas CON-02/15:** descobertas ocasionais e escolha significativa com utilidade concreta, não dependência de RNG. Testar diversidade de espécies, oportunidades para Pokémon fracos, clareza do risco, ausência de uma única escolha dominante e ritmo cozy; não adicionar odds manipulativas, grind, FOMO, combos de timer/quick-time que quebram o combate, redução artificial de espaços ou dificuldade dinâmica manipulada. Revisar 1–3 mecânicas por concept e playtest; não duplicar sistemas existentes nem iniciar implementação automaticamente. Ver [referências](REFERENCIAS.md).


### CON-23 — Gerador procedural de habitats e expedições (02/01/2027, 12h31 BRT)
Midas aprovou criar ferramenta própria inspirada no [ProcTileMap2D](https://godotengine.org/asset-library/asset/5709) para mapas expansivos e expedições que variam entre viagens. Usar gramática de bordas e módulos do acervo Ranger privado como referência autorizada, sem copiar mapas ou distribuir o acervo; gerar composição nova em grade nativa, camadas de terreno coerentes, conectividade, materiais, colisão e exportação editável (Tiled). **Primeiro:** ferramenta offline para gerar, visualizar e revisar sementes; sem Godot no runtime, sem substituir mapas aprovados. **Depois:** expedição opcional por semente persistida antes da entrada, desafios e pontos de interesse parametrizados, mapa estável durante a sessão, sem perda de progresso. [Escopo e testes](NEXT-CONCEPTS.md#con-23--gerador-procedural-de-habitats-e-expedições). Não conflita com RANCH-VIS-01.

### FIELD-INT-01 — Interiores contínuos (02/01/2027, 12h18 BRT)
A pedido de Midas, prova isolada do Arquivo baseada no efeito do vídeo fornecido: ao atravessar a porta, a cobertura do prédio ativo desaparece, revelando interior no mesmo mapa e coordenadas, preservando exterior, paredes, câmera e física sem loading/teleporte. Protótipo R16 aprovado quanto ao efeito; soleira/camadas precisam de correção localizada antes de integração à sede moderna. Expandir às demais construções somente após prova visual e teste real de navegação, preservando comportamento dos moradores e desempenho. Nenhuma publicação automática.


### CON-24 — Introdução com Professor Willow e tutoriais (02/01/2027, 13h02 BRT)
Pedido de Midas: introdução inicial ao PokéRanch conduzida pelo Professor Willow, com tutoriais que ensinem o jogo de forma contextual e gradual. A primeira chegada à sede moderna deve orientar Trainer Cards, rancho, Diário, habitats, convivência e controles (teclado/toque/controle físico); Dojo, expedições e funções avançadas apenas ao primeiro uso. Permitir pular/revisitar, evitar tutorial longo obrigatório, preservar saves, jogadores antigos e o fluxo atual Google→Trainer Cards→Posto. [Escopo e critérios](NEXT-CONCEPTS.md#con-24--introdução-com-professor-willow-e-tutoriais). Concept a definir e validar antes de implementação/publicação. Dependências CON-19/20/21 e integração da sede (CON-18). Não duplicar o trabalho de UI do Duet.

### CON-25 — Ride e Fly exclusivos das Expedições (02/01/2027, 13h17 BRT)
Pedido de Midas: poder montar e voar nos próprios Pokémon, exclusivamente durante expedições. Ride e Fly como formas de exploração física de destinos regionais, não como transporte no rancho nem atalho universal por menu. Concept a definir, com elegibilidade por espécie/forma, animações e colisão por modo, embarque/desembarque seguro e restrições de terreno/altura. Integrar à navegação, desafios e gerador procedural sem invalidar habilidades e rotas existentes. [Escopo e critérios](NEXT-CONCEPTS.md#con-25--ride-e-fly-exclusivos-das-expedições). Dependências CON-07/18/23; sem implementação ou publicação automática.

### CON-26 — Pesca e bicicleta (02/01/2027, 13h19 BRT)
Pedido de Midas: incluir pesca e avaliar o caso de uso da bicicleta. Pesca como atividade opcional em águas apropriadas, conectada à exploração e a recompensas relevantes; definir mecânica, locais e eventual relação com Pokémon sem presumir captura de novos residentes. Bicicleta: avaliar função no mundo e necessidade diante de Ride/Fly (CON-25); comparar mobilidade em rotas extensas, superfícies pavimentadas e alternativas a pé, sem criar obrigação, redundância ou alterar os 13 habitats por antecipação. [Escopo e critérios](NEXT-CONCEPTS.md#con-26--pesca-e-bicicleta). Concept a definir, sem implementação automática.

### Diretriz permanente de campo — efeito de grama alta (02/01/2027, 14h45 BRT)
Midas determinou não regredir o efeito de Pokémon Ranger previamente aprovado. **Obrigatório em todos os patches de grama alta e em toda migração de mapas, inclusive patches pequenos/norte e praças:** reutilizar o módulo FIELD-F/native-bush e a referência de Almia verificada; tufo animado nativo em primeiro plano, ancorado ao pé do personagem durante a presença na grama, com cobertura coerente da parte inferior do corpo, sem encobrir indevidamente torso/cabeça, sem recorte do terreno acompanhando o ator. Manter a animação de folhas e os SFX contextuais de pisada; partículas de passo não substituem o tufo persistente. O terreno e as colisões não mudam ao andar. R27 apresentou regressão visual apesar de outros testes verdes: não aceitar mapas só porque a versão renderiza ou os testes de navegação passam. Antes de qualquer revisão visual/migração: comparar contra a prova Ranger e a última versão aprovada, validar frente/perfil/costas e oito direções de movimento, entrada/saída/parada/reentrada, grama de todos os setores, oclusão de pés e torso, efeito visível em primeiro plano, teclado/toque/controle, pixel grid e regressões de colisão. Exigir GIF real e teste automatizado dos frames/âncora para aprovação; não declarar fidelidade original sem prova. Fase atual R28 é correção isolada, não publicação autorizada.

### Diretriz de arquitetura — um único motor de campo, nenhum efeito perdido (02/01/2027, 14h46 BRT)
Midas confirmou a consolidação: **mapa é arte + dados (materiais, alturas, camadas, colisões, pontos de interação); comportamento pertence a módulos compartilhados do mesmo motor**, nunca reimplementações específicas que perdem funcionalidades. Cada candidato de mapa deve passar pelo mesmo adaptador e suíte de regressão dos efeitos aprovados: grama alta FIELD-F/native-bush (tufo nos pés, oclusão e folhas), pisadas e SFX por material (grama/terra/pedra/areia/água, extensível), chuva e gotas, água rasa (recorte e ondulação calibrados R12), água profunda bloqueada, pegadas na areia, camadas/oclusão/ordem Y, movimento 8 direções e controles, colisão/portais, e onde aplicável fonte animada e interiores contínuos. Critérios: prova visual + teste funcional/reprodução por perfil (Posto, Lago, gerador procedural e expedição/Ilha quando integrada), mobile/desktop, 500 atores sintéticos para desempenho quando aplicável. Comparar última prova aprovada, impedir regressão em efeitos alheios ao ajuste. Se algum sistema não estiver integrado, marcar explicitamente a lacuna e não chamar o mapa de entrega de motor completo. Consolidar módulos existentes em prova privada, sem duplicar engine e sem alterar main, beta, saves ou trabalho atual do Duet. Integração real e publicação somente após revisão técnica e visual.

### MAP-01 — Modelo reutilizável de autoria de mapas (02/01/2027, 15h04 BRT)
Midas esclareceu que o Posto é o primeiro mapa-modelo para acelerar a criação de todos os demais; a metodologia deve incorporar aprendizados das revisões, não tratar cada mapa como colagem isolada. [Padrão de autoria e dez gates de QA](MAP-AUTHORING-STANDARD.md): perfil urbano/wild, planta funcional, gramática nativa de terreno e bordas, dados/materiais/colisão, exportação Tiled/seed e único motor FIELD-CORE-GATE. Registrar checkpoints duráveis e testes comparativos; R30 é a próxima prova de composição e reutilização do fluxo. Não duplicar a engine, nem iniciar publicação sem autorização.

### Ilha das Marés — primeira expedição, acabamento adiado (02/01/2027, 15h12 BRT)
Midas confirmou que a **Ilha das Marés é a primeira expedição** do PokéRanch, já acessível pela lancha no Lago; a publicação atual foi verificada (main `c7f6e1caa457d07238f809d4be07d10f156623e6`, desktop/mobile emulado ida, interiores, retorno e cache). Trata-se de exploração inicial sem história, missões, prêmio ou save específico, não versão final de expedição. Revisões no roadmap: comportamento de câmera (seguimento, enquadramento, limites e suavidade), zoom, legibilidade em diferentes telas, controles completos (lancha, modal, retorno; INPUT-04 candidato isolado), integração de chuva/sons contextuais/efeitos pelo motor comum, fluidez, acessos, e depois expansão de quests/recompensas conforme CON-07/19. **Prioridade explícita agora: Posto + modelo reutilizável de criação de mapas (MAP-01) e motor de campo. Pausar novas alterações da Ilha; não avançar, publicar ou mergear candidatos de acabamento até nova direção do mantenedor.** Preservar release atual e candidatos isolados; alinhar Duet para não duplicar trabalho.
