# PR-002 — persistência offline e proteção de saves locais

Base de desenvolvimento: `558fea3784fab9e54f8c1268527f7bb0f687b616`.

Escopo: preservar o último elenco completo publicamente legível e as edições do card quando uma requisição ou página falha. `time` e `edicoes` são guardados juntos e só substituídos após duas leituras completas, incluindo paginação. Uma resposta vazia bem-sucedida é válida; uma falha não é uma remoção. A chave é a do catálogo público da versão atual, não uma solução de cache multiusuário; ao implementar isolamento real, revisar a estratégia por UID. Nunca mudar regras nem ler/gravar o Firestore de produção durante testes.

O cache de sprites PMD é populado sob demanda pelo carregador do rancho: somente folhas PNG e AnimData XML públicos de SpriteCollab, sem credenciais, sem download massivo e sem depender de o service worker já controlar a primeira página. Mantido entre versões. Uma primeira execução totalmente offline, um cache apagado/evicto ou uma espécie sem folhas disponíveis continua sem esses assets. A fonte de eventos de evolução só observa o roster quando a leitura é fresca; falhas individuais de montagem de evolução são omitidas dessa observação para evitar falsos eventos.

O save V3 mantém uma cópia anterior válida (`:last-good`) quando couber e preserva os bytes exatos de um save inválido em até dois slots (`:recovery:0`, `:recovery:1`), reutilizando bytes iguais, antes de permitir substituição. Se ambos os slots contiverem dados distintos, não os sobrescreve nem substitui o principal inválido. Recupera a cópia anterior válida inclusive quando a chave principal falta ou a recuperação do original falha, nesse último caso em modo somente leitura. Uma versão desconhecida não é sobrescrita. Se o principal ainda for válido, pode ser gravado atomicamente mesmo quando a cópia anterior opcional não couber. Se a gravação for bloqueada, mostra alerta persistente fora do mapa, removido na recuperação ou troca de conta. Chaves continuam por conta. Pokémon retirados deixam de ocupar vaga sem apagar histórico; reinseri-los com o mesmo ID recupera o estado individual. Recriar um registro com outro ID é um novo residente. Não altera critérios de lotação existentes, atividades, mapa, ou login.

## Testes e limites

- `node tools/test-ranch-persistence.cjs`: snapshots sintéticos, erro de página intermediária, erro em edições, recarga sem rede, vazio autorizado, isolamento por projeto, cache de folha PMD, save truncado, proteção de versão futura, quota, cópias deduplicadas e limitadas, aviso persistente, restauração quando a chave falta e remoção/reinserção pelo mesmo ID.
- Testes locais existentes: `tools/test-ranch-{diary,garden,motor,steps,water}.cjs`, `tests/open-world/engine.cjs`, `python3 tools/test-page-bundles.py`; rerodar antes de integrar.
- `tests/open-world/persistence-browser.cjs`: teste de integração proposto com dados sintéticos, sem requisições de produção, viewport mobile, roster novo, evolução, offline e reconexão e proteção de versão futura. Ainda **não executado** neste ambiente; Chromium ausente e a tentativa de baixar foi bloqueada. Também não foi possível abrir um teste localhost isolado no navegador remoto (conexão recusada). Executar em ambiente com navegador e testar também PWA real/Android antes de publicar. O teste bloqueia service worker para isolar a lógica do cache; fazer smoke test adicional do service worker instalado.
- Não foram testados aparelhos Android físicos, persistência de contas na falta de auth, limpeza/evicção total pelo SO, duas abas concorrentes ou migração de saves de outras versões. Não há alteração de backend nem garantia de sincronização de progresso.

Branch de trabalho para revisão; não aprovada para merge ou deploy.

## Retorno da revisão independente PR-003

Os pontos A1, A2, B1 e B4 foram verificados no código e corrigidos no mesmo ramo. O B3 foi esclarecido acima. B2 (timeout de rede lenta) é uma melhoria separada e ainda não implementada; a sessão usa cache após falha efetiva da leitura. Novos casos determinísticos verificam alerta persistente sem minigame, duplicatas, limite de slots, bloqueio de sobrescrita, recuperação mesmo se o principal sumir e fallback de quota com principal válido. A validação de navegador permanece pendente.
