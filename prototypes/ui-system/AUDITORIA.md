# Auditoria · main `bf9b922`

Só leitura. Contagem feita nas folhas de estilo ativas do beta, do rancho e do Dojo, mais a STORY-D; é contagem de texto do CSS, não do que aparece em cada tela.

| Folha | Cores distintas |
|---|---|
| `beta/style.css` | 92 |
| `beta/ui-v2.css` | 152 |
| `rancho-ui.css` | 67 |
| `beta-ranch-ui.css` | 43 |
| `ficha/ficha.css` | 13 |
| `expedicoes/expedicoes.css` | 20 |
| `expedicoes/explorar.css` | 7 |
| `mapa-reserva/mapa.css` | 16 |
| `dojo/arena.html` | 24 |
| STORY-D (`journal`) | 27 |

Juntas: **416 cores**, entre elas 43 verdes de destaque, 47 verdes-escuros de texto e 22 dourados; **30 raios** e **27 tamanhos de letra**.

A pele HOME já existe em `beta/ui-v2.css` e no molde do Diário em `rancho-ui.css`. O kit parte dela; não inventa outra.

| Família | Hoje | Onde diverge |
|---|---|---|
| Entrada e conta | pronta, no beta | erro e offline têm desenho próprio |
| Trainer Cards | pronta, no beta | verdes e sombras do catálogo diferentes dos do rancho; editor com controles próprios |
| Rancho, ficha, diário | prontos | mesmo molde, mas cada folha repete cor, raio e cabeçalho |
| Expedições | pronta | cartão com verdes próprios |
| Mapa da reserva | pronto | topo e fechar próprios |
| Missões | protótipo aprovado (STORY-D) | é a referência; não muda |
| Dojo de ação | pronto | página própria, com outra letra e outras barras |
| Compêndio | só documento | tela não existe |
| Loja e decoração | documento e módulo (DECOR-01) | tela não existe; sem preço |
| Treino e batalha por turnos | módulos (TRAIN-01, CLASSIC-01) | tela não existe |
| Online | nada | só ilustrativo no concept |
