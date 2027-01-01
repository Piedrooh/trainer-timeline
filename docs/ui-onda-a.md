# Menus no padrão único: onda a (UI-01)

Branch `duet/pokeranch-ui-onda-a`, saída da main. Publicada na main em 1/1/2027 com o ok do Bruno ("Publicar").

- `ui/pr-ui.css` é a cópia do kit (`prototypes/ui-system/pr-ui.css` na branch `duet/pokeranch-ui-system`). Não editar aqui: a mudança é feita no kit e copiada. `tools/test-ranch-roda.cjs` compara as duas quando as pastas estão juntas.
- `<html class="pr-base">` só dá as variáveis `--pr-*`. Quem ganha as peças do kit é o elemento com `.pr`; por enquanto, só a Roda.
- **Roda** (escolha do Bruno, 1/1/2027): o menu do Pokémon abre em volta dele. Mesmas ações, mesma ordem, mesmos desenhos e mesmos `data-acao`; `.menu-nome`, `.nm` e `.ops` continuam. A conta é o trecho `RODA_START` em `tools/tt.js`, igual ao kit. A lista de times e o mural do Dojo continuam plaquinhas, com as cores novas.
- Nenhum texto do mapa fica por trás da Roda: com ela aberta os nomes dos Pokémon não aparecem, a placa de saída que ficaria embaixo some, e um aviso que chegue vai para o canto mais livre (`livraRoda`). O teste é `tests/open-world/roda-browser.cjs`.
- Rancho, Diário, ficha, quadro, Mapa da reserva e Expedições usam as cores do kit no lugar dos verdes, cinzas e dourados de cada um. Fechar, abas, filtros e páginas passam a ter 44 px. O foco do teclado é azul em todos. O escolhido ganha o fio escuro dentro do dourado.
- No beta do computador, o × e as abas voltam a ser redondos como no resto.
- Não muda: posição dos menus, modo jogo, câmera, textos, sons, save e os Trainer Cards.

Volta atrás: reverter a branch basta; não há dado novo no save.
