# Estudo técnico da trilogia Ranger — sistemas de jogo

**Status:** estudo de materiais fornecidos pelo mantenedor, não implementação aprovada. Não altera o beta, a main, as contas nem os mapas atuais. Os dados, diálogos, imagens e áudio extraídos ficam exclusivamente no Drive restrito do mantenedor. O repositório público recebe somente ferramentas próprias, contagens, documentação e decisões de design.

## Descobertas verificadas por jogo

| Sistema | Ranger (2006) | Shadows of Almia | Guardian Signs |
|---|---:|---:|---:|
| Registros de texto | 4.269 | 13.485 | 14.477 |
| Mapas/variantes renderizados (estudo visual anterior) | 265 | 441 | 382 |
| Eventos | 335 eventos, 237 polígonos | 1.667 retângulos, 1.667 referências exatas a arquivo por ID | 1.944 EventRect com geometria validada; destino do ID ainda não resolvido |
| Entidades | 1.466 posições de NPC/encontro | 1.766 atores, 1.163 encontros de Pokémon, 1.501 objetos | 2.549 posições de Pokémon, das quais 2.547 nomes resolvidos, e 1.647 StartPoint (marcadores de entrada) |
| Navegação | 515 candidatos a conexões de mapa, 524 spawns nomeados, 693 candidatos a waypoints | 439 mapas de colisão; conectividade de código 0 modelada independentemente | 135 grafos de fuga RunawayPoint, 1.272 nós, 2.122 arestas dirigidas, 100% referências resolvidas; não representam navegação geral |
| Missões | 33 tabelas; 21 rótulos título/objetivo | 33 IDs de missão e 62 IDs de quest | 24 missões multiplayer e 52 títulos de quests entre 60 posições |
| Scripts/combate | 33 scripts catalogados | 3.832 scripts, dos quais 549 de batalha; matrizes de 6 arquivos de parâmetros | 1.695 contêineres de scripts catalogados pela revisão Fable F01; tabelas de missão e captura relacionadas via IDs, bosses identificados em 24/24 missões cooperativas |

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

Separar terreno, colisão, atributos, atores, Pokémon, objetos, regiões/áreas de eventos, grafos de navegação, condições e parâmetros. Eventos usam IDs estáveis e ações próprias; condições, progresso e recompensas persistentes são testáveis sem renderizar o jogo. Semântica incerta é tratada como desconhecida, não como colisão livre ou caminho validado. A revisão independente identificou que a camada 6 é de fuga de Pokémon selvagens, com escolha gulosa local entre até quatro vizinhos; não é evidência de navegação geral de NPCs. Para PokéRanch, preservar o pathfinding atual e testar pontos de refúgio autorais apenas nas expedições, com colisão, desvios dinâmicos e orçamento por frame. Para circulação geral em regiões grandes, considerar separadamente grafos de marcos e retorno seguro.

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

## Correções e avanços da revisão Fable F01 (01/01, 12h16 BRT)

[Relatório independente, commit 35b4fd3](https://github.com/Piedrooh/trainer-timeline/blob/35b4fd3913320ee380eb9da48d9f4a5291bbce6a/docs/coordination/ranger-tools/FABLE-REVIEW.md). O Dot conferiu relatório e diff; não reexecutou as ferramentas novas. São resultados de análise estática reportados e separados por confiança; a nomenclatura anterior dos grafos foi corrigida.

- Guardian: camada 6 = RunawayPoint, camada 4 = EventRect, camada 5 = StartPoint. 135 grafos de fuga; 1.580 arestas recíprocas, 542 de mão única; até 4 vizinhos/ponto. Consumidor descrito como decisão local gulosa, sem prova de busca global em outras rotinas. Reserva de posições de refúgio ajuda a evitar empilhamento. Não substituir o pathfinding geral dos moradores.
- Captura Guardian: 12 estados com IDs e fluxo de troca em dois passos; ramos distintos solo/co-op. Não presumir equivalência com o combate de ação ou clássico do PokéRanch.
- VM compartilhada Almia/Guardian: enquadramento de instruções 32 bits, chamadas a nativas e pausas identificadas. Almia: 549 scripts de batalha, 8.234 esperas observadas; mediana 8 ticks. Guardian: 1.695 contêineres de scripts, sem confirmação de todos como scripts de captura. Sem conversão de ticks para segundos/frames antes de medir.
- QSTD Guardian: 24 missões cooperativas, bosses e alvos/quantidades identificados. Campos candidatos a limite MMSS, faixas de recompensa e pesos são hipóteses de confiança média/baixa; não copiar números ou assumir semântica.
- Ranger: 715 registros candidatos de conexão e 724 de spawn incluindo um sentinela NONE de cada tipo em 200 mapas; excluir 200 de cada explica 515 e 524. Almia: contagens dos 441 mapas/atores/objetos não foram reproduzidas pelo Fable por dependência dos arquivos do JAR; permanecem resultados da extração anterior, não verificação independente.
- Fórmula de dano/captura, hitboxes, fases específicas de boss, semântica das nativas e protocolo de rede ainda não confirmados. Segunda rodada F02 dedicada a esses limites.

[Plano de trabalho paralelo](../SPRINT-ILHA-PARALELO-01.md): Fable F02 aprofunda evidência; Duet D01-D03 implementa protótipos separados; Dot testa contratos e coordena integração depois da revisão. Não publicar assets privados ou alterar o jogo em produção.

## Revisão Fable F02 (01/01, 12h53 BRT)
[Relatório F02, 660fad4](https://github.com/Piedrooh/trainer-timeline/blob/660fad4cada2382ec6546394e02d1a61b3fa0774/docs/coordination/ranger-tools/FABLE-REVIEW-02.md). Entrega de estudo, 3 commits e 16 arquivos no diretório ranger-tools, sem runtime/main/beta. Fable relata ter reexecutado as medições. Dot conferiu relato e diffs, não executou ROM ou ferramentas externas desta rodada.

- Almia: em título e batalha de abertura privada, cena atualiza uma vez por quadro; passos de scripts ativos também uma vez por quadro, cerca de 59,8 Hz. Uma duração 60 foi consultada em 61 quadros consecutivos (contagem inclusiva). **Não generalizar a Guardian ou Ranger 1**, nem exigir que PokéRanch rode a cadence exata; usar fixed-step próprio.
- 30 nativas de Almia e 30 do módulo de captura Guardian tabeladas. Em Almia 22 rotuladas com confiança alta/média-alta. VM e registros de exportação caracterizados; nomes das nativas são rótulos do estudo, sem presumir semântica baixa/média.
- Bidoof, Pikachu e Drapion mapeados estruturalmente com ciclos de ações, preparação, ataques, espera e recuperação. 1.035 ocorrências com duração literal extraída do marcador são 30 ticks (~0,5s) em 336 de 346 scripts; total de chamadas ao marcador no conjunto de batalha aparece como 1.039, portanto não generalizar "todo ataque sempre 0,5s" sem resolver as quatro chamadas restantes e a natureza do marcador. Aviso inicial e preparação posterior são fases diferentes. Para o Dojo manter o tempo de reação mais amplo que Midas aprovou, calibrar por golpe/arena e playtest, não transplantar cadência Ranger.
- Efeitos possuem centro/raio calculado com escala e rotação; uso contra linha do jogador ainda hipótese média. A ausência de chamadas específicas de leitura de posição do jogador é evidência negativa limitada, não prova absoluta de ausência de targeting em todos os caminhos. Padrões espaciais são boa opção de design original.
- Fases de boss: blocos por contagem de Pokémon ativos, troca de ação por percentual de medidor com limiar frequente 30%. Identidade do medidor não confirmada, **não chamar automaticamente de HP**; a adaptação ao próprio HP/fase é decisão de design. Códigos de estado 1/3 interferem na criação de efeito/movimento; rótulos exactos não confirmados.
- Guardian Signs: 38 scripts usando módulo de captura, com vocabulário predominante de cena; combate aparentemente nativo dirigido por tabelas ETDT/ELDT/LPDT/CPDT. Sem semântica das tabelas. Direção de cenas separada é especialmente relevante para Main Story (CON-19), mas não copiar roteiros do jogo.
- Co-op: transições e cópia local de bytes da estrutura sem fio, sem comprovar significado integral, protocolo, autoridade ou frequência. Não implementar rede a partir desta evidência. Invulnerabilidade e dano não medidos por luta de abertura sem mudança observada de energia. Guardian/Ranger 1 não testados dinamicamente.
- O relatório declara autorização pontual do mantenedor para executar cópias locais silenciadas em emulador privado na F02, somente medições. Isso não modifica a regra geral de extração estática ou autoriza outras sessões/emuladores automaticamente. Não publicar telas, savestates, ROMs, listagens, scripts, assets, gravações ou áudio protegido.

Próxima direção: usar essas observações como referência para padrões originais de combate/Boss no futuro, após validar o motor de campo. [CON-18](../CON-18-MOTOR-CAMPO-RANGER.md) prioriza FIELD; [CON-19](../CON-19-MAIN-STORY-SIDE-QUESTS.md) registra narrativa original e side quests. Pesquisa direcionada futura: atributos de piso/parede/sombra, ocultação de atores na vegetação, prioridade gráfica e movimentos/portas, cenário e flags de missão. 
