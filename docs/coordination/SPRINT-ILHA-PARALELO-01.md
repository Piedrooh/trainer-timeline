# Sprint paralelo 01 — Ilha das Marés e sistemas (01/01/2027)

## Escopo autorizado
Midas pediu divisão de trabalho: Fable nas questões mais complexas, Duet em várias tarefas independentes, Dot na coordenação e revisão. Este sprint é **protótipo isolado**, não aprovação de produção, lore definitivo, integração, merge ou deploy. Preservar a main, beta, 13 habitats, trainer cards, conta/Firebase, Dojo, 3 expedições e Android (tarefa futura).
Base de código congelada para os três trabalhos Duet: main @ bf9b922a05bc4eacc16721989d9de68c0ccf83c0. O Fable continua a própria branch de estudo. Consulte [contrato CON-07A](CON-07A-QUESTS-EVENTOS.md), [Ilha](CON-07-ILHA-DAS-MARES.md), [blockout](CON-07-ILHA-BLOCKOUT.md) e [revisão Fable 01](https://github.com/Piedrooh/trainer-timeline/blob/review/fable-ranger-systems/docs/coordination/ranger-tools/FABLE-REVIEW.md).

## Divisão e fronteiras
| Frente | Branch | Arquivos permitidos | Entrega |
|---|---|---|---|
| Fable F02 | review/fable-ranger-systems | docs/coordination/ranger-tools/FABLE-REVIEW-02.md e subdiretório de ferramentas próprio | 30 nativas prioritárias, linhas do tempo de 3 Pokémon, hipóteses de bosses/co-op |
| Duet D01 | duet/ilha-quest-core | prototypes/ilha/core/** | motor puro, persistência e fixture de mission |
| Duet D02 | duet/ilha-world-map | prototypes/ilha/world/** | mapa navegável original, portas, colisões e dados de entidades |
| Duet D03 | duet/ilha-npc-ui | prototypes/ilha/ui/** | UI de diálogos, objetivos e interações com protótipo simulado |
| Dot | coordination/pokeranch; futura codex/ilha-integration | docs/coordination/**; prototypes/ilha/integration/** após revisão | contrato, QA transversal, auditoria dos reports/diffs, composição em candidato isolado e prévia ao Midas |

Cada Duet cria sua própria branch a partir do SHA main acima; não partir da branch do outro agente, não modificar arquivos fora do caminho indicado, não alterar compartilhados como AGENTS.md, workflow, SW, runtime, assets existentes. Nenhum agente chama serviços externos ou integra dados de contas reais. Dependências locais existentes se necessárias; sem novas dependências sem justificar. Todos usam mocks/fixtures sintéticos e a mesma linguagem da interface do jogo. Entregas: README local, testes e comando reproduzível, lista de arquivos/limitações, SHA e GIF/PNG ou preview local se visual. **O proprietário enviará os briefings; nenhuma atribuição automática ao Duet é presumida.**

## Contrato de interoperabilidade v1 (congelado para protótipo)
O objetivo é que três peças funcionem isoladamente e que Dot faça o adaptador final. Não importar arquivos que outro agente ainda não entregou. Cada equipe cria seus mocks dentro de seu próprio diretório, com o formato abaixo.

- Todos os IDs são strings ASCII estáveis minúsculas com hífens; destino `ilha-das-mares`, quest `ilha-farol`; `runId` distinto por execução; `scope` sintético distinto por conta. Coordenadas de mapa em pixels inteiros, mapa ID separado. `actorId` é identidade de jogador sintético validada pelo host, não identidade do NPC. NPC/alvo é `targetId`. 
- Mapas: `cais-enseada`, `vila-mares`, `mata-nascente`, `observatorio-mare`, `ruinas-guardiao`, `costa-piscinas`, `farol-interior`. O mundo pode adicionar interiores com IDs distintos, mas não mudar IDs congelados.
- Objetivos D01: `pista` dialogue (npc-pescador, vila-mares), `peca-a` inspect (caixa-praia, costa-piscinas), `peca-b` collect (qualquer um de componente-litoral / componente-dive, costa-piscinas; Dive é rota opcional), `restaurar` interact (mecanismo-farol, farol-interior; requer ambas peças), `relato` dialogue (npc-pesquisador, observatorio-mare; requer restaurar). Aceitação explícita por pescador e missão disponível; pista antes das peças; peças em qualquer ordem. Retorno livre e pausa/retomada sem reset. A inauguração inicial restringe interior até peça A/B por entrada interativa, mas o jogador sempre pode sair.
- Recompensa única: `recompensa-farol-v1`, tipo `decorationUnlock`, item `luminaria-maritima`; só demonstração em ledger sintético. Nenhum saldo real, inventário comercial, loja ou drop aleatório. Boss não é requisito para concluir e não entra nesta vertical. 
- Envelope dos fatos verificados pelo host: `{eventId,runId,sequence,type,mapId,actorId,targetId,payload}`. Tipos `accept,dialogue,inspect,collect,interact,pause,resume,abandon,claim`; payload JSON estritamente limitado. Alvos de aceitação/claim: npc-pescador/npc-pesquisador. Regra central: o host confere proximidade/mapa/local e elegibilidade antes de enviar, reducer confere sequência, run, estado, alvo, mapa e deduplicação; nenhum evento de fora da conta pode chegar ao dispatch efetivo. UI nunca cria fatos verificados, apenas intenção `{type,targetId}`.
- Interface D01 sugerida exportada (JS nativo, módulo ES): `createQuestSession({definition,scope,actorId,runId,snapshot})` → `{dispatch(event), snapshot(), view()}`. `dispatch` retorna `{ok,reason?,effects:[]}` e atualiza snapshot em memória apenas se aceito; `view` retorna `{status,steps:[{id,status,text}],rewardClaimable,rewardClaimed}`. `load/save(storage,scope,snapshot)` com namespace `pokeranch-quests-v1:<scope>`, validação e falha explícita. Snapshot JSON-safe versionado (schemaVersion, scope, run, progresso, ledger, event IDs/cursor). Para claims, uma única escrita atômica local de progresso+ledger; em falha, sem sucesso visível, recuperar estado anterior. Documentar limites de eventos e migrações; não alterar save existente.
- D02 exporta `world.json` com `schemaVersion, destinationId, maps[]`; mapa `{id,width,height,entry:{x,y},entities:[{id,kind,x,y}],doors:[{id,x,y,toMapId,toEntry:{x,y},requires?:string[]}]}` e colisão própria documentada (grid + tamanho de célula ou polígonos; escolha testada). D02 não implementa reducer, inventário, UI de diálogo nem batalha. O host resolverá gate de porta por `requires` IDs de passos completos, não por código arbitrário. Sem obrigar Dive/Cut.
- D03 exporta `mountQuestUI(root,{onIntent})` → `{render(view),destroy()}`. Render recebe snapshot de visualização, NPC/interação disponível e texto de diálogo contextual do host, sem tocar storage ou gameplay. Testar mock do view; escolha somente dispara intenção, nunca recompensa. Acessível por teclado/touch, textos legíveis; sem novo menu global.

## Testes que o Dot fará no candidato
1. Mapa e IDs: todos os alvos existem no mapa correto; todas portas/retornos chegam a coordenada caminhável; ciclos e ida/volta; sem requisito de habilidade impossível. 
2. Máquina de estados: aceitar, pista, A e B em ambas ordens, restaurar, relato, claim. Claim antes do relato rejeitado; B litoral e B Dive equivalem; não conceder duas vezes.
3. Repetir callback/id, sequência fora de ordem, alvo/mapa errado, run/conta errada, interação distante; nenhuma progressão falsa.
4. Fechar/recarregar depois de cada passo, claim duplicado, pause/resume, abandono, storage corrompido ou futuro não sobrescrito, falha de escrita não reporta sucesso.
5. UI: teclado e celular, nenhuma mutação espontânea por render, destruição sem listeners extras, foco, leitura de objetivos e retorno livre; map fixtures sem assets privados.
6. Performance: não carregar toda a ilha simultaneamente na experiência real, sem pathfinding por NPC a cada frame; comparar com os testes da engine existente posteriormente. 
7. Revisão de release: somente arquivos autorizados, sem credenciais, sem assets extraídos, sem main/deploy; revisões visuais do Midas antes de qualquer integração.

## Estado 
Fable 01 lido pelo Dot (35b4fd3; dois commits, só documentos/ferramentas). Pontos Guardian são de fuga, não navegação geral. VM compartilhada e 1.695 contêineres Guardian são achados de estudo; tempo, dano, protocolo e semântica de nativas continuam hipóteses. Segunda rodada solicitada, ainda sem entrega. D01/D02/D03 briefings preparados para encaminhamento. Dot verifica a conformidade e resolve discrepâncias antes do candidato jogável.


### Atualização 12h21 BRT
Midas confirmou que encaminhou os quatro briefings. Dot iniciou a preparação do harness de integração em `codex/ilha-integration`, restrito a `prototypes/ilha/integration/**`. Os testes serão primeiro verificados com dados sintéticos, com casos positivos e negativos; execução contra módulos Duet só quando houver entregas revisadas. Não confundir mock aprovado com protótipo integrado aprovado.
Fable reportou que dispõe das ROMs locais, mas não dos ZIPs; pode continuar com as ROMs e sinalizar o que não consegue reproduzir. Pediu ao mantenedor autorização para testes em emulador privado; recomendação do Dot: testar cadência em tela de título e combate quando autorizado e viável. Nenhuma autorização é presumida a partir da proposta do Fable.
Glossário corrigido em [GAMEPLAY-STUDY](ranger-tools/GAMEPLAY-STUDY.md): fuga de Pokémon selvagens não é pathfinding geral. Não alterar o contrato de protótipo durante as entregas.

**Integração futura:** [ILHA-ADAPTER-QA.md](ILHA-ADAPTER-QA.md) registra os pontos de conexão exatos com a engine atual, os eventos a validar e os testes de regressão. O carregador existente pré-carrega todos os mapas; para a região maior será necessário planejar streaming/cancelamento em vez de simplesmente reutilizá-lo. A mudança não faz parte das três entregas independentes.


### Atualização de QA 12h25 BRT
[Testes transversais do Dot](https://github.com/Piedrooh/trainer-timeline/tree/codex/ilha-integration/prototypes/ilha/integration), commit 8090906845a80753d590a04e176dd515ef549324. Somente seis arquivos novos no diretório autorizado; base main intacta. Root reexecutou diretamente os módulos sintéticos no Node: **16 grupos positivos, 5 falhas deliberadas detectadas, zero falhas inesperadas**. Probe UI em DOM simulado detectou duas falhas adicionais; browser real não testado por binário Chromium ausente no runner. Não é prova de funcionamento dos módulos de Duet. Quando chegarem, revisar os diffs, montar adaptador revisado e rodar os testes sobre os módulos reais, inclusive playtest visual. Não bloquear desenvolvimento paralelo.


### Entrega D01 — 12h31 BRT
[Revisão Dot e decisões dos oito pontos](D01-REVISAO-DOT.md). SHA 53bce9e1: 92 testes internos reproduzidos; 16 grupos do harness com D01 real + mundo simulado (após alinhar alvo de controle). Encontradas três falhas complementares de replay de recompensa, história divergente e identidade de save, além de risco conhecido de corrida localStorage. D01-R1 solicitado via briefing ao Midas, mesma branch/diretório. Não aceitar integração antes de corrigir. D02, D03, F02 seguem em paralelo. [Concept de recompensas e decoração](CON-07B-15-RECOMPENSAS-PERSONALIZACAO.md) avançado pelo Dot sem editar protótipos.
