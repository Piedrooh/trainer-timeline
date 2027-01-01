# Memória dos Pokémon (1/1/2027)

Pedido do Bruno a partir do post "Game Psychology for AI NPCs" (20 fichas): entraram três ideias. Ficaram de fora rancor, mentira, roubo e promessa quebrada, porque nada no rancho pode ser maldoso nem cobrar visita.

- **Memória:** de 10 minutos a 3 dias depois, o Pokémon vem até o treinador por causa da última coisa que viveram juntos, lida do Diário. Corrida: leva até a largada. Treino: leva até um alvo do Dojo. Canteiro: vai cuidar das plantas (quem estava lá sozinho dá a vez). Bolinha, passeio, gomas, torcida e a luta que o treinador jogou no Dojo: mostra o objeto. Largada ou alvo a mais de 380 px do treinador: também só mostra o objeto. Quando o treinador vai junto, a plaquinha abre com Correr ou Treinar; se não for, ele desiste sozinho.
- **Retribuição:** de 3 minutos a 20 horas depois de um carinho ou brincadeira, ele devolve do jeito da família da Nature: agitados dão uma volta correndo, firmes ficam de guarda, tranquilos deitam perto, cuidadosos olham e agradecem, gentis pulam, reservados agradecem de longe, arteiros dão um susto de brincadeira. O ritmo é o de cada uma das 25 Natures (`ritmo`).
- **Humor que passa:** o resultado do Dojo dura 5 minutos (eram 45 segundos). Quem perdeu recebe o treinador com o rosto da família (determinado, suspirando, sem jeito ou bravo); quem venceu comemora. Carinho, brincadeira ou encontro bom encerram antes.

## Regras
- Um de cada vez, com 75 a 120 segundos entre um e outro, também ao trocar de mapa, e no máximo uma lembrança e uma retribuição por Pokémon no dia. Só conta quando ele chega: se o treinador se afastou, tenta de novo depois, até três vezes. O mesmo carinho é retribuído uma vez só, e das gomas só um do time lembra por dia. Começou uma brincadeira, corrida, treino ou torneio, anoiteceu ou o treinador embarcou: ele larga a visita. Com um painel aberto (ficha, Diário, mapa), ele espera ao lado e só mostra a lembrança quando fecha. Não acontece de noite, com painel, plaquinha, jogo, torneio, cena ou evento aberto, na lancha, nem com o treinador na saída da trilha.
- Não dá amizade, não grava lembrança e não cria aviso de falta. Quem nunca foi visitado não reclama.
- Vale para todos os Pokémon e Natures, os do [+] e os que moram na água.

## Dados
Nada novo no save. Lê `diarioStore.entries()` e `V3.state()` (`lastTouch`, `lastPlay`, `mood`, `lastEmotion`, `lastEvent`), que já vão para a conta. O que já aconteceu hoje fica em `localStorage` (`pokeranch-lembra:<conta>`), só no aparelho: não entra no save da conta nem no backup. No Diário, a luta jogada pelo treinador grava `from: 'treino'` (campo que já existia), para não ser confundida com as lutas que eles fazem sozinhos; as de antes desta revisão não viram lembrança. Se os dois já tinham lutado sozinhos no mesmo dia, a luta jogada fica no lugar daquela, sem repetir no Diário.

## Código
`tools/tt.js`: `LEMBRA_CORE` (funções puras `RanchLembra`) e `LEMBRA_UI` (`lembraTick`, `lemVem`, `lemChega`, `lemPasso`), em cima do Chamar (`W.vem`, `passoVem`). `emotion` no motor V3 (as duas cópias). `FICHA_PERDEU` em `ficha/ficha.js` repete os rostos do balão.

Testes: `node tools/test-ranch-lembra.cjs` e `node tests/open-world/lembra-browser.cjs`.
