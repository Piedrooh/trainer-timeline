# D01 — revisão independente do motor de quests

Entrega revisada: duet/ilha-quest-core @ 53bce9e1bb1c8e6ef444768ad4763970142f3207; base congelada bf9b922a05bc4eacc16721989d9de68c0ccf83c0. Comparação: 2 commits, 17 arquivos novos, todos sob prototypes/ilha/core/**. Só JavaScript, testes, documentação e fixture JSON; nenhuma dependência, ativo reservado, música, configuração de release ou alteração de produção.

## Executado (Node v24.24.0)

1. Em cópia temporária isolada dos arquivos revisados, node --test "prototypes/ilha/core/tests/*.test.js": **92/92**, incluindo teste determinístico de 2.000 partidas aleatórias.
2. Dot QA com D01 real e **mapa MOCK**, antes do alinhamento: 15/16; única recusa foi pause com targetId npc-pescador. O contrato deixou esse alvo aberto; README D01 escolheu ilha-farol. Mudamos somente a fixture sintética para respeitar essa escolha em pause/resume/abandon. O adaptador desembrulha load com sucesso, preservando a falha explícita; save e createQuestSession são os originais, definição é fixture do D01.
3. Dot QA após alinhamento: **16/16**, dos quais os 2 grupos de mundo e o host de proximidade são ainda sintéticos. Mock integral: 16/16 e 5 negativos detectados. Isso não testa D02, D03, integração real, UI/browser, Android físico ou serviço online.
4. Três negativos adicionais reproduzidos separadamente em D01, abaixo. Não são mascarados pelo resultado anterior.

Para reproduzir, combine apenas os diretórios autorizados de D01 e Dot em checkout **isolado** após revisão; não faça merge em main/beta. Este ramo de QA NÃO inclui D01. Execute:
~~~sh
node --test "prototypes/ilha/core/tests/*.test.js"
node prototypes/ilha/integration/qa.mjs --adapter ./prototypes/ilha/integration/d01-reviewed-adapter.mjs
node prototypes/ilha/integration/d01-review-probes.mjs
~~~
Sem D01, os comandos dependentes de D01 não se aplicam; use qa.mjs --self-test para o mock. O último comando sai com código 1 enquanto um dos três riscos persistir.

## Riscos demonstrados / pendências de integração

| Prova em Node (storage sintético) | Impacto | Recomendação |
|---|---|---|
| Duas sessões persistentes desatualizadas, ambas enviando exatamente o mesmo claim ID runId-ev-7 seguindo o README, em sequência. Ambas retornam ok e emitem rewardGranted / questCompleted, ledger permanece 1. | Recompensa durável não duplica, mas efeitos de concessão duplicam entre abas (animações ou consumidores futuros). | Idempotência de efeitos pelo ID persistido; recarregar sessão sob lock; não usar efeito como fonte de verdade de item. |
| API manual: aba A grava peça A seq3; aba B partiu do snapshot anterior, escolhe peça B com o mesmo ID seq3 e A seq4 em memória; save aceita e substitui histórico já persistido. | Histórico divergente não detectado se os IDs forem determinísticos iguais por sequência. | Identificadores de fatos realmente exclusivos, serializar escrita/reload; não usar batch stale. Conferir invariantes/história antes de gravar. |
| Public save com snapshot estruturalmente válido, mesma conta/run/cursor legítimos, porém actorId trocado. Save aceita e substitui actorId. | Abre sessão seguinte com erro actor-mismatch; quebra invariantes da sessão, mesmo sem mudar a chave de conta. | Comparar actor/quest/revision e invariantes do run já persistido; não aceitar mutação de identidade. |

Além das provas, há limitação conhecida da ausência de lock em localStorage: o teste D01 de duas abas usa operações sequenciais; não valida interleaving real. O rollback putBack após releitura ruim pode apagar escrita de outra aba. Usar exclusão por conta (navigator.locks ou equivalente) e reabrir estado antes do dispatch; revisar comportamento no navegador e garantir que rollback não sobrescreve escrita válida de outrem. Não é teste de autoridade online.

## Oito pontos em aberto

1. Controle: targetId ilha-farol; host valida mapId e contexto.
2. Sequência estritamente contígua, só avançada se aceite durável; confirmado.
3. status/steps exatos documentados em D01; pause deixa etapas como disponíveis na view, mas dispatch bloqueia, portanto UI deve desabilitar interação pela flag status.
4. Conta/quest ausentes do envelope: host deve resolver scope/quest e validar actorId, runId antes do reducer; não confiar em cliente remoto.
5. Scope real contém dois-pontos e não passa no ID. Usar codificação determinística com namespace (ex.: hash SHA-256 minúsculo do scope original); não simplesmente remover caracteres.
6. Uma missão por conta e uma revisão: adequado apenas a este piloto. V2/migração antes de múltiplas missões/rewards; não sobrescrever save maior.
7. Abandono recomeça com novo runId; gerar ID realmente novo (D01 guarda execução anterior, não todo histórico).
8. Campos adicionais da definição e exclusão de boss concordam com o recorte de piloto. Não interpretar como lore final.

D01 é útil para o candidato isolado, mas os riscos acima são bloqueios de publicação real até correção/integração. Nenhum arquivo de D01 foi alterado ou copiado para a branch de QA.
