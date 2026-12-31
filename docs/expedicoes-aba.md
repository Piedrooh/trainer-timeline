# Aba Expedições

Botão ao lado do nome da área, no painel do mesmo molde do Diário. Aprovada pelo Bruno em 31/12/2026 (versão 3, "Explore e descubra"). Concept, protótipo e especificação: branch `duet/expeditions-concept`.

- **Só consulta:** nenhum botão leva ao mapa. A entrada é física, com o companheiro que saiba a habilidade.
- **Card:** o companheiro mergulha e a Gruta acende, ou fica em dúvida e ela continua no escuro. Selo "Dive" ou "Precisa de Dive".
- **Ao tocar no card:** quem no rancho aprende, com a área de cada um, e o que já foi descoberto. A descoberta só ganha nome e figura depois de achada.
- **Sem mapa:** o Bruno pediu para tirar em 31/12, porque a graça é explorar.

| Arquivo | O que é |
| --- | --- |
| `expedicoes/catalogo.json` | expedições, separadas dos 13 habitats |
| `expedicoes/aptidoes.json` | quem aprende cada golpe, por espécie e forma, e a espécie de cada morador fixo. Sai de `tools/expedicoes_aptidoes.py` |
| `expedicoes/expedicoes.js` e `.css` | regras (`Expedicoes`) e painel (`criaExpedicoes`), sem conhecer o motor |
| `tools/tt.js`, `criaExpedicoesRancho` | ligação com o rancho: companheiro, moradores e desenho |
| `img/expedicoes/` | recortes das entradas e das chegadas, efeitos e descobertas |

Os dados só são baixados quando a aba é aberta. A cena usa a folha de andar que cada Pokémon já tem, então vale para todos.

## As entradas no rancho

Ligadas em 31/12/2026, com o "Ligar no PokeRanch" do Bruno. Código em `tools/tt.js`, entre `EXPEDICOES_V1_START` e `EXPEDICOES_V1_END`.

| Expedição | Entrada | Golpe | Volta |
| --- | --- | --- | --- |
| Gruta da Nascente | bolhas na ponta esquerda do Lago, 100, 236 | Dive | 84, 236 |
| Galerias dos Fósseis | monte de terra no alto do Vale, 268, 88 | Dig | 268, 108 |
| Bosque Escondido | moita entre as árvores no alto da Floresta, 312, 66 | Cut | 312, 80 |

- A plaquinha só aparece com o treinador perto. Quem não tem o companheiro certo lê o que falta; nada bloqueia o caminho no rancho.
- Entra qualquer Pokémon que esteja seguindo e aprenda o golpe na forma em que está, com a folha de andar e o tamanho do rancho.
- Dentro, o rancho espera. Dá para sair a qualquer momento, e a descoberta é guardada na hora em `pokeranch-expedicoes-v1:` + escopo da conta (`V3scope`), no formato de `Expedicoes().copia()`. Fica neste aparelho.
- Não há mapa na tela em nenhuma (pedido do Bruno).
- `expedicoes/explorar.js`, `explorar.css` e `img/expedicoes/mapas/` são gerados de `previa/expedicoes-mapas` por `ferramentas/publica.py`. Os mapas se editam lá, no Tiled. Só são baixados quando o treinador chega perto da entrada com um companheiro.

Testes: `node tools/test-ranch-expedicoes.cjs` (regras, catálogo, cópias em dia) e `tools/test-ranch-expedicoes-navegador.mjs` (entra, anda, acha, volta e confere a aba, num navegador).
