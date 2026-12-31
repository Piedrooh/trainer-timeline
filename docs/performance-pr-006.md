# PR-006: desempenho da simulação V3

Base auditada: `558fea3784fab9e54f8c1268527f7bb0f687b616` (main no início da auditoria). Esta branch é isolada; não é deploy.

## Ajuste implementado

A função `RanchV3.limit()` calculava a cardinalidade dos residentes varrendo todo o objeto de estado em cada consulta. Ela participa de múltiplas decisões de viagem por Pokémon. Com N moradores, somente esse trabalho pode crescer quadraticamente. Agora a cardinalidade é mantida na criação de um ID válido e reconstruída no carregamento de um save; o cálculo original de áreas abertas e densidade continua idêntico. Não há mudança de limite, viagens, regras de natureza, aleatoriedade, estrutura de save, câmera, sprites, eventos, mapas ou backend.

**Integração com PR-002:** esta branch parte da main, antes da mudança de roster ativo da persistência. Não substitua cegamente o motor da PR-002. Ao integrar, mantenha a semântica de `setRoster()/active()` da PR-002; a cardinalidade otimizada deverá contar somente os registros ativos e ser reconstruída quando o roster mudar, além do load e registro. Reexecute os testes de persistência, motor e equivalência após aplicar esse ajuste na branch de integração.

## Evidência

O teste `tests/open-world/performance.cjs` usa apenas 100–500 IDs artificiais, as 25 naturezas e o grafo de 13 mapas, sem rede, sprites reais ou Firebase. Cada cenário executa 120 ticks, com relógio de simulação e RNG determinísticos. Além de confirmar a contagem final e o habitat de origem de todos os moradores, compara os SHA256 do percurso ordenado de viagens e da serialização integral do save com a versão original. Cenários também cobrem load/reset e IDs inválidos.

Medianas de três execuções alternadas no mesmo computador de desenvolvimento (tempo de CPU/parede do motor Node, não FPS/Android):

| Moradores | Distribuídos, antes -> depois | Todos no Centro, antes -> depois |
|---:|---:|---:|
| 100 | 34 -> 18 ms | 102 -> 66 ms |
| 300 | 184 -> 44 ms | 544 -> 248 ms |
| 500 | 501 -> 78 ms | 1363 -> 512 ms |

São tempos agregados de 120 ticks, não tempos por frame. Todas as sequências e snapshots foram iguais, incluindo as 11.818 pernas de viagem no cenário mais concentrado. Variação de hardware/carga é esperada. Para repetir:

```sh
node tests/open-world/performance.cjs
node tests/open-world/performance.cjs --baseline <(git show 558fea3784fab9e54f8c1268527f7bb0f687b616:tools/ranch-v3-engine.js)
node tests/open-world/engine.cjs
python3 tools/test-page-bundles.py
```

Também passaram os testes existentes de Diário, Jardim, motor de embarcação, passos e água; `tools/pwa.py` regenerou os assets e o service worker; fontes e novo bundle passaram em checagem de sintaxe. Não houve validação de navegador real/Android nesta auditoria.

## Próximas medições e oportunidades

- `atualizaMundoV3()`: há uma busca `ws.some` de torneio para cada morador, apesar de já construir índices de residentes por ID. Um índice Set por atualização pode evitar N x M buscas; verificar mudanças dos participantes durante o tick.
- `caminho()/gradeDe()`: cada A* cria arrays do tamanho da grade e copia a grade quando há obstáculos móveis. Lago tem 53.760 células de 4 px, mapas de 704 x 416 têm 18.304. Em uma sonda isolada (50 rotas aleatórias com 30 obstáculos sintéticos, funções originais de MAIN, VM Node), no Lago a mediana foi ~5,8 ms e p95 ~17,3 ms. A grade fria levou ~243 ms neste ensaio. São medições indicativas com overhead da VM, sem DOM, não FPS. A busca de maneira síncrona no loop de NPC pode gerar picos quando várias rotas coincidem. Antes de alterar algoritmo, instrumentar quantidade de buscas/frame e tempo (p50/p95/pior), reutilizar buffers sem reentrância e escalonar trabalhos sem modificar a lógica autorizada.
- `pintaCenario()/frente()`: o cenário já usa canvas, índice de objetos e descarte fora da vista; cada morador ainda usa nós DOM e recorte de canvas individual quando atrás de outro objeto. Não reescrever o renderer antes de medir composição e paint em Android. `vadeia()` percorre todos os moradores a cada frame mesmo quando estão longe da tela; avaliar culling apenas de trabalho visual, sem remover residentes nem alterar simulação.
- Usar o modo `?medir` existente (FPS, JS por quadro, pior quadro, nível leve e moradores visíveis) para a comparação no navegador real com 30/100/300/500 moradores sintéticos. Distinguir total de coleção do número na área, usar 30+ segundos por cenário e comparar passagem por habitats, início da noite, trânsito, água e Dojo. Preservar o comportamento visível; sem cap de moradores.
