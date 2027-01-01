# Renderer de campo (FIELD-A, revisão R1)

Protótipo isolado do sprint paralelo 02: desenha uma área pequena em camadas de verdade, com personagens que passam por trás, pela frente e por dentro do cenário. É JavaScript puro com Canvas 2D, sem dependências e sem ligação com o rancho. Não é mapa regional nem física, e nada aqui foi medido ou comparado com os jogos Ranger.

- **Branch:** `duet/ranger-field-render`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`, a que o contrato congelou
- **Código, arte e testes:** commit `6babce26172c1f8a48b8e5974f8b325442ffeded` (o commit seguinte só põe este SHA no README)
- **Entrega anterior:** `586055364894c0a50f5b471f7fe3fa4778b607fd`
- **Pasta:** só `prototypes/ranger-field/render/`
- **Contrato:** `docs/coordination/SPRINT-FIELD-PARALELO-02.md` e `CON-18-MOTOR-CAMPO-RANGER.md`, na branch `coordination/pokeranch`

![Passeio pelo campo de prova](preview/imagens/passeio.gif)

![Atrás e na frente de cada peça](preview/imagens/comparacao.png)

## Abrir

Na raiz do repositório, `python3 -m http.server` e depois `/prototypes/ranger-field/render/`. Para um HTML só, que abre sem servidor:

```sh
node prototypes/ranger-field/render/ferramentas/arquivo-unico.mjs /tmp/campo.html
```

**Passeio** anda sozinho e dá a volta em uns 40 s. Setas, WASD ou arrastar o dedo passam para **Eu ando**; espaço pula. Os botões de trecho vão direto para cada prova. **Planos** liga e desliga cada camada, e **Pé e ordem** mostra a âncora e a posição de cada um na fila.

O movimento da prévia é simulado (`preview/passeio.js`): serve para provar o desenho e não deve ir para o jogo. Movimento e colisão são da FIELD-B.

## O que mudou na R1

1. **Platô em três planos:** `face` (paredão), `surface` da escada e `surface` do tampo, sem nenhum pixel repetido entre eles. Antes era uma imagem só, com uma âncora só: andando do norte para o sul no nível 0, a partir de certo ponto o corpo passava para cima do tampo. Na contraprova do Dot (x 350, y 80, nível 0) eram 304 pixels por cima; agora são 0, e em nenhuma linha do bloco aparece algum.
2. **Lados fechados:** na fixture o bloco é sólido no nível 0 por trás, pelos lados e pela frente. Só a escada sobe, e só pelas pontas. Conferi com o passeio simulado e com a FIELD-B de verdade.
3. **Sombra na rampa:** quem decide onde ela cai é a altura do chão, que é contínua, e não o nível, que troca de uma vez. Ela tem a mesma área em todas as linhas, do pé ao alto, e não escorre para o paredão.
4. **Entradas inválidas:** mapa, atlas, estado, câmera, direção e tempo são conferidos antes do primeiro pixel. Se algo estiver errado, sai um `FieldRenderError` com `code` e lugar, e o último quadro continua na tela.

**O que isso muda para quem já usava:** camada `ground` só existe no nível 0. Um platô em `ground` com `anchorY` é recusado; vira `{role: 'surface', level: 1, frontY}`, com `frontY` na linha de baixo do paredão. `followCamera` e `render` lançam erro com `dt`, direção ou câmera quebrados em vez de seguir com `NaN`.

## Como a ordem funciona

Tudo que é desenhado entra numa fila única, ordenada pela **profundidade do pé**: `y` do pé mais a altura do chão naquele ponto. Na escada a altura varia aos poucos, e a fila não salta quando o nível troca.

O tampo e a escada seguem a mesma conta **linha por linha**. O renderer os corta só nas linhas em que eles passam a cobrir alguém, então quem está atrás some e quem está em cima aparece inteiro, mesmo com os dois na mesma cena. Nada disso olha o nível lógico do ator: se a física errar e puser alguém do nível 0 dentro do bloco, ele fica escondido, e não por cima.

Empates: tipo (chão, sombra, paredão, grama, objeto, ator, superfície), posição no mapa e id. A ordem em que os atores chegam não importa.

| Plano | Como é desenhado |
|---|---|
| Chão | Grama, terra e água em três planos de tiles; a água tem 4 quadros |
| Sombras | União das sombras, multiplicada uma vez sobre o chão e uma vez sobre cada superfície alta, recortada pela forma dela. Não escurece em dobro nem escorre do platô |
| Paredão (`face`) | Fica em pé na linha `anchorY`: cobre quem está atrás e fica atrás de quem está na frente |
| Tampo e escada (`surface`) | Cada linha tem a própria profundidade, até o limite de `frontY` |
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

O renderer não muda o mapa nem o estado. Depois de conferido, um mapa não é conferido de novo: não o altere no lugar, crie outro. `buildDrawList` devolve a fila pronta sem canvas, para teste ou inspeção.

| Campo | Significado aqui |
|---|---|
| `actor`, `actors` | O treinador vai em `actor`; `actors` traz só os outros |
| `x, y` | Pé, em px do mapa, com fração. O renderer arredonda |
| `direction` | 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW, a ordem do motor do rancho |
| `animation` | Nome (`idle`, `walk`) ou `{name, phase}`, com `phase` de 0 a 1 por ciclo de passo |
| `camera` | `x, y` são o canto de cima e da esquerda da vista; `zoom` é inteiro |
| `objects` | Opcional: `{casa: {state: 'open'}}` abre a porta |

### Mapa

`fixtures/campo-prova.json`, 480 × 320 px em células de 16. `layers` tem `role` `ground` (nível 0), `strips`, `face` (`anchorY`), `surface` (`frontY` e, na escada, `ramp`) ou `foreground`. `objects` tem `parts` com `sprite`, recuo de profundidade (`depth`) e estado (`when`). `elevation` tem a altura de cada nível e as rampas, que só sobem para o norte e no máximo 1 px por linha. `materials.water` é a lâmina d'água em células de 4 px. `collision` existe só para o passeio simulado.

## Junto com a FIELD-B

Conferi com a FIELD-B-R1 (`b3774d3`) e a R2 (`dcd9f3a`) de `duet/ranger-field-motion`, num checkout à parte, sem copiar código de lá. `tests/com-field-b.mjs` põe o mesmo mapa nos dois e empurra o boneco: pelo norte ele para em y 46, pelo leste em x 437, pelo oeste em x 283, no paredão em y 148, e só pela escada chega ao nível 1. Ida e volta na escada sem salto na ordem e sem somar a altura duas vezes.

As 11 contraprovas do Dot para a FIELD-A (`field-a-probes.mjs` em `6bc597b`) passam depois de trocar no adaptador dele a camada do platô, de `role: 'ground', anchorY` para `role: 'surface', frontY`.

| Ponto | FIELD-B | FIELD-A | O que fazer |
|---|---|---|---|
| `zOffset` | 0 a 16 por nível | só pulo | Pôr `elevation.zPerLevel: 16` no mapa: a parte do nível é descontada |
| `camera` | ponto do pé, zoom 1 | canto da vista, zoom inteiro | Passar o pé para `followCamera` |
| Folha do ator | não manda | `sprite` | Opção `sprites` do renderer, por id |
| `elevation` por dentro | `levelHeight`, `rows`, `stairs` em células | `levels`, `ramps` em px | Precisa de conversão na integração |
| Nadar | `swim` | não há quadro próprio | Cai em `idle`, com o corpo na água até o peito |
| Passo | sem distância | `phase` opcional | Sem `phase` o passo segue o relógio, e o pé pode deslizar |
| Mapa de prova | 384 × 256 | 480 × 320 | A integração precisa de um só |

## Testes

```sh
node --test "prototypes/ranger-field/render/tests/*.test.js"
```

Com Node 22.24, sem instalar nada: 53 testes, 53 passaram. Os testes desenham num canvas simulado e conferem pixel por pixel. Uma chamada que ele não conhece, coordenada quebrada, suavização ou pixel meio transparente já reprova.

| Arquivo | O que prova |
|---|---|
| `ordem.test.js` | Ordem igual com os atores embaralhados, atrás e na frente de cada peça, níveis, escada sem salto, porta, pulo, formato da FIELD-B |
| `plato.test.js` | Nível 0 em cada linha do norte ao sul, com três tamanhos de corpo, e nos dois lados; nível 1 no tampo todo; frente do paredão; escada inteira; sombra da rampa com a mesma área em cada passo; planos sem pixel repetido |
| `validacao.test.js` | 85 entradas quebradas, cada uma com o código certo, e o quadro anterior intacto |
| `mascara.test.js` | Em 387 pontos da grama alta a bota some, 58% ou mais da perna some e a cabeça fica inteira; água, copa, muro, vão da porta, sombra, cores e âncora nas 8 direções |
| `camera.test.js` | 12 tamanhos de tela, zoom inteiro, malha única com a câmera em fração, sem tremor andando ou parando, beiradas do mapa |
| `passeio.test.js` | A volta inteira da prévia sem pisar em sólido, e 12 caminhadas sorteadas que tentam entrar no platô por todos os lados |

Também estraguei o código de propósito em 35 pontos, um por vez (ordem, altura, platô, água, grama, sombra, câmera, validação). Um passou na primeira rodada; reforcei o teste, e agora os 35 são pegos.

A página da prévia rodou num DOM simulado com canvas de verdade (`@napi-rs/canvas`) em 1280 × 720, 1536 × 730 com escala 1,25, 390 × 780 e 844 × 390 com escala 3: botões, teclado, arrasto, pulo, zoom e planos, sem erro.

**Não testado:** navegador de verdade, celular de verdade, quadros por segundo, e comparação com os jogos Ranger. Um quadro usa por volta de 200 a 250 desenhos, o que não é medida de desempenho.

## Origem dos assets

Toda a arte **desta pasta** é original e provisória: serve para testar o código e não é proposta visual. Foi desenhada por código neste sprint: `arte/cenario.py` (chão, água, grama, árvores, platô, casa, muro, pedra, placa, sombras, anéis) e `arte/atores.py` (exploradora, jardineiro e bolota). Não há pixel de Pokémon, de Ranger, do rancho, do acervo privado nem de pacote. Nada foi baixado.

`python3 prototypes/ranger-field/render/arte/gera_arte.py` refaz `assets/` e a fixture, sempre iguais. Precisa de Pillow e numpy. Editar o JSON à mão é perdido na próxima geração.

A prova visual com as amostras do Bruno e os sprites aprovados do rancho foi feita fora do repositório e entregue só a ele. Nenhum arquivo, recorte ou valor dessas amostras está aqui.

## Decisões de interface

Combinadas com o Dot na revisão da R1:

1. **Altura:** `height` é o tamanho do mapa em px; `elevation` são os níveis e escadas.
2. **Câmera:** `camera.x, y` é o canto da vista. O adaptador calcula com `followCamera` a partir do pé.
3. **`zOffset`:** altura do chão e pulo são coisas separadas. Com `elevation.zPerLevel`, a parte do nível é descontada e sobra o pulo.
4. **`material`:** o da FIELD-B manda no movimento. Aqui a cobertura da água sai do desenho do mapa.
5. **Passo:** o adaptador manda `animation.phase` pela distância andada. `swim` ainda não tem quadro próprio e cai em `idle`.

Em aberto: o contrato não tem onde dizer que a porta está aberta. Usei `objects`.

## Limites

- **Escada:** só no eixo norte e sul. Escada de lado é recusada na conferência.
- **Ponte e túnel:** cada nível tem uma profundidade só por plano. Passar por baixo de uma ponte pede dividir o plano.
- **Peça funda ou em L:** a ordem usa uma linha por peça. Uma casa em L precisa ser cortada em partes.
- **Escondido atrás de peça alta:** o personagem some inteiro atrás da casa ou da copa, sem contorno de ajuda.
- **Sombra em grama alta:** escurece o chão, não as folhas.
- **Diagonal:** com velocidade quebrada, `x` e `y` podem arredondar em quadros diferentes. Não treme, mas o fundo pode avançar um eixo de cada vez.
- **Visual:** a referência foi o comportamento pedido no CON-18, não uma medição. A aprovação do visual é do Midas.

## Arquivos

- `index.js`: o que é público. `src/`: `validate.js` (conferência), `projection.js` (altura e profundidade), `drawlist.js` (fila), `camera.js`, `renderer.js`.
- `index.html` e `preview/`: a página de prova, o passeio simulado e as imagens.
- `ferramentas/`: `arquivo-unico.mjs` e `filme.mjs` (imagens e GIF; as instruções estão no arquivo).
