# Revisão geral do rancho (31/12/2026)

Pedido do Bruno: "dá uma revisada geral". Cada parte já tinha sido revisada sozinha; aqui foi o que acontece quando elas se encontram, mais a abertura, a rede ruim e as atualizações.

## Corrigido
- **Corrida do Campo no celular:** o joystick sumia já na ida até a largada, então não dava para começar. Agora ele só sai quando a corrida começa.
- **Lista do Swift no celular:** o dedo arrastava o mapa em vez de rolar a lista. Agora rola a lista.
- **Evoluir:** com o Pokémon fora da vista, a câmera ia para o canto do mapa (a cena escondia a escala do zoom). Vai até ele.
- **Companheiro ao abrir o rancho:** saía de outra trilha e atravessava árvore e água até o treinador. Já aparece ao lado.
- **Flor plantada (Worry Seed):** corrida, encontro e torneio a apagavam, e no primeiro mapa aberto ela podia não aparecer. Fica o dia dela inteiro.
- **Celular, "Passear como":** tocar no treinador já escolhido o tirava do rancho e levava o joystick junto. Só no computador esse toque continua tirando.
- **Navegando ou no meio de um golpe**, voltar para a página não reabre mais o mapa; a equipe reunida também não some quando outro aparelho salva.
- **Dojo:** com o treino comum aberto, o "Treino de ação (manual)" do mural não fazia nada. Agora troca um pelo outro. Bandos de pássaros não piam por cima do treino.
- **Depois de uma publicação**, quem voltava recebia a página nova com a ficha, as expedições, o mapa e o login antigos guardados no aparelho. O `sw.js` confere a marca `?v=` e busca a versão certa.
- **Internet travada:** a página espera 4 segundos e abre a guardada; a lista de Pokémon espera 12; cada folha, 15. Antes esperava sem limite.
- **Trainer Card em edição:** uma versão nova não recarrega mais a página no meio do que está sendo digitado; aparece o aviso de atualizar.
- **Atualização mais leve:** as imagens do treinador com o conteúdo no nome não baixam de novo, e uma que falhe não segura a versão.

## Conferido e em ordem
Treze mapas em pé, deitado, no computador e de noite: nenhum erro de página nem arquivo faltando, 60 quadros por segundo no navegador de teste e memória estável depois de quatro voltas (3,5 a 4,1 MB).

## Fica para decidir
- **Som:** os sons de ambiente ficam na memória depois de tocados (até uns 110 MB passando por todos os mapas de dia) e seguem com a página escondida. Não mexi, porque a pausa já calou o som do Bruno antes (31/12).
- **Sem internet**, um mapa nunca visitado abre sem chão.
- Falta celular de verdade.

Testes: `tests/open-world/geral-browser.cjs`, `tools/test-sw.cjs`, `tools/test-app-update.cjs` e a cena da câmera em `tests/open-world/evoluir-browser.cjs`.
