# FIELD-03 integrado — prova técnica isolada (A-R1 + B-R2 + C-R1 + D01-R1 + D03-R2)

Não é uma nova área artística, integração ao rancho, nem publicação. Fixture e atlas de cores são originais e sintéticos. Nenhuma ROM, imagem do acervo privado ou arquivo de produção foi usado.

| Módulo real | Commit fixado |
|---|---|
| Renderer A-R1 | `fea51fc9676c3e990edfab9708af413e5ede926a` |
| Motion B-R2 | `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` |
| Host C-R1 | `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a` |
| Quest D01-R1 | `f73045ad851c20696aa9008383534a79f467a6a8` |
| Quest UI D03-R2 | `da066c5db9c23f4d90480a356ffabc568f3c69f7` |
| Adapter FIELD-03 | `2de4a07687a5895031224ddf005a242dfe129b26` |

## Reproduzir

Preparar um checkout de estudo (não misturar as branches em main), com `integration/` desta branch e os conteúdos fixados de `prototypes/ranger-field/{motion,render,host}/` ao lado de `d01/` (conteúdo de prototypes/ilha/core) e `ui/` (conteúdo de prototypes/ilha/ui). O script importa diretamente os candidatos; não incorpora seus códigos. Precisa também dos arquivos de teste `render/tests/tela-soft.js` e `host/tests/dom.js`.

```sh
node integration/unified-field-probes.mjs
# opcional, só local: PNG sintético para depuração (não publicar)
FIELD_SCREENSHOT=/tmp/field-synthetic.png node integration/unified-field-probes.mjs
# se não houver Canvas nativo, usa Soft Canvas de A
FIELD_SOFT=1 node integration/unified-field-probes.mjs
```

Rodado em Node 24.24.0, biblioteca `@napi-rs/canvas` já presente no ambiente, sem downloads ou instalação. DOM mínimo de testes do FIELD-C (não é navegador, não mede CSS/layout/AT/toque), D03 real com botões/eventos de clique, memória e locks em fila sintéticos. A imagem rasterizada pelo Canvas nativo é um atlas original técnico de cores; o atlas artístico A não foi necessário e não é aprovado aqui. Chromium Playwright não tinha executável instalado; nenhum teste em navegador real.

## Fixture única, quatro mapas

`unified-fixture.mjs` deriva os mapas de teste `vila-mares`, `costa-piscinas`, `farol-interior` e `observatorio-mare` da geometria original FIELD-03. Converte a mesma fonte para B (grid/retângulos/portas) e A (materiais, face, superfície, rampa, partes de árvore/casa e marcadores sintéticos). Gating real do host: Farol só abre depois de peca-a e peca-b. Source B inclui o mesmo alvo/posição que o host usa; renderer usa a projeção correspondente. Validação de altura, mapa/actorId, câmera, fase do passo calculada pela distância física, limites de posição, ausência de teleporte de movimento no mapa e ausência de altura duplicada a cada frame. Mudança de mapa descarta o renderer anterior e reinicia câmera/fase. A geometria física continua B-R2, não a F03 final (sem círculo/polígonos). Não afirmar fidelidade estética.

## Resultado final (duas execuções nativas e uma software)

**PASS** caminho completo, **3.055 frames** de simulação + desenho, 181.917 draws, média 59,55 por frame. CPU síncrona de host.tick + render + validações: medianas 0,77 e 1,26 ms, p95 1,82 ms nas duas execuções (320×240, 1 treinador e 1 companheiro, máquina cloud). Isso não é FPS de navegador, Android, carga do rancho com 900 Pokémon, nem benchmark de arte final. Inclui asserções durante a medição e não inclui tempo de digitação/render de CSS da UI. Screenshot local com desenho sintético, não incluído no repositório. Fallback Soft Canvas também PASS com os mesmos 3.055 frames e 181.917 draws; CPU p50 12,44 ms/p95 16,45 ms, apenas referência do rasterizador software.

### O que o caminho prova

1. A missão nasce sem save. Abrir conversa real D03 não grava; clicar “Eu ajudo” e “O que você viu?” cria accept/pista pelo C e D01 reais.
2. Caminhada contínua em B, com input real de joystick digital e moveTo real, sem posições de debug. Em A, píxel de cabeça permanece e grama cobre parte inferior; atrás da copa o píxel é copa, na frente é personagem. Tronco bloqueia x172, norte do platô bloqueia y108 nível 0, só escada sobe a 1 e desce, nunca duplica lift. Água rasa e funda produzem cut positivo, B usa material correto, retorno revoga capacidade emprestada. `push` e `swim` aparecem nos estados; as folhas atuais ainda caem para idle como documentado em A.
3. Caminha até a Costa por porta real. A UI oferece componente de Dive; perda da habilidade antes do próximo sync faz clique obsoleto ser recusado como path-blocked, texto de aviso “Não dá para alcançar daqui.” e save byte a byte igual. Volta segura à margem. Porta do Farol inicialmente fechada; tentativa física produz door-refused.
4. Botões D03 “Olhar/Pegar” coletam peças via C e D01, sem injetar eventos no core. Farol abre, personagem caminha até mecanismo e usa; volta pelas portas, chega ao pesquisador e escolhe “Contar o que houve”.
5. Segunda aba de estudo inicia no pé efetivamente alcançado pela primeira, com mesma conta/run, memória/lock compartilhados. Duas escolhas “Receber” feitas antes de a fila resolver. Uma recompensa durável, uma comemoração e um rewardNotice (sem duplicação). Reabertura em terceira montagem: completed e livre, sem replay. Posição não é guardada por D01: a reabertura é explicitamente equipada com a posição física observada, não promessa de sistema de save de mapa em produção.

## Em aberto

- Browser real, layout/touch/DPR, Android físico; mapas e personagens finais, arte/sprites privados fora desta branch.
- FIELD-D/E e Story-C são frentes futuras; não dependências. Story V2/migração não participaram.
- Persistência de posição, conta em produção, multiusuário real, lock real de navegador, muitos NPCs/Pokémon, carregamento assíncrono de arte, latência.
- Navegação e campo continuam sintéticos. A prova é técnica e significativa porque os cinco módulos reais foram unidos pela mesma fixture, não um substituto de revisão visual pelo usuário.

Nenhuma alteração em modules Duet ou D01/D03, main, beta, rede/contas reais.
