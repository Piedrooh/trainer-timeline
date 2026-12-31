# PR-002 — persistência offline e proteção de saves locais

Base de desenvolvimento: `558fea3784fab9e54f8c1268527f7bb0f687b616`.

Escopo: preservar o último elenco completo publicamente legível e as edições do card quando uma requisição ou página falha. `time` e `edicoes` são guardados juntos e só substituídos após duas leituras completas, incluindo paginação. Uma resposta vazia bem-sucedida é válida; uma falha não é uma remoção. A chave é a do catálogo público da versão atual, não uma solução de cache multiusuário; ao implementar isolamento real, revisar a estratégia por UID. Nunca mudar regras nem ler/gravar o Firestore de produção durante testes.

O cache de sprites PMD é populado sob demanda pelo carregador do rancho: somente folhas PNG e AnimData XML públicos de SpriteCollab, sem credenciais, sem download massivo e sem depender de o service worker já controlar a primeira página. Mantido entre versões. Uma primeira execução totalmente offline, um cache apagado/evicto ou uma espécie sem folhas disponíveis continua sem esses assets. A fonte de eventos de evolução só observa o roster quando a leitura é fresca; falhas individuais de montagem de evolução são omitidas dessa observação para evitar falsos eventos.

O save V3 usa uma cópia anterior válida (`:last-good`) e preserva os bytes exatos de um arquivo inválido (`:recovery:<timestamp>`) antes de permitir substituição. Recupera a cópia anterior válida quando disponível. Uma versão desconhecida não é sobrescrita; se não for possível confirmar a cópia por falta de espaço ou outro erro, o save também é bloqueado, com aviso. Chaves continuam por conta. Pokémon retirados da coleção deixam de ocupar vaga na simulação, mas seus dados históricos permanecem; reinseri-los restaura o estado individual. Não altera critérios de lotação existente, atividades, mapa, login ou UI (exceto aviso de falha de save).

## Testes e limites

- `node tools/test-ranch-persistence.cjs`: snapshots sintéticos, erro de página intermediária, erro em edições, recarga sem rede, vazio autorizado, isolamento por projeto, cache de folha PMD, save truncado, proteção de versão futura, quota e remoção/reinserção de Pokémon.
- Testes locais existentes: `tools/test-ranch-{diary,garden,motor,steps,water}.cjs`, `tests/open-world/engine.cjs`, `python3 tools/test-page-bundles.py`; rerodar antes de integrar.
- `tests/open-world/persistence-browser.cjs`: teste de integração proposto com dados sintéticos, sem requisições de produção, viewport mobile, roster novo, evolução, offline e reconexão e proteção de versão futura. Ainda **não executado** neste ambiente; Chromium ausente e a tentativa de baixar foi bloqueada. Executar em ambiente com navegador e testar também PWA real/Android antes de publicar. O teste bloqueia service worker para isolar a lógica do cache; fazer smoke test adicional do service worker instalado.
- Não foram testados aparelhos Android físicos, persistência de contas na falta de auth, limpeza/evicção total pelo SO, duas abas concorrentes ou migração de saves de outras versões. Não há alteração de backend nem garantia de sincronização de progresso.

Branch de trabalho para revisão; não aprovada para merge ou deploy.
