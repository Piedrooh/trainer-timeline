# PokeRanch — otimização v1 (ultraleve)

## O que muda
- Carregamento sob demanda: só o mapa atual, moradores e objetos necessários. O descanso pré-carrega o mapa seguinte com até quatro transferências simultâneas; não mantém todos os objetos Image decodificados na memória.
- Miniaturas de todos os 13 habitats: WebP de 144 × 85, qualidade 84, derivadas dos PNG originais verificados. A textura do mapa jogável permanece no PNG original e na resolução original (704 × 416).
- Bundles específicos para início, rancho e Trainer Cards, derivados de uma única fonte canônica, `tools/tt.js`. `tools/page_bundles.py` é chamado pelo gerador PWA e cria versões por hash. Cartas regionais não baixam o motor do rancho.
- Treinador/input até 60 Hz, moradores em ~30 Hz e ~15–20 Hz em cenas muito carregadas, clima em ~30 Hz ou ~15 Hz sob carga. O delta de tempo acumulado mantém a velocidade real das entidades. Não remove moradores, partículas, sprites, Nature, batalhas, pathfinding, sons nem rotinas.
- Grade espacial reaproveita buckets, colisão usa distância ao quadrado, busca de caminho evita deslocamento de fila, buscas de candidatos locais evitam varrer o mapa inteiro. Atualiza propriedades visuais só quando mudam e distribui a primeira checagem social.
- Service worker preserva páginas e bundles offline, baixa o precache em lotes de quatro e evita revalidar recursos imutáveis, identificados por hash ou versão. Imagens sem versão continuam com atualização em segundo plano.

## Medições locais (antes → depois)
Base comparada: main `6e13f03b93db3afa998f9170cc26ae48e1ca9c25` (inclui passos e rivalidade de dragões). Benchmark Chromium headless, tela 1024 × 720, cache frio, Firebase interceptado para não alterar produção, assets disponíveis localmente e placeholders no lugar de parte dos assets ausentes.

| Indicador | Antes | Depois |
|---|---:|---:|
| JS da home (bytes brutos) | 187.963 | 18.010 |
| JS dos cards | 187.963 | 30.442 |
| JS do rancho | 187.963 | 161.930 |
| 13 originais usados em miniaturas vs. 13 WebPs | 1.079.476 | 28.272 |
| Recursos únicos solicitados em img/reserva no início do Campo | 192 | 38 |
| Atlases solicitados | 87 | 8 |
| PNGs de mapas completos solicitados | 13 | 1 |

Estresse sintético: 300 moradores simultâneos visíveis num Campo com colisão livre para comportar a população, três atlases reais repetidos, chuva, CPU em 4× de lentidão, aproximadamente 5 segundos de medição, mesma semente e configuração. Todos os 300 permaneceram visíveis nas duas versões, sem erros. Uma rodada recente: cerca de 15,6 → 25,6 FPS; duração de script 1,142 s → 0,881 s; heap JS 4,0 → 3,3 MiB; intervalo p95 entre quadros 100 → 83 ms. Os valores variam entre rodadas, não representam FPS garantidos em hardware real. O carregamento inicial, contagem de recursos e tamanho dos bundles são resultados mais diretamente reproduzíveis.

## Validação
- `python3 tools/test-page-bundles.py`: 19 páginas, referências e hashes, miniaturas e lista offline.
- `node tools/test-ranch-steps.cjs`: passos, volume, distância, água/voo, controle e orçamento de vozes em 300 moradores.
- `node tests/open-world/engine.cjs`: motor V3 mantém testes de Natures, população, rotas e comportamento.
- Chromium: home mobile (17 capítulos e 3 walkers), autenticação simulada, visualização do Sinnoh, alternância dos 13 mapas, coordenadas finitas, MP3 dos passos decodificado, instalação de service worker e navegação offline.
- O teste preexistente `tests/open-world/browser.cjs` falha no mesmo ponto na base e na versão otimizada: visita do Posto para o Jardim não ocorre na janela esperada mesmo estendida a 90 s no cenário determinístico. A saída inicial Campo → Posto acontece. Não se alteraram as regras de visita nesta otimização; investigar separadamente antes de validar o fluxo completo.
- Ainda não testado em aparelho Android físico de baixo desempenho e com todos os assets remotos. É uma primeira passada sem trocar renderer nem sacrificar a população; não há garantia de desempenho universal.

## Revisão de integração — 30/12/2026
- Base atualizada para main `5fae793f8a85ee89b21295cd6e214f8d1c9f4153`: o cartão de Hisui, seus vetores, CSS e fontes foram preservados. Os dados dos 13 mapas e dos 17 cards não foram substituídos por versões antigas.
- Corrigido o cancelamento de um destino já reservado quando a densidade do habitat muda. A seleção de novas viagens continua preferindo espaços menos ocupados; retornos por descanso/noite/energia e rotas inválidas continuam previstos.
- Tentativas de encontrar caminho voltam mais cedo quando bloqueadas, com espera crescente nas próximas falhas e a mesma janela global que limita buscas caras.
- O teste do motor inclui regressão da viagem reservada para um habitat cheio, troca de mapa e reabertura do save.
- Segurança: a configuração web Firebase e os padrões de chaves existentes foram comparados byte a byte; nenhum valor novo foi introduzido. Não se alterou autenticação, escrita, coleções, regras do Firestore ou dados de produção. Não há arquivo de regras de produção disponível nesta revisão; a separação multiusuário existente em ambiente de testes ainda não está ligada ao frontend público. Antes de abrir a outros jogadores, verificar as regras implantadas, as restrições da chave e o isolamento por UID no console, sem presumir que chave pública signifique autorização.

## 31/12, tarde: desenho e caminhos (pedido do Bruno: "trabalha na otimização")

Nada muda na aparência nem no comportamento. Medido em Chromium com tela de celular e processador 6x mais lento; não foi medido em Android real.

- **Água do Lago:** percorre só os trechos de água, com tabelas prontas. Metade do tempo por passo (1,47 ms para 0,77 ms), pixels idênticos em 400 quadros. O mapa da água é lido em faixas ao entrar.
- **Cenário:** quando uma flor ou fogueira troca de quadro, só o retângulo dela é refeito, com tudo que passa por ali. O recorte da frente dos Pokémon só é refeito se o cenário mudou perto dele.
- **Cenário e clima:** as telas têm o tamanho da vista mais uma folga, e não o do mapa.
- **Caminhos:** a busca reaproveita a memória, para na casa mais próxima quando o destino não tem acesso (o mesmo caminho de antes) e só um Pokémon por vez escolhe passeio. As grades são aquecidas por tempo e quem precisa de uma passa na frente.
- **Travadas acima de 25 ms** ao trocar de mapa e ficar 11 s, somando Lago, Montanha, Jardim, Pântano, Usina e Floresta: de 27 para 11. No Lago, de 11 para 3.
