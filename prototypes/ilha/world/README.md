# D02 · Mapa regional da Ilha das Marés (protótipo isolado)

Sete mapas ligados da ilha, editáveis no Tiled, com colisão, níveis de terreno, portas, entidades e três atalhos opcionais. Segue o
[contrato do sprint paralelo 01](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/SPRINT-ILHA-PARALELO-01.md).
Nada aqui toca no rancho, no save, na main ou em deploy.

- **Base:** `main` em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`, a que o contrato congelou.
- **Branch:** `duet/ilha-world-map`. O SHA da entrega é a ponta da branch.
- **Pasta:** só `prototypes/ilha/world/`.

![Passeio pelos mapas](preview/imagens/passeio.gif)

## Abrir

Na raiz do repositório, `python3 -m http.server` e depois `/prototypes/ilha/world/preview/`.

Setas, WASD ou toque andam. Enter, espaço ou o botão verde usam o que está perto. **Ir para** troca de mapa. **Revisar** mostra colisão, níveis,
IDs e o setor inteiro, liga os golpes do companheiro e marca as peças A e B como prontas, para testar a porta do farol.

Para um HTML só, sem servidor: `python3 prototypes/ilha/world/ferramentas/arquivo_unico.py /tmp/ilha.html`.

Imagens: [ilha inteira](preview/imagens/ilha.webp), [colisão e IDs](preview/imagens/ilha-colisao-e-ids.webp), [farol por dentro](preview/imagens/farol-interior.webp).

## Mapas

Os seis setores são fatias de um desenho só, na grade do blockout do CON-07 (144 x 72 tiles, setores de 48 x 36). O tile passou de 16 para 24 px,
o dos mapas de expedição, então cada setor tem 1152 x 864 px. Chão, rio, costa e encostas continuam de um mapa para o outro.

| ID | Lugar | Liga com |
| --- | --- | --- |
| `cais-enseada` | píer, barco, armazém, casa do barqueiro, praia | vila, mata (duas portas) |
| `vila-mares` | praça, feira, loja, posto, casa, armazém, mural | cais, ruínas |
| `mata-nascente` | rio, três pontes, clareiras, nascente | cais (duas portas), ruínas, costa |
| `ruinas-guardiao` | encruzilhada, pátio, templo sem teto | vila, observatório, mata |
| `observatorio-mare` | laboratório, torre, estufa, mirante | ruínas, costa |
| `costa-piscinas` | piscinas rasas, ilhota, cabo do farol | mata, observatório, farol |
| `farol-interior` | depósito, escada, galeria do mecanismo | costa |

Interior de casas, laboratório, gruta e templo fechado não existem: são pontos de interesse (`poi-*`) para depois.

## world.json

O formato é o do contrato: `schemaVersion`, `destinationId`, `maps[]` com `id`, `width`, `height`, `entry`, `entities` (`id`, `kind`, `x`, `y`) e `doors`
(`id`, `x`, `y`, `toMapId`, `toEntry`, `requires?`). Cada mapa tem mais três campos:

- **`collision`**: `{type:"grid", cellSize:8, cols, rows, grid}`. Uma linha de texto por linha de células: `0` livre, `1` bloqueado, `2` água funda (bloqueia a pé), `3` água rasa (dá para andar, como nos habitats). Fora do mapa é bloqueado. A célula de 8 px é o passo de busca que o motor das expedições já usa.
- **`terrain`**: `levels` tem um dígito por tile de 24 px (0 praia e mata, 1 planalto, 2 terraço, 3 templo). `stairs` são os únicos lugares onde o nível muda.
- **`shortcuts`**: atalhos por golpe, sempre `optional:true`. `kind:"clear"` libera o retângulo `clears`; `kind:"link"` leva de `from` a `to` e volta. Quem ignorar este campo continua com a ilha inteira e a missão completa.

`kind` das entidades: `npc`, `inspect`, `collect`, `interact`, `exit` (barco) e `poi`. Os testes usam um corpo de 6 px para cada lado, porta a 28 px e interação a 34 px.

Só `porta-costa-farol` tem `requires`: `["peca-a","peca-b"]`. A saída do farol nunca tranca.

| Atalho | Onde | Ganho medido |
| --- | --- | --- |
| `atalho-cut-mata` | moita a oeste do rio | 1092 px viram 88 px |
| `atalho-dig-ruinas` | do caminho de baixo ao pátio | 553 px viram um túnel |
| `atalho-dive-ilhota` | da margem à ilhota com `componente-dive` | único jeito de chegar à ilhota, que é a rota opcional da peça B |

## Editar no Tiled

Abra `tiled/ilha-das-mares.world` para ver os seis setores juntos, ou um `.tmx`. As bordas são terrenos do Tiled (wangsets). Precisa do Tiled 1.9 ou mais novo.

| Camada | Efeito |
| --- | --- |
| `encosta`, `mata`, `muro`, `queda`, `bloqueio` | fecham o tile |
| `mar-raso`, `mar-fundo`, `rio` | água, pelo desenho do tile |
| `escada`, `ponte` | abrem o tile, por cima de encosta e água |
| `nivel` (oculta) | nível de cada tile |
| objetos `pecas`, `entidades`, `portas`, `entradas`, `atalhos`, `escadas` | o que vai para o `world.json`. A base sólida de cada peça está no tileset |

Depois de salvar: `python3 prototypes/ilha/world/ferramentas/exporta.py` (com `--pranchas` refaz as imagens) e os testes. Precisa de Pillow e numpy.
**`gera_ilha.py` recria os mapas do zero e apaga o que foi editado à mão.**

## Testes

```sh
node prototypes/ilha/world/testes/mundo.test.cjs
python3 prototypes/ilha/world/testes/sincronia.py
npm i --prefix /tmp/qa jsdom @napi-rs/canvas
NODE_PATH=/tmp/qa/node_modules node prototypes/ilha/world/testes/preview.test.cjs
```

Resultado em 01/01/2027, tudo passou:

- **Mapa:** IDs do contrato, alvos no mapa certo, 18 portas com ida e volta, chegadas em chão livre, missão possível com as peças em qualquer ordem, sem nenhum golpe, e volta ao barco de qualquer mapa.
- **Rotas:** tirar qualquer ligação entre setores não isola nenhum mapa.
- **Níveis:** nenhum degrau fora das nove escadas.
- **Jogador simulado:** andou a missão inteira a 60 passos por segundo, a pé (130 s) e com Dive (133 s), sem entrar em parede nem travar.
- **Contraprova:** sete mapas estragados de propósito, todos reprovados.
- **Preview:** teclado, toque, portas, trava do farol, Cut e Dive em 1280 x 720 e 390 x 780.

**Não testado:** navegador de verdade, celular de verdade e o próprio Tiled. O preview rodou num DOM simulado com canvas real, e os `.tmx` foram lidos pelo exportador.

## Origem dos assets

Nada veio do acervo Ranger privado, e nada foi baixado.

- **Peças** (casas, laboratório, árvores, pedras, caixotes): 42 das 44 não foram copiadas. O tileset aponta para `img/reserva/o/` e `previa/expedicoes-mapas/`, que o rancho já publica. Pelos créditos do rancho, parte delas (casas, árvores, pedras) vem de jogos Pokémon Ranger.
- **`tiled/terreno-ilha.png`**: atlas novo, montado de tiles já publicados no repositório, a maior parte de Pokémon Mystery Dungeon. A origem de cada conjunto está em `tiled/origem.json`.
- **`tiled/pecas/barco.png`**: recorte do Pixel Boats, de MinZinn (CC BY 4.0), de `tools/pixel-boats/`.
- **`tiled/pecas/farol.png`**: original, feito por código, só para marcar o volume. Precisa de arte final. Os bonecos dos NPCs no preview também são só marcação.
- **Treinador do preview:** `previa/expedicoes-mapas/dados/ator-piedro.png`, sem cópia.
- Nenhum tronco caído foi usado.

## Para decidir antes da integração

1. **Farol por fora:** o contrato só define o interior. Ele ficou em `costa-piscinas`, num cabo a leste.
2. **Atalhos por golpe:** `requires` só aceita passos da missão, então os golpes foram para `shortcuts`, que é um campo novo.
3. **Vila direto com a mata:** aparece no CON-07, mas não no blockout. Segui o blockout e pus uma segunda ligação cais e mata, pela ponte do sul.
4. **`componente-dive`:** ficou numa ilhota, não debaixo d'água. Um mapa submerso seria outro ID.
5. **"Sem assets extraídos":** a revisão de release pede isso, e o pedido permite os assets que já estão no repositório. O terreno e as peças são desses. Se a regra for valer ao pé da letra, a arte precisa ser trocada; o `world.json` não muda.
6. **Raio de porta e de interação, e a lista de `kind`:** o contrato não fixa. Os valores usados estão acima.

## Arquivos

- `world.json`: o que o host lê.
- `tiled/`: fontes editáveis. `preview/`: página de revisão, `cena.json` (só desenho) e imagens.
- `ferramentas/`: `terreno.py` e `pecas.py` (tilesets), `gera_ilha.py` (primeira versão dos mapas), `exporta.py`, `pranchas.py`, `filme.cjs`, `arquivo_unico.py`.
- `testes/`: os três comandos acima.
