# Perfis de corpo e locomoção dos Pokémon (FIELD-H)

Protótipo isolado do sprint paralelo 06. Responde, para qualquer espécie ou forma: que tamanho ela tem na tela, onde fica o pé, como ela anda, nada e voa, e que colisão o mapa pode usar. Quando não há desenho de verdade, devolve um perfil reserva e diz por quê.

É JavaScript puro em módulos ES: sem tela, sem rede, sem save, sem dependências e sem ligação com o rancho. Nenhum sprite, Nature, velocidade, tamanho aprovado ou quantidade de Pokémon muda.

- **Branch:** `duet/ranger-field-actor-profiles`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `f1e6b8eb502501f559b0283128712b1ef7595e2d` (o commit seguinte só põe este SHA no README)
- **Contrato:** seção FIELD-H de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`

## Quantos têm perfil de verdade

O `especies.json` do site tem 1.083 linhas: 1.025 espécies e 58 formas. Todas resolvem.

| Resposta | Quantas | O que é |
|---|---|---|
| `real` | 1.042 | Corpo medido na folha da própria espécie ou forma: 1.029 na biblioteca e 13 nas folhas avulsas do site |
| `fallback` | 41 | Sem folha de andar |

Os 41 da reserva:

- **32 espécies sem folha nenhuma** (`species-without-sheet`): quadrado neutro de 22 × 22 px, o mesmo que o beta já usa, na altura da régua.
- **8 espécies só com pose parada** (`species-without-walk`): Aromatisse, Toucannon, Dolliv, Grafaiai, Iron Treads, Ting-Lu, Gouging Fire e Raging Bolt. Mesmo quadrado.
- **1 forma** (`form-without-sheet`): Stunfisk de Galar usa o corpo do Stunfisk comum, com a altura e os tipos dela.

A reserva nunca ganha voo. De Água, só nada quem o cadastro já diz que é de Água.

A biblioteca tem mais 686 formas com folha que o cadastro não lista. Elas saem como `partial`, com o motivo `unlisted-form`: o corpo é medido, a escala é 1,1 (a que o rancho dá nesse caso) e os tipos são os da espécie comum, que podem estar errados para a forma.

## Rodar

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
git fetch origin duet/ranger-field-motion duet/ranger-field-geometry
node --test "prototypes/ranger-field/actor-profiles/tests/*.test.js"
node prototypes/ranger-field/actor-profiles/tools/auditar.mjs
```

O `fetch` traz a FIELD-B-R2 (`dcd9f3a7be309682d9efd9efe8f80d5889278ecb`) e a FIELD-D-R1 (`bd495a21366ce64e801298065b560247c5d8a986`), que os testes leem pelo SHA. Sem elas, os testes que dependem delas são pulados e avisam.

Resultado com Node 22.24: 61 testes, 61 passaram, nenhum pulado.

| Arquivo | O que prova |
|---|---|
| `catalog.test.js` | As 1.083 linhas, uma a uma: mesma escala que a função do `tt.js`, mesma lista de quem não voa, mesmos números de corpo |
| `samples.test.js` | Magikarp, o menor (Drifloon), os maiores (Onix, Dondozo, Eternatus, Guzzlord, Yveltal), voadores, lava, formas, shiny, reserva e morador da tela |
| `input.test.js` | Os formatos de chave do site e entradas quebradas: nada lança, e tudo vira corpo seguro com motivo |
| `collision.test.js` | As opções de colisão contra os limites reais da FIELD-B e da FIELD-D |
| `placement.test.js` | Larguras de 17 a 78 px, de 1 em 1, e de 1, 4, 11, 113, 150 e 199 px: vão, porta, andar e ponto seguro; as 26 passagens do rancho com todos os corpos |
| `evolution.test.js` | As 496 evoluções do site, corpo que cresce num canto apertado, e o save do motor do rancho idêntico antes e depois |
| `telemetry.test.js` | Contagem por motivo, sem ID nem apelido |
| `edges.test.js` | Contas de borda |

Também estraguei o código de propósito em 367 pontos. O que passou despercebido virou teste. Restaram 14 trocas que nenhum teste acusa e que, pela leitura, não mudam o resultado.

**Não testado:** navegador, celular, toque real, a junção com FIELD-A, E, F ou G, e save real de qualquer conta.

## Usar

```js
import {createCatalog, createTelemetry} from './prototypes/ranger-field/actor-profiles/index.js';

const telemetry = createTelemetry();                    // opcional
const catalog = createCatalog({
  bodies,                                               // data/bodies.json desta pasta
  species,                                              // especies.json do site
  singles,                                              // avulsas.json do site
  swim: nado.dex                                        // tools/nado.json do site
}, {telemetry, overrides: {'95': {collision: {use: 'circle', radius: 12}}}});

const p = catalog.resolve({dex: 129, fm: '', shiny: false, habitat: 'lago', live: morador});
```

`resolve` aceita o número, a chave (`'83/0001'`) ou o registro salvo (`{dex, fm}` no rancho, `{dex, form}` no beta). Nunca lança. Erro de dados lança `ProfileError` na montagem.

| Campo | O que é |
|---|---|
| `status`, `reasons` | `real`, `partial` ou `fallback`, e os motivos |
| `source` | De onde vieram corpo e escala |
| `body` | `lw`, `ch` (px do desenho), `k` (escala), `width`, `height` (px na tela) |
| `anchor` | Quadro da folha e distância do pé até a borda de baixo em cada direção (0 S a 7 SW, a mesma ordem da FIELD-B) |
| `ranch` | `radius` e `reach`: a meia largura e a altura livre que o rancho já usa |
| `locomotion` | `walk`, `swim`, `lava`, `fly` e `home` |
| `companion` | Segue o treinador; na lancha vai na proa (`bow`), espera (`shore`) ou nada ao lado (`alongside`) |
| `collision` | A colisão escolhida |
| `bodyVersion` | Texto que muda quando o corpo, o modo ou a colisão mudam |

### O morador da tela manda

`live` é o objeto do morador. Com `{lw, ch, k}`, o tamanho dele vale no lugar do catálogo. Com a folha `w`, também valem o pé, o voo e a água dele.

**Isso é necessário, não é detalhe.** Dos 84 moradores fixos publicados, 64 têm exatamente o corpo do catálogo. Os outros 20 têm tamanho ajustado à mão ou folha especial. Passando `live`, os 84 saem iguais ao que o rancho calcula hoje. Sem `live`, esses 20 mudariam de tamanho.

### Colisão: opção, nunca decisão

Sem pedido, todo perfil usa a base 10 × 6 da FIELD-B-R2. Nenhuma espécie recebe raio automático. Dá para escolher por pergunta, por perfil (`overrides`) ou para todos (`collision`), nessa ordem:

- `{use: 'footprint', left, right, up, down}` ou `{use: 'footprint', from: 'ranch'}`
- `{use: 'circle', radius}` ou `{use: 'circle', from: 'ranch'}`, para a FIELD-D-R1

O que passa do limite do módulo não é encolhido: volta para a base 10 × 6, com o motivo e o pedido em `asked`. O corpo desenhado não muda.

### Mapa, porta, andar e evolução

- `checkSpot(collision, ponto, juiz, pontosSeguros)`: diz se cabe. Se não, `hold` pede ao host para segurar porta, conversa e progresso, e `safe` traz o ponto seguro mais perto em que aquele corpo cabe. Ninguém é movido.
- `checkDoor(collision, porta, juiz)`: a chegada cabe e dali dá para voltar?
- `footprintJudge` e `circleJudge` ligam essas perguntas ao código real da FIELD-B e da FIELD-D, recebido por parâmetro.
- `planBodyChange(antes, depois, cabe)`: o desenho troca na hora. Se a colisão nova não couber, a velha continua valendo e a nova fica em `pending`. Só `true` libera; erro ou promessa não.

O perfil não lê nem devolve ID, apelido, Nature ou conta, e `bodyVersion` não deve ir para o save.

## O que o mapeamento mostrou

Dos 1.042 com folha:

| Medida | Valor |
|---|---|
| Largura na tela | 11 a 113 px, mediana 27,5 |
| Abaixo de 17 px / acima de 78 px (a faixa do elenco de hoje) | 56 / 8 |
| Meia largura que o rancho usa na colisão | 4 a 36 px, mediana 8,8 |
| Nadam | 154: 152 com a linha d'água e 2 com folha própria. Na lava, 1 (Torkoal) |
| Voam | 90: 41 pairando, 20 batendo asas, 28 com a folha de andar e 1 com folha própria |
| Cabem na proa da lancha | 702 |

O que pesa na integração:

1. **A FIELD-B-R2 não comporta a maioria dos corpos.** Ela aceita menos de 8 px para cada lado. A largura do rancho cabe em 383 dos 1.042. No círculo da FIELD-D-R1 (até 64 px) cabem todos.
2. **Companheiro maior que o treinador é recusado pela FIELD-B-R2.** `companionFootprint` devolve a base do treinador nesse caso, com motivo.
3. **Todos os corpos passam nas 26 passagens entre habitats** do rancho publicado, inclusive os 8 acima de 78 px.
4. **232 das 1.029 folhas da biblioteca têm o desenho acima do ponto de chão** de quem desenhou (`groundGap` maior que 0), de 1 a 9 px. Os maiores são de quem flutua ou voa, como Darkrai, Crobat e Rotom. O rancho encosta o pixel mais baixo no chão mesmo assim. Não mudei nada; é informação para a FIELD-F.
5. **Moradores fixos voam e moram na água por lista, e os do card, pelo tipo.** O Gyarados fixo não voa; o mesmo Gyarados vindo do card voa.

## De onde veio cada número

| Número | Origem |
|---|---|
| Corpo, quadro, pé, sombra e pose de voo | `tools/medir.py`, que repete as contas de `montaPMD` (`tools/tt.js`) nas folhas do PMD SpriteCollab em `39c1bd8d00558a0484c389ebe2b73d01ad316ad0` |
| Altura e tipos | `especies.json` |
| Folhas avulsas | `avulsas.json` |
| Folhas de nado e lava | `tools/nado.json` |
| Régua de escala, exceções do Raichu e do Dragonite, quem não voa, meia largura, altura livre e lancha | `tools/tt.js`: `ttTamK`, `montaPMD`, `criaMorador`, `portalCandidates`, `cabe` |
| Base 10 × 6 e limite de 8 px | FIELD-B-R2, `src/collision.js` |
| Raio máximo de 64 px | FIELD-D-R1, `src/common.js` |

`data/bodies.json` só tem números. O PMD SpriteCollab é CC BY-NC 4.0, com crédito por espécie no repositório dele. Nenhuma folha, apelido ou lista de moradores está nesta pasta.

Para medir de novo, com um checkout do SpriteCollab, Pillow e numpy:

```sh
python3 -I prototypes/ranger-field/actor-profiles/tools/medir.py CHECKOUT_DO_SPRITECOLLAB
```

## Limites

- O catálogo é uma foto da biblioteca naquele SHA. Folha nova ou redesenhada pede medir de novo; até lá, `live` cobre quem está na tela.
- O corpo é medido no primeiro quadro parado, na diagonal, como o rancho faz. Asa aberta, cauda e ataque podem passar dele.
- Quatro espécies shiny do cadastro têm folha 1 px diferente da comum, e o catálogo guarda essa medida. Nas outras a medida é igual.
- `form-without-sheet` empresta o corpo da espécie comum. Hoje o beta mostra um desenho parado nesse caso.
- A base tirada do rancho arredonda para fora em até 1/16 px, porque a FIELD-B só aceita esse passo. Ela pede também 1/16 px abaixo do pé, onde o rancho não confere nada.
- Ao trocar a folha de água pela de terra (`emTerra` no rancho), o corpo muda: pergunte de novo.
- Medida em Node num servidor, só como referência: cerca de 10 µs na primeira pergunta de cada espécie, 0,5 µs nas seguintes e 5 µs com `live`. Não é medida de celular.

## Para o Dot decidir

1. **Qual colisão por padrão.** Com a 10 × 6, um corpo de 113 px entra com o pé em vão estreito e o desenho cobre a parede. Com o círculo do rancho, cada corpo pede o vão do tamanho dele. Deixei a 10 × 6, como o contrato pede.
2. **Evolução em canto apertado.** Aqui o Pokémon fica no lugar e a colisão nova espera. O rancho publicado procura uma vaga perto e o põe lá. Qual das duas vale no campo?
3. **As 686 formas fora do cadastro.** Faltam altura e tipos delas. Entram no `especies.json` ou continuam parciais?
