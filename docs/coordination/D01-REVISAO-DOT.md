# D01 — revisão independente Dot (01/01/2027, 12h31 BRT)

Entrega: [README D01](https://github.com/Piedrooh/trainer-timeline/blob/53bce9e1bb1c8e6ef444768ad4763970142f3207/prototypes/ilha/core/README.md), SHA 53bce9e1bb1c8e6ef444768ad4763970142f3207. Compare com base congelada bf9b922a05bc4eacc16721989d9de68c0ccf83c0: 2 commits à frente, 0 atrás, 17 arquivos adicionados exclusivamente em `prototypes/ilha/core`. Código ES puro, sem dependências, sem alterações na main/beta/Firebase, sem assets privados. 
**Status:** D01 funcional como recorte isolado, mas não aprovado para integração até R1; as frentes D02/D03 permanecem livres. 

## Reexecução
- Dot revisou fonte/testes e reproduziu 92/92 testes do Duet com Node 24.24.0, inclusive simulação de 2.000 execuções aleatórias.
- Harness do Dot contra D01 real + mundo fixture simulado: 15/16 antes de alinhar a intenção de pausa (o contrato deixava o target aberto); 16/16 após usar ID de quest, como implementado pelo D01, sem modificar o código D01. Não é playtest de mapa/interface real.
- Sem browser/Android, mapa D02 e interface D03 ainda pendentes; testes de duas abas do Duet cobrem interleavings modelados/sequenciais, não concorrência real em browser.

## Oito decisões de contrato (D01)
1. **Controle:** `pause/resume/abandon` usam targetId = questId `ilha-farol`. Host valida a sessão/mapa ativo. Sair de mapa não abandona; retomar usa mesmo run.
2. **Sequência:** começa 1, avança só após fato aceito; não repetir ID ou sequência como evento novo.
3. **Status:** `objectivesComplete` é efeito; estado segue para rewardPending; view com available/accepted/active/paused/rewardPending/completed/abandoned. Passos locked/available/done; UI não permite progressão enquanto paused.
4. **Conta no envelope:** actorId/runId são vinculados, mas apenas host autentica conta e valida mapa/posição; não confiar no payload externo.
5. **Scope real:** não sanitizar substituindo caracteres por hífen (poderia colidir). Para protótipo usar IDs sintéticos; na integração mapear identidade real de conta determinística e injetiva no domínio necessário, por exemplo digest SHA-256 em hexadecimal de representação canônica com domínio de namespace. Fixar e testar migração, sem expor conta ou alterar save antigo. Scope, actor e run permanecem separados; run/event IDs frescos.
6. **Uma missão por conta:** aceito exclusivamente nesta vertical. Antes de expandir, definir V2 com múltiplas quests por scope, ledger independente e migrador validado, sem apagar V1. Não alterar o formato agora durante D02/D03.
7. **Abandono:** recomeça com novo runId e prêmio ainda não concedido, coerente com opcionalidade. Host sempre gera runId único; conservar histórico/deduplicação quando expandir.
8. **Fixture:** pista antes de peças (A e B em ordem livre), alternativa B litoral/Dive, boss não faz parte da primeira vertical, campos de definição explícitos e strict. Uma definição só, repeatPolicy once, policy any; outros tipos entram numa versão posterior, não conceder prêmio silenciosamente.

## R1 — três falhas reproduzidas, correção solicitada via Midas
A suíte complementar demonstrou:
- Dois clientes sequenciais partindo do mesmo snapshot e usando mesmo claim eventId (padrão do README) retornam ok e efeitos rewardGranted/questCompleted em ambos, apesar de uma única entrada de ledger. `save` idempotente (snapshot textual igual) devolve ok; session não distingue gravação nova e replay.
- Em sessões em memória com save em lote, IDs determinísticos coincidentes permitem que um cliente atrasado salve caminho divergente posterior: um B e um A ocupam o mesmo ID/seq, depois novo fato leva ao save aceito; histórico de fato/passo anterior pode mudar. Exigir continuidade real, não só o último ID coincidente. Proteger também progress, ledger e metadados.
- Snapshot formalmente válido com actorId alterado no mesmo scope/run é aceito no save; pode bloquear reabertura do dono original. Verificar metadados imutáveis de run/quest/revision/actor/scope antes de aceitar continuidade.
- Risco separado e conhecido: readback falho + rollback `putBack` pode apagar gravação concorrente. LocalStorage não tem CAS/lock; usar lock por conta no host, reler e validar antes da operação, fallback não promete atomicidade inter-aba. Não testar com conta real.

**Diretriz de correção:** D01-R1 na mesma branch, só core, preservar contrato/API; adicionar testes de replay de efeito, divergência, troca de identidade e concorrência. Efeito visual só após commit novo; duplicata não deve pagar nem animar pela segunda vez. Normalizar idempotência no host ao retomar. Run/event IDs globalmente únicos por execução e evento real. Não implementar V2 ainda. Nenhum merge/deploy; avaliar novamente após entrega do R1 e testar D01/D02/D03 em ambiente isolado.

**Testes reproduzíveis da revisão:** [D01-REVIEW.md](https://github.com/Piedrooh/trainer-timeline/blob/048e3e06c24dcbd6fadc093e2506f0ba500eb235/prototypes/ilha/integration/D01-REVIEW.md) e probes em `codex/ilha-integration` SHA 048e3e06c24dcbd6fadc093e2506f0ba500eb235. O adaptador usa D01 em checkout isolado; nenhum arquivo do core foi copiado à branch de integração. Probes retornam código 1 intencionalmente enquanto falhas estão presentes em 53bce9e1. Midas confirmou que encaminhou o R1 às 12h32 BRT.

## D01-R1 — revisão 12h44 BRT
Entrega f73045ad851c20696aa9008383534a79f467a6a8; diff R1 2 commits, 14 arquivos apenas no core. [Relatório QA e testes](https://github.com/Piedrooh/trainer-timeline/blob/17105219c77194b3e41dcbc8552aeda18267e03f/prototypes/ilha/integration/D01-R1-REVIEW.md). Dot reproduziu 117/117 testes reais do core, 3/3 probes corrigidos e 16/16 grupos do harness com D01 real e mundo simulado. Quatro threads, 150 rounds de claim e 150 de missão; mutex sintético evitou efeitos duplicados (controle sem lock 131/150), não representa browser Web Locks real. Core agora distingue replay already-committed sem efeito, rejeita história divergente e actor alterado. **Aceito para protótipo isolado, não publicação**; host lock obrigatório, revisão browser ainda pendente. Forma de snapshot alterada dentro da versão de protótipo: V1 anterior não pode ser sobrescrita silenciosamente; antes da produção versionar/migrar; nenhuma conta real foi gravada.
Novo probe D01-R1+D03: core emite um único rewardGranted e ledger único, mas D03 festeja atualização false→true também na aba stale. D03-R1/host deve usar sinal explícito do efeito durável da própria ação, nunca inferir por snapshot. A integração não começa antes da nova engine de campo e revisão D03.
