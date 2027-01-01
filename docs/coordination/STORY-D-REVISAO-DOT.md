# STORY-D-R1 — revisão Dot (01/01 15h18 BRT)

Entrega issue [#4 comentário](https://github.com/Piedrooh/trainer-timeline/issues/4#issuecomment-8287686961), SHA 8ca20dbc8de7588b1793fd129ad369c2f96af805, branch duet/story-journal-ui. Initial 2c98f4f, nova revisão altera só telas/README, código/testes idênticos. 29 paths exclusivamente journal com UI original, fixtures e SVG previews estáticos. Duet reporta 43/43 Node22, jsdom e Node24; Dot reexecutou **43/43** Node24.24 com DOM mínimo, STORY-C-R1/B-R1/D03-R2/FIELD-C reais. Não testou navegador interativo/touch físico/abas/disco real/leitor de tela. Midas considerou proposta visual genérica conforme relato Duet; não aprovar/tentar publicar. 

Decisões na sala: region `places` read-only do catálogo; não alterar host só para mapId. Novo rótulo Abandonar, D03 atual preservada, intenção única. 

## R2 (junto da revisão visual)
Duas contraprovas com host real: abrir Abandonar `ponte` 2/4, em outra aba completar 2 etapas restando, mesmo run rewardClaimable=true. A) s.acompanha() sync, confirmação permanece; B) host.sync sem rerender e confirmar, envia abandon indevidamente, grava abandoned e perde progresso completo não recebido. Esperado: nenhum comando, raw sem alteração, confirmação fecha ao sincronizar. Centralizar `canAbandon(q)=q.can.abandon && !q.rewardClaimable` em desenho, invalidação de modal e rechecagem depois sync em `pede`; regressões com host real. Não alterar STORY-C ou D03. [Revisão encaminhada direto na issue](https://github.com/Piedrooh/trainer-timeline/issues/4#issuecomment-8287727923).

Próxima prova interativa após redesign: pequeno portrait + desktop, duas quests, objetivo de A→B e região atualizada, pausa independente, confirmação cancel/reopen, troca conta com ação pendente e foco/modal/notice antigos removidos. Não substituir usuário aprovação visual por testes. Sem merge/deploy, sem material privado no GitHub.
