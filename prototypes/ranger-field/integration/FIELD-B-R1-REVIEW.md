# FIELD-B-R1 — contraprovas independentes

Candidato `b3774d39cce14c19a0ab1aae265b049e8ec2e32f`, anterior `6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4`. Diff 9 arquivos somente em motion/; módulos/testes revisados antes de execução. Node 24.24.0, checkout temporário isolado, sem dependências ou navegador.

## Reproduzir

No checkout de estudo, com motion/ do SHA R1:

```sh
node --test "prototypes/ranger-field/motion/tests/*.test.js"
node prototypes/ranger-field/integration/field-b-probes.mjs
node prototypes/ranger-field/integration/field-b-r1-extra.mjs
```

Resultados: **103/103** suíte original; **14/14** contraprovas anteriores (sem modificação); extra **3/6 PASS**, três falhas novas localizadas. Todos os 4 FAIL anteriores do corredor indevido são corrigidos. O adaptador e o fiscal genérico continuam com as diferenças de tempo/porta documentadas no relatório anterior.

## Passes adicionais

- Margem ordinária do outro lado do rio não adquire Dive. `restored:true` com safePoint válido na margem original concede corredor, não altera abilities e expira quando o pé volta à margem segura.
- `returnDoorId` desconhecido no mapa é recusado. Restauração com ID conhecido validado pelo host dá retorno uma vez; nova entrada não herda capacidade. O próprio campo não prova identidade de conta/sessão ou que a porta salva é legítima. Host deve restaurar isso de estado durável associado à conta, mapa, run e geração de sessão; não aceitar da UI.
- dt NaN não cancela rota, dt finito extremo limitado, alvo inválido preserva rota.

## Três correções estreitas sugeridas para R2

1. **Reentrância:** dentro de `canPassQuestGate`, `setBlocker('wall', rect)` devolve busy; `setBlocker('wall', null)` devolve ok true e remove o obstáculo, contrariando o isolamento documentado. A ordem de setBlocker verifica rect===null antes de busy. Mover o guard busy para antes de qualquer mutação e testar delete.
2. **safePoint inválido:** a leitura aceita ponto em coordenadas dentro da área mas sobre um sólido. Exemplo mapa river 10×5, material f profundo nas colunas 4–5, safePoint x24,y40 sobre parede em linha 2, coluna 1; start restaurado x136,y40. Campo abre, status.returnPermit=[] e moveTo(x24,y24), que seria margem livre, fica partial. Validar safePoints contra footprint e mapa sem habilidades, garantir região alcançável conforme semântica do authoring. Não é falha de playtest em mapa válido, mas descoberta tardia de fixture inválida.
3. **Promise rejeitada pelo host:** `canPassQuestGate:()=>Promise.reject(new Error('host rejected'))` mantém a porta fechada mas gera unhandledRejection (capturado em Node; não deixei processo terminar). Deve continuar fail-closed síncrono; consumir rejeição assíncrona de retorno inválido sem aceitar/aguardar nem emitir progresso. Testar resposta rejeitada e thenable inválido.

Estes três pontos são pequenos, não reabrem a arquitetura. `clearInteractionPath` já é tarefa separada do Dot/host; não foi adicionada aqui. Geometria de colisão F03 (raio de 7 px nos arquivos analisados) é referência para futuro ajuste de contrato, não critério desta R1. Nenhuma alteração à branch Duet, main, beta ou dados privados. Não é integração A/B/C, nem teste em dispositivo.
