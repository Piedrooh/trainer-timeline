# FIELD-03 — bancada local de navegador (prova técnica, não arte final)

Mesmos cinco módulos fixados em FIELD-03-UNIFIED.md. A interface D03 e CSS são reais; render Canvas 2D de A, movimento B, host C, D01 e adapter FIELD-03 reais. Geometria/atlas próprios sintéticos compartilhados com o teste unificado, sem assets privados, beta, Firebase, conta real ou deploy.

## Rodar em localhost

Preparar checkout de estudo de acordo com FIELD-03-UNIFIED.md, com motion/, render/, host/, d01/, ui/ ao lado de integration/. Servir somente este checkout, na máquina local:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:8765/integration/field-bench.html` no navegador da mesma máquina. Interface em PT-BR, desktop/mobile layout adaptável por viewport; setas/WASD, joystick pointer/touch e toque para caminhar. Não existe fast travel, teleport, botão para concluir missão, ou modo que salta a validação de física/host. O único botão de capacidade alterna Dive **de teste** para poder verificar perda/retorno. Começa perto do pescador. Portas e alvos são da fixture de prova. Reiniciar dados é uma ação explícita com confirmação; usa a mesma trava de conta sintética. A pose é guardada separadamente em sessionStorage por aba (não é save de posição da produção). A missão usa localStorage, a chave sintética do D01 e **navigator.locks real**. Se o navegador não fornece a API, C/D01 recusam mutação, sem substituto falso.

### HTML único local opcional

```sh
node integration/build-field-bench.mjs /tmp/field03-bench.html
```

O helper gera **um HTML autocontido local**, CSS e fixture D01 inline, módulos fixados em import map com data URLs e atlas sintético gerado por código. Os módulos permanecem separados, sem cópias adicionadas ao Git. Não publicar o bundle nem enviá-lo para serviço público. Se quiser usar o HTML único numa máquina de estudo, sirva **a pasta que contém só o arquivo** via localhost, p.ex.:

```sh
cd /tmp
python3 -m http.server 8765 --bind 127.0.0.1
# abrir http://127.0.0.1:8765/field03-bench.html na mesma máquina
```

Melhor: use uma pasta dedicada em vez de /tmp se tiver outros arquivos. file:// não garante localStorage/Web Locks confiáveis; prefira origem HTTP loopback segura e navegador moderno com import maps. Este bundle inclui apenas os arquivos já versionados de protótipo e a fixture sintética da bancada, nada do acervo privado.

## Verificação feita (não é teste em navegador)

- `node --check field-bench.mjs`: passou.
- A extração original de geometria/atlas para `unified-geometry.mjs` removeu dependência Node/Soft do grafo de navegador. O smoke anterior unificado foi reexecutado com o novo helper: PASS nos 3.055 frames, 181.917 draws, com A/B/C/D01/D03 reais no Canvas nativo + DOM mínimo. Não alterou o comportamento.
- Servidor HTTP loopback e cliente no mesmo contexto de comando: 14 caminhos de entrada/dependência responderam HTTP 200, MIME correctos, incluindo HTML, JS, CSS, D01 JSON.
- HTML único gerado: **38 módulos, 303.252 bytes**. `vm.SourceTextModule` em Node analisou e vinculou o grafo inteiro (entry linked), sem avaliação de DOM; nenhum link externo de script/style, fixture inline. Build reprodutível com os pins.
- **Browser real ainda não executado.** Chromium Playwright local sem binário. Servidor de estudo reportou bind loopback na sessão de execução, mas uma chamada separada não alcança a mesma namespace de rede/processo; não houve túnel nem exposição pública. O teste HTTP acima foi realizado só dentro da mesma chamada. Não declarar Web Locks real em execução, layout/touch ou performance de navegador até playtest.

## Roteiro para próximo playtest

1. Abrir a bancada em desktop, verificar canvas/ação inicial. Andar e tocar: deslocamento real e colisão, botão D03 não atravessa paredes.
2. Iniciar e concluir missão pelo UI, portas conforme requisitos; teste de perder Dive e sair da água. Sem controles de teleporte.
3. Abrir duas abas na mesma origem: usar o mesmo save sintético, chegar pela física à recompensa em ambas, tentar receber; um único ledger e comemoração. Reload sem replay, testar ausência de Web Locks bloqueia gravação.
4. Repetir com viewport móvel/toque: joystick, diálogo, foco, scroll, resolução DPR, sem distorção. Verificar UI não tapa controles. CPU mostrado é tempo da chamada de simulação/desenho, não FPS físico certificado. Avaliar arte final em outro marco.

Este arquivo é instrumento de QA, não proposta visual. Nenhuma alteração de produção.
