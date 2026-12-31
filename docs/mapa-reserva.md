# Mapa da reserva

Pedido do Bruno em 31/12/2026: "Convive, antes do Android" e "Pq não põe o mapa mundi também?". O nome da área, em cima da cena, abre o mapa. A lista de áreas não muda e segue como caminho principal de teclado e leitor de tela.

- **Só mostra:** tocar num habitat destaca e lista quem está lá. Não leva a lugar nenhum e não salva nada.
- **Computador:** cobre só a cena; a lista ao lado continua valendo, e o mapa acompanha a troca de área.
- **Celular:** abre por cima, de perto e centrado no treinador; corre com o dedo. "Ver tudo" mostra os 13 de uma vez.
- **Fechado não custa nada:** a imagem do mundo (605 KB) baixa na primeira vez que abre; a contagem se refaz a cada 4 s só com o mapa aberto.
- Gruta, Galerias e Bosque não aparecem: são de descobrir.

| Arquivo | O que é |
| --- | --- |
| `mapa-reserva/mapa.js` e `.css` | a tela, sem conhecer o motor. `LUGAR` diz onde cada cena fica no mapa-múndi, em pixels da cena |
| `tools/tt.js`, entre `MAPA_RESERVA_V1_START` e `_END` | o que a tela lê: `V3.state`, `climaDe`, posição do treinador, companheiro e a cor da hora |
| `tools/mapa_mundi.py` | refaz `img/reserva/mundo-*.webp` com as cenas de hoje. Rodar quando uma cena mudar; o PNG do mapa-múndi fica fora do repositório |
| `tools/test-ranch-mapa-navegador.mjs` | teste num navegador, nos dois tamanhos |

O Celeiro não tem clima no motor, então aparece sem ícone. Visitantes sem ficha (`npc`) não entram na contagem.
