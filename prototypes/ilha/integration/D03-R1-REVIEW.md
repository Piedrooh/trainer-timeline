# D03-R1 — revisão independente e integração de confirmação

Entrega D03-R1 @ 1a0609b68566bef691e7c67e97c82ff62551744b, comparada a D03 @ 96a17c488743d87fe34cea58ab4ecc4fd569f5c1: 3 commits adiante, 0 atrás, 7 arquivos modificados somente em prototypes/ilha/ui/**. Nenhum asset ou preview alterado nesta R1. Não copiar ou redistribuir arte preexistente de origem incerta. Nenhum merge/deploy.

## Verificado independentemente

Node v24.24.0 em cópia isolada dos fontes, após ler diff/código/testes:
- Palco do Duet **2/2**: topologia do palco mock e tecla presa após diálogo (novo).
- O Duet declara 38 testes; os outros 36 dependem de jsdom, indisponível nesta execução. Não instalar nem executar pacote novo; Chromium continua indisponível no ambiente. Sem teste browser, Android físico, render ou touch nativo. 
- Sete probes independentes anteriores d03-review-probes.mjs com D03-R1 real + D01-R1 real: **7/7**, inclusive os 3 defeitos originais (virada sem reivindicação, clique suprimido reabrindo texto, callback de controle obsoleto após destroy), foco simulado e as 4 rotas de peças. Isto confirma a melhoria no lifecycle; não confirma a interface no navegador.
- Sete probes novos em d03-r1-review-probes.mjs com D01-R1 real @ f73045ad851c20696aa9008383534a79f467a6a8, D03-R1 real, mini DOM, storage, host e lock sintéticos: **4 PASS, 3 FAIL** (aba concorrente, claim falho e posterior resolução externa, reentrada com troca de sessão).

## Provas positivas dos novos casos

1. Aba observadora que não apertou Receber, mesma conta/run, atualização após reivindicação externa: nenhuma celebração (R1 corrigiu).
2. Escrita de recompensa falha: ledger não concede, resposta write-failed, permanece claimable; toque posterior válido na mesma sessão, sucesso real, comemora uma vez.
3. Escrita falha na conta A; view muda para conta B já paga com session distinto; retorno a A após pagamento externo: nenhuma celebração devido reset de contexto.
4. onModalChange notifica entrada/saída de conversa uma vez, fechamento antes da intenção; intenção tem somente type/targetId.

## Defeitos R1 ainda reproduzíveis

| Probe com os módulos reais | Resultado observado | Correção |
|---|---|---|
| Duas UIs da mesma conta e mesma execução realmente clicam Receber; core serializado sob lock sintético, mesma sequência/eventId. | Core retorna grants [1,0], reasons [ok,already-committed], ledger=1, mas **ambas** as UIs entram em ganho. | O latch pedida prova intenção local, não confirmação **desta** gravação. Exigir sinal explícito do host correlacionado ao claim real, originado de recompensa persistida (rewardGranted). Aba atrasada ou evento externo atualiza ledger/progresso sem festa. |
| Claim local falha write-failed e host mantém rewardClaimable true; outra aba paga depois, mesma session. | Pedido antigo permanece pendente e uma atualização externa entra em ganho, mesmo sem efeito autorizado local. | Invalidar/encerrar pedido no retorno de falha ou already-committed; controlar confirmação por token/ID do pedido. Novo retry recebe novo token. |
| onModalChange(answer) fecha diálogo em sessão A e callback sincronamente renderiza B na mesma montagem. | Depois do callback, escolha antiga de A emite claim contra B. | Capturar geração/session antes de invocar callback, revalidar antes de emitir intenção. Em integração, destruir/remontar ao trocar scope, limpar estado host e descartar resposta async obsoleta. |

Os dois primeiros probes enviam effects e claimResult como contexto ilustrativo do host; D03-R1 não possui API que os consuma. Não presumir que isto já é novo contrato. O latch UI recebe somente a intenção, não o resultado durável. A decisão deve vir do Dot: sinal opcional explícito de recompensa (token único + contexto da sessão/execução e sucesso confirmado; deduplicado) ou adaptador que rebaselina view de observação/falha sem mostrar carta. Em nenhum caso efeito visual deve conceder item ou saldo. O terceiro caso é mitigado por remount obrigatório ao trocar scope, mas a promessa de reset via session não cobre reentrância.

## Reprodução

Em checkout combinado **isolado** com fonte revisada D01-R1, D03-R1 e Dot:
~~~sh
node --test prototypes/ilha/ui/tests/palco.test.mjs
node prototypes/ilha/integration/d03-review-probes.mjs
node prototypes/ilha/integration/d03-r1-review-probes.mjs
~~~
Último retorna 1 enquanto os três negativos persistirem. Fake DOM não testa layout, DPI, foco real, acessibilidade, atalhos nativos ou hit-testing. Provas têm entradas e storage sintéticos.

A correção de tecla presa só cobre palco mock e callback de bloqueio: ainda deve integrar limpeza de teclas/joystick/ponteiro ao abrir/fechar/falha/troca de contexto. O bug visual do brilho no mock (%16 em 10 frames) permanece inalterado; arte definitiva e prova mobile continuam pendentes. Sem mudanças nas branches do Duet ou produção. Aprovar o recorte isolado com ressalvas, não release.
