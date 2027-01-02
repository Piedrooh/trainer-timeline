# Painéis do rancho no padrão único: onda c (UI-01)

Branch `duet/pokeranch-ui-onda-c`, saída da main. Publicar depende do ok do Bruno.

- **Painéis:** Diário, Hoje no rancho, ficha do morador, Expedições, Mapa da reserva e a folha das áreas usam as peças do kit (`pr-cab`, `pr-emblema`, `pr-ic`, `pr-bt`, `pr-seg`, `pr-filtro`, `pr-busca`, `pr-par`, `pr-selo`, `pr-nota`). `.rancho-diario` é a folha de todos e fica em `rancho-ui.css`.
- **Lugar:** no computador a folha abre dentro do mapa, à direita (`lugarPainel`, em `tools/tt.js`). No celular em pé sobe de baixo e deixa o mapa à vista. Deitado, abre à direita e rola inteira, com o título preso.
- **Ícones:** `ui/pr-icones.css` traz os desenhos do kit como máscara, na cor do texto. Saem os caracteres ▤ × ‹ › ★ ☆ e os SVG soltos dos comandos.
- **Escolhido:** dourado com fio escuro também em quem está com você, nas Expedições e no Mapa.
- **Beta no computador:** os painéis deixam de ter estilo próprio. A lista de áreas e os comandos ficam em cápsulas, nas mesmas medidas.
- **Textos:** "Rivalidades" no lugar de "Rivalidades atuais"; sai "Memórias da sua jornada"; a data diz "Hoje" ou "Ontem"; o link do card mostra só o nome do jogo, com o ícone.
- **Conserto junto:** nas miniaturas dos painéis, `encaixaSprite` mede o desenho e o põe inteiro e no meio da caixa. Antes a cabeça de alguns saía cortada.
- **Não muda:** regras, dados, ordem das ações, Roda, modo jogo, câmera, mapas, sprites e os Trainer Cards. O Menu do rancho do concept fica para quando as telas que ele abre existirem.

Teste: `tests/open-world/paineis-browser.cjs`, em sete tamanhos.

Volta atrás: reverter a branch basta; não há dado novo no save.

Ajuste de 2/1/2027, pedido pelo Bruno: com mouse, a fila de filtros do Diário ganha uma seta em cada ponta e anda com a rodinha. Antes ela só rolava com o dedo, e do "Brincadeiras" em diante não dava para clicar no computador. No celular não muda. Uma versão em três linhas foi recusada ("Ficou feio").
