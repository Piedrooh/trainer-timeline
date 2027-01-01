# Contrato de UI · v0.1

Vale para qualquer menu do PokéRanch depois da aprovação do Midas. Cada menu novo cita a versão que usa. Falta alguma coisa no kit? Peça ao dono do UI-01 pela issue 4; não crie uma variante no módulo.

## Duas formas, uma regra

1. **Fora do mapa: tela HOME.** Fundo em degradê com quadrados, faixa branca inclinada com a volta dourada, conteúdo em blocos, pé com a ação principal. Menu, Trainer Cards, Compêndio, Loja, Treino, Sala, Ajustes.
2. **Por cima do mapa: folha creme.** No celular em pé sobe de baixo; deitado e no computador fica à direita. Fecha no × do canto. Ficha, Diário, Expedições.

O fundo HOME nunca cobre mapa nem combate. No jogo, só botões redondos, plaquinha e barras.

## Regras

- **Selecionado** é sempre o contorno dourado. Aba de tela é o sublinhado; troca dentro de folha é o segmento; filtro é a pílula cheia.
- **Uma ação principal** por tela, à direita no pé ou larga na folha. Secundária clara. Sair, desistir e apagar em vermelho, e a confirmação começa no botão seguro.
- **Voltar** só em tela HOME, **×** só no que está por cima do mapa. Nunca os dois.
- **Dourado** é seleção, destaque ou recompensa. **Lilás** só Side Quests. **Laranja** só rival e Dojo. Cor de tipo só em golpe e tipo. Nenhuma delas vira outro tema.
- **Erro** que pede ação fica na própria tela (`.pr-nota`) e diz o que aconteceu com os dados. O aviso curto (`.pr-aviso`) é só para o que deu certo.
- **Vazio** mostra a peça apagada, um título e uma linha. O que ainda não foi descoberto não revela nome nem arte.
- **Texto** curto, sem explicar o jogo. Nada de texto em cima de arte sem sombra própria.
- **Ícone** de traço do kit para função; sprite do jogo para conteúdo e para tipo. Sem emoji. Ícone sozinho leva `aria-label`.
- **Toque** de 48 px; 44 no mínimo. **Foco** visível, Tab circula na folha, Esc fecha e devolve o foco.
- **Movimento**: fundo em 60 s, folha em 0,22 s, nada mais. `prefers-reduced-motion` desliga tudo.
- **Redesenhar a tela não dispara evento de jogo.** O kit não lê nem grava nada.
- CSS de módulo só posiciona. Cor, letra, raio e sombra vêm de `--pr-*`.

## Tokens

| Grupo | Valores |
|---|---|
| Tinta e papel | `tinta #214e4b`, `tinta-2 #47695f`, `papel #fffef8`, `papel-2 #f4fbf3`, `menta #e4f3e9`, `linha #cfe5d8`, `borda #42a99b` |
| Identidade | `cor #137f76`, `cor-funda #0c5f58`, `cor-clara #dff2e7` |
| Destaque | `sol #ffb510`, `sol-funda #e79516`, `sol-clara #fff2cf` |
| Estados | `certo #1b7a50`, `alerta #8a5200`, `erro #b03649`, `rival #c4561a`, `foco #175c9b` |
| Letra | Round 500, 700 e 800; 12, 14, 16, 20 e 24 px |
| Espaço e raio | 4, 8, 12, 16, 24 · 8, 12, 16, 24 |
| Luz | `data-luz="lilas"` (Side Quests) e `data-luz="dojo"` (rival) trocam só a identidade |

## Componentes

Tela `.pr-menu .pr-topo .pr-faixa .pr-volta .pr-miolo .pr-pe` · folha `.pr-folha .pr-cab` · botões `.pr-bt` (`um`, `suave`, `perigo`, `curto`, `cheio`) e `.pr-ic` · navegação `.pr-abas .pr-seg .pr-filtro` · conteúdo `.pr-bloco .pr-capsula .pr-cartao .pr-rosto .pr-par` · medida `.pr-trilho .pr-vida .pr-pontos .pr-conta .pr-selo` · formulário `.pr-campo .pr-busca .pr-chave .pr-passo` · estado `.pr-nota .pr-aviso .pr-dialogo .pr-vazio .pr-osso` · jogo `.pr-hud .pr-lugar .pr-coluna .pr-placa .pr-luta .pr-golpe .pr-tipo`.

Ainda não desenhados nesta versão: lista suspensa, menu de contexto, popover e dica. Entram quando um menu precisar.

## Exceções que ficam como estão

| O quê | O que o kit toca |
|---|---|
| Entrada: cenário, logo de madeira e botão Google | só o aviso de erro e "Tentar de novo" |
| Trainer Cards de cada jogo | só a volta, a faixa e os controles em volta |
| Aba Meus cards da conta vinculada | nada nos 17 cards: retrato, número, idade e estilo de cada jogo vêm prontos do `index.html` e da folha dele, em shadow DOM, na mesma ordem. Não viram `.pr-bloco`, não trocam por capa de jogo e não levam contorno dourado. O kit fica com a faixa, a troca de aba, a busca e a contagem |
| Cards criados no beta | continuam como blocos com a capa do jogo, embaixo dos 17; nas outras contas, só eles |
| Diário de missões da STORY-D | nada; a prévia mostra a tela aprovada de `3f7b6a4` |
| Chamar e Brincar | continuam dentro da plaquinha do nome |
| Expedições | sem explicação e sem mapa |
| Dojo de ação | controles atuais; não se mistura com a batalha por turnos |

## Escolhas do concept que esperam o Midas

- Um botão **Menu** no rancho, que junta todas as famílias. Os botões atuais continuam.
- **Compêndio** como bloco próprio do Menu, e não terceira aba do Diário (proposta do CON-02).
