# D01-R1 — revisão independente da correção

R1 fixo em f73045ad851c20696aa9008383534a79f467a6a8, comparado à entrega D01 53bce9e1bb1c8e6ef444768ad4763970142f3207. Ahead 2, behind 0, 14 arquivos alterados/adicionados exclusivamente em prototypes/ilha/core. Fontes, testes/concurrency, helper de corrida, threads, HTML de teste e README revisados antes de executar. Nenhum código do D01 é copiado para este ramo Dot; nenhum merge/deploy.

## Verificado

Node v24.24.0 em cópia temporária isolada dos fontes:
- Suíte R1 real: **117/117**, inclusive partidas aleatórias 2.000 e prova de 4 threads paralelas. O subprocesso usou armazenamento local sintético em arquivo e mutex de Atomics no ambiente de teste: 150 rodadas de claim e 150 missões inteiras com exclusão, zero efeitos duplicados com trava; no controle sem trava, **131 de 150** rodadas emitiram pagamento duplicado. Resultado do controle é estocástico, não uma garantia estatística de produção.
- Os três probes negativos da D01 inicial agora **3/3 PASS**: replay idêntico produz só 1 rewardGranted / ledger1; save stale divergente recusa e preserva peça A; actorId adulterado recusa como actor-mismatch. Nenhuma alteração da suite para esconder falha.
- QA transversal R1 real + mundo MOCK: **16/16**. O adaptador d01-reviewed-adapter.mjs é só compatibilidade de retorno de load; sua etiqueta identifica a entrega anterior, portanto use o mesmo conteúdo com rótulo explícito R1 em checkout isolado.
- R1 + D03 inicial real + host/storage/DOM sintéticos: quatro rotas completas continuam passando, inclusive pausa/retomada, um único registro de ledger. Os três negativos iniciais da própria UI permanecem (D03-REVIEW.md).
- Nova evidência de integração: d01-r1-d03-probe.mjs retorna falha no D03 inicial. Dois hosts recebem o mesmo claim sob lock sintético e R1 emite somente a recompensa da aba A; a aba B recebe {ok:false,reason:'already-committed',effects:[]} e acompanha o save (rewardClaimed=true). As duas views D03 transitam para data-ilha-ui=ganho, pois a UI usa virada false→true em vez do efeito autoritativo. **Ledger correto; celebração duplicada.** Host deve rebaselinar view/ignorar animação em already-committed e sincronização externa, ou D03-R1 aceitar token explícito de celebração emitido exclusivamente do rewardGranted confirmado pela aba atual. Não inventar recompensa no renderer.

## Bloqueios/gates restantes

- Trava por conta é indispensável. R1 exporta withAccountLock({locks,scope,signal?},task), não a aplica automaticamente dentro de dispatch/save. Host deve serializar reabertura de sessão/validação de contexto, commit e recomeço sob a mesma trava e nunca aguardar rede/usuário dentro. Sem disponibilidade da Web Locks no browser, comportamento seguro é somente leitura, motivo lock-unavailable. Não publicar modo fallback destravado. O teste de threads prova um mutex simulado, não navigator.locks do navegador.
- R1 protege rollback de escrita após concorrente na maioria das intercalações testadas; confirmação por read-back não é CAS, e ainda depende da exclusão entre todos os escritores. localStorage não é autoritativo online.
- Snapshot schemaVersion 1 mudou de formato (past em vez de previousRunId); R1 recusa saves de D01 inicial como corrompidos, sem overwrite. Adequado apenas enquanto não houve persistência real; versão/migração do namespace deve ser definida antes de qualquer deploy e não confundir fixture sintética com estado de usuário.
- Gerar eventId único (curto, <=64 caracteres) e runId novo; não concatenar arbitrariamente IDs já de 64 chars. Scope mapeado deterministicamente, sem dados reais nos testes. Limite de 64 abandonos e janela de 128/256 IDs documentados: avaliar solução antes de produção para não bloquear opcionalidade indefinidamente. Uma missão por conta continua recorte, não engine completa de múltiplas quests.

### Reproduzir

Em checkout isolado combinado, após revisão de D01-R1, D03 e Dot:
~~~sh
node --test "prototypes/ilha/core/tests/*.test.js"
node prototypes/ilha/integration/d01-review-probes.mjs
node prototypes/ilha/integration/qa.mjs --adapter ./prototypes/ilha/integration/d01-reviewed-adapter.mjs
node prototypes/ilha/integration/d03-review-probes.mjs
node prototypes/ilha/integration/d01-r1-d03-probe.mjs
~~~
Os dois últimos ainda falham na UI inicial conforme documentação, não por falha de ledger R1. Dependências reais, D02, integração de mapa, browser Web Locks, layout/touch/foco real, Android físico e jogo publicado **não testados**. Aprovar R1 para candidato isolado com regras de trava/efeitos, não para release.
