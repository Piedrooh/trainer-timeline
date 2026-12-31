# Mapa da reserva (conceito, briefing 4)

Protótipo isolado, com dados de exemplo. Não está ligado ao rancho: não importa `rancho.html`, `rancho-ui.js`, `tools/tt.js` nem o motor V3, não navega e não salva. Tocar num habitat só o destaca, com as trilhas dele e quem está lá.

Abrir: servidor na raiz do repositório e `previa/mapa-da-reserva/index.html`. Imagens: `ferramentas/imagens.mjs`. Teste: `testes/navegador.mjs`.

## De onde vem cada coisa
- **Posições e trilhas:** `grafo.js`, gerado por `ferramentas/gera.py` a partir de `cenas[*].saidas`, a fonte do `worldGraph`. L/R mudam a coluna e T/B a linha; o resultado é a mesma disposição do mapa-múndi de onde os 13 mapas foram recortados. Cada trilha encosta na miniatura no ponto real da saída. Gruta, Galerias e Bosque (expedições) ficam fora.
- **Clima:** recortes das folhas que o rancho já usa em `img/reserva/fx`. O exemplo segue a tabela `CLIMA`. O Celeiro não tem clima no motor, então aparece sem ícone.
- **Moradores, treinador e companheiro:** `exemplo.js`, sintético, no formato de `V3.snapshot().residents` (`area`).
- **Miniaturas:** 5 são as de `img/reserva/thumbs/`. As outras 8 (Posto, Campo, Floresta, Celeiro, Jardim, Pântano, Vale e Vulcão) são a cena publicada reduzida a 144x85, em `thumbs/`, porque o arquivo citado em `cenas[*].mini` não existe no repositório e a miniatura em uso na lista ainda é a do mapa antigo.

## Onde o mapa abre (proposta)
O nome da área, com o pino que já está em cima da cena ("Posto"), vira o botão do mapa.
- **Computador:** o mapa cobre só a cena. A lista continua ao lado, inteira e utilizável.
- **Celular:** abre por cima, no molde do Diário. Fechar devolve a lista como estava. A barra do celular já tem cinco botões; o nome não pede lugar para um sexto.
- **Teclado e leitor de tela:** a lista não muda e segue como caminho principal. No mapa, cada habitat é um botão com nome, clima, moradores e marcas no rótulo. Esc fecha e o foco volta ao nome da área.

## Decisões do mantenedor
1. Substitui a lista, convive com ela ou não entra. Sugestão: convive.
2. Junto com a reformulação do Android ou antes. Sugestão: antes, porque abre numa camada própria.

## Para quem for integrar
- O companheiro troca de mapa junto com o treinador (`companheiroVai`), então as duas marcas quase sempre ficam no mesmo habitat. "Companheiro longe" existe só para mostrar as marcas separadas.
- `snapshot()` devolve em casa quem está numa visita de torneio ou encontro (`held`); durante essas atividades a contagem difere do que se vê na cena.
- Os visitantes sem ficha no V3 (`npc`) não entram na contagem.

## Conferido
Chromium, em 7 tamanhos (360x640 a 1920x1080). Não testado: Android de verdade, leitor de tela e PWA. No celular de 640 px de altura o mapa rola.
