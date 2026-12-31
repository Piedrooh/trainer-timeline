# Ficha do morador (Briefing 2, 31/12/2026)

Um painel por Pokémon, só para leitura, aberto pelo nome na plaquinha. Quem dorme, está ocupado, na lancha ou no canteiro mostra a plaquinha só com o nome, que também abre.

- `ficha/ficha.js`: `fichaDoMorador(m, d)` é a função pura (estado para ficha); `criaFicha(o)` monta o painel com o molde do Diário. A ligação com o rancho fica em `tools/tt.js` (`criaFichaRancho`, `nomeAbreFicha`, `plaquinhaSoNome`).
- Lê `V3.snapshot()`, nunca `V3.state(m)`: `state()` cria o registro de quem ainda não tem um. Lembranças só por `diarioStore.entries()`; a frase vem do Diário.
- Corações: afinidade em faixas de 20. Amigos e rivais seguem `amigo()` e `rival()`; o declarado vem antes, depois o vínculo mais forte, até 3 de cada.
- Humor ruim suavizado (escolha do Bruno): Solitário = Quieto, Cansado = Sonolento, Desconfortável = Inquieto, Frustrado = Emburrado.
- Retratos: `python3 tools/retratos.py PASTA_DO_SPRITECOLLAB` gera `img/ficha/` (uma folha 4x4 por morador), `ficha/retratos.json` e `docs/retratos-creditos.md`. Só são baixados quando uma ficha abre e ficam fora da instalação do `sw.js`. Rodar de novo quando um morador novo entrar em `rancho.html`. Quem entra pelo [+] ou evolui no card usa o endereço do SpriteCollab (`m.ret`).
- `fichaRosto()` escolhe a expressão pelo humor e pelo que acabou de acontecer, e cada expressão tem uma palavra só (`FICHA_HUMOR`): 12 rostos, 12 nomes. Quem não tem o retrato pedido usa o mais próximo, com a palavra certa. Sad, Pain, Teary-Eyed e Crying estão nas folhas, mas não são usadas, para não soar como pedido de cuidado.
- A linha do Dojo guarda, no meio, o lugar da medalha individual da Fase 4.

Teste: `node tools/test-ranch-ficha.cjs`.
