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
| `img/expedicoes/` | recortes do Lago e da Gruta, efeitos e pérola |

Os dados só são baixados quando a aba é aberta. A cena usa a folha de andar que cada Pokémon já tem, então vale para todos.

**Ainda não ligado:** "Mergulhar" no Lago. A entrada fica na ponta esquerda do Lago (pedido do Bruno, 31/12), no mesmo ponto de `previa/expedicoes-mapas/expedicoes.json`: `x 100, y 236`, com volta em `x 84, y 236`. Quando existir, a expedição grava em `pokeranch-expedicoes-v1:` + escopo da conta (`V3scope`), no formato de `Expedicoes().copia()`; a aba só lê.

Teste: `node tools/test-ranch-expedicoes.cjs`.
