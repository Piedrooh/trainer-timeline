# Mapas de Expedições

As três expedições, isoladas do rancho: Gruta da Nascente (Dive), Galerias dos Fósseis (Dig) e Bosque Escondido (Cut). Não há mapa nem minimapa na tela, a pedido do Bruno: a ideia é explorar.

## Abrir

- **Sem servidor:** `preview/expedicoes.html` abre direto no navegador, com tudo dentro.
- **Para desenvolver:** `python3 -m http.server` na raiz do repositório e abrir `/previa/expedicoes-mapas/preview/`.

Setas ou WASD andam, e tocar no chão também. Enter, espaço ou o botão verde usam o que está perto. Esc volta ao habitat. No habitat, os botões do alto trocam de expedição e os de baixo trocam o companheiro. "Ver colisão" pinta de vermelho o que bloqueia e de amarelo a corrente.

## Editar no Tiled

Abra qualquer `.tmx` de `mapas/`. As bordas usam terrenos do Tiled, então dá para pintar e o encaixe sai sozinho.

| Camada | O que é |
| --- | --- |
| `chao`, `capim`, `corrente`, `parede` | tiles de 24 px. `parede` bloqueia |
| `cobertura ...` | tampa uma sala até o treinador entrar nela. Com a propriedade `isola` no mapa, só a sala atual aparece |
| `bloqueio` | só colisão, não aparece no jogo. É a mata fechada do Bosque |
| `mudaveis` | o que o golpe do companheiro muda: terra que vira buraco, moita que some. `caixa` é a área que ela fecha |
| `pecas` | pedras e plantas. A base que bloqueia fica no tileset, em colisão |
| `cortinas` | plantas que passam na frente e ficam transparentes |
| `correntes` | linhas na direção do rio, com a força |
| `luz` | elipses de claridade |
| `interacoes` | chegada, pistas, passagens, lugares de cavar e cortar, subida e descoberta |

Depois de salvar:

```sh
python3 ferramentas/exporta.py mapas/gruta-da-nascente/gruta.tmx dados
python3 ferramentas/empacota.py
node testes/expedicao.test.cjs
node testes/cavar-e-cortar.test.cjs
```

O exportador precisa de Python com Pillow e numpy; os geradores usam também scipy. Rodar `gruta.py`, `nascente.py`, `fosseis.py` ou `bosque.py` recria o mapa do zero e apaga o que foi editado à mão no Tiled.

## Pastas

- `expedicoes.json`: metadados. Entrada, habilidade, mapas, pistas e descoberta, com `estado` de cada expedição.
- `mapas/`: fontes editáveis. `dados/`: o que o JavaScript lê, com colisão em células de 4 px, no mesmo formato de `tools/reserva.json`.
- `motor/`: regras (`expedicao.js`, sem tela) e desenho (`desenho.js`), separados do motor dos habitats.
- `pranchas/`: imagens e vídeos das três. Mostram o mapa inteiro e servem para revisão, não para o jogador.
- `ferramentas/`: geradores e gravação do vídeo. As folhas originais não estão no repositório; `FOLHAS`, `RAWASSET` e `FONTE` dizem onde elas ficam.

## Usar o motor

```js
var J = new Expedicao.Jogo(mapas, { expedicao: item, companheiro: { id, rotulo, dive, dig, cut, ... }, descobertas: [], evento: function (nome, valor) {} });
J.avanca(dt, { dx, dy });  // ou J.toque(x, y)
J.opcao();                 // o que a plaquinha mostra, ou null
J.age();                   // usa a opção
J.volta();                 // volta ao habitat de qualquer ponto
J.registro();              // { expedicao, descobertas }
```

`mapas` leva o habitat da entrada e os mapas da expedição, lidos de `dados/`. `item` vem de `expedicoes.json`. Uma expedição nova é um item ali e um mapa do Tiled.

## Levar para o PokeRanch

`python3 ferramentas/publica.py` copia os mapas e junta o motor em `expedicoes/explorar.js` (com `motor/tela.js` e `motor/tela.css`, a tela usada no rancho). `--aba` refaz também as figuras da aba. Depois, `python3 tools/pwa.py` na raiz. Aqui o jogo roda com `direto: true`: a entrada e a volta são do rancho.
