# Renderer de campo (FIELD-A)

Protótipo isolado do sprint paralelo 02: desenha uma área pequena em camadas de verdade, com personagens que passam por trás, pela frente e por dentro do cenário. É JavaScript puro com Canvas 2D, sem dependências e sem ligação com o rancho. Não é mapa regional nem física, e nada aqui foi medido ou comparado com os jogos Ranger.

- **Branch:** `duet/ranger-field-render`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`, a que o contrato congelou
- **Código, arte e testes:** commit `c6f8ab57f7ba3a429389965790b45d764e816822` (o commit seguinte só põe este SHA no README)
- **Pasta:** só `prototypes/ranger-field/render/`
- **Contrato:** `docs/coordination/SPRINT-FIELD-PARALELO-02.md` e `CON-18-MOTOR-CAMPO-RANGER.md`, na branch `coordination/pokeranch`

![Passeio pelo campo de prova](preview/imagens/passeio.gif)

![Atrás e na frente de cada peça](preview/imagens/comparacao.png)

## Abrir

Na raiz do repositório, `python3 -m http.server` e depois `/prototypes/ranger-field/render/`. Para um HTML só, que abre sem servidor:

```sh
node prototypes/ranger-field/render/ferramentas/arquivo-unico.mjs /tmp/campo.html
```

**Passeio** anda sozinho e dá a volta em uns 37 s. Setas, WASD ou arrastar o dedo passam para **Eu ando**; espaço pula. Os botões de trecho vão direto para cada prova. **Planos** liga e desliga cada camada, e **Pé e ordem** mostra a âncora e a posição de cada um na fila.

O movimento da prévia é simulado (`preview/passeio.js`): serve para provar o desenho e não deve ir para o jogo. Movimento e colisão são da FIELD-B.

## Como a ordem funciona

Tudo que é desenhado entra numa fila única, ordenada pela **profundidade do pé**: `y` do pé mais a altura do chão naquele ponto. Por isso, no mesmo `x, y`, quem está no nível 0 passa por trás do platô e quem está no nível 1 aparece em cima. Na escada a altura varia aos poucos, e a fila não salta quando o nível troca.

Empates: tipo (chão, sombra, grama, objeto, ator), posição no mapa e id. A ordem em que os atores chegam não importa.

| Plano | Como é desenhado |
|---|---|
| Chão | Grama, terra e água em três planos de tiles; a água tem 4 quadros |
| Sombras | União de todas as sombras do nível, multiplicada uma vez sobre o chão. Não escurece em dobro nem escorre do platô |
| Platô | Plano do nível 1 (tampo, paredão e escada). Entra na fila pela beirada do norte, `anchorY` |
| Grama alta | Faixas de 4 em 4 px, cada uma com a própria profundidade. As que estão ao sul do pé cobrem; as do norte ficam atrás |
| Objetos | Peças com âncora no pé. A casa tem três: interior, porta e fachada com o vão vazado |
| Atores | Âncora entre os pés, 8 direções, passo que segue a distância andada |
| Primeiro plano | Copas da beirada sul, sempre por cima |

- **Água rasa:** o corpo desce metade da perna, o que fica abaixo da linha d'água não é desenhado, e um anel passa por trás e outro pela frente. É a regra do rancho, com desenho próprio. Na beirada é um quarto da perna; na funda, até o peito.
- **Pulo (`zOffset`):** levanta só o desenho. Pé, sombra e ordem ficam.
- **Transparência:** nenhuma. Todo pixel é opaco ou vazio, e a única mistura é a multiplicação da sombra.
- **Pixel:** a cena é montada em px inteiros e ampliada uma vez, por número inteiro. A câmera desliza em px da tela movendo a imagem pronta, então não aparecem pixels de tamanhos misturados. O foco é o pé já arredondado mais uma folga, e andando o personagem fica parado na tela sem tremer.

Para poupar trabalho, cada plano guarda pedaços de 128 px **dele mesmo**. Dois planos nunca são juntados.

## Usar

```js
import {createFieldRenderer, createCamera, followCamera, chooseZoom, viewSize} from './prototypes/ranger-field/render/index.js';

const renderer = createFieldRenderer({canvas, map, atlas, image, sprites: {trainer: 'exploradora', companion: 'bolota'}});
let camera = createCamera({zoom: chooseZoom(canvas.width, canvas.height, map)});

// a cada quadro
camera = followCamera(camera, {x, y, direction, moving}, dtEmSegundos, viewSize(canvas.width, canvas.height, camera.zoom), map);
renderer.render({...estado, camera}, {time: ms});
```

O renderer não muda o mapa nem o estado. `buildDrawList` devolve a fila pronta sem canvas, para teste ou inspeção.

| Campo | Significado aqui |
|---|---|
| `actor`, `actors` | O treinador vai em `actor`; `actors` traz só os outros |
| `x, y` | Pé, em px do mapa, com fração. O renderer arredonda |
| `direction` | 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW, a ordem do motor do rancho |
| `animation` | Nome (`idle`, `walk`) ou `{name, phase}`, com `phase` de 0 a 1 por ciclo de passo |
| `camera` | `x, y` são o canto de cima e da esquerda da vista; `zoom` é inteiro |
| `objects` | Opcional: `{casa: {state: 'open'}}` abre a porta |

### Mapa

`fixtures/campo-prova.json`, 480 × 320 px em células de 16. `layers` tem `role` `ground`, `strips` ou `foreground`; todo `ground` de nível 1 ou mais precisa de `anchorY`. `objects` tem `parts` com `sprite`, recuo de profundidade (`depth`) e estado (`when`). `elevation` tem a altura de cada nível e as rampas. `materials.water` é a lâmina d'água em células de 4 px. `collision` existe só para o passeio simulado.

## Diferenças da FIELD-B

Comparei com `duet/ranger-field-motion` em `6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4`. Direções, `actor`/`actors` e o nome `elevation` são iguais. 3.600 estados seguidos de lá viraram fila de desenho aqui sem erro, num teste fora do repositório. Isso confere o formato do estado, não a integração.

| Ponto | FIELD-B | FIELD-A | O que fazer |
|---|---|---|---|
| `zOffset` | 0 a 16 por nível | só pulo | Pôr `elevation.zPerLevel: 16` no mapa: a parte do nível é descontada |
| `camera` | ponto do pé, zoom 1 | canto da vista, zoom inteiro | Passar o pé para `followCamera` |
| Folha do ator | não manda | `sprite` | Opção `sprites` do renderer, por id |
| `elevation` por dentro | `levelHeight`, `rows`, `stairs` em células | `levels`, `ramps` em px | Precisa de conversão na integração |
| Nadar | `swim` | não há quadro próprio | Cai em `idle`, com o corpo na água até o peito |
| Passo | sem distância | `phase` opcional | Sem `phase` o passo segue o relógio, e o pé pode deslizar |
| Mapa de prova | 384 × 256 | 480 × 320 | São mapas diferentes; a FIELD-03 precisa de um só |

## Testes

```sh
node --test "prototypes/ranger-field/render/tests/*.test.js"
```

Com Node 22.24, sem instalar nada: 38 testes, 38 passaram. Os testes desenham num canvas simulado e conferem pixel por pixel. Uma chamada que ele não conhece, coordenada quebrada, suavização ou pixel meio transparente já reprova.

| Arquivo | O que prova |
|---|---|
| `ordem.test.js` | Ordem igual com os atores embaralhados, atrás e na frente de cada peça, níveis, escada sem salto, porta, pulo, formato da FIELD-B, mapa com defeito recusado |
| `mascara.test.js` | Em 387 pontos da grama alta a bota some, 58% ou mais da perna some e a cabeça fica inteira; água, copa, muro, vão da porta, sombra, cores e âncora nas 8 direções |
| `camera.test.js` | 12 tamanhos de tela, zoom inteiro, malha única com a câmera em fração, sem tremor andando ou parando, beiradas do mapa |
| `passeio.test.js` | A volta inteira da prévia, sem pisar em sólido |

Também estraguei o renderer de propósito em 25 pontos, um por vez (ordem, altura, água, grama, sombra, câmera). Duas falhas passaram na primeira rodada; reforcei os testes, e agora as 25 são pegas.

A página da prévia rodou num DOM simulado com canvas de verdade (`@napi-rs/canvas`) em 1280 × 720, 1536 × 730 com escala 1,25, 390 × 780 e 844 × 390 com escala 3: botões, teclado, arrasto, pulo, zoom e planos, sem erro.

**Não testado:** navegador de verdade, celular de verdade, quadros por segundo, e comparação com os jogos Ranger. Um quadro usa por volta de 200 desenhos, o que não é medida de desempenho.

## Origem dos assets

Toda a arte é original e provisória, desenhada por código neste sprint: `arte/cenario.py` (chão, água, grama, árvores, platô, casa, muro, pedra, placa, sombras, anéis) e `arte/atores.py` (exploradora, jardineiro e bolota). Não há pixel de Pokémon, de Ranger, do rancho, do acervo privado nem de pacote. Nada foi baixado.

`python3 prototypes/ranger-field/render/arte/gera_arte.py` refaz `assets/` e a fixture, sempre iguais. Precisa de Pillow e numpy. Editar o JSON à mão é perdido na próxima geração.

## Para o Dot decidir

1. **`height` duas vezes no contrato:** altura do mapa e campo de níveis. Ficou `height` para o tamanho e `elevation` para os níveis, como na FIELD-B.
2. **`camera.x, y`:** o contrato não diz se é o canto, o centro ou o pé.
3. **`material` no estado:** só existe para o ator principal. Aqui a cobertura da água sai do desenho do mapa em cada ponto, e o campo não é usado. Se os dois discordarem na beirada, quem manda no visual é o mapa.
4. **`zOffset`:** pulo, altura do nível ou os dois. Ver a tabela acima.
5. **Estado de objetos:** o contrato não tem onde dizer que a porta está aberta. Usei `objects`.
6. **Tamanho do mapa:** 480 × 320 em vez de 384 × 256, para a câmera ter para onde andar no computador.

## Limites

- **Ponte e túnel:** cada nível tem uma profundidade só por plano. Passar por baixo de uma ponte pede dividir o plano.
- **Peça funda ou em L:** a ordem usa uma linha por peça. Uma casa em L precisa ser cortada em partes.
- **Escondido atrás de peça alta:** o personagem some inteiro atrás da casa ou da copa, sem contorno de ajuda.
- **Sombra em grama alta:** escurece o chão, não as folhas.
- **Diagonal:** com velocidade quebrada, `x` e `y` podem arredondar em quadros diferentes. Não treme, mas o fundo pode avançar um eixo de cada vez.
- **Visual:** a referência foi o comportamento pedido no CON-18, não uma medição. A aprovação do visual é do Midas.

## Arquivos

- `index.js`: o que é público. `src/`: `projection.js` (altura e profundidade), `drawlist.js` (fila), `camera.js`, `renderer.js`.
- `index.html` e `preview/`: a página de prova, o passeio simulado e as imagens.
- `ferramentas/`: `arquivo-unico.mjs` e `filme.mjs` (imagens e GIF; as instruções estão no arquivo).
