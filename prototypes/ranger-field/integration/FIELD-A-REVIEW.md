# FIELD-A — QA independente de renderer e compatibilidade A/B

Candidatos fixados: FIELD-A `586055364894c0a50f5b471f7fe3fa4778b607fd`, FIELD-B `6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4`, base `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`. O diff A traz 29 arquivos adicionados apenas em render/. Revisados os módulos JS do renderer e canvas software antes de executar. Não executei scripts de arte ou prévia nem copiei PNG/GIF/assets do candidato. Outros revisores conferem a suíte original e a arte.

## Reproduzir

Checkout temporário contendo este diretório integration/, módulos motion/ do SHA B e módulos render/ + tests/tela-soft.js do SHA A, não merge em main:

```sh
cd prototypes/ranger-field/integration
node field-qa.mjs --self-test
node field-qa.mjs --adapter ./field-a-adapter.mjs
node field-a-probes.mjs
```

O adapter cria atlas colorido sintético minúsculo, inteiramente nosso, e transforma a fixture independente 384×256/96×80 para os dois formatos. Usa `createFieldRenderer` real de A, que chama `buildDrawList` real e executa as blits por meio da classe Soft revisada (canvas de software de A). As cores de ownership são lidas da saída rasterizada, não previstas por regra. Não avalia alpha de sprite artístico, direção de traços, beleza, fidelidade ou Canvas nativo de navegador. Sem dependências externas. Não representa a fixture 480×320 de A nem a sua arte, tampouco uma integração jogável.

## Resultados observados

- Fiscal original (mock): 21/21 positivos e 7/7 negativos intencionais (não A/B).
- Fiscal genérico literal com A: **4 PASS, 3 FAIL, 14 SKIP**. Fixture, ordenação imutável estável, grama cobrindo pernas e copa atrás/na frente em pixels reais de software passam. Três FAIL são diferenças semânticas do mock: câmera de entrada fora dos limites (A render recebe viewport pronto; followCamera faz clamp); âncora representa pé físico, não corpo elevado, arredondado em pixels do mapa antes da escala; água corta a parte inferior da folha e abaixa o restante até a linha d'água, em vez de sobrepor água ao pé original como o mock. Não tratar os três como regressões reais do renderer.
- Probes nativos adicionais: **11/11 PASS**, incluindo API de direção A/B, clamp via followCamera, escalas inteiras e suavização false, pixels reais de software, ordem determinista, imersão cortando pixels amarelos de botas sintéticas e afundando torso, 40 snapshots reais B + companheiro no renderer A, fase de animação explícita, rampa real B (55 frames, nenhum duplo lift), deep/swim fallback, entrada norte no platô e troca de mapa com reconstrução da fixture de desenho. Sem C, nenhum teste de missão, dispositivo ou navegador.

## Platô: coordenação física x projeção

O playtest humano de A relatou personagem aparecendo sobre platô ao aproximar-se pelo norte. A prévia A usa passeio simulado, não B, e é outro mapa (480×320 contra 384×256 no B). A fila A não deve validar movimento físico. O probe independente confirma: B na geometria FIELD-03 x=232, y=96 ao andar sul para borda norte y=112 para com pé y=108, nível zero e zOffset zero. A desenha esse snapshot sem lift. Ao fornecer artificialmente snapshot impossível do B (x=232, y=140, nível zero, dentro do platô), A ordena ator depois do plano plateau; ator pode parecer em cima, mas o estado permanece nível zero. A não altera o estado, nem deve decidir a colisão.

Isso NÃO aprova o visual da prévia A nem resolve o relato humano. Geometria desenhada/pixel-space e física precisam ser reconciliadas na fixture compartilhada. Se o pé nível zero estiver atrás/embaixo da projeção de uma face elevada (situação legítima em mapa com projeção), deve ser ocluído de forma correta, sem passar para nível 1 e sem lift. A física real não deve permitir entrar no piso elevado fora da escada. Testar trajetos do norte/sul/leste/oeste, não só frente e centro. Uma âncora de profundidade por plano pode não representar toda face projetada; dividir plano/face se necessário. O mapa artístico definitivo será outra validação, com imagens e teste interativo.

## Decisões de interface necessárias

1. **Camera:** B fornece foco no pé (x,y) zoom 1; A aceita canto superior esquerdo e zoom inteiro. Host passa ator ao followCamera, não copia B.camera diretamente. Novo mapa requer atualizar mapa/renderer e clamp conforme seu viewport. O probe reconstrói renderer por chamada; não testa cache/lifecycle real.
2. **Altura:** B inclui altura de nível em zOffset, A espera apenas residual de pulo e usa profundidade própria. O mapa compartilhado deve ter elevation.zPerLevel correspondendo a B.levelHeight (16 na fixture) e rampas equivalentes em pixels. Teste nativo não viu duplicação de elevação. B não permite duas alturas num ponto; A pode ordenar projeções sobrepostas, mas não concede acesso.
3. **Direções:** 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW coincidem.
4. **Atores:** B separa actor de actors; selecionar folha para cada id. Probes confirmam treinador uma única vez e companheiro no drawList.
5. **Animação:** phase explícita altera frame conforme distância; B só manda uma string. Sem phase o tempo controla passo e pode causar deslizamento do pé. `swim` de B cai em idle em A (com recorte fundo correto); `push` também não tem folha específica. Não declarar animação de nado final. B material vem da posição física; A lê material/water do mapa projetado e amostra y-1 arredondado, potencial discordância de 1 px na beirada; host deve definir tolerância e manter geometria/material comuns, não deduzir capability de aparência.
6. **Portas:** B emite map-changed; A não troca mapa por si. Host instancia o renderer para o mapa de destino, preserva identidade, câmera e progressão. Sintético não testa preservação de produção/cache.

FIELD-B-R1 continua necessário devido a quatro falhas de permissão relatadas no documento FIELD-B-REVIEW.md. FIELD-C-R1 e teste físico/visual conjunto continuam pendentes. Nenhum teste de FPS real, Canvas nativo, toque, imagem privada ou assets Ranger. Nenhum código do candidato modificado.
