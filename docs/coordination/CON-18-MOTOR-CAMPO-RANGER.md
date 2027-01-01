# CON-18 — Motor de campo estilo Ranger

**Decisão Midas (01/01, 12h40–12h42):** reiniciar D02 do zero. O treinador parece planar por cima da grama alta e a montagem dos mapas não tem a profundidade/realismo de Pokémon Ranger. O objetivo é recriar o comportamento do motor de campo, não apenas espalhar tiles. D02 permanece exclusivamente como blockout, IDs e testes geográficos; não reutilizar seu renderer ou montagem visual. D01/D03 preservados, R1 em paralelo, sem modificar a main/beta.

## Evidência e limites
- D02 preview/tela.js monta uma bitmap solo desenhando todas as camadas c.cam antes dos atores. 199 tiles de capim em cinco setores ficam embaixo do jogador; oclusão parcial de peças altas por alpha 0,5 não resolve vegetação. Mundo tem colisão por amostras da grade de 8px, mas níveis são metadata/debug; a imagem não prova ausência de colisões lógicas.
- 7 mapas, 18 portas e IDs da missão passam nos testes de conectividade a pé. Dive tem ambiguidade entre coleta e retorno e pode impedir a saída se perder a habilidade. Ir para/Revisar são controles de editor, não gameplay. D02 revisada, não aprovada para arte/engine final.
- Archive privado das cópias fornecidas: Guardian MBG0 contém base e até 3 planos de overlay conforme [formato verificado](ranger-tools/GUARDIAN-FORMAT.md). PNG composto não preserva prioridade dinâmica do jogador. Investigar planos separados e recompor pixel a pixel; não assumir que todo overlay é primeiro plano. [Estudo](ranger-tools/GAMEPLAY-STUDY.md) confirma grids e pontos de fuga, não todos os códigos de piso/parede/sombra, algoritmo geral de pathfinding ou prioridade gráfica. Fable F02 permanece no combate.
- Não fazer porte binário do executável DS; implementação original JS/Canvas, fiel ao comportamento medido, usando dados locais autorizados como referência. Sem publicar código extraído, ROMs, ativos privados ou áudio protegido.

## Arquitetura proposta
**Camadas:** mapa mantém ground, atributos de piso/material, obstáculos sólidos, atributos de paredes, nível/declive, objetos com âncora de pé e hitbox, foreground/máscaras (grama alta, bordas, copas), sombras, atores, gatilhos, portas. Nomes nossos, não formato confirmado. Colisão independente de transparência: tronco bloqueia; copa encobre apenas quando atrás; grama alta atravessável com cobertura das pernas; água rasa sobrepõe parte do corpo, funda bloqueia sem rota/habilidade. Separar pé físico, altura e posição projetada do sprite; depth ordenado por pé/nível, desempate determinístico; sem transparência improvisada para esconder bug.

**Movimento:** passo fixo de simulação próprio, 8 direções, diagonal normalizada, volume do pé e sweep/substeps, sem snap para waypoint atravessando obstáculo. Toque/joystick/teclado e cancelamento; colisão dinâmica, quinas, animação de bloqueio. Alterar altura só por conexão válida (escada/rampa). Companheiro segue trilha/collision e retorna com segurança; não impedir conclusão básica sem Cut/Dive.

**Câmera/render:** pixel-perfect, aspect ratio estável, smoothing desativado, escala integer/coordenadas inteiras quando viável. Sombras ancoradas e materiais distintos; animação consistente sem mixels. Câmara limitada e transições sem evento duplicado. Carregar setor ativo e adjacências com cache limitado; não ilha inteira. Testar memória e FPS em cenário reproduzível, não prometer desempenho físico.

**Integração:** protótipo isolado prototypes/ranger-field/**; APIs propostas move/step/queryLocalInteraction/loadMap/snapshotView. Host converte apenas fatos verificados em eventos D01; D03 UI/modal/intenção independente. Dojo, Fable combate, contas, Trainer Cards e 13 habitats intactos. Sem novo catálogo de recompensas real; D02 IDs como referência editorial.

## Ordem de trabalho
| ID | Responsabilidade | Entrega |
| --- | --- | --- |
| FIELD-01 (Dot) | Leitura de planos Guardian, máscaras, mapa/atributos e âncoras | Exportar planos separados e recompor pixel-exato em privado; registrar evidência e limites. Somente tooling original no GitHub. |
| FIELD-02 | Implementação original pequena de renderer, colisão, movimento, câmera, estados de terreno | Área jogável isolada com casa, árvore, capim, água, elevação, portas; sem ativos privados no git. |
| FIELD-03 | Revisão de fidelidade e playtest | GIF/preview ao Midas, desktop/mobile e testes reais. Não validar só por screenshots. |
| FIELD-04 | Após aprovação FIELD-03, construir novo mapa regional sobre motor validado | Ilha nova, integrar D01/D03 pelo host; QA e autorização antes da publicação. |

## Prova de aceitação
Percurso contínuo no protótipo: grama curta → alta (pernas parcialmente encobertas sem bloquear) → árvore (tronco sólido, copa correta atrás, reaparece ao contornar) → casa/parede (não atravessa) → escada muda nível (penhasco bloqueia, volta segura) → beira/água rasa (efeito visual e locomoção) → porta (transição e retorno seguros). NPC móvel e companheiro cruzam a profundidade com o treinador. 
1. Comparar enquadramento, passo, peso visual, sombra, câmera e máscara com comportamento observável das cópias locais. Não assumir código interno não verificado.
2. Testar trajeto com inputs reais e sintéticos: diagonais, quinas, dt longo, recálculo, ausência de sprite cortado e ausência de teleporte/collision skip.
3. Render não modifica estado. Separação de atributos, altura e oclusão testada. Interações próximas explícitas/selecionáveis, não prioridade ambígua. Saída de área sempre disponível.
4. Testar carregamento/setor, orçamento, FPS, memória, teclado e touchscreen. Nenhum acesso a debug menu para atravessar barreira. Não tocar saves antigos.
5. Só após aprovação visual e jogável, expandir conteúdo da ilha; não gastar tempo polindo o D02 rejeitado. D01-R1/D03-R1 e Fable F02 seguem em paralelo. Preservar demais conceitos e roadmap.


### FIELD-01 — primeira verificação, 12h46 BRT
Rodado localmente sobre os ZIPs privados de Shadows of Almia: 441 PNGs coincidem com dimensões do catálogo; **439 grades de colisão** coincidem exatamente com os PNGs a 16 px por célula; **443 grades de atributos**, distribuídas em 435 mapas, também coincidem com as extensões nativas. Zero incompatibilidades geométricas. Código próprio [verify_almia_geometry.py](ranger-tools/field-qa/verify_almia_geometry.py) publicado sem dados. A coincidência comprova alinhamento espacial, não o significado dos códigos, camada visual ou comportamento de colisão original. Guardian: estudo de exportação de planos separados em andamento, recomposição visual primeiro, prioridade dinâmica ainda a identificar.


### FIELD-01 — planos Guardian verificados, 12h48 BRT
[Helper original e testes](https://github.com/Piedrooh/trainer-timeline/tree/codex/ranger-field-layer-study/docs/coordination/ranger-tools/field-study), commit 7440279bc5966fe35bf8d18a868588679404e5c8. Diff da ferramenta: 3 arquivos fonte, nenhum mapa/asset. 7 testes sintéticos passaram; base e overlays extraídos em privado de 6 mapas (incluindo formato parcial e até 3 overlays), recomposição, releitura de disk e comparação por RGBA inteiro com PNG e decoder anterior: **2.563.840 pixels, zero diferenças**. Flag nativa e prioridade do ator não são equivalentes: um overlay pode cobrir pixels opacos da base e preencher regiões transparentes que faltam no fundo. Não desenhar todos os overlays depois do treinador; classificar e observar semântica de primeiro plano após separar planos. 
[SPRINT FIELD 02](SPRINT-FIELD-PARALELO-02.md) organiza próximo renderer/motion/host em branches e diretórios isolados; nenhuma integração com beta.

### Auditoria integral FIELD-01 — 13h07 BRT
Dot ampliou verificação para **382/382 mapas Guardian Signs**, **187.473.664 pixels RGBA**, nenhuma diferença de recomposição estática contra PNGs da biblioteca privada, nenhum erro. 188 mapas sem overlays; 146 com 1, 46 com 2, 2 com 3. [Ferramenta de auditoria e documentação](https://github.com/Piedrooh/trainer-timeline/tree/codex/ranger-field-layer-study/docs/coordination/ranger-tools/field-study). Dados permaneceram localmente; apenas contagens agregadas e código próprio. Resolve compatibilidade dos planos visuais estáticos, não a prioridade dinâmica ou colisão. Fable F03 ainda estuda semântica; FIELD-A/B/C e bancada Dot em andamento.


## FIELD-05 — Aplicar a tecnologia ao próprio rancho (decisão Midas, 01/01, 13h08 BRT)
Após concluir a investigação e validar o FIELD-02/03, Midas solicitou aproveitar a tecnologia também no rancho, levando em conta Pokémon e seus sistemas existentes. A engine original de campo deve ser **reutilizável pelos dois contextos**, não limitada à Ilha. Não copiar executáveis ou scripts de Ranger; usar comportamento, estruturas e formatos estudados para implementar módulos próprios. O pedido registra a migração futura no roadmap, não autoriza alteração imediata na main/beta.

### O que compartilhar e o que preservar
- Núcleo comum: coordenadas de pé/altura, material/locomoção, volumes de colisão e sweep, pathfinding/replanejamento, visualização por camadas/foreground, ordenação dinâmica, sombras e câmera. Dois modos de host: rancho com população/rotinas e expedição com mission/encounter e menor elenco; não forçar um único tipo de mapa nem aplicar IA de inimigo aos moradores.
- Preservar 13 habitats, dados de Trainer Cards, identidade/forma/nickname de Pokémon ao evoluir, regras de habitat de origem, Natures, BHVV3/rotinas, visitas raras, atividades e companheiro, pegada cozy, quantidade de moradores sem limite artificial, dados por conta, save/rollback e assets aprovados. Não refazer sprites nem alterar automaticamente velocidade/escala relativa; validar animações nativas e cobertura de todas as 900+ espécies/formas compatíveis, incluindo sprites especiais, aquáticos, voadores, Pokémon minúsculos e grandes.
- Colisão/máscara por perfil de espécie/locomoção, não regra genérica de tipo; manter regras de nado/voo/transição/habilidades, separando visual de física. Evitar empilhar criaturas em portas, ocluir incorretamente grandes sprites ou travar o companheiro. Decisões de origem/visita mantidas. Explorar otimização por setor, spatial index, limite de buscas por frame, cache/invalidação local, suspensão fora de câmera e simulação coerente sem cap de residentes.
- Integração por adaptadores, não reescrita abrupta. Fase P1: uma cópia isolada de um habitat (ex.: Jardim ou Floresta) com cenário, Pokémon e inputs reais/mocados; comparação lado a lado com engine atual sob mesmas condições. P2: terreno distinto (Lago/água, escadas etc.), rotinas e atividades; P3: todos 13 habitats e regressões de contas/saves/Dojo; P4: candidato beta com flag reversível e teste em Android/desktop; P5: aprovação expressa de Midas antes da publicação. Sem alterar Android nativo (task independente). Rollback para engine antiga preserva dados, sem formatar ou impor migração prematura.
- QA: população 100/500+ sintética e sem limites de espécie, caminho e colisão de árvores/troncos/casa/beiradas, profundidade/oclusão/sombra, rotas entre habitats e volta ao habitat de origem, eventos de rotina, idle, interação, companheiro, save recarregável, conta A/B independente, dispositivos reais; medir antes/depois na mesma máquina e reportar condições. Só aceitar melhoria visual se não houver regressão funcional nem de desempenho material. Não substituir Dojo clássico/ação por captura Ranger; regras de batalha independentes.

Ordem: FIELD-A/B/C + Fable F03 → prova jogável de campo e revisão por Midas → primeiro habitat isolado → migração gradual do rancho. O sistema de quests/história, recompensas e loja continua independente. Nenhum agente deve iniciar reescrita de todos os mapas ou runtime publicado durante o sprint atual.
