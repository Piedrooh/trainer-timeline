# D03 — revisão independente de UI

Entrega duet/ilha-npc-ui @ 96a17c488743d87fe34cea58ab4ecc4fd569f5c1; base bf9b922a05bc4eacc16721989d9de68c0ccf83c0. Diff: 4 commits adiante, 0 atrás; 14 arquivos novos, todos em prototypes/ilha/ui/** (UI, CSS, host/palco mocks, testes, documentos e 3 SVG de prévia). Nenhuma mudança no runtime/beta/main. As prévias incorporam imagens e fontes existentes conforme README; seus SVGs não foram carregados/renderizados nesta revisão. A origem de menino.png/menina.png não está registrada e parte da arte existente tem origem em jogos Pokémon; **não considerar provenance/licenciamento resolvido**. Nenhum asset de áudio foi encontrado nas adições. Esta QA não copia imagens, sprites nem música para seu ramo.

## Testado

Node v24.24.0 em pasta isolada, após ler o código e os testes:
- node --test prototypes/ilha/ui/tests/palco.test.mjs: **1/1** (geometria do mock palco, não D02).
- Os outros 22 casos da suíte do Duet requerem jsdom, ausente no ambiente. Não instalamos pacote novo; tentativa de executar falhou na resolução da dependência. Chromium headless local também não iniciou: executável apontado por /usr/bin/chromium não existe. **Não afirmar 23/23 nem teste de browser/mobile.**
- Probes próprios usando **D03 real** no DOM mínimo de fake-dom.mjs: 4 checks passaram, 3 negativos reproduziram falhas. O DOM é intencionalmente limitado (árvore, classe, atributos, foco simulado, timer e listeners); não implementa render, CSS, hit-test, teclado nativo, touch ou leitor de tela.
  - Dot UI probe: render sem intenção nem mutação; clique em interação gera só type/targetId (campos de fato do host descartados); três renders não duplicam ação; listener do botão comum removido; remount correto.
  - Fechar oferta sem aceitar não manda intenção; mesmo diálogo id não reabre.
  - Dispatch sintético de ArrowDown seleciona opção e bloqueia propagação; Escape fecha, devolve foco anterior, não cria intenção.
  - D01 real @ 53bce9e1 + D03 real + host/posição/storage **sintéticos** completaram as 4 ordens/alternativas de peças, oferta host-only antes de aceitar, rejeição voluntária, pista, pausa/retomada, claim com uma entrada no ledger, carta de recompensa. Não é teste do D02, host real ou multiplayer.

## Três negativos comprovados (R1)

| Caso reproduzível | Comportamento atual | Correção candidata |
|---|---|---|
| Render quest A não recebida, render quest:null, render mesma quest B já concluída. | Aparece carta indevida de ganho ao trocar contexto; estado recebida só é indexado por quest.id e não limpa quando q=null. | Host destrói/remonta por scope e run. UI deve resetar baseline quando contexto some/muda ou receber identidade explícita, para não celebrar recompensa já armazenada. |
| Abrir conversa; ignorar; clicar imediatamente de novo (intenção bloqueada pelo throttle); host reenviar mesmo view. | pede() limpa fechada mesmo sem emitir nova intenção, então a fala fechada reaparece com view antigo. | Limpar latch apenas ao emitir intenção válida/não throttled (preferir retorno explícito de emite). IDs de diálogos por conversa. |
| Guardar referência de botão de escolha, destroy(), montar de novo no mesmo root com conversa aberta; click() na referência velha. | Não emite intenção (vivo=false), mas onclick chama fechaFala/arruma e sobrescreve data-ilha-ui do novo mount para livre, liberando movimento. | Guardar todos handlers sob AbortController ou limpar closures, adicionar guarda vivo nas rotinas de interação/mutação; destroy deve ser sem efeitos posteriores. |

Reproduzir somente em checkout isolado com diretórios revisados D01, D03 e Dot, sem mesclar produção:
~~~sh
node --test prototypes/ilha/ui/tests/palco.test.mjs
node prototypes/ilha/integration/d03-review-probes.mjs
~~~
O segundo retorna 1 enquanto houver qualquer falha acima; não mascara as negativas. Sem D01/D03, não executar esse arquivo. O harness não contém implementação externa nem instala dependências.

## Sete decisões do contrato

1. Fechamento: intent de quest não é apropriada; sinal modal opcional separado (estado, motivo, dialogueId) e host limpa conversa correspondente. Novo diálogo, novo ID. UI pode ignorar/rejeitar sem emitir intenção.
2. data-ilha-ui: diálogo/recompensa bloqueiam movimento; host deve limpar vetores/teclas/joystick ao entrar/sair, e não confiar no atributo como autorização de evento. O probe stale demonstra necessidade de lifecycle correto. Diário pode permanecer não-modal conforme direção atual.
3. Intent dialogue na abertura só conta progresso depois de aceitar e host validar target/requisito; conversa inicial oferta é host-only (não despachar pro D01 enquanto available). Decidir se pista deve avançar ao abrir ou após cópia lida; sem inventar fato.
4. Aceitar e ouvir são eventos distintos ao pescador. Validado nas quatro rotas do D01 real.
5. pause/resume/abandon target ilha-farol, consistente D01; host confere mapa. Validado pause/resume; abandono não foi executado via UI no probe próprio.
6. Título/recompensa/aviso enriquecidos no host, imagem somente catálogo autorizado. D01 é autoridade de ledger/recompensa; não criar item pelo evento da UI.
7. UI mock retorna available após largar; host real usa abandoned + restartQuestSession com novo runId. Não alterar estado na frente visual.

## Revisão visual estática

CSS define image-rendering:pixelated e escala inteira de retrato (3/4), cenário usa escala z inteira e arredonda posições físicas. DPR fracionário e recortes/layout/touch/foco modal real não verificados. role=dialog e nomes acessíveis existem, porém falta confirmar foco preso no modal e acesso ao host via Tab/AT; não confundir o teste de Escape com validação completa de acessibilidade. 

Cabeçalhos PNG dos arquivos **já no baseline** conferidos sem render: treinador 384×480 (células 32×40), menino/menina 96×128 (24×32), fx-baloes 208×128 (16×16), fx-brilho 400×40 (10 células de 40×40). O mock palco declara LUZ.n=10 mas anima Math.floor(t/110)%16: seis frames saem da imagem; se reutilizar este palco de prévia, usar %LUZ.n. Não significa regressão do mapa D02.

Nenhum merge/deploy. A UI é utilizável para candidato isolado com host sintético; os três negativos, teste de browser/integração real e provenance/arte definitiva permanecem pendentes antes de publicar.
