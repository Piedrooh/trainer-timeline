# Entrada e Trainer Cards no padrão único: onda b (UI-01)

Branch `duet/pokeranch-ui-onda-b`, saída da main. Publicar depende do ok do Bruno.

- `beta/telas.css` substitui `beta/style.css` e `beta/ui-v2.css`: só posição, o fundo que anda e a abertura aprovada. Botões, campos, abas, busca, cartões, blocos e cores vêm de `ui/pr-ui.css`. Os ícones são os do kit, pintados na cor do texto (`.ico`).
- **Abertura:** mapa, Pokémon, placa e botão do Google iguais. Mudam o aviso de erro e o botão Baixar o app.
- **Lista:** o título repetido e a faixa de instrução saem da vista e continuam para leitor de tela. A seta do topo só aparece na edição, onde há para onde voltar. Os Pokémon ao lado do Entrar no rancho continuam.
- **Edição:** três cartões, barra fixa embaixo, Adicionar Pokémon no fim da lista. Mesmos ids, mesma ordem de ações e mesmos dados. Tocar num card criado continua abrindo a edição; a tela só de ver do concept não entrou.
- **Não mudam:** os 17 cards, os 41 modelos (`legacy-template.css`), login, salvamento, busca e o voltar do aparelho.
- `tools/page_bundles.py` passa a marcar a versão dos estilos e scripts do beta no endereço.

Teste: `tests/beta/telas-browser.cjs` em cinco tamanhos (320×568, 390×844, 844×390, 820×1100, 1280×760). Com `BASE=` ele compara cada peça dos 17 cards, dos 41 modelos e da abertura com outra cópia do site.

Volta atrás: reverter a branch basta; não há dado novo.
