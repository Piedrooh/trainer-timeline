# STORY-B — Revisão Dot (01/01/2027, 13h33 BRT)

Entrega `duet/story-quest-v2` @ c62a78e09412082fda13d2b3b20f1b9116e87413. Base main bf9b922a05bc4eacc16721989d9de68c0ccf83c0; 3 commits, 28 arquivos exclusivamente prototypes/story/progression. Sem alterações de D01/D03/FIELD/main/beta. Contrato SPRINT-STORY-PARALELO-03.

Revisão independente: Node 24.24.0, D01-R1 f73045ad real de estudo e V2 com fixtures sintéticos: **67/67 testes passam, 0 skips**. Inclui 20.000 comparações adulteradas V1, 400 migrações aleatórias, 300 campanhas V2 (14.112 fatos aceitos, 213 conclusões), 4 threads × 40 campanhas: 0 duplicatas com trava em 1.010 disputas; controle sem trava duplica em 40/40. Sem browser físico, conta real, Firebase ou integração.

Contraprovas adicionais: 4/9 passam, 5 falham (quatro problemas, duas ordens do mesmo caso). Passam duas main + duas side, pausa/reload, concorrência V2 (uma recompensa), isolamento/entrada inválida, migração normal e prêmio único por revisão de catálogo.

## STORY-B-R1 solicitada
1. **Migração/cutover:** migrar V1 rewardPending, manter ambos os hosts com trava e fazer claim na V1 e V2: ambas emitem rewardGranted do mesmo prêmio/run/seq7, ledger de cada versão com um prêmio. Ordem inversa também duplica. Só nova chamada migrate acusa v1-changed. Próxima V2 deve revalidar V1 sob as duas travas ordenadas V1→V2 e recusar mutação após divergência; documentar que não pode impedir aba velha V1 que escreva depois de V2 sem um fence/corte do host. Não modificar D01-R1. Host futuro deve desativar V1 para a conta antes de migrar, impedir rotas/escritas concorrentes e recusar ambas em divergência até resolução explícita; sem perda de save nem pagamento repetido. Não tratar V2 como pronta para produção.
2. **Continuidade:** refresh aceita snapshot de revisão maior que mantém prefixos ledger/flags mas regride progresso de 3 etapas para 1. Validar continuidade monotônica por quest/run, inclusive compactação, troca de catálogo/tentativas legítimas. Recusar divergente sem sobrescrever. 
3. **Identidade:** três abandonos compactam histórico, antigo runId volta a ser aceito com sequência 7. Replay exato seq1 já é barrado; o ledger não duplica prêmio pago, mas identidade de tentativa não pode ser reciclada. Usar política explícita de ID único verificável e compatível com retenção limitada.
4. **Objetivo:** selectQuest aceita e grava seleção de run outdated, apesar de regra apenas abandono. Rejeitar seleção e limpar destaque obsoleto conforme regra de revisão, sem progressão.

Manter 67 testes e novas contraprovas. Branch exclusiva STORY-B. Preservar V1 sem escrita, locks por conta e efeitos somente de commit próprio; revisão de catálogo não pode inventar flags retroativas. Limites 64 missões e 32 capítulos são do protótipo, expansão futura exige testes de capacidade, não aumentar arbitrariamente. Host FIELD-C ainda V1 para piloto isolado; V2 requer adaptador posterior, depois da revisão e decisão de migração.
