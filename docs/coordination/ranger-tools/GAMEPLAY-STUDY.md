# Estudo técnico da trilogia Ranger — sistemas de jogo

**Status:** estudo de materiais fornecidos pelo mantenedor, não implementação aprovada. Não altera o beta, a main, as contas nem os mapas atuais. Os dados, diálogos, imagens e áudio extraídos ficam exclusivamente no Drive restrito do mantenedor. O repositório público recebe somente ferramentas próprias, contagens, documentação e decisões de design.

## Descobertas verificadas por jogo

| Sistema | Ranger (2006) | Shadows of Almia | Guardian Signs |
|---|---:|---:|---:|
| Registros de texto | 4.269 | 13.485 | 14.477 |
| Mapas/variantes renderizados (estudo visual anterior) | 265 | 441 | 382 |
| Eventos | 335 eventos, 237 polígonos | 1.667 retângulos, 1.667 referências exatas a arquivo por ID | 1.944 retângulos com geometria validada; semântica de gatilho é candidata |
| Entidades | 1.466 posições de NPC/encontro | 1.766 atores, 1.163 encontros de Pokémon, 1.501 objetos | 2.549 posições de Pokémon, das quais 2.547 nomes resolvidos, e 1.647 marcadores XY |
| Navegação | 515 candidatos a conexões de mapa, 524 spawns nomeados, 693 candidatos a waypoints | 439 mapas de colisão; conectividade de código 0 modelada independentemente | 135 grafos locais, 1.272 nós, 2.122 arestas dirigidas, 100% referências resolvidas |
| Missões | 33 tabelas; 21 rótulos título/objetivo | 33 IDs de missão e 62 IDs de quest | 24 missões multiplayer e 52 títulos de quests entre 60 posições |
| Scripts/combate | 33 scripts catalogados | 3.832 scripts, dos quais 549 de batalha; matrizes de 6 arquivos de parâmetros | tabelas de missão e captura relacionadas via IDs, bosses identificados em 24/24 missões cooperativas |

Os registros de atores, Pokémon, mapas, textos, IDs e scripts são unidades técnicas distintas; não equivalem a número de NPCs únicos, espécies únicas, missões jogáveis ou diálogos diferentes. Não há reconstrução de bytecode e não foi validada a lógica de execução de todos os eventos.

## Multiplayer: o aprendizado para as Expedições e Raids

Guardian Signs organiza 24 missões cooperativas em sete regiões temáticas. Os dados distinguem objetivo, alvo/quantidade, identificação do boss, nível sugerido e conclusão. As descrições permitem estudar uma variedade real de desafios prévios ao clímax: rotas e interruptores, perseguição, ameaças e evasão, tesouros, tempo e cooperação explícita. Isso se alinha com o pedido do mantenedor de expedições grandes e com objetivos relevantes, e não apenas um checklist de visitas.

**Proposta original para PokéRanch (conceito, não escopo aprovado):**
- Expedição escolhida voluntariamente, independente dos 13 habitats. Cada destino tem estrutura, marcos reconhecíveis, áreas opcionais e múltiplas formas de alcançar o objetivo.
- Missão principal tem objetivo funcional e restrições legíveis; subobjetivos opcionais oferecem decoração, itens de treino ou troféus cosméticos e recursos úteis às etapas de personalização e IV/EV.
- Boss é o clímax, não o conteúdo inteiro. Introduzir mecânicas na própria exploração, depois combinar essas mecânicas na luta.
- Missões cooperativas têm papéis acessíveis a diferentes espécies/habilidades, sem excluir espécies fracas. Cooperação pode abrir rotas ou dividir objetivos. Modo solo permanece opcional e preserva o ritmo cozy.
- Dificuldade por regras e padrões (telegráficos, janelas de reação, mobilidade, interação com ambiente), não apenas HP inflado. Recompensas pelo desafio e exploração voluntária; sem penalizar quem só quer curtir o rancho.
- Modo clássico e Dojo de ação continuam sistemas separados. Não importar fórmulas de captura Ranger para o combate clássico de turnos.

## Arquitetura para eventos e NPCs

Separar terreno, colisão, atributos, atores, Pokémon, objetos, regiões/áreas de eventos, grafos de navegação, condições e parâmetros. Eventos usam IDs estáveis e ações próprias; condições, progresso e recompensas persistentes são testáveis sem renderizar o jogo. Semântica incerta é tratada como desconhecida, não como colisão livre ou caminho validado. O grafo de navegação observado em Guardian é estruturalmente válido; não prova qual algoritmo de busca o jogo executa. Para PokéRanch, testar uma implementação original de navegação com grafos locais e colisão, custos por habilidade, desvios dinâmicos, orçamento por frame e retorno ao habitat de origem.

## Ferramentas locais e uso

Consulte [inventário e leitura](README.md). Os ZIPs adicionais ficam no acervo privado. Não distribuir imagens/áudio/texto/binaries proprietários ou divulgar a localização privada.
```sh
python ranger1/events_extract.py /private/ranger1.nds /private/Ranger1-Dados
python catalog_fsb.py /private/almia.nds /private/Almia-FSB
python study_collision.py /private/almia-preview /private/Almia-Collision-Study
python guardian_gameplay.py /private/guardian.nds /private/Guardian-Gameplay
python guardian_gameplay_analysis.py /private/Guardian-Gameplay
```

## Critérios para continuar a engenharia reversa

- Relacionar tabelas e recursos pelos identificadores, depois verificar cada vínculo contra conteúdo de origem.
- Inspecionar comportamento estático de módulos de campo e combate localmente. Separar evidência direta (estruturas, referências, IDs e fluxo de controle) de hipóteses (estratégia, custo de pathfinding, temporização, condições ou fórmulas).
- Não copiar o executável, disassembly, scripts compilados ou o código do jogo para o GitHub. Descrever o comportamento e escrever componentes próprios.
- Quando for possível testar em ambiente próprio, comparar movimento, colisão, gatilhos e regras contra amostras conhecidas; não confundir nome simbólico com função validada.
- Preservar a arquitetura cozy do PokéRanch, suporte a todas as espécies, revisão de conceitos pelo mantenedor e branches separadas entre Dot e Duet.

## Resultado da análise estática (primeira rodada)
Classes e referências a tabelas verificadas em módulos de campo e captura; o combate de Guardian possui subestados e ramos condicionais de vitória/derrota, contadores e um dispatcher central de comandos. Em Almia identificamos conversão de coordenadas em ponto fixo, validação de limites e leitura indexada de tabela. Estes são resultados de análise estática de trechos examinados; não confirmam fórmula de dano, velocidade, unidade de tempo, busca A*/BFS, IA completa ou protocolo de rede. Relatório técnico detalhado no Drive restrito; nenhuma rotina proprietária publicada. Para revisar as lacunas, seguir [briefing do Fable](FABLE-BRIEF.md).

Scripts adicionais: `guardian_battle_joins.py /private/Guardian-Gameplay` (junções de missão e parâmetros verificados). Todos os quatro arquivos ZIP de gameplay e o índice foram confirmados no Drive.
