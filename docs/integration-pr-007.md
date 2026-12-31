# PR-007: persistência PR-002 + otimização PR-006

Base exata: `d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f` (PR-002 revisada; não main). Origem do ajuste: PR-006 `34f925d46d3f320c3dfbeecc740f7d6b1c90966f`. Esta branch candidata não é merge nem deploy.

## Adaptação

A cardinalidade usada por `limit()` passou a ser mantida incrementalmente. Conta somente a interseção entre IDs válidos registrados no estado e o roster ativo da PR-002. No load, zera e conta os registros aceitos ativos, sem mudar o roster, a sanitização ou a ordem. Em setRoster, mantém a filtragem original e reconta os registros ativos. Em state, incrementa apenas na criação de novo ID ativo. Chamadas repetidas, troca de habitat, viagem, reinserção e IDs pendentes não alteram indevidamente a cardinalidade. O companheiro permanece excluído de pop() e incluído no denominador. Cache de ocupação, algoritmo de viagem, RNG, limites e mapas inalterados. Registros históricos inativos permanecem no save e não há novo campo persistido. Proteções offline, cache, aviso e cópias de recuperação da PR-002 permanecem intactos.

## Validação

Testes com IDs sintéticos, 25 naturezas e 13 mapas; nenhuma leitura de contas reais ou rede. Os SHA256 do percurso ordenado e snapshot integral são idênticos aos da PR-002 obtidos antes da otimização. Os seis cenários originais da PR-006 também foram confirmados contra a PR-002 inalterada. Novo cenário de roster ativo tem 1.847 pernas de viagem e compara ocupação por área, crowding e snapshots intermediários/final durante remoção/reinserção, inclusão tardia, companheiro, roster vazio/nulo e troca de contas. Cenários cobrem também IDs históricos e ainda não registrados, IDs inválidos ou duplicados, ausência de contagem repetida e preservação de XP.

Medianas de três execuções alternadas no mesmo computador de desenvolvimento (tempo decorrido Node em 120 ticks, não FPS), antes de perda temporária do ambiente; os testes foram repetidos em cópia nova com as mesmas saídas determinísticas:

| Moradores | Distribuídos, antes -> depois | Todos no Centro, antes -> depois |
|---:|---:|---:|
| 100 | 34 -> 19 ms | 104 -> 66 ms |
| 300 | 194 -> 43 ms | 580 -> 263 ms |
| 500 | 508 -> 75 ms | 1418 -> 538 ms |

Cenário dinâmico (uma execução): 178 -> 132 ms. Variação de máquina/carga é esperada. Lógica e conteúdo salvo idênticos.

```sh
node tests/open-world/performance.cjs
node tests/open-world/performance.cjs --baseline <(git show d14a67bc3b24d5c599fafc6d4f9cd09d6ceafa1f:tools/ranch-v3-engine.js)
node tests/open-world/engine.cjs
for f in tools/test-ranch-{diary,garden,motor,steps,water,persistence}.cjs; do node "$f" || exit; done
python3 tools/test-page-bundles.py
```

Todos os testes acima passaram, além da checagem de sintaxe das fontes/bundle e git diff --check. tools/pwa.py regenerou os assets de produção e o service worker. O teste de navegador de persistência da PR-002 segue intacto; navegador real e aparelho Android ainda precisam de validação nesta branch candidata. Não há modificação de Firebase, mapas, UI ou regras de gameplay.
