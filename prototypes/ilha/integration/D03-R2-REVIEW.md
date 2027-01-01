# D03-R2 — confirmação explícita de recompensa e lifecycle

Entrega da066c5db9c23f4d90480a356ffabc568f3c69f7, comparada à R1 1a0609b68566bef691e7c67e97c82ff62551744b: 2 commits adiante, 0 atrás; 4 arquivos textuais modificados somente em prototypes/ilha/ui/** (README, mock host, UI, testes). Sem mudanças de assets, previews, produção ou outra frente. Diff e fontes/testes revisados antes da execução.

## Resultado independente

Node v24.24.0, checkout de teste isolado reconstruído de SHAs públicos revisados:
- Palco mock **2/2** (topologia e tecla presa). A suíte Duet declara 49/49; jsdom não estava disponível. Os 47 casos que requerem jsdom não foram reexecutados independentemente. Nenhum pacote novo foi instalado.
- **7/7** d03-r2-route-probes.mjs com D03-R2 + D01-R1 reais e mundo/host/DOM/storage sintéticos. Probes anteriores preservados; só o host sintético do teste envia rewardNotice exclusivamente no próprio rewardGranted durável, com token scope:runId. Inclui as 4 rotas, entrada/saída, pista, pausa/retomada, claim, render/lifecycle, UI emitindo somente intenção.
- **12/12** d03-r2-review-probes.mjs com os mesmos módulos reais e lock sintético. Confirma as três falhas da R1 corrigidas e os casos adicionais:
  * Duas UIs de mesma conta e tentativa realmente apertam Receber; core serializado: grants [1,0], motivos [ok,already-committed], ledger 1, modos UI [ganho,livre]. Só a aba que confirmou a própria concessão recebe rewardNotice.
  * Aba observadora, sincronização após falha local e pagamento na outra aba, troca de conta e volta após falha: nunca comemoram automaticamente.
  * Falha seguida de retry bem-sucedido: carta uma vez. O host passa rewardNotice só quando o próprio dispatch respondeu ok com rewardGranted; não guarda o aviso no save.
  * Mesmo id/sessão deduplicado em renders, troca de sessão e remount no mesmo elemento. Novo root/reload com recompensa já paga e sem aviso transient: silencioso. Mismatch de sessão, aviso malformado ou view sem session: ignorados; aviso válido ainda abre.
  * Resposta obsoleta após onModalChange que troca A→B ou A→B→A, abandono obsoleto, destroy/remount durante callback: nenhuma intenção. Fechamento normal e intenção na mesma sessão preservados.
- **Zero falhas** nos 19 grupos independentes de UI/integração e nos 2 testes específicos do palco. É validação funcional sintética, não certificação de browser/mobile.

## Reproduzir

Em checkout combinado apenas dos diretórios revisados D01-R1 f73045ad851c20696aa9008383534a79f467a6a8, D03-R2 da066c5db9c23f4d90480a356ffabc568f3c69f7 e QA Dot, sem incorporar na main:
~~~sh
node --test prototypes/ilha/ui/tests/palco.test.mjs
node prototypes/ilha/integration/d03-r2-route-probes.mjs
node prototypes/ilha/integration/d03-r2-review-probes.mjs
~~~
Testes R1 anteriores mantidos como histórico, não executar esperando contrato de notice R2 sem ajuste.

## Gating de integração

O host continua autoridade: usar rewardNotice={id:eventId,session:scope+':'+runId} apenas após dispatch local, sob trava/validação de conta, com ok e rewardGranted. Nunca inferir de rewardClaimed, erro, already-committed ou outro evento de sincronização. Não persistir/reemitir aviso após reload; desmontar por scope e descartar respostas async antigas. A UI confia no sinal explícito do host; não é ledger/item por si. O Set de notices via WeakMap por root não tem limite explícito; aceitável para o piloto de uma missão, rever janela/limites se ampliar muito. Não há necessidade de R3 para este recorte.

DOM e teclado simulados não provam layout, touch, DPI, leitor de tela, acessibilidade, Web Locks no navegador, integração com mundo D02 ou host real. Browser real ainda pendente; o mock palco não é D02, e o brilho de 10 frames indexado por 16 continua como defect cosmético conhecido do mock, não alteração do R2. Não publicar arte temporária de origem não registrada. Nenhuma alteração na main, beta, fontes Fable/Duet ou assets. Recomenda-se aceitar D03-R2 para o candidato isolado, não release.
