# Ficha do morador (Briefing 2, 31/12/2026)

Um painel por Pokémon, só para leitura, aberto pelo nome na plaquinha. Quem dorme, está ocupado, na lancha ou no canteiro mostra a plaquinha só com o nome, que também abre.

- `ficha/ficha.js`: `fichaDoMorador(m, d)` é a função pura (estado para ficha); `criaFicha(o)` monta o painel com o molde do Diário. A ligação com o rancho fica em `tools/tt.js` (`criaFichaRancho`, `nomeAbreFicha`, `plaquinhaSoNome`).
- Lê `V3.snapshot()`, nunca `V3.state(m)`: `state()` cria o registro de quem ainda não tem um. Lembranças só por `diarioStore.entries()`; a frase vem do Diário.
- Corações: afinidade em faixas de 20. Começa em 20 e nunca cai; soma ao encostar (3, a cada 12 s), brincar, treinar, correr e reunir o time (4, 3, 2, 1) e passear junto (1 a cada 30 s andando, `stroll()`; Bruno, 31/12). Amigos e rivais seguem `amigo()` e `rival()`; o declarado vem antes, depois o vínculo mais forte, até 3 de cada.
- Nome do humor: é o nome do arquivo do retrato, traduzido (`FICHA_NOME`; Bruno, 31/12: "conforme a nomenclatura de cada portrait"). A ficha escreve o nome do retrato que está na tela; quem só tem o Normal mostra "Normal".
- Retratos: `python3 tools/retratos.py PASTA_DO_SPRITECOLLAB` gera `img/ficha/` (uma folha 4x4 por morador), `ficha/retratos.json` e `docs/retratos-creditos.md`. Só são baixados quando uma ficha abre e ficam fora da instalação do `sw.js`. Rodar de novo quando um morador novo entrar em `rancho.html`. Quem entra pelo [+] ou evolui no card usa o endereço do SpriteCollab (`m.ret`).
- `fichaRosto()` escolhe a expressão pelo humor e pelo que acabou de acontecer. Sad, Pain, Teary-Eyed e Crying estão nas folhas, mas não são usadas, para não soar como pedido de cuidado.
- A linha do Dojo guarda, no meio, o lugar da medalha individual da Fase 4.

Teste: `node tools/test-ranch-ficha.cjs`.

## Retratos nos balões (31/12)

- Pedido do Bruno: "ao invés dos pokémon se comunicarem por balões com emojis, vamos usar esses portraits". `ROSTO` em `tools/tt.js` liga cada emoção do balão a uma lista de expressões; `criaRetratos()` em `ficha/ficha.js` usa a mesma folha da ficha, baixada uma vez, 1,5 s depois de abrir a área (25 KB no Campo).
- Continuam com ícone: gente (treinador e NPCs), goma, folha do jardim e o punho do treino e do torneio, que marca o tempo do toque. Também quem não tem retrato para aquela emoção (13 dos 84 moradores só têm o Normal) e quando a imagem não chegou.
- `cabeRosto()` empurra o balão para não sair do mapa nem cobrir o do vizinho. Tamanho em `RT` e `.balao.rt`.
- Teste: `node tools/test-ranch-baloes.cjs`.

## Nitidez dos retratos

O retrato tem 40 × 40 pixels. Em `ladoRosto` (tools/tt.js), cada pixel dele ocupa um número inteiro de pixels da tela, no tamanho mais perto de 28 do mapa. Com tamanho fixo, um monitor a 100% jogava fora um em cada quatro pixels e os olhos sumiam. No painel da ficha, `retratoLiso` triplica o retrato antes de o navegador ajustar o tamanho.

`sw.js` confere com o site todo arquivo sem hash no nome a cada versão nova. Sem isso, a versão nova guardava o `ficha/ficha.js` velho e os balões voltavam ao ícone.

Quem só tem o rosto normal (13 moradores) mostra esse rosto com o ícone da emoção no canto (`.canto` em tools/tt.css).

## O que cada rosto quer dizer (revisão de 31/12)

`ROSTO` em tools/tt.js: Feliz = contente (`alegria`, `nota`); Alegre = festa, carinho, vitória (`musica`, `coracao`); Surpreso = foi chamado ou levou susto (`emocao`); Inspirado = curioso (`curioso`); Preocupado = dúvida, espera, solidão (`duvida`); Atordoado = molhado, sem graça, fugindo (`suor`); Suspirando = cansado ou com calor (`cansado`, `sono`) e, com o z no canto, dormindo (`dorme`); Determinado = pronto para lutar, aquecendo (`batalha`); Bravo = briga (`raiva`); Com dor = perdeu ou tropeçou (`dor`). `ICONE` diz qual ícone usam os sentidos que não têm um só deles. O rosto do balão é o mesmo que a ficha mostra para aquele humor.

## Corpo na cor do rosto (31/12)

Vileplume, Slowbro, Jynx, Exploud e Walrein que entram pelo [+] andam com a folha da mesma versão do retrato (`TT_COR` e `ttCorpo` em tools/tt.js; Bruno: "Trocar os cinco"). Quadros, tempos e contorno são iguais aos da folha comum, só a cor muda. Machamp e Hitmonchan já combinavam e não têm essa folha. Shiny segue na folha comum. Nada é salvo: só o endereço muda.
