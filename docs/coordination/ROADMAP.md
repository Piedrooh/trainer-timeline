# Roadmap técnico — PokéRanch

Plano incremental, sujeito à validação do mantenedor. Algumas funcionalidades já existem na main; verificar o estado atual antes de desenvolver e priorizar lacunas comprovadas, não refazer sistemas existentes.

| Fase | Foco | Resultado |
| --- | --- | --- |
| 0 | Baseline, save, performance e testes | Inventário dos sistemas, testes reproduzíveis, escopo de regressão |
| 1 | IA, navegação, Natures, aptidões | Atividades genéricas, rotas robustas, comportamento natural e leve |
| 2 | Expedições e coleções | Aba Expedições, mapas independentes com acesso por habilidade, descobertas únicas |
| 3 | Compêndio e interações | Descobertas, troféus e medalhas reais; histórico por Pokémon, sem tarefas compulsórias |
| 4 | Dojo | Turnos ativos comandados, balanceamento conforme os jogos e medalha individual do campeão |
| 5 | Arte e UX | Pipeline de assets 2D, áudio, efeitos e acessibilidade, sem redesign desnecessário |
| 6 (opcional) | Progresso limitado entre sessões | Avaliar cálculo de tempo ausente, sem grind ou economia clicker |

## Atualização de design — 31/12/2026

- **Expedições:** aba própria de consulta de locais, pistas, habilidades exigidas e descobertas. As áreas são mapas de exploração separados dos 13 habitats normais; não podem ser alcançadas por teleporte na aba. Entrar somente pelo ponto físico de acesso, com o companheiro seguindo o jogador e apto à habilidade específica, validada pelos dados. Primeiro piloto: Dive no Lago → Gruta da Nascente (água doce, formações rochosas, correntes, caminhos alternativos e descoberta única); retorno seguro à superfície a qualquer momento. Sem cronômetro de oxigênio, manutenção, naufrágios, tarefas obrigatórias ou habitats de origem adicionais. Não incluir os conceitos rejeitados de Pântano/Montanha.
- **Compêndio:** recompensa por exploração significativa e torneios comandados, não por clicar em habitats ou cumprir checklists. Persistir cada descoberta sem duplicação.
- **Dojo:** modo comandado de turnos ativos aprovado em conceito. Jogador escolhe até quatro golpes reais, defesa/esquiva/reposicionamento; resolução animada na arena 2D. Preservar IA/torneios autônomos. Balancear espécie/forma, atributos, Nature, nível de torneio, STAB, tipos e imunidades, categorias, potência, precisão, prioridade, golpes aprendidos e estados; recarga e alcance são adaptações do PokéRanch identificadas como tais. Campeão comandado ganha medalha vinculada à identidade estável do Pokémon, preservada após evolução. Refinar/testar o duelo antes de integrar à chave.
- **Escopo:** concept e validação em branches isoladas antes de autorização para publicação. Interface atual, Trainer Cards e Android preservados.

## Referências curadas

- [Game AI / Behavior Trees / save / performance / QA / game loop](https://github.com/gamedev-skills/awesome-gamedev-agent-skills): consultar a skill correspondente à tarefa.
- [AI Navigation, Collection Game Loop, Quest System](https://github.com/thedivergentai/Game-Dev-Agentic-Skills): adaptar conceitos ao JavaScript; não importar uma engine.
- [Design Action Combat, Game VFX e Test Playable Web Games](https://github.com/MengTo/Skills/tree/main/agent-skills/game-development): sincronização de movimento, eventos, feedback e testes.
- [Open Game Skills](https://github.com/jammyfu/open-game-skills): esquiva, seleção de alvos e desafios opcionais, apenas se fizerem sentido ao Dojo.
- [Hypercho](https://hypercho.com/), [Red Blob Games](https://www.redblobgames.com/) e [Game Programming Patterns](https://github.com/munificent/game-programming-patterns): conceitos de roteamento, desvio local, programação orientada a eventos, cache e alocação.
- [Blender Skills](https://github.com/arjun988/blender-skills), [Tiled](https://www.mapeditor.org/) e [Lospec](https://lospec.com/): opcionais na produção de recursos 2D. O runtime continua leve.
- [Easings](https://easings.net/) e [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/): polimento e controles.
- Idle Clicker: apenas referência opcional de tempo ausente; não adicionar economia incremental.

Não instalar tudo. Cada tarefa escolhe somente referências necessárias, verificadas e adequadas ao runtime.
