# Mapas de Expedições

Mapas e concepts isolados. Nada daqui é carregado pelo rancho, e nenhum arquivo do jogo muda.

## Abrir

- **Sem servidor:** `preview/gruta-da-nascente.html` abre direto no navegador, com tudo dentro.
- **Para desenvolver:** `python3 -m http.server` na raiz do repositório e abrir `/previa/expedicoes-mapas/preview/`.

Setas ou WASD andam, e tocar no chão também. Enter, espaço ou o botão verde usam o que está perto. Esc volta à superfície. "Ver colisão" pinta de vermelho o que bloqueia e de amarelo a corrente.

## Editar no Tiled

Abra `mapas/gruta-da-nascente/gruta.tmx` ou `nascente.tmx`. As bordas usam terrenos do Tiled, então dá para pintar e o encaixe sai sozinho.

| Camada | O que é |
| --- | --- |
| `chao`, `capim`, `corrente`, `parede` | tiles de 24 px. `parede` bloqueia |
| `cobertura ...` | tampa uma sala escondida até o treinador entrar nela |
| `pecas` | pedras e plantas. A base que bloqueia fica no tileset, em colisão |
| `cortinas` | plantas que passam na frente e ficam transparentes |
| `correntes` | linhas na direção do rio, com a força |
| `luz` | elipses de claridade |
| `interacoes` | chegada, pistas, passagens, subida e nascente |

Depois de salvar:

```sh
python3 ferramentas/exporta.py mapas/gruta-da-nascente/gruta.tmx dados
python3 ferramentas/empacota.py
node testes/expedicao.test.cjs
```

O exportador precisa de Python com Pillow e numpy; os geradores usam também scipy. Rodar `gruta.py` ou `nascente.py` recria o mapa do zero e apaga o que foi editado à mão no Tiled.

## Pastas

- `expedicoes.json`: metadados. Entrada, habilidade, mapas, pistas e descoberta, com `estado` de cada expedição.
- `mapas/`: fontes editáveis. `dados/`: o que o JavaScript lê, com colisão em células de 4 px, no mesmo formato de `tools/reserva.json`.
- `motor/`: regras (`expedicao.js`, sem tela) e desenho (`desenho.js`), separados do motor dos habitats.
- `conceitos/`: Galerias dos Fósseis e Bosque Escondido. São propostas, sem jogo ainda.
- `pranchas/`: imagens dos três mapas e o vídeo curto.
- `ferramentas/`: geradores e gravação do vídeo. As folhas originais não estão no repositório; `FOLHAS`, `RAWASSET` e `FONTE` dizem onde elas ficam.
