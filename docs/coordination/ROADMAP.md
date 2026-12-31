# Roadmap técnico — PokéRanch

Plano incremental, sujeito à validação do mantenedor. Algumas funcionalidades já existem na main; verificar o estado atual antes de desenvolver e priorizar lacunas comprovadas, não refazer sistemas existentes.

| Fase | Foco | Resultado |
| --- | --- | --- |
| 0 | Baseline, save, performance e testes | Inventário dos sistemas, testes reproduzíveis, escopo de regressão |
| 1 | IA, navegação, Natures, aptidões | Atividades genéricas, rotas robustas, comportamento natural e leve |
| 2 | Exploração e coleções | Descobertas opcionais por habitat, IDs estáveis, sem duplicar coleta |
| 3 | Diário e interações | Eventos reais, histórico por Pokémon e Trainer Card, sem tarefas compulsórias |
| 4 | Dojo | Validar e polir treino e torneios existentes antes de novos modos |
| 5 | Arte e UX | Pipeline de assets 2D, áudio, efeitos e acessibilidade, sem redesign desnecessário |
| 6 (opcional) | Progresso limitado entre sessões | Avaliar cálculo de tempo ausente, sem grind ou economia clicker |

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
