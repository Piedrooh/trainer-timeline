# STORY-C — revisão Dot (01/01/2027, 14h31 BRT)

Entrega `duet/story-host-v2` @ a10763129b2bf6e7d6f24d626332e9de5e6011c1. Diff 4 commits, 25 files somente prototypes/story/host; sintético, sem cópia de módulos, dados reais ou produção. Pins V2 STORY-B-R1, D01-R1, D03-R2, FIELD-B-R2, FIELD-C-R1. Dot reexecutou 88/88 testes Node24.24, módulos reais e DOM mínimo: 19 abas, 11 lugar, 12 paralelo, 12 bordas, 14 F04, 20 corte. Dois testes worker/disk não reexecutados no ambiente read-only, Duet reporta 90/90. Sete cenários F04 passam, 64 missões simultâneas do catálogo e sem cap do host. Gate/retorno físicos B reais, V1 fenced C real, freeze e recusa, retry, marca corrupta, old unfenced V1 limitação conhecida. Navegador/Android/rede não testados.

## STORY-C-R1 solicitada
1. Troca A→B antes tick/sync: A aceita side-espinhos; após identidade mudar, `scene('mata-teste')` retorna objeto A e `journal()` usa montagem antiga. Revalidar identidade/actor/session em toda API pública de leitura/evento (`scene, journal, zone`, status e afins onde houver dados privados). Enquanto dessincronizado, projeção vazia/segura até remontar. Não mostrar A a B.
2. Interação aguardando lock: mesmo target ID/type elegível numa quest em mapas A/B distintos, inspect no A enquanto lock ocupado, mover a B antes de liberar. Verificação no lock compara role/quest mas não event.mapId original; grava etapa A incorretamente. Fixar mapa/target/action/step/quest/session/run antes espera e comparar todos com estado autoritativo dentro lock; recusar troca de mapa mesmo se ID reaparece. 
3. Preservar 90 testes existentes, adicionar contraprovas A/B troca de identidade sem tick e mudança de mapa durante espera. Sem mudanças B/C ou produção.

## Oito decisões README
- Session por montagem de conta é correta, guardar run/quest em cada ação e validar em lock.
- Lista de diário via journal/command, nova UI futura sem alterar D03-R2.
- `requiresSteps` nomes simples mapeados para requisito namespaced de missão + etapa/flag; FIELD-E valida editorialmente.
- Água funda: adapter Dot 2de4a07 já corrigiu (11/11), STORY-C inclui action na query. Adapter atual é D01 de uma quest, ignora action e não é plug-and-play para V2/mixed; Dot deve compilar mapa+target→ações exatas permitidas a partir do catálogo V2 validado e diálogo idle autorado, aceitar somente ação registrada pelo host (não UI), accept/claim/dialogue→LOS e inspect/collect/interact→LOS+material. Preservar posição, bounds e retorno, rejeitar ação desconhecida; não reabrir B por isso.
- Campanha por flags/prerequisitos, sem contador único nem cap arbitrário.
- Porta física precisa intenção+progresso durável, retorno separado e livre.
- Um target compartilhado, um fato/quest por ação; múltiplos efeitos só se explicitamente autorados depois.
- Escolhas com flags por alternativa permanecem futuro, quando enredo STORY-A for aprovado; não inventar regra nem migração.
 
**Cutover:** em estreia sem V1 real, V2 direto. Fence em ambiente de teste usa contas conta-teste; legacyExcluded é afirmação não verificação. Não migrar real sem invalidação de código pré-fence, cache/abas, congelamento sob locks e V1 preservada; desmontar host/portões V1 após corte. Nenhuma autorização de release. 

**Contraprovas exatas:** `scene()` A conta-teste-a/jogador-a, `await s.talk('npc-pastora','Eu ajudo')` ativa side-espinhos; atribuir s.who=B antes sync/tick faz `host.scene('mata-teste').find(id==='espinho-a').present` true indevido; journal session conta-teste-a:m1 e linhas incluindo run A. Esperado default/empty sem dados A. Para lock, clonar CATALOG e acrescentar em main-sino.steps `{id:'olhar-outro',type:'inspect',targets:['tronco-oco'],mapId:'torre-teste',requires:[],text:'Outra pista'}`; criar scene/rooms; aceitar npc-sineira, ir tronco-oco em mata-teste x56,y56 level0; segurar s.key2 e chamar worldFact inspect; mover a torre-teste x136,y40 e liberar. Sai ok:true stepCompleted olhar (event.mapId mata-teste), esperado recusa e raw inalterado. Evitar recursão de remontagem em chamadas scene do world. 

### Adaptador multiquest Dot — 14h36 BRT
[Relatório e provas](https://github.com/Piedrooh/trainer-timeline/blob/812a0a87d6a5c90f8d9eceeba0dd67e111819333/prototypes/ranger-field/integration/STORY-INTERACTION-ADAPTER.md), QA HEAD 812a0a87d6a5c90f8d9eceeba0dd67e111819333. Três paths de integração próprios. 6/6 novas provas com STORY-C inicial a107631, STORY-B-R1, B-R2, D03-R2 reais/DOM mínimo: alvo misto na margem oposta permite conversa/aceite/claim registrado, recusa inspect não registrado e collect sem Dive sem alterar save, Dive legítimo coleta e paga uma vez, replay/reload sem notice; inspect/interact registrados verificam habilidade e retorno emergencial bloqueia; fonte/alvo/bounds ou diálogo não cadastrados recusados. 11/11 adapter V1 e FIELD-03 V1 3055 frames/181917 draws rerodados e passam. Não corrige as duas regressões internas de STORY-C; R1 Duet ainda pendente. Não migrar dados reais/merge/deploy.


### STORY-C-R1 aceita isoladamente — 14h46 BRT
HEAD c4933aa638b08861f5773a60bd09fd3a5e752739. 2 commits, 5 paths exclusivamente story/host. Dot executou 100/100 testes (88 antigos +12 novos) Node24/5 módulos reais pinned/DOM mínimo; dois worker/storage em disco não rerodados por read-only, Duet reporta 102/102. Regressões de troca A→B, logout, mesma conta actor diferente, scene/journal/status/zone/gates sem remontar/escrever e efeitos antigos removidos; lock wait mapa diferente V1/V2, stale botão/diálogo e mudança step/run/quest todos passam. Midas informado que pode fechar módulo.
 
Host de integração deve chamar sync/destroy/remount de forma síncrona com troca de identidade para remover UI/mundo já desenhados, nunca esperar próximo frame; leitura antiga fail-closed antes disso. Preservar fence V1/V2, estreia V2 sem V1 se possível; sem navegador móvel/storage real ou autorização de migração/deploy. Adapter QA V2 812a0a87 deverá ser revalidado com R1 na prova conjunta, não presumir nova prova dinâmica apenas por testes unitários.

Complemento 14h47: 3/3 contraprovas originais reexecutadas (scene e journal A→B antes sync, sync imediato sem recursão, mesmo alvo mapas x56/y56→x136/y40 rejeita map-changed e raw inalterado; nova interação legítima em B avança só olhar-outro). Total 103 provas independentes contando suite+custom. Interface R1 compatível por leitura de código com adapter 812a0a87; reexecução conjunta encomendada. 
