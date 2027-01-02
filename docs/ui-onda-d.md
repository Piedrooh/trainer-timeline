# Treino, torneio, corrida e avisos no padrão único: onda d (UI-01)

Branch `duet/pokeranch-ui-onda-d`, saída da main. Publicar depende do ok do Bruno.

- **Treino de ação** (`dojo/`): `arena.html` passa a usar `ui/pr-ui.css` e `ui/pr-icones.css`, sem cores nem letra próprias. Escolha, lista de rivais e troca de golpe são folhas (`pr-cab`, `pr-golpe`); as placas da luta são `pr-luta` com `pr-vida`; o fim é uma caixa no meio, com véu e a medalha do torneio na vitória.
- **Lugar:** no celular em pé a folha sobe de baixo e deixa a arena à vista. Deitado e no computador, abre à direita. No fim, deitado, são duas colunas.
- **Textos do treino:** "Vitória" ou "<nome> venceu", e os botões "De novo", "Outro rival" e "Sair". Voltar é a seta ao lado do título. Nomes compridos encolhem até caber (`encaixa`).
- **Mural do Dojo:** "Começar torneio" é a ação principal; "Treino de ação (manual)" vira "Treino de ação".
- **Torneio:** a chave segue na tábua de Mystery Dungeon, com a letra e as cores do kit. Quem tem a sua torcida ganha o aro dourado com fio escuro.
- **Caixas do rancho** (`.acoes`, `.dica-jogo`, `.aviso-jogo`): mural, lista de times, botão da lancha, comando da corrida e da bolinha, e avisos usam as mesmas cápsulas.
- **Não muda:** regras, dano, IA, amizade, rivalidade, golpes, controles da luta, mapas, sprites, sons e os Trainer Cards.
- **Ainda não existe no rancho:** batalha por turnos, tela de EVs, loja, compêndio, decoração e online. Entram no kit quando existirem.

Testes: `tests/open-world/jogos-browser.cjs` (sete tamanhos) e `tools/test-dojo-browser.cjs` (seis, com `tablet` e `curto` novos).

Volta atrás: reverter a branch basta; não há dado novo no save.
