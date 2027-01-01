# FIELD-E → runtime: prova do adaptador de exportação

Prova técnica isolada com dois mapas sintéticos da própria FIELD-E, nenhum asset privado, nenhuma cópia de módulo Duet nesta branch. Não é aprovação artística ou integração ao beta. 

| Dependência real | SHA |
|---|---|
| E-R3 (map-tools) | `5b5407130ab129ebd15a1f30ac2f069db5236446` |
| A-R1 (render) | `fea51fc9676c3e990edfab9708af413e5ede926a` |
| B-R2 (motion) | `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` |
| C-R1 (host V1/input/DOM) | `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a` |
| D01-R1 | `f73045ad851c20696aa9008383534a79f467a6a8` |
| STORY-B-R1 | `4ed9506b89ee3d911ae4fc08d82425a645a57875` |
| STORY-C-R1 | `c4933aa638b08861f5773a60bd09fd3a5e752739` |
| STORY-C-R1 + guarda de abandono (execução final) | `3c2a84eb00806527c392408ebdfc0a65bbdd06a9` |
| D03-R2 | `da066c5db9c23f4d90480a356ffabc568f3c69f7` |
| adaptador de interação do Dot | `812a0a87d6a5c90f8d9eceeba0dd67e111819333` |

## Compatibilidade declarada (não esconder semânticas)
O mundo original de E passa o próprio validador. As saídas A/B/C foram consultadas **sem alterações** primeiro: A acusa `no-step-effects` e `no-actor-shade`; B sem issue; C acusa `one-button` no mecanismo (inspect + interact). O adaptador recusa o mundo original antes de criar runtime, incluindo todos os códigos. Não há opção de ignorar issues. Outros efeitos não suportados, como `no-foot-effect`, `one-queue`, `shapes-unread`, também seriam recusados pela mesma regra.

Só para testar o caminho compatível, a prova **autora uma derivação sintética em memória**: remove `terrain.*.stepEffect` e `actorShade`, e declara somente `interact` no mecanismo (é a única ação usada na missão). Mantém a grade, escadas, água, máscaras, desenho por faixas, targets, portas, corpos, terreno/velocidade e requisitos. Não altera o fixture original nem os exportadores, não aproxima efeitos da F05 e não implementa FIELD-F. V2 também roda nessa derivação conservadora, embora a STORY-C possua suporte mais amplo de ações do que C-R1.

## Reproduzir
Checkout isolado com `integration/` desta branch, ao lado de `map-tools/`, `motion/`, `render/`, `host/` dos respectivos prototypes/ranger-field; `d01/` de prototypes/ilha/core, `ui/` de prototypes/ilha/ui, `story-progression/` e `story-host/` de prototypes/story, versões fixadas acima. Incluir schemas e fixture `map-tools/fixtures/mundo-prova/`, `host/tests/dom.js`, package ESM para o UI. Canvas nativo `@napi-rs/canvas` necessário nesta prova, já presente no ambiente Node 24.24.0. Nenhuma instalação.

```sh
# STORY-C-R1 original
node integration/field-e-bridge-probes.mjs
# guarda de abandono no host final, SHA 3c2a84e
GUARDED_HOST=1 node integration/field-e-bridge-probes.mjs
```

## Resultado (execução final com guarda)
- PASS original recusado por issues; gatilho que cobre outro andar dá `door-level` e exportMotion guard também recusa; portão sem referência dá `gate-undefined`; condição que exige e nega a mesma etapa dá `requirement-impossible`. Nenhum desses entra no runtime.
- PASS rejeição de definição V1 ou catálogo V2 que não correspondem às missões exportadas. Mesma projeção de dependências/etapas, flags e mapa/alvo; apenas listas de pré-requisitos vazias omitidas são normalizadas. O catálogo V2 passa o validador da STORY-B. Tabela de portões do host vem da mesma fonte E congelada.
- PASS FIELD-C/D01/D03 V1, **1.395 frames / 99.001 draws**, dois mapas.
- PASS STORY-C/B/D03 V2, **1.657 frames / 113.537 draws**, dois mapas, inclusive tentativa de abandonar recompensa pendente recusada pela versão guardada, save intacto e claim real. O segundo quest desbloqueia pela flag do primeiro.
- Totais: 3.052 frames / 212.538 draws, native Canvas efetivamente pintado e D03 real em DOM mínimo, memória e lock serializados sintéticos. Não é FPS/benchmark de celular.

## O que a ligação realmente faz
O bridge valida E, exporta as três saídas, recusa qualquer issue; verifica correspondência de mapas, tamanho, grid, alturas/rise, portas/destinos/gatilhos/requisitos e dados de alvos com canonical raw; confere checkMap do A e compileMap do B. Congela fonte e metadados exportados para evitar mutação entre módulos. O terreno e footprint chegam ao B sem valores inventados. NPC estático entra como blocker no B; sua mesma posição exportada é consultada como objeto host e desenhada como ator A, evitando que a lista do host duplique o ator. O bridge usa o adaptador de alcance existente, não recria movimento. V1 usa o registry da definição, V2 usa registry de ações exatas do catálogo. A ligação de gate é callback do host real, não decisão de pixels; na fixture, folha com estado `fechado` é substituída por `aberto` a partir dessa única decisão, e o arco permanece. 
A imagem técnica é construída pelas medidas de measureAtlas, com coordenadas de sprites deslocadas para depois da grade de tiles para não sobrepor regiões; retângulos sólidos originais, sem arte copiada. A-R1 renderiza a saída E com esse atlas, verifica pixels alpha e lista/desenho da pessoa, desliga smoothing e não muda estado físico. Não representa qualidade visual.
 
A jornada parte do safePoint E, caminha até Guia, abre diálogo sem gravar, aceita e recebe pista na UI real. Entrada livre da gruta chega apenas ao cômodo inferior (rota ao mecanismo impossível); sai pela porta livre. No mirante o portão permanece fechado e tentativa concreta produz door-refused. V1 usa concha de margem; V2 comprova rota à ilha recusada sem mergulho, entra água funda com habilidade, perde habilidade e volta à margem com permissão temporária revogada, recupera habilidade e coleta concha funda na UI. Com a etapa feita abre portão e caminha até mecanismo. A Gruta E tem dois cômodos desconectados, portanto rota direta à saída sul do superior é recusada e volta legítima é `fundo-gruta` sem requisito. Caminha de volta ao Guia e recebe um prêmio durável, um rewardNotice. Não injeta fato no core, não teleporta.

## Limites
Mapas de estudo estáticos + NPC imóvel; objetos/atores dinâmicos, `scenes` que mudam presença/reposicionam corpo, geometria de polígonos e futuro FIELD-F/G ficam fora. O bridge recusa qualquer issue conhecida e não promete suportar toda extensão futura. Autoridade de habilidade/identidade e estado de portão permanece host/runtime. Nenhum browser, toque, CSS, Android físico, migração V1→V2, lock real navegador, assets originais ou publicação. A prova não substitui integração completa da campanha nem revisão visual. 
