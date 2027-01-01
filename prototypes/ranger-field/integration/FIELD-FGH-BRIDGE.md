# FIELD-F/G/H: próximo pino isolado, não produção
Integração sobre `b859b6b9b6ff077d630fe56efd9d4cf546d12392`. Não muda main, beta, Firebase, rancho, Natures, rotinas, sprites, saves, áudio, catálogo real ou desenho final de expedição.

## Dependências exatas
- A-R1 `fea51fc9676c3e990edfab9708af413e5ede926a` + proposta `effects/hook/field-a.patch` de F-R1, aplicada **somente numa cópia local do módulo**.
- B-R2 `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` + proposta `geometry-bridge/proposta/field-b-collider.patch` de G-R2, aplicada **somente na mesma cópia isolada**.
- C-R1 `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a`, D-R1 `bd495a21366ce64e801298065b560247c5d8a986`, E-R3 `5b5407130ab129ebd15a1f30ac2f069db5236446`.
- F-R1 `5dd9e6133f11c1817a13f773a6a2fb0324d33431`, G-R2 `a3a4e5d7d350bee50cc7ca9b4577f879e5d6e1cb`, H `dc54d66a1e043417090437870ea5358478a8d1e6`.
- D01-R1 `f73045ad851c20696aa9008383534a79f467a6a8`, D03-R2 `da066c5db9c23f4d90480a356ffabc568f3c69f7`, STORY-B-R1 `4ed9506b89ee3d911ae4fc08d82425a645a57875`, STORY-C com guarda `3c2a84eb00806527c392408ebdfc0a65bbdd06a9`. A guarda embaixo do lock permanece.
- Teste com `@napi-rs/canvas` local, Node 24.24.0.

## Encaixe e limites
`field-fgh-adapter.mjs` chama o E original e preserva o mapa de origem congelado. Apenas os três avisos visuais conhecidos (pé, passos, escurecimento) são delegados ao F; a projeção compatível continua validada pelo bridge E. O fixture explicitamente escolhe moita no pé em vez de folhas pintadas e remove a segunda interação não suportada do mecanismo. Nenhuma outra divergência é ignorada. A física continua no B/G/D; o host C/STORY-C continua autoridade sobre requisitos, ações e recompensas. A validação G é feita nos mapas para cada corpo escolhido; todos os portões, posições e materiais do E permanecem. A linha física de interação permanece conservadora, baseada na caixa envolvente: **este pino recusa lados >=8 px para o jogador antes de montar a cena**, ainda não é a integração de círculos grandes. Não altera o limite da G/H nem os tamanhos de Pokémon. O perfil legado continua padrão. O teste escolhe r3 (jogador) e r2 (companheiro) apenas para o cenário sintético. Não atribui automaticamente raios por espécie.

H resolve a ficha de medida real de Pikachu (metadata H + uma linha de especies.json de main congelada). O tamanho de colisão e o corpo registrado são separados da arte sintética do atlas; não redimensiona sprite, não ativa voo por capacidade e não transforma tamanho do catálogo em ciclo/passo. Métricas de efeito vêm do atlas técnico, não de Nature, velocidade ou raio. H’s `bodyVersion` e resíduo de fallback não são gravados.

Chegada inválida é recusada antes de abrir host. `prepareFghArrival` devolve um token de recuperação G/D; enquanto estiver andando, o token não pode montar host; sessão, perfil, habilidades e mapa de origem ficam vinculados, identificador de sessão sintético, token descartável após abrir. Nenhum save é alterado. A volta sem habilidade continua no B; durante `returnPermit` toda interação é recusada inclusive na margem. Sem retorno, checa clearance G do ator atual e depois o adaptador de interação existente, que confere papel/ação/entidade/linha de visão/material. Os blockers e NPCs são os estáticos exportados pelo E, não há movimentação dinâmica de NPCs nesta fase. O renderer não decide nada físico. Cada frame se origina do snapshot de B e dos NPCs estáticos de host; NPC ganha material pelo mapa de B. O F lê apenas isso, inclusive sessão e nível, e A recebe o frame mais atual internamente. O frame F e o Map mutável não saem para UI; diagnósticos são cópia de dados congelados. O desenho de frame atrasado é recusado antes de mudar pixels; câmera inválida é recusada antes de F mudar. Tela e mapa novo requerem renderer/bridge novos. A geometria de recuperação é usada apenas antes da montagem de campo.

## Como reproduzir
No ambiente de bancada anterior (estrutura de diretórios explicada em FIELD-E-BRIDGE.md), disponha dos módulos exatos acima sob os nomes `render`, `motion`, `host`, `geometry`, `map-tools`, `effects`, `geometry-bridge`, `actor-profiles`, `d01`, `ui`, `story-progression`, `story-host` e `integration`. Aplicar as duas propostas no checkout **descartável**, não nas branches Duet. Não copiar arte, áudio ou ROM. Roda em dois processos separados (memória do canvas nativo):
```sh
FIELD_FGH=1 FIELD_JOURNEY=v1 GUARDED_HOST=1 node integration/field-e-bridge-probes.mjs
FIELD_FGH=1 FIELD_JOURNEY=v2 GUARDED_HOST=1 node integration/field-e-bridge-probes.mjs
# Controle: mesmas versões com hooks, sem opt-in FGH
FIELD_JOURNEY=v1 GUARDED_HOST=1 node integration/field-e-bridge-probes.mjs
FIELD_JOURNEY=v2 GUARDED_HOST=1 node integration/field-e-bridge-probes.mjs
```
O modo FGH roda a missão original nos dois mapas, entra em grama alta, retira a cobertura ao sair, entra em zona de sombra, testa frame atrasado/câmera, percorre acesso livre e negado, porta de missão, água/Dive/perda e retorno em V2, mesma animação/pose física antes e depois do desenho, recompensa única em V1/V2; verifica bloqueio de abandono V2 pela guarda. Passa recuperação real andando antes de host, token/session rejeitados, dimensões H intactas, posição invalidada e raio grande recusados. Diagnóstico conta quadros com cobertura/tint e efeitos vivos, não contagem de partículas únicas.

Resultado verificado:
| Execução | Quadros | Draws | Observações de moita | Observações de sombra | Efeitos vivos somados |
|---|---:|---:|---:|---:|---:|
| FGH V1 | 1791 | 82369 | 239 | 120 | 11471 |
| FGH V2 | 2053 | 93914 | 239 | 120 | 11883 |
| E V1 sem FGH | 1395 | 99001 | — | — | — |
| E V2 sem FGH | 1657 | 113537 | — | — | — |

Não comparar draws entre sequências diferentes como benchmark de desempenho. Em canvas nativo, o processo completo inicial com as duas jornadas foi encerrado com código 137 depois de V1. Em processos separados tudo passou. Pico RSS alto, variável entre execuções (Node, KiB): V1 entre 4.941.220 e 6.966.012, V2 até 7.048.820. A coleta explícita a cada 60 quadros não provou solução consistente. Isso é uma limitação importante da bancada nativa; não é memória do Android/navegador, e a causa exata precisa ser medida. Não serve como aprovação de desempenho. Sem browser real, sem dispositivo físico, sem layout visual aprovado, sem atlas final, sem passagem real de raio grande, sem evolução dinâmica (H planBodyChange ainda não ligado), sem alteração no rancho, sem deploy. Próximo: isolar memória, browser/mobile, mapa de expedição aprovado, pontos seguros e perfis exigidos pelo mapa no E, renderer com ancoragem do sprite real, e só depois canary em habitat.

## Diagnóstico adicional do RSS (01/01, 17h59 BRT)
Instrumentação de alocação e memória em V1, mesmo host Node nativo: FGH criou 157 canvases no percurso inteiro (21.129.152 bytes RGBA lógicos), sem novas alocações entre quadros 800–1200 (112 canvases cumulativos), enquanto RSS passou de ~4,95 a ~5,07 GB. Heap JS ~30–38 MB, external ~4,4 MB. Controle legado sem FGH criou 126 canvases/15.862.464 bytes RGBA e atingiu 6.779.956 KiB de RSS, comparável ao FGH (6.968.044 KiB). Não é evidência de retenção de listas de efeitos nem de alocação de um canvas a cada quadro.

Controle independente com somente o backend @napi-rs/canvas: 1200 frames, três canvases fixos de 128×128/321×241/320×240, limpar destino, 60 drawImage por frame a partir da mesma origem imutável e blit ao canvas de saída: RSS ~79,8→461,5 MB; heap ~9,4 MB. Com apenas origem e destino, sem o blit final, mesmo laço acumulou ~79 MB→4,85 GB (pico 4.732.524 KiB); leitura getImageData 1×1 por frame não reduziu a inclinação. Portanto o fenômeno pode ser reproduzido sem nenhum módulo PokéRanch. Não identificamos o trecho interno responsável no backend; não atribuir o efeito à FGH ou ao Android. Separar processos de QA; não alterar engine para adaptar a uma anomalia do test renderer. Medir Canvas real em Chromium e em aparelho físico antes de aceitar desempenho ou migrar o rancho. Os testes funcionais permanecem válidos e a prova jogável/browser ainda pendente.
