# UI da Ilha das Marés (D03)

Protótipo isolado do sprint paralelo 01: conversa, objetivos, botão de interação e recompensa. JavaScript puro em módulo ES, sem dependências, sem rede e sem save. Nada aqui está ligado ao rancho.

- **Branch:** `duet/ilha-npc-ui`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código, testes e telas:** commit `529347c15a8361e98c3d8295a231ba2036925c88` (o seguinte só acrescenta este README)
- **Contrato:** `docs/coordination/SPRINT-ILHA-PARALELO-01.md`, na branch `coordination/pokeranch`

## Ver e jogar

Na raiz do repositório:

```sh
python3 -m http.server 8123
```

Abra `http://localhost:8123/prototypes/ilha/ui/`. Com `?falha`, a primeira entrega da recompensa falha, para ver o aviso. As telas paradas estão em [preview/](preview/).

| | Celular | Computador |
|---|---|---|
| Andar | tocar no chão ou no alvo | setas, WASD ou clique |
| Falar, olhar, pegar, usar | botão A | E, Enter ou Espaço |
| Passar a fala | tocar em qualquer lugar | E, Enter ou Espaço |
| Responder | tocar na resposta | setas ou W/S, depois E |
| Sair da conversa | "Agora não" | Esc |
| Objetivos | botão do farol | Q |

## Arquivos

| Arquivo | O que é |
|---|---|
| `quest-ui.js`, `quest-ui.css` | **A entrega.** É só isto que o adaptador precisa |
| `index.html`, `mocks/host.js`, `mocks/palco.js` | A prévia: host de mentira e um cenário simples. Não são o motor (D01) nem o mapa (D02) |
| `tests/` | Testes, prova de tela e o gerador das telas |
| `preview/` | Telas em celular em pé, deitado e computador |

## Usar

```js
import {mountQuestUI} from './quest-ui.js';
const ui = mountQuestUI(elemento, {onIntent: ({type, targetId}) => host.confere(type, targetId)});
ui.render(view);   // sempre que algo mudar
ui.destroy();
```

O elemento precisa ter `position` e tamanho. A página declara a fonte `Round`, a mesma do rancho.

### O view

```js
{
  quest: {
    ...session.view(),              // D01: status, steps, rewardClaimable, rewardClaimed
    id: 'ilha-farol', title: 'O farol adormecido',
    reward: {name: 'Luminária Marítima', kind: 'Decoração', image: {src, x, y, w, h}}
  },
  interaction: {type: 'inspect', targetId: 'caixa-praia', label: 'Olhar'},   // só o que o host já conferiu; ou null
  dialogue: {
    id: 'fala-7', name: 'Pescador', portrait: {src, x, y, w, h}, lines: ['...', '...'],
    choices: [{label: 'Eu ajudo', intent: {type: 'accept', targetId: 'npc-pescador'}}, {label: 'Agora não'}]
  },                                                                          // ou null
  notice: {id: 'aviso-3', text: 'A porta do farol está emperrada.'}           // ou null
}
```

Tudo é opcional. `x, y, w, h` recortam uma folha de sprites. `label` e `portrait` podem faltar. Todo texto entra como texto, nunca como HTML.

### O que a UI garante

- Só manda `{type, targetId}`, com os nove tipos do contrato e IDs válidos. Nunca manda `eventId`, `sequence` ou `mapId`.
- `render` não manda nada, e repetir o mesmo `view` não muda a tela.
- A recompensa só aparece quando `rewardClaimed` passa de `false` para `true`. Abrir o jogo com ela já recebida não repete a cena, e uma falha ao guardar não mostra nada.
- Ignorar, fechar ou sair da conversa não manda nada.
- Segurar a tecla não pula a conversa nem aceita a missão. Dois toques seguidos viram um pedido só.
- Etapas trancadas aparecem sem o texto, para não entregar a história.

## Testes

```sh
npm install --prefix /tmp/qa jsdom
NODE_PATH=/tmp/qa/node_modules node --test prototypes/ilha/ui/tests/*.test.mjs
```

Resultado com Node 22.24: 23 testes, 23 passaram. Cobrem teclado, toque, foco, respostas, objetivos, pausa, recompensa, falha ao guardar, view torto, `destroy`, a missão inteira com as peças nas duas ordens e os caminhos a pé na prévia.

Também liguei esta UI ao motor do D01 (`53bce9e`), fora do repositório: aceitar, pista, pausar, retomar, peça A, peça B pelo Dive, consertar, relatar e receber. Os nove pedidos foram aceitos e a recompensa apareceu.

**Prova de tela:** `/prototypes/ilha/ui/tests/tela.html` joga a missão em 390×844, 844×390, 360×640, 768×1024 e 1280×800, e mede cortes, sobreposições e botões menores que 44 px.

### O que não foi testado

- **A prévia rodando num navegador.** Não havia um no ambiente de trabalho. Vi as telas paradas num Chromium, com o CSS de verdade, mas ninguém rodou ainda a `tela.html`, as animações e o toque real.
- Android e iPhone reais, leitor de tela e o mapa do D02.

## O que o contrato deixou em aberto

O que foi escolhido aqui, para o Dot conferir:

1. **Fechar uma conversa** não é um dos tipos de intenção. A UI fecha sozinha e lembra o `dialogue.id`. O host deve dar um `id` novo a cada conversa.
2. **O host precisa saber se o treinador pode andar.** A UI escreve `data-ilha-ui` no elemento: `livre`, `diario`, `fala` ou `ganho`. Nos dois últimos, ele fica parado.
3. **`dialogue` sai quando a conversa começa**, não quando termina. No D01, a etapa conta nesse momento, mesmo que o jogador feche a fala.
4. **Aceitar e ouvir a pista são dois pedidos ao mesmo NPC.** Depois de aceitar, a prévia oferece "O que você viu?", que manda o segundo.
5. **`pause`, `resume` e `abandon`** não têm alvo no contrato. Uso `ilha-farol`, igual ao D01.
6. **Título, recompensa e aviso** não estão no `view` do D01. O host acrescenta.
7. **Depois de largar,** o D01 fica em `abandoned`, e refazer pede outro `runId`. Na prévia, a missão volta a ser oferecida.

## Arte

Nenhum arquivo de arte novo: a prévia aponta para o que já está no repositório. As telas em `preview/` levam cópias desses mesmos arquivos embutidas. A origem abaixo vem dos créditos em `rancho.html` e dos geradores em `tools/`.

| Na prévia | Arquivo | Origem |
|---|---|---|
| Treinador | `img/reserva/treinador/piedro-land-c3592fd5.png` | Aprovado em 31/12 (`docs/trainer-sprites.md`) |
| Pescador e pesquisadora, **provisórios** | `menino.png` e `menina.png`, na mesma pasta | Já no repositório; **origem exata não registrada** |
| Casas e observatório | `img/reserva/o/house_*.png` | Ringtown, Pokémon Ranger, por Vice |
| Caixa da praia, palmeira, areia, mecanismo e luminária, **provisória** | `caixa_r`, `palmeira`, `monte-areia`, `maquina`, `tocha` | Pokémon Ranger: Shadows of Almia, por Lemon, e Guardian Signs |
| Poço, mural, barril, caixotes, mesa e saco | `img/reserva/o/` | The Fan-tasy Tileset (Free), de Ventilatore, pelo nome dos arquivos |
| Chão dos quatro lugares | `img/reserva/cena/` (centro, lago, usina, dojo) | Cenários do próprio rancho |
| Brilho e balão "!" | `img/expedicoes/mapas/fx-*.png` | Pokémon Mystery Dungeon: Explorers of Sky e Red Rescue Team |
| Fonte | M PLUS Rounded 1c | Licença OFL, em `fonts/` |

O ícone do farol e o laço do botão são desenho vetorial de interface. Não há som.
