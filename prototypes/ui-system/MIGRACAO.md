# Consumidores e migração

Concept aprovado pelo Midas em 1/1/2027. Publicar cada onda continua dependendo do ok dele. Uma onda por branch, com prints de antes e depois e os testes atuais passando. IDs, handlers e textos lidos por teste não mudam.

| Onda | O quê | Arquivos de hoje | Cuidado |
|---|---|---|---|
| a | tokens, volta, fechar, botões, abas e a Roda do Pokémon | entra `pr-ui.css` ao lado do que existe | nomes antigos viram atalho para `--pr-*`; fora a Roda, nada muda de lugar |
| b | entrada e galeria de cards | `beta/ui-v2.css`, `beta/style.css` | `legacy-template.css` protege a arte dos cards e fica fora |
| c | rancho, ficha, diário, mapa, expedições | `rancho-ui.css`, `ficha/`, `expedicoes/`, `mapa-reserva/`, `beta-ranch-ui.css` | o modo jogo no celular e a câmera não mudam |
| d | loja, decorar, compêndio | telas novas sobre DECOR-01 e CON-02 | sem preço nem economia |
| e | treino, batalha por turnos, Dojo, online | telas novas sobre TRAIN-01 e CLASSIC-01; `dojo/arena.html` | cada modo só depois do próprio concept aprovado |

Quem consome: o dono de cada onda importa `pr-ui.css`, `pr-ui.js` e `pr-icones.js` e escreve só CSS de posição. Mudança no kit passa pelo dono do UI-01 e sobe a versão.

O CSS antigo de cada família sai na própria onda, depois de conferido que ninguém mais usa.
