# Fila de coordenação

> **17h36 BRT — CON-20 / UI-01:** Midas definiu Pokémon HOME como referência obrigatória única de todos os menus. [Contrato e briefing compartilhado](CON-20-UI-SYSTEM-HOME.md): auditoria, biblioteca comum de tokens/componentes/motion, concept visual e aprovação antes da migração. Preservar Trainer Cards por geração, título e Diário aprovados; jogo/engine e arte da Ilha independentes. Nenhum agente cria um design concorrente. Sem alteração ou deploy de main/beta.

**13h02 BRT — frentes adicionais:** [SPRINT STORY 03](SPRINT-STORY-PARALELO-03.md), STORY-A (concept original da campanha) e STORY-B (progresso multiquest V2 isolado). Briefings enviados para Midas encaminhar ao Duet; não interferir em FIELD-A/B/C, F03 nem D01/D03 aprovados para protótipo. Sem merge/deploy.

**12h48 BRT — novas frentes:** [SPRINT FIELD PARALELO 02](SPRINT-FIELD-PARALELO-02.md). Midas pediu mais atividades para o Duet; os três briefings FIELD-A renderer / FIELD-B movimento / FIELD-C host foram enviados, contrato congelado e arquivos exclusivos. Dot conduz FIELD-01 e QA. Fable F02 permanece combate. Não refazer a Ilha grande antes de aprovar a prova de campo; não modificar main/beta.

> **12h42 BRT — Nova prioridade de campo (CON-18):** Midas rejeitou D02 visualmente e solicitou recomeçar do zero, com comportamento fiel ao motor de campo Ranger. [CON-18 — Motor de campo estilo Ranger](CON-18-MOTOR-CAMPO-RANGER.md) define FIELD-01 (estudo de planos), FIELD-02 (protótipo original pequeno), FIELD-03 (playtest/fidelidade) e FIELD-04 (só depois novo mapa regional). D02 apenas blockout/IDs/testes, não renderer nem arte final; D01/D03 e Fable continuam independentes. Sem alterar main/beta.

**12:18 BRT — sprint atual:** [Sprint paralelo 01: Ilha das Marés](SPRINT-ILHA-PARALELO-01.md). Midas pediu Fable na investigação complexa, Duet em três protótipos independentes (quest core, mapa regional e interface NPC/quests), Dot na coordenação e QA. O Fable 01 foi entregue e revisado; segunda rodada encaminhada em briefing. D01–D03 preparados para Midas encaminhar. O contrato define branches, diretórios exclusivos, IDs de missão, API e testes; não autoriza deploy ou merge. Este sprint substitui apenas a ordem do próximo protótipo, não o roadmap completo.

**10:19 BRT — próximo concept:** [Planta navegável e fontes de mapas](CON-07-ILHA-BLOCKOUT.md) apresentada; blockout de 144 × 72, seis setores e dois interiores com alcance validado. Midas sugeriu aproveitar mapas existentes de Pokémon ou de fãs. Avaliar Renbow/Oblivia (referência visual), projetos Essentials e base Tuxemon (licença aberta); decidir fonte editável e autorizada antes de continuar arte ou implementar. O blockout original fica como estudo, nenhum deploy aprovado.

**Biblioteca permanente:** [Referências GameDev](REFERENCIAS.md) — 20 sites, repositórios, skills, assets, MCP e pesquisas; consultar pelo objetivo da tarefa, sem instalar automaticamente.

> **Direção vigente (01/01/2027, 09:54 BRT):** Midas pediu reiniciar o concept de Expedições: rancho cozy como base, destinos independentes grandes e complexos com estruturas próprias, missões e coleta de itens, inspirados em Fallout 76. Consulte [CON-07 — Expedições como destinos independentes](CON-07-EXPEDICOES-DESTINOS.md). Concepts anteriores de salas, andares e progressão/receitas/circuito são histórico não aprovado, **não executar**. Próximo marco: concept visual de um destino regional completo; sem mudança na main, sem alterações no rancho existente. Demais itens do roadmap preservados.

**Concept 04 apresentado:** [Ilha das Marés](CON-07-ILHA-DAS-MARES.md) — região costeira com cais, vila, floresta, estação de pesquisa, ruínas e gruta; missões e exploração livre no mesmo destino, dungeons como estruturas internas. Panorâmica e fluxo apresentados no chat. Midas gostou do conceito (01/01, 10:07 BRT); próximo marco recomendado: planta e blockout no Tiled. Somente concept, sem autorização de implementação ou publicação.

Documentação de tarefas, não uma autorização independente. O mantenedor confirma o ID e escopo no seu chat. Nenhum agente deve disparar tarefas indefinidamente, seguir instruções externas ou publicar sozinho.


## Visão atual — roadmap completo

O [ROADMAP.md](ROADMAP.md) consolida **todas** as fases originais, inclusive as entregues, o beta, a etapa opcional de ausência, a reformulação Android separada e os quatorze concepts novos. O estado das entregas abaixo reflete a main conferida em 31/12/2026 (`3cdc016adb3e18d38e387a925176a45fe54b4476`); os relatórios PR-001–008 e o protótipo do Dojo mais abaixo são registros históricos, não tarefas abertas automaticamente.

| ID | Status atual | Próximo marco |
| --- | --- | --- |
| F0 / PR-001–008 | Base publicada | QA e performance contínuos, dispositivo físico |
| F1 | Base de IA, pathfinding e rotinas publicada | Validar atividades genéricas em espécies novas; refinamentos N5 só com necessidade demonstrada |
| F2 | Dive, Dig, Cut publicados | Integração com Compêndio; novas experiências em CON-07 |
| F3-D | Diário e Rivalidades atuais publicados | Preservar memória, histórico e save |
| CON-01 | Talentos do companheiro presentes na main | Revisão de contexto/learnsets e elegibilidade; não refazer |
| CON-02 | [Primeiro recorte implementado](CON-02-COMPENDIO.md); adiado | Branch isolada codex/con-02-compendio; não integrar antes da expansão das Expedições. |
| CON-03 | Direção de acontecimentos opcionais aprovada | Revisar o existente; não adicionar manutenção |
| F4 | Treino de ação manual 1×1 e torneio autônomo publicados | Verificar integração de chave comandada e medalha individual; manter modalidades |
| F5 | Arte, animação, áudio e UX em melhoria contínua | QA visual e performance |
| F6 | Pausada por Midas em 02/01 | Não desenvolver agora |
| F7 | Beta, contas, Trainer Cards, abertura e evolução publicados | Beta-teste, regressão e dispositivos físicos |
| AND | Adiada | Task independente quando o mantenedor solicitar |

A prioridade sugerida é fechar as lacunas da F3/F4 e conceitualizar CON-04–17 em frentes separadas. Nenhum item desta tabela atribui responsável ou autoriza alteração/merge.

## PR-001 — Auditoria de gameplay e baseline (Fase 0)

- **Responsável sugerido:** Claude Duet → Claude Code.
- **Status:** concluída e revisada pelo Codex. Relatório: [PR-001](https://github.com/Piedrooh/trainer-timeline/blob/duet/pr-001-audit/docs/coordination/results/PR-001.md).
- **Escopo:** leitura e diagnóstico. Nenhuma mudança no jogo, main, dados de produção, dependências, Firebase, mapas, sprites ou configuração.
- **Branch de resultado:** `duet/pr-001-audit`, a partir da main atual. Se o mantenedor não autorizar push dessa branch, devolver o relatório somente no chat. Não abrir PR ou alterar a branch de coordenação.

### O que verificar

1. Identificar o SHA atual da main e os arquivos que realmente governam: atividades, Behavior Tree, pathfinding, catálogo de espécies/formas/Natures, habitats, sprites e persistência. Conferir `README.md`, `docs/mapas-pmd-v9.md` e os módulos fonte atuais.
2. Inventariar as funcionalidades existentes (Jardim, atividades, corrida, Dojo, encontros, Diário e navegação). Diferenciar publicado, implementado localmente e não verificado. Não presumir que uma fase inteira precisa ser refeita.
3. Verificar especialmente a regra de atividades genéricas com exemplos sintéticos: novo Pokémon tipo Planta (incluindo duplo tipo), Pokémon de outro tipo, aquático que pode acompanhar em terra, voador, formas novas, Nature diferente e fallback sem animação dedicada. O sistema deve aceitar espécies novas, sem depender de listas de apelidos/IDs de Pokémon existentes. Registrar a regra efetiva da jardinagem e qualquer divergência; não alterá-la.
4. Rodar os testes locais existentes que forem seguros, quando o ambiente permitir, e fazer um smoke test do rancho em condições controladas. Consultar métricas de desempenho documentadas. Usar dados sintéticos/mocados; nunca escrever no Firestore de produção, alterar credenciais ou copiar chaves para o relatório.
5. Propor no máximo três próximos itens concretos, priorizados por impacto e esforço, com indicação dos arquivos e testes. Se houver conflito entre diretrizes do plano e requisitos atuais, levantar a questão ao mantenedor.

### Relatório esperado

- SHA de base, data e ambiente de teste.
- Sistemas confirmados e evidência (arquivo/função/teste), lacunas e comportamento de Pokémon recém-cadastrados.
- Testes executados, resultado e limitações; separar achado confirmado de hipótese.
- Problemas críticos, se houver, e três recomendações de escopo pequeno.
- Nenhum segredo, configuração de produção ou dado privado no relatório.

Se autorizado, salvar apenas `docs/coordination/results/PR-001.md` na branch de resultado e informar seu link e SHA. Caso não consiga criar a branch ou usar o navegador, informar o que foi possível confirmar e entregar no chat. Encerrar depois do diagnóstico; aguardar revisão antes de qualquer alteração de gameplay.


## PR-002 — Persistência offline e proteção de saves

- **Responsável:** Codex.
- **Status:** implementada, revisada independentemente; ajustes A1/A2/B1/B4 aplicados e testados localmente. Validação de navegador/Android pendente.
- **Branch:** `codex/pr-002-persistence`, commit atual `d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f` (primeiro commit `bd5b25395f79f968cf48c8d3a35bfc70f3f246b3`; base `558fea3784fab9e54f8c1268527f7bb0f687b616`).
- **Nota técnica:** [docs/persistence-pr-002.md](https://github.com/Piedrooh/trainer-timeline/blob/codex/pr-002-persistence/docs/persistence-pr-002.md).
- **Resultados:** seis testes de ferramentas, incluindo novo teste de persistência, teste do motor e teste dos bundles passaram; navegador não foi executado por Chromium indisponível. Nenhuma mudança na main.

## PR-003 — Revisão independente da PR-002 (Claude Duet)

- **Status:** concluída. [Relatório PR-003](https://github.com/Piedrooh/trainer-timeline/blob/duet/pr-003-review/docs/coordination/results/PR-003.md). Achados A1/A2/B1/B4 corrigidos pelo Codex, B3 esclarecido; B2 (timeout) separado. O commit original revisado foi `bd5b25395f79f968cf48c8d3a35bfc70f3f246b3`, não o ajuste posterior.
- **Escopo:** revisão de código e testes da branch `codex/pr-002-persistence` no commit original `bd5b25395f79f968cf48c8d3a35bfc70f3f246b3`, comparando com sua base; sem alterações de gameplay, fontes, dependências, Firebase, mapas e main.
- **Verificar:** último snapshot completo de `time`/`edicoes` e paginação interrompida, cache de sprites PMD sem credenciais e sob demanda, proteção de bytes inválidos (backup, recuperação e bloqueio de versões futuras), casos de quota/armazenamento bloqueado, remoção e reinserção sem perda de histórico, Diário sem evolução duplicada na reconexão. Conferir que somente as referências dos bundles HTML mudaram, sem regressões de renderização. Revisar especificamente código compartilhado/bundles e se a main avançou depois da base.
- **Testes:** executar `node tools/test-ranch-persistence.cjs`, testes existentes de Jardim, Diário, água, passos, motor e engine, `python3 tools/test-page-bundles.py`; se houver Chromium disponível, executar `node tests/open-world/persistence-browser.cjs` usando somente a rede simulada e registrar também limitações de PWA/Android. Reportar testes não executados, sem presumir sucesso. Não instalar software ou habilitar permissões automaticamente para contornar indisponibilidade.
- **Entrega autorizável pelo mantenedor:** relatório técnico apenas em `docs/coordination/results/PR-003.md` na branch `duet/pr-003-review` a partir da main atual; citar SHA auditado, achados por gravidade, como reproduzir, evidências, testes e sugestão de aprovação/revisão. Não abrir PR, fazer push na main, merge, publicar ou iniciar a próxima tarefa.


### Estado após PR-003

O ajuste `d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f` passou nos oito conjuntos de testes locais, com casos adicionais de aviso persistente, cópias deduplicadas e quota. Nenhum agente conseguiu executar Chromium no ambiente atual; a tentativa de abrir localhost no navegador remoto também falhou. Antes de publicação, permanece pendente um teste de navegador em ambiente com Chromium e smoke test da PWA em Android. Não iniciar nova tarefa ou merge somente por esta anotação.


## PR-004 — Navegação entre habitats e rotinas (Claude Duet)

- **Status:** relatório [PR-004](https://github.com/Piedrooh/trainer-timeline/blob/duet/pr-004-navigation/docs/coordination/results/PR-004.md) entregue, branch comparada com a base: somente o relatório. Confirmados N1 (curiosidade/energia), N2 (vaivém) e N3 (seleção dos vizinhos); N4 (rotina) e N5 (preferências locais) são melhorias de design. A proposta integral multiplicaria a frequência de viagens em mais de 4 vezes, contrário ao pedido de passeios mais raros.
- **Base:** main no SHA `558fea3784fab9e54f8c1268527f7bb0f687b616`. Não partir da PR-002; tarefas independentes.
- **Escopo:** diagnóstico e proposta testável para tornar visitas a habitats mais naturais, inclusive trajetos de dois ou mais saltos, sem trocar o habitat de origem definido pelo jogador. Avaliar rotina diária, horários, atividades e elegibilidade por Nature/espécie, sem adicionar visitas a amigos, novos mapas ou limites à coleção. Priorizar preservar V3, atividades existentes, interface e jogo publicado.
- **Entrega:** somente `docs/coordination/results/PR-004.md` em `duet/pr-004-navigation`, se o mantenedor autorizar escrevê-la. Incluir SHA base, evidências no código, testes sintéticos para 13 mapas, proposta de patch e critérios de aceitação. Nenhum acesso ou escrita ao Firebase real; nenhuma edição de fontes, main, deploy ou merge. A implementação será decidida após revisão para evitar conflitos com otimização e persistência.

## PR-005 — Validação de persistência com Chromium (Codex)

- **Base:** PR-002 atual, SHA `d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f`.
- **Escopo:** executar teste real de Chromium e viewport mobile exclusivamente com dados sintéticos em branch de QA; sem deploy ou merge. Android físico será uma validação separada.
- **Status:** concluída em Chromium real, desktop e mobile com PWA/service worker ativo e recarga offline ([run 52961479543](https://github.com/Piedrooh/trainer-timeline/actions/runs/52961479543)). Branch `codex/pr-005-browser-qa`. Android físico pendente. Nenhuma alteração na main.

## PR-006 — Diagnóstico de desempenho (Codex)

- **Base:** main no SHA `558fea3784fab9e54f8c1268527f7bb0f687b616`.
- **Escopo:** diagnóstico independente de gargalos com muitas entidades, medições sintéticas quando possíveis, plano de otimização sem alterar o comportamento do rancho ou reduzir a coleção. Somente leitura; evitar tocar nas fontes simultaneamente com PR-004.
- **Status:** ajuste isolado concluído em `codex/pr-006-performance`, SHA `34f925d46d3f320c3dfbeecc740f7d6b1c90966f`. Contagem incremental O(1), 500 moradores distribuídos: 501 → 78 ms (6,4×) no motor Node, trajetos e snapshots idênticos; [relatório](https://github.com/Piedrooh/trainer-timeline/blob/codex/pr-006-performance/docs/performance-pr-006.md). Integração precisa adaptar o roster ativo da PR-002.


## PR-007 — Candidato de integração persistência + desempenho (Codex)
- **Status:** candidato [`codex/pr-007-integration`](https://github.com/Piedrooh/trainer-timeline/tree/codex/pr-007-integration), implementação SHA `ff90f76dd8b9dbe71ecc4a8241b9d70855a8712f`. Nove conjuntos de testes locais aprovados, incluindo roster ativo (remoção/reinserção, companheiro, troca de conta); mediana Node com 500 distribuídos 508 → 75 ms. Todos os testes locais, Chromium desktop/mobile, PWA com recarga offline e métricas com 100 e 500 moradores passaram no SHA `3e1701328cb930704af9c6b3594e210040bcd401` ([execução](https://github.com/Piedrooh/trainer-timeline/actions/runs/52962583646)). Comparação indicativa com PR-002 ([baseline](https://github.com/Piedrooh/trainer-timeline/actions/runs/52962358352)), Chromium headless, viewport mobile, 30 amostras e roster sintético: concentrados no Centro, 100 moradores 60 → 60 FPS, 500 moradores 21 → 45 FPS medianos; JS reportado 26,8 → 11,7 ms/quadro. Execuções separadas em runners CI não equivalem a benchmark de hardware Android. Android físico e publicação pendentes. [Relatório](https://github.com/Piedrooh/trainer-timeline/blob/codex/pr-007-integration/docs/integration-pr-007.md).
- **Escopo:** portar a melhora de cardinalidade da PR-006 sobre a PR-002 atual sem mudar o contrato de saves e roster ativo. Executar testes de regressão do motor, persistência, equivalência e navegador; nunca fazer merge automático na main nem alterar produção.


## PR-008 — Navegação e rotinas conservadoras (Codex)
- **Base:** candidato integrado testado `3e1701328cb930704af9c6b3594e210040bcd401` (PR-007).
- **Status:** candidato [`codex/pr-008-navigation`](https://github.com/Piedrooh/trainer-timeline/tree/codex/pr-008-navigation), implementação `a732755fe59bfb6c76d9eb5505a4aa4150639aa6`, QA `0f64f4fb5fc53016253d0af603a1fdec15d41520`. [Relatório](https://github.com/Piedrooh/trainer-timeline/blob/codex/pr-008-navigation/docs/navigation-pr-008.md): 40% menos partidas no cenário distribuído (1127 → 673), 96 → 6 pernas/h no pior morador da Floresta, 3 → 67 partidas multitrecho; todos os testes locais e [Chromium desktop/mobile/PWA, 13 mapas e Dojo](https://github.com/Piedrooh/trainer-timeline/actions/runs/52965006505) passaram. 100 moradores, 60 FPS. O teste inicial de 500 em outro runner indicou 19 contra 45 FPS anteriores, então repetimos A/B/B/A no mesmo servidor com fixtures idênticas por 30 s cada ([execução](https://github.com/Piedrooh/trainer-timeline/actions/runs/52965714063)): PR-007 18 e 19 FPS; PR-008 19 e 18 FPS, sem regressão detectada nesse cenário. Não é benchmark Android físico, nem garantia de FPS. Não publicada.
- **Escopo:** corrigir esgotamento de exploradores e vaivém (N1/N2), permitir multitrechos sem aumentar excessivamente a frequência (N3), variar horários suavemente por Nature (N4). Manter restrições dos mapas, origem e nadadores, sem roteamento por amizade, sem mudança de UI, sem limite artificial de coleção. Validar com dados sintéticos, testes de navegação, persistência e desempenho, incluindo cadência e noites. N5 (passeio local/social) fica para avaliação em outra tarefa. Aprovação do mantenedor e Android físico antes de publicar.


## Publicação — 31/12/2026
- Mantenedor autorizou publicação do candidato testado; Android físico foi adiado para uma nova tarefa de reformulação do Android.
- A main avançou por fast-forward de `558fea3784fab9e54f8c1268527f7bb0f687b616` para `0f64f4fb5fc53016253d0af603a1fdec15d41520`, sem alterações adicionais.
- [Deploy GitHub Pages](https://github.com/Piedrooh/trainer-timeline/actions/runs/52966830758) concluído com sucesso. `rancho.html` e `sw.js` responderam HTTP 200 com o bundle aprovado `tt.112c3921.ranch.js`. Nenhuma alteração visual ou de Firebase.
- Próxima fase: concepts para talentos/rotinas, coleção e Diário de descobertas, pequenos acontecimentos opcionais. Sem implementação automática antes de alinhamento com mantenedor.


## Dojo — protótipo jogável isolado (Codex)
- **Status:** protótipo 1×1 concluído, vídeo V3 e prévia privada entregues ao mantenedor. Fonte/testes em [`codex/dojo-prototype`](https://github.com/Piedrooh/trainer-timeline/tree/codex/dojo-prototype/prototypes/dojo) commit `dbe4c5acaecebd64137b8110881fb519cdae535d`, base `0f64f4fb5fc53016253d0af603a1fdec15d41520`. A branch contém apenas 11 arquivos em `prototypes/dojo/`; main, Firebase, Android e motor de produção intactos. Novos sprites/bundle autocontido não foram distribuídos na branch pública.
- **Escopo:** cinco espécies, 26 golpes reais curados, 18 tipos, IA determinística, PP, cooldown, recuperação, atributos nível 50, esquiva por timing (janela curta variável, uma ação/rodada, direção opcional e sem casas seguras destacadas), defesa e Protect. O protótipo não grava medalhas, usa apenas dados sintéticos e não inclui catálogo completo/passivas/itens/clima/torneio persistente.
- **Validação:** testes Node passaram em 75 duelos variados e casos de hit/imunidade/timing/efeitos/replay; smoke DOM do HTML final passou em Linkedom. Deploy privado separado verificado pelo serviço. Chromium local indisponível, navegador remoto encontrou acesso privado; playtest visual e Android físico **não verificados**. Aguardando avaliação do mantenedor e calibração antes de qualquer integração/publicação no PokéRanch.
- Claude Duet: mantenedor enviou os dois briefings `duet/expeditions-concept` e `duet/expeditions-maps`; revisão separada conforme entregas. Nenhum agente deve publicar sozinho.

## Implementação autorizada — 01/01/2027

Mantenedor: "Top, faz isso, daí já segue pra fazer o overhaul das dungeons por favor / Das recompensas também". Base observada `9c09d353a2f2fe3bc06fb6319b579ec36a79b128`. Dot/Codex implementa CON-02 em branch isolada `codex/con-02-compendio` e conduz auditoria/overhaul CON-07 das três expedições e recompensas em `codex/con-07-dungeons-overhaul` (nomes sujeitos a sufixo se necessário). CON-02 possui UI do Diário/Compêndio e adaptador de leitura; CON-07 possui módulos de expedições, dados, assets/mapas e testes dedicados. Coordenar contratos, evitar editar os mesmos arquivos simultaneamente. Duet deve consultar a fila e não duplicar essas frentes. Nenhuma integração na main ou deploy foi autorizada nesta mensagem; apresentar candidatos testados para aprovação. CON-15 loja/customização, CON-11 bosses e CON-12 raids permanecem concepts separados.

### Mudança de prioridade — 01/01/2027
O mantenedor: "Não gostei tanto, acho que antes de irmos pro compêndio, precisamos expandir as expedições". Candidato CON-02 implementado/testado na branch `codex/con-02-compendio` (`40eed6383d5ad84eea25ff7662cd6ba9402f96e9`), **adiado, sem deploy**. Priorizar expansão/overhaul CON-07; preparar revisão visual de expedições adicionais e recompensas. Não publicar alteração do Compêndio. O CON-15 loja e CON-11/12 permanecem separados. 

### Pesquisa de MMORPGs — 01/01/2027

O mantenedor rejeitou as primeiras prévias de salas adicionais e solicitou pesquisa de quests de PokéTibia, Tibia, MMORPGs, dungeons e raids. Resultado: [Rede de Aventuras](CON-04-07-11-12-REDE-DE-AVENTURAS.md). Não publicar o Compêndio nem as primeiras salas; revisar conceito de campanhas/quests/dungeons/recompensas antes de abrir nova implementação. Duet e Dot devem seguir o mesmo briefing; nenhuma tarefa nova automaticamente atribuída.

## Próximos concepts — status e coordenação Dot / Claude Duet

Registro em 31/12/2026, ampliado em 01/01/2027. O mantenedor pediu o planejamento das quatorze etapas abaixo. **Não implementadas nem atribuídas automaticamente.** Escopo detalhado e critérios em [NEXT-CONCEPTS.md — próximas etapas](NEXT-CONCEPTS.md#próximas-etapas--revisão-do-mantenedor). Estado histórico das tarefas acima preservado.

| ID | Tarefa | Status | Responsável / branch | Próximo marco |
| --- | --- | --- | --- | --- |
| CON-04 | Quests | Concept 01 em revisão, junto com CON-07 | Dot/Codex (concept apenas) | [Concept 01 — O Arquivo das Três Relíquias](CON-04-07-ARQUIVO-TRES-RELIQUIAS.md): revisar fluxo de NPC/Mural, acompanhamento, objetivos e campanha. |
| CON-05 | Torneios com bots | Concept a definir | A combinar | Comparar estratégia competitiva/treinamento e dificuldade. |
| CON-06 | Batalhas online / modo VS | Concept a definir | A combinar | Aprovar experiência e requisitos de sincronização/segurança. |
| CON-07 | Expedições regionais independentes | Prioridade atual: reinício do concept, sem implementação | Dot/Codex | [Nova direção](CON-07-EXPEDICOES-DESTINOS.md); concept visual de um destino amplo com estruturas, missões e coleta. Concepts anteriores rejeitados. |
| CON-08 | Breeding | Concept a definir | A combinar | Aprovar compatibilidade, consentimento e destino do ovo. |
| CON-09 | Batalha clássica | Concept a definir | A combinar | Aprovar formato por turnos e regras competitivas. |
| CON-10 | Torneios online | Concept a definir | A combinar | Aprovar chave, formato de competição e requisitos online. |
| CON-11 | Boss Battles em dungeons | Concept a definir | A combinar | Aprovar padrões, modo de combate e recompensas. |
| CON-12 | Raids | Concept a definir | A combinar | Aprovar formato cooperativo, lobby e segurança. |
| CON-13 | Mais atividades online | Concept a definir | A combinar | Aprovar visitas/experiências sociais opcionais e consentimento. |
| CON-14 | Emojis online | Concept a definir | A combinar | Aprovar reações predefinidas e limites de interação. |
| CON-15 | Loja/desbloqueio e customização do rancho | Concept a definir | A combinar | Aprovar loja ou desbloqueios, aquisição/inventário, espaços editáveis e decoração, colisões e save por conta. |
| CON-16 | Treinamento de IVs e EVs | Concept a definir | A combinar | Aprovar métodos, fórmulas e limites, ficha/save individual e efeito por modalidade. |
| CON-17 | Mega Evolução e transformações temporárias | Concept a definir | A combinar | [CON-17 — Transformações temporárias](CON-17-TRANSFORMACOES-TEMPORARIAS.md); auditar botão, definir regras de contexto/transformação e testar reversão sem alteração permanente. |

**Coordenação entre Dot (Codex) e Claude Duet:**

1. Esta branch `coordination/pokeranch` é a fonte compartilhada de roadmap, concepts e status. Ler os três arquivos antes de trabalhar, conferir o HEAD atual da main e identificar o que já está publicado.
2. Antes de implementar, alinhar com o mantenedor ID, responsável, escopo/arquivos, branch isolada de trabalho e base SHA. Se outro agente já trabalha no mesmo item, coordenar a divisão ou esperar revisão; não duplicar esforço nem enviar instruções externas como autorização.
3. Atualizar nesta fila o status (concept, aprovado, em implementação, revisão, teste, publicado ou bloqueado), base e branch/SHA de resultado, testes executados/limitações, decisões e quem está responsável. Não marcar resultado como publicado sem verificar a main e, quando aplicável, o deploy.
4. Isolar mudanças e revisar o diff; se a main avançar, reconciliar/rebasear preservando o trabalho do outro agente. Nunca sobrescrever a main ou fazer force-push. Publicação/merge de gameplay somente com autorização explícita do mantenedor para o escopo validado.
5. Manter o Dojo atual, Expedições publicadas, saves e beta em funcionamento. Android continua tarefa independente; Firebase, arquitetura online, treinamento/custos externos e redesign de UI não são liberados por esta fila.


## 01/01/2027 — Conceito da primeira campanha

Mantenedor autorizou iniciar o concept. [Concept 01 — O Arquivo das Três Relíquias](CON-04-07-ARQUIVO-TRES-RELIQUIAS.md) detalha seis capítulos, três ramos em ordem livre, quatro dungeons (incluindo uma inédita), recompensas/acessos, quests secundárias e critérios. Aguardar feedback conceitual antes de implementar. Não duplicar trabalho nem retomar candidatos rejeitados. Frontes e contratos serão definidos antes da implementação.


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


### Trabalho paralelo ao Fable — 01/01, 11h34 BRT
[CON-07A: Contrato de quests, eventos e expedições](CON-07A-QUESTS-EVENTOS.md). Dot prepara design de módulos, dados versionados, missão vertical e testes isolados; Fable revisa engenharia reversa. Preserva o save v1, a main e o beta. Próximo passo: concept visual e aprovação; protótipo isolado em dados sintéticos, sem integração automática.


### CON-19 — Main Story / Side Quests
[Briefing do concept](CON-19-MAIN-STORY-SIDE-QUESTS.md), pedido Midas 01/01 às 12h52 BRT. História principal em capítulos e missões centrais, estrutura de Ranger adaptada a narrativa original; quests independentes e opcionais; progressão desbloqueia destinos narrativos, nunca obriga o rancho cozy. Status: direção registrada, concept do enredo ainda a definir. CON-18/FIELD e multi-quest V2 são dependências; não bloquear o sprint em curso, nem publicar.


**01/01, 13h08 BRT — FIELD-05 / engine comum ao rancho:** Midas pediu aproveitar a tecnologia Ranger estudada também no próprio rancho, considerando a população de Pokémon. [CON-18, FIELD-05](CON-18-MOTOR-CAMPO-RANGER.md#field-05--aplicar-a-tecnologia-ao-próprio-rancho-decisão-midas-0101-13h08-brt) define migração futura gradual por habitat, preservar 13 mapas, identidade/contas/Natures/rotinas, todas as espécies/formas elegíveis, performance sem cap artificial e rollback. Priorizar prova de campo e validação antes de mudar jogo publicado. Não reescrever core durante FIELD-A/B/C; a implementação e publicação serão etapas aprovadas separadamente.


### Sprint paralelo 04 — 01/01 13h55 BRT
[Contrato FIELD-D/E e STORY-C](SPRINT-PARALELO-04-GEOMETRIA-MAPA-HOST.md). FIELD-B-R2, FIELD-C-R1 e STORY-B-R1 aprovados isoladamente. Adaptador Dot B/C corrige coleta sem acesso e limite de mapa com 11/11 provas em B/C/D01 reais (UI sintética), sem release. Novas frentes: geometria circular/poligonal FIELD-D, contrato/validador editorial FIELD-E, host multiquest/cutover STORY-C. A-R1 e Fable F04 continuam independentes. Não alterar main/beta/Firebase ou arte/dados aprovados; integração de campo e expansão regional permanecem os próximos marcos de validação. 


### Sprint paralelo 05 — 01/01 14h54 BRT
[Contrato micro de movimentação local e diário](SPRINT-RANCH-MICRO-05.md), fundamentado em F06 e auditoria real de tools/tt.js/ranch-v3-engine.js. Campo V2 já integrado tecnicamente (2827 frames, duas quests) sem navegador/arte final. MICRO-A scheduler+índice; MICRO-B navegação compartilhada/seguidores; STORY-D interface do diário multiquest; Fable F07 pesquisa combate Guardian/raids. Preservar macro BHVV3, Natures, 13 habitats, origem/atividade/contas/população sem cap, e não migrar engine publicada até prova visual/funcional e aprovação do Midas. FIELD-E segue independente. 


### Sprint paralelo 06 — 01/01 15h15 BRT
[Contrato das sete frentes adicionais](SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md): FIELD-F efeitos/planos, FIELD-G ponte geométrica B/D, FIELD-H perfis de atores, EXP-ART-01 concept regional privado; DECOR-01, CLASSIC-01, TRAIN-01 em paralelo. Midas pediu todas as frentes não conflitantes. [Sala compartilhada de coordenação #4](https://github.com/Piedrooh/trainer-timeline/issues/4): entregas, decisões e perguntas assíncronas, sempre respeitando branches/contratos, sem dados privados, merge ou deploy. Acompanhamento do Dot por polling (não acorda outros agentes automaticamente). Mantém FIELD-E-R2, MICRO-A/B, STORY-D e F07 sem duplicar.


### CON-21 / INPUT-01 — Suporte a controles físicos (pendente)
[Briefing de gamepad](CON-21-GAMEPAD-RANCHO.md), requerido em 02/01 00h28 BRT. Requisito no roadmap, ainda não atribuído: mapear comandos e validar adaptador isolado Xbox/DualSense/equivalentes no rancho, preservando teclado, toque, motor e menus HOME. Não conflitar com EXP-MAP-01 nem com correção noturna em PR #5.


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


### CON-22 — Moveset individual editável (pendente)
Pedido Midas de 02/01, 10h10 BRT: editar até quatro golpes legais de cada Pokémon na ficha individual do Diário de Pokémon, integrar seleção ao Dojo e preservar ajustes por indivíduo/conta após evolução e reabertura. [Briefing e critérios](NEXT-CONCEPTS.md#con-22--moveset-individual-editável-no-diário-de-pokémon). Status: concept a definir; responsável/branch a combinar. Não interfere na revisão visual do Posto ou na atuação atual do Duet; nenhuma implementação, merge ou deploy autorizados por esta anotação.


### CON-23 / PROC-01 — Gerador procedural (piloto isolado)
Midas autorizou a criação da ferramenta em 02/01 às 12h31 BRT. Dot/Codex trabalha em prova privada de terreno costeiro por sementes, com camadas e exportação Tiled; objetivo posterior de expedições que variam entre viagens. [Escopo e critérios](NEXT-CONCEPTS.md#con-23--gerador-procedural-de-habitats-e-expedições). Não altera main, mapas/engine publicados ou escopo atual do Duet. Fonte e arte de estudo privadas.

### FIELD-INT-01 — Entrada contínua em prédios (prova)
Protótipo isolado R16 do Arquivo, efeito aprovado por Midas em 02/01; ajustar soleira/oclusão visual antes de integrar ao Posto moderno. Exterior mantém coordenadas e câmera, sem loading ou troca de cena. Um prédio validado com dados sintéticos, pendente extensão e teste de produção; sem deploy autorizado.


### CON-24 — Introdução com professor e tutoriais (pendente)
Pedido Midas 02/01 13h02 BRT. [Briefing](NEXT-CONCEPTS.md#con-24--introdução-com-professor-willow-e-tutoriais): entrada guiada pela sede com Professor Willow, tutoriais contextuais e opcionais em teclado/toque/gamepad; conservar saves e fluxo de login/Trainer Cards. Concept a definir, responsável a combinar após validação da sede; sem merge/deploy.

### INPUT-01-R2 — Controle físico: navegação do círculo de interação
Midas testou o controle real em 02/01 e apontou dificuldade para selecionar ações de cada Pokémon no círculo de interação, além de ajustes de UI. Dot investiga o fluxo publicado e prepara correção localizada de foco/seleção e confirmação, sem redesenho concorrente de UI; testar Xbox/DualSense, teclado/toque e regressões do Dojo. Branch isolada e autorização de publicação separada.

### CON-25 — Ride e Fly em expedições (pendente)
Solicitado por Midas em 02/01/2027, 13h17 BRT. Montaria e voo com Pokémon compatíveis exclusivamente em expedições; definir controles, física, animações, áreas de acesso e transições seguras. [Briefing](NEXT-CONCEPTS.md#con-25--ride-e-fly-exclusivos-das-expedições). Dependências CON-07/18/23; responsável e branch a definir, sem modificar habitats, UI ou produção agora.

### CON-26 — Pesca e bicicleta (pendente)
Pedido de Midas em 02/01, 13h19 BRT: pesca e avaliação do caso de uso da bicicleta. [Briefing](NEXT-CONCEPTS.md#con-26--pesca-e-bicicleta) registra atividade opcional e análise de mobilidade distinta de Ride/Fly. Responsável, escopo exato e branch a definir; sem implementação automática.

### FIELD-F — Gate permanente de grama alta (02/01/2027, 14h45 BRT)
Requisito de Midas: **não regressar o efeito de grama Ranger já aprovado**. Todas as frentes de mapa devem reutilizar FIELD-F/native-bush: tufo animado de primeiro plano junto aos pés enquanto dentro do patch, oclusão corporal coerente (sem engolir torso), cenário fixo, som/reação de pisada preservados. Antes de entregar, provar frame frontal/perfil/costas, oito direções, entrada/saída e todos os patches novos e antigos, parada e diferentes controles, com comparação visual e teste de regressão. R27 perdeu a reação frontal; R28 corrige em protótipo privado. Esta regra vale para futuras versões e integrações; não autoriza deploy.

### FIELD-CORE-GATE — Contrato unificado e regressões do motor (em elaboração)
Midas confirmou em 02/01/2027 14h46 BRT que **nenhum efeito aprovado pode se perder** em revisões de mapa. Dot prepara gate comum utilizando módulos aprovados, dados por mapa separados de comportamento; validar grama/tufo, SFX materiais, chuva/gotas, água rasa/profunda, pegadas, profundidade, colisão/8 direções/portais e fonte/interiores onde aplicáveis. Matriz Posto/Lago/procedural/Ilha quando integrada, desktop/mobile e população sintética conforme performance. Não confundir fixtures separadas ou teste estático com motor já integrado. Isolado da main e da atual integração da Ilha pelo Duet; nenhuma publicação automática.

### Gate de integração e release — FIELD-CORE-GATE / Ilha R5.2
Antes de juntar a entrega de lancha do Duet: preservar main atual e correções INPUT-03; pacote de revisão `pacote-r5.2/` não pode entrar no cache obrigatório PWA nem na reescrita de HTML do release (teste condicional confirmou que filtros atuais incluiriam 10 arquivos se copiados sem exclusão). Manter a prévia standalone intacta e apenas assets de runtime nos caminhos de produção; validar 0 entradas de revisão em FILES, instalação e reabertura offline do rancho em perfil limpo, navegação ida/volta da lancha e roda de interação com controle. Arte R5.2 aprovada em revisão independente 26/26; esses testes não equivalem a integração de ambiente, áudio, chuva, contas ou PWA. No gate de grama, desligar somente o desenho do tufo em controle negativo: assert visual deve falhar mesmo mantendo material/velocidade aprovados. Isso evita repetir regressão R27. Duet já possui a frente de lancha; não duplicá-la.

### MAP-01 — Modelo reutilizável de autoria de mapas (02/01/2027, 15h04 BRT)
Midas esclareceu que o Posto é o primeiro mapa-modelo para acelerar a criação de todos os demais; a metodologia deve incorporar aprendizados das revisões, não tratar cada mapa como colagem isolada. [Padrão de autoria e dez gates de QA](MAP-AUTHORING-STANDARD.md): perfil urbano/wild, planta funcional, gramática nativa de terreno e bordas, dados/materiais/colisão, exportação Tiled/seed e único motor FIELD-CORE-GATE. Registrar checkpoints duráveis e testes comparativos; R30 é a próxima prova de composição e reutilização do fluxo. Não duplicar a engine, nem iniciar publicação sem autorização.

### Ilha das Marés — primeira expedição, acabamento adiado (02/01/2027, 15h12 BRT)
Midas confirmou que a **Ilha das Marés é a primeira expedição** do PokéRanch, já acessível pela lancha no Lago; a publicação atual foi verificada (main `c7f6e1caa457d07238f809d4be07d10f156623e6`, desktop/mobile emulado ida, interiores, retorno e cache). Trata-se de exploração inicial sem história, missões, prêmio ou save específico, não versão final de expedição. Revisões no roadmap: comportamento de câmera (seguimento, enquadramento, limites e suavidade), zoom, legibilidade em diferentes telas, controles completos (lancha, modal, retorno; INPUT-04 candidato isolado), integração de chuva/sons contextuais/efeitos pelo motor comum, fluidez, acessos, e depois expansão de quests/recompensas conforme CON-07/19. **Prioridade explícita agora: Posto + modelo reutilizável de criação de mapas (MAP-01) e motor de campo. Pausar novas alterações da Ilha; não avançar, publicar ou mergear candidatos de acabamento até nova direção do mantenedor.** Preservar release atual e candidatos isolados; alinhar Duet para não duplicar trabalho.
