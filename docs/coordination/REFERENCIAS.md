# Biblioteca de referências — PokéRanch

**10:19 BRT — próximo concept:** [Planta navegável e fontes de mapas](CON-07-ILHA-BLOCKOUT.md) apresentada; blockout de 144 × 72, seis setores e dois interiores com alcance validado. Midas sugeriu aproveitar mapas existentes de Pokémon ou de fãs. Avaliar Renbow/Oblivia (referência visual), projetos Essentials e base Tuxemon (licença aberta); decidir fonte editável e autorizada antes de continuar arte ou implementar. O blockout original fica como estudo, nenhum deploy aprovado.
**Catálogo permanente, atualizado em 01/01/2027.** Fonte única para Codex, Dot e Duet consultarem quando precisarem de ferramenta, técnica, skill, asset ou pesquisa. Consolida o roadmap original, os 20 sites enviados por Midas, o compêndio GameDev de 30/12/2026, links adicionais e referências da expansão. O [roadmap](ROADMAP.md) define o que construir; a biblioteca registra o que pode ajudar. **Não é autorização de instalação, uso de assets, mudança de engine, implementação ou publicação.** Verificar segurança, licença, créditos, versão e compatibilidade antes de incorporar qualquer material. Somente ler as referências pertinentes. Manter JS, arte pixel 2D, identidade existente e foco cozy.

## 1. Onde aplicar primeiro: Expedições regionais
Midas gostou do [concept Ilha das Marés](CON-07-ILHA-DAS-MARES.md). Próximo passo recomendado: **planta navegável e blockout (layout sem arte final) do destino**, não uma nova engine nem mudanças nos 13 habitats.

| Prioridade | Referência | Aplicação concreta na ilha |
|---|---|---|
| 1 | [Tiled — layouts regionais](https://doc.mapeditor.org/en/stable/manual/worlds/) + [camadas](https://docs.mapeditor.org/en/latest/manual/layers/) | Criar 6 setores e interiores, com tilesets comuns, objetos/portas/spawns/colisões, visualização conjunta por arquivo .world e exportação JSON. Separar editor do runtime JS; carregar apenas os setores necessários. |
| 2 | [Red Blob Games — A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html) | Usar a navegação existente: grafo de conexões entre setores e rota local no grid; testar curvas, pontes, portas e caminhos alternativos, evitar calcular a ilha inteira a cada passo. |
| 3 | [Game Programming Patterns](https://github.com/munificent/game-programming-patterns) | Separar estado de missão, dados do mapa e spawn; eventos de coleta/entrada/fim de missão, índices espaciais, estado/save isolado. Não reescrever a engine. |
| 4 | [Lospec — paletas](https://lospec.com/palette-list) + Aseprite | Paleta coerente com PMD e sprites aprovados; tiles nativos, sem mixels, casas/árvores/interiores à mesma escala; referência, não recolorir sprites aprovados. |
| 5 | [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) + Game UI Database + Easings | UI de missões discreta, legível e touch; transições suaves, feedback de objetivos, não interromper exploração. A UI HOME aprovada continua. |
| Depois | Freesound/SFXR/SFX Kit e shaders | Ambiente regional original ou licitamente reutilizável, ondas, vento e chuva; efeitos leves, opção reduzida. Não substituir sons aprovados nem importar shaders sem licença e teste. |

## Fluxo recomendado (não executado)
Tiled .world e setores → camadas/objetos de gameplay → conferência de conexões e colisões → exportação de dados para adaptador compatível com JS atual → teste andar/entrar/sair/retornar com companheiro → estado de NPCs e missão desacoplado → arte final Aseprite/tiles → teste mobile, desktop e save. Não criar mochila, tarefas de rotina compulsórias, grind, nem reabrir protótipos rejeitados.

## 2. Os 20 sites indie (lista integral)

Os sites abaixo complementam as skills. Não são dependências do runtime, e não devemos instalar ou importar tudo. Permanece o histórico de classificação, mas para o concept das expedições regionais o Tiled vem primeiro, seguido de Red Blob Games e Game Programming Patterns.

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

## 3. Repositórios de skills, agentes e MCP
| Repositório | Uso / situação |
|---|---|
| [Awesome Gamedev Agent Skills / GameDev Agent](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | **Alta:** game design, AI, RPG, diálogos, save, game loop, testes, performance, UI. GameDev Agent é provável referência ao mesmo catálogo. |
| [Game Dev Agentic Skills](https://github.com/thedivergentai/Game-Dev-Agentic-Skills) | **Alta para ideias:** Godot Quest System, AI Navigation, Collection Game Loop, Open World, Action RPG, Resource Data Patterns, RPG Stats e Save Load. Adaptar ao JS; não migrar para Godot. |
| [MengTo Skills](https://github.com/MengTo/Skills) | **Alta:** Design Action Combat, Game VFX, Test Playable Web Games; Build Rigged Game Assets e Optimize ThreeJS Games como referências quando aplicável. |
| [Open Game Skills](https://github.com/jammyfu/open-game-skills) | **Opcional:** boss design, dodge i-frame e lock-on; depende do concept de combate. |
| [OpenAI Plugins / Game Studio](https://github.com/openai/plugins) | **Referência:** three-webgl-game e web-3d-asset-pipeline; não propor 3D runtime. [Referência de pipeline 3D](https://github.com/openai/plugins/blob/main/plugins/game-studio/references/web-3d-asset-pipeline.md). |
| [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | **Opcional:** fluxo de estúdio, papéis, revisão e integração, não substituir o processo de branches. |
| [Godot MCP](https://github.com/Coding-Solo/godot-mcp) | Futuro projeto Godot, não necessário para o PokéRanch web. |
| [Unity MCP](https://github.com/CoplayDev/unity-mcp) | Apenas projetos Unity. |
| [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | Produção de assets quando houver necessidade; não engine de gameplay. |
| [Blender Skills](https://github.com/arjun988/blender-skills) | Modelagem/rigging e render de assets; uso eventual. |
| [Agent Game Forge](https://github.com/0x0funky/agent-game-forge) | Referência complementar de pipeline 2D; verificar integração. |
| [Game Programming Patterns — repositório do autor](https://github.com/munificent/game-programming-patterns) | Livro e arquitetura de jogos; referência transversal. |

## 4. Links diretos para as skills já curadas
### Fundação, testes e qualidade
- [Game Loop](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/workflows/game-loop/SKILL.md)
- [Router](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/router/SKILL.md)
- [Game Docs](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/workflows/game-docs/SKILL.md)
- [Save Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/save-systems/SKILL.md)
- [Performance Optimization](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/performance-optimization/SKILL.md)
- [Test Playable Web Games](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/test-playable-web-games/SKILL.md)
- [Web Game Playtest](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/web-engines/web-game-playtest/SKILL.md)

### IA e navegação
- [AI Behavior Trees & Utility AI](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/ai-behavior-trees-utility-ai/SKILL.md)
- [Game AI](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ai/SKILL.md)
- [AI Navigation](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-ai-navigation/SKILL.md)

### Expedições, quests, diálogos e RPG
- [Collection Game Loop](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-game-loop-collection/SKILL.md)
- [RPG](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/genres/rpg/SKILL.md)
- [Procedural Generation](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/procedural-gen/SKILL.md)
- [Dialogue Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/dialogue-systems/SKILL.md)
- [Quest System](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-quest-system/SKILL.md)
- [Game UI/UX](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ui-ux/SKILL.md)

### Combate e game feel
- [Design Action Combat](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/design-action-combat/SKILL.md)
- [Game VFX](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/create-game-vfx/SKILL.md)
- [Game Feel](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-feel/SKILL.md)
- [Dodge I-frame](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/dodge-iframe/SKILL.md)
- [Boss Design](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/boss-design/SKILL.md)
- [Lock-on Target](https://github.com/jammyfu/open-game-skills/blob/main/skills/disciplines/lock-on-target/SKILL.md)

### Arte, mapas, interface e áudio
- [Create Game Assets](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/create-game-assets/SKILL.md)
- [Game Visuals](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-visuals/SKILL.md)
- [Level Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/level-design/SKILL.md)
- [Audio Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/audio-design/SKILL.md)
- [Input Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/input-systems/SKILL.md)
- [Camera Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/camera-systems/SKILL.md)
- [Build Rigged Game Assets](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/build-rigged-game-assets/SKILL.md)
- [Blender Skills](https://github.com/arjun988/blender-skills)
- [Blender Skills Guide](https://github.com/arjun988/blender-skills/blob/main/SKILLS_GUIDE.md)

### Simulação opcional
- [Idle Clicker](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills%2Fgodot-genre-idle-clicker%2FSKILL.md)

### Complementos do compêndio de 30/12
- [Godot Genre Open World](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-genre-open-world/SKILL.md).
- No [Game Dev Agentic Skills](https://github.com/thedivergentai/Game-Dev-Agentic-Skills): Godot Genre Action RPG, Godot Genre Survival, Godot RPG Stats, Game Loop Harvest, Inventory System, Resource Data Patterns, Genre Sandbox, Procedural Generation, 3D Lighting, Game Loop Waves, Save Load Systems e Monte Carlo Balancer. Verificar caminho individual/versão antes de usar; **survival, crafting, limitação de inventário, clicker e 3D só como referência futura**, não requisitos do PokéRanch.
- No [Awesome Gamedev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills): Survival Crafting e Unity ScriptableObjects como referências de outros projetos; não importar sistemas rejeitados.
- No [MengTo Skills](https://github.com/MengTo/Skills): optimize-threejs-games para boas práticas de performance aplicáveis; sem conversão para Three.js.

## 5. Assets, sprites, produção visual e áudio
| Referência | Uso / ressalva |
|---|---|
| [Wet Pixels](https://github.com/DeadInternetStudios/wet-pixels) | **Alta para piloto de QA de sprites**: importação Aseprite/PNG/ZIP, análise de escala/poses/alinhamento, exportação nativa PNG + `actor.json` sem Godot; iluminação/clima em tempo real exigem Godot e permanecem opcionais. Alpha, licença MIT para código; verificar créditos de arte. Não instalar sem revisão. |
| [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge) | Sprite sheets, animações, pipeline de revisão; preservar pixels e identidade aprovada. |
| [Humanoit](https://github.com/azakhary/humanoit) | Personagens/roupas 3D; futuro, conferir link e licença. |
| [BOB](https://github.com/Bndrwe/bob) | Props/cenas/iluminação 3D; possível render pixel art. |
| [Matsynth](https://github.com/xirtus/Matsynth) | Texturas/materiais; endereço original não confirmado, não instalar sem verificar. |
| [Gokayfem](https://github.com/gokayfem) | Autor indicado para animação mantendo identidade; repo específico Concept pendente. |
| [Dotta Experiments](https://github.com/aimrdy/dotta-experiments) | Objetos pixel art; link reconstruído no compêndio, confirmar fonte e licença. |
| [PK Code](https://github.com/pk-code-pk) | Autor indicado para ambiente urbano 3D (Fly); repo específico pendente. |
| [Shader Skills](https://github.com/gokayfem/shader-skills) | Estudo de efeitos leves; verificar licença e implementação. |
| [SFX Kit](https://github.com/wyzowl/sfx-kit) | Efeitos sonoros originais/permitidos, UI e ambiente. |
| [Pixel Atlas Search](https://huggingface.co/spaces/tomaarsen/pixel-art-atlas-search) | Busca semântica de pixel art; não é licença automática de imagem. |
| [Pixel Atlas Demo](https://huggingface.co/spaces/polang233/pixel-atlas-demo) | Interface alternativa. |
| [Pixel Art Atlas Dataset](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m) | Dataset de referência; checar origem e licença individual. |
| [TinyCLIP Pixel Art](https://huggingface.co/tomaarsen/TinyCLIP-39M-PixelArt) | Busca semântica de pixel art. |
| [Pixel Atlas Search Index](https://huggingface.co/buckets/tomaarsen/pixel-art-atlas-search) | Índice complementar. |

**Aseprite:** ferramenta já adotada pelo projeto para preparar e revisar sprites, animações e tilesets. Usar arquivos-fonte editáveis; não confundir conceito visual com asset pronto. **Tiled:** ferramenta de autoria de mapas, não dependência runtime. 

## 6. Hypercho — consulta técnica
- [Hypercho](https://hypercho.com/)
- [Utility AI](https://hypercho.com/dictionary/games/utility-ai)
- [Local Avoidance](https://hypercho.com/dictionary/games/local-avoidance)
- [Flow Field](https://hypercho.com/dictionary/games/flow-field)
- [Object Pooling](https://hypercho.com/dictionary/games/object-pooling)
- [Skill do dicionário](https://hypercho.com/agents/game-dictionary/SKILL.md): consultar, não instalar scripts automaticamente.

## 7. Pesquisas de game design e referências de jogos
- [Rede de Aventuras](CON-04-07-11-12-REDE-DE-AVENTURAS.md) reúne 47 fontes de PokéTibia/PXG, Tibia, MMORPG, quests, dungeons e raids. Pesquisa preservada; conceitos antigos não autorizados.
- [Stardew Valley — pesquisa de progressão](CON-03-04-07-15-PROGRESSAO-VIVA.md#1-pesquisa-por-que-stardew-valley-funciona): estudar interdependência de atividades e recompensas, não retomar o piloto rejeitado.
- [Fallout 76 — The Pitt](https://fallout.bethesda.net/en-US/news/fallout-76-expeditions-the-pitt-update-live), [Atlantic City](https://fallout.bethesda.net/en-US/news/fallout-76-atlantic-city-boardwalk-paradise-release), [guia multiplayer](https://fallout.bethesda.net/en-EU/news/new-players-guide-to-multiplayer-in-fallout-76): referência atual para viagens a regiões independentes, missões e coleta. Não copiar temas, grind ou sistemas de entrada. 
- [Concept de destinos](CON-07-EXPEDICOES-DESTINOS.md) e [Ilha das Marés](CON-07-ILHA-DAS-MARES.md): referência interna da direção atual.

## 8. Fontes e manutenção
Catálogo consolidado da lista de 20 sites de Midas, compêndio de 30/12/2026, links diretos do roadmap e pesquisa de 01/01. [Post original do X](https://x.com/Maxdkhye/status/2137924769584755046) registrado como fonte pendente de confirmação no compêndio. Links aproximados ou para autores estão marcados; não tratá-los como repositório específico verificado. Os links não foram todos revalidados nesta atualização. 
Ao adicionar uma referência, registrar nome, URL exata, categoria, finalidade, prioridade, compatibilidade, licença/limites e status de verificação. Manter materiais externos como referências até uma tarefa aprovada pedir seu uso; não instalar dependências automaticamente. O roadmap permanece uma lista de entregas, não um catálogo de downloads.


## 9. Wet Pixels — avaliação 01/01/2027
[Repositório](https://github.com/DeadInternetStudios/wet-pixels) · [CLI e documentação de exportação](https://github.com/DeadInternetStudios/wet-pixels/blob/main/docs/program.md) · [limitações alpha](https://github.com/DeadInternetStudios/wet-pixels/blob/main/docs/alpha.md) · [créditos de arte de terceiros](https://github.com/DeadInternetStudios/wet-pixels/blob/main/NOTICE.md).

- O toolkit Python/Pillow exporta e inspeciona spritesheets em resolução nativa sem Godot; lê durações/medidas de Aseprite e pivôs/metadados de atlas. É candidato muito relevante para conferir mixels, pés deslizando, inconsistências quadro a quadro, pivôs e timing antes de exportar ao PokéRanch, sem substituir Aseprite ou modificar sprites aprovados. Testar com cópias e comparar frames, paleta, contorno, colisão e posições.
- O renderer de iluminação/sombras/clima é alpha e ligado ao Godot; export HTML usa engine/templates web, **não é plugin direto do canvas JS atual**. Referência para luz ambiente, reflexos da água, chuva sob telhados, neblina em áreas próprias e ciclos de dia/noite. Se aprovado, fazer protótipo de efeito leve em cena separada, medir FPS e ter opção reduzida; não migrar para Godot pelo toolkit.
- Piloto recomendado, ainda não executado: cópia de animação Piedro + sprite Pokémon com timing original → auditoria de frames/pivô → export PNG/JSON → comparação com a sprite aprovada no canvas JS. Não rodar scripts externos, instalar ou alterar arquivos até tarefa explícita e revisão de segurança. A documentação declara MIT para código e créditos separados para arte; checar cada ativo.


## 10. Mapas prontos e ferramentas de origem
Ver [avaliação de mapas existentes](CON-07-ILHA-BLOCKOUT.md). [Renbow Island](https://bulbapedia.bulbagarden.net/wiki/Renbow_Island), [mapas de Oblivia](https://archives.bulbagarden.net/wiki/Category:Oblivia_maps) (referência visual, não licença de redistribuição); [The Pokémon World Project](https://eeveeexpo.com/resources/1877/), [Remastered Kanto/Johto](https://eeveeexpo.com/resources/828/), [Essentials FRLG](https://eeveeexpo.com/resources/1797/), [Spriteworld/overworld-poc](https://github.com/Spriteworld/overworld-poc), [blixxurd/kanto](https://github.com/blixxurd/kanto), [Tuxemon](https://github.com/Tuxemon/Tuxemon), [Regiondex](https://www.regiondex.com/docs). Mapas e metadados somente quando licenciados/autorizados; não importar áudio de packs, nem mudar a engine.


### Acervo Ranger — 01/01/2027
[Inventário e ferramentas de estudo Ranger](ranger-tools/README.md): 20 arquivos em Drive restrito, 1.088 mapas/variantes, recursos de sprites e terreno dos três jogos, 3.034 recursos de áudio originais e 4.725 WAVs de amostras/streams. O GitHub contém somente documentação, metadados e ferramentas originais; sem assets protegidos. Próxima investigação técnica: estudar grades de colisão, rotas, pontos de spawn e eventos/NPCs; implementar navegação própria. Não importar automaticamente nem alterar o beta/main. Dot e Duet usarão o mesmo catálogo para selecionar referências e priorizar as expedições regionais.


### Game Mechanics Skill — 02/01/2027
[Game Mechanics Skill](https://github.com/luisMDev/game-mechanics-skill), compilação de LuisMDev das ideias de design de Gogna; referência de leitura para revisar loops, combate, exploração e recompensas. Prioridade: escolha de rota com recompensa proporcional ao risco, pistas para segredos e novas possibilidades via talentos, sinergias de Pokémon com learnsets reais, avisos de ataque e recuperações claras, retomada rápida sem punição à coleção, atividades emergentes. Aplicar seletivamente às fases F1/F2/F3/F4 e CON-07/11/12/15/19/22; manter o rancho cozy e a separação do Dojo. O repositório declara direitos do autor original sobre conteúdo transcrito; referenciar a fonte sem copiar textos/imagens ou instalar/executar a skill automaticamente. [Curadoria de gameplay](ROADMAP.md#curadoria-de-mecânicas-de-gameplay--02012027-12h22-brt).


### ProcTileMap2D — 02/01/2027
[Procedural TileMapLayer Generator](https://godotengine.org/asset-library/asset/5709), addon de frosthecker (MIT) para Godot. Estudo de geração por ruído, terreno em camadas e conexão de bordas; adaptar a ideia a ferramenta offline original do PokéRanch com exportação Tiled, não introduzir dependência Godot no runtime. CON-23/PROC-01; sem instalar ou executar código de terceiros automaticamente, sem redistribuir assets privados de Ranger.

## Toolkit indie — ferramentas complementares (02/01/2027, 16h42 BRT)
Sete referências do mantenedor, links canônicos verificados em 02/01. PokéRanch segue web 2D (JS/Canvas, motor de campo próprio, Firebase, autoria Tiled/Aseprite e gerador procedural); **nenhuma dessas ferramentas é dependência do runtime atual**. Godot MCP já constava no inventário; manter referência única de uso, não instalar automaticamente nem mudar arquitetura.

| Referência | Uso potencial no projeto | Prioridade |
|---|---|---|
| [Godot MCP](https://github.com/Coding-Solo/godot-mcp) | Controlar editor Godot e testes de projetos Godot, se houver um dia uma frente específica no editor; não integra diretamente o canvas web atual. | Referência já existente, opcional |
| [Blockbench](https://github.com/JannisX11/blockbench) | Modelos low-poly/props 3D e animações; ferramenta opcional de produção offline/render para sprite quando útil, sem 3D runtime e sem redesenhar pixel art aprovada. | Baixa |
| [Recast Navigation](https://github.com/recastnavigation/recastnavigation) | Estudar malhas de navegação e separação de obstáculos/custo de movimento; toolkit 3D, não substituir pathfinding 2D e FIELD-D/G do PokéRanch. | Estudo, sem integração |
| [ink](https://github.com/inkle/ink) | Linguagem de narrativa ramificada para diálogo, quests e Main Story; avaliar com [inkjs](https://github.com/y-lohse/inkjs), port JS, em protótipo CON-19/CON-07A separado. Preservar contrato save, flags e quests já existente. | Alta na fase narrativa |
| [Nakama](https://github.com/heroiclabs/nakama) | Backend alternativo para multiplayer, matchmaking, ranking/social quando os modos online exigirem servidor dedicado (CON-10/13/14/16). Não substituir Firebase por antecipação; avaliar operação, custos, confiança e persistência. | Futuro multiplayer |
| [Colyseus](https://github.com/colyseus/colyseus) | Framework Node.js/TypeScript para salas autoritativas, sincronização e jogos em tempo real. Candidato natural para batalhas/raids online web; comparar com Nakama para evitar duplicar backends. | Futuro multiplayer, primeiro a comparar |
| [LMMS](https://github.com/LMMS/lmms) | Produção offline de músicas originais, chiptune e esboços sonoros. Não substituir trilhas e SFX já aprovados nem importar/reconstruir música protegida. | Opcional áudio |

Escolha recomendada: **ink + inkjs** quando houver entrega de diálogos/quests; **Colyseus ou Nakama**, não ambos por padrão, quando o multiplayer exigir servidor; os outros são complementares e não requisitos do mapa Posto ou da engine. Nenhuma instalação, integração, migração, custo ou publicação autorizada por esta anotação. Não desviar do acabamento e da publicação segura do Posto R35.
