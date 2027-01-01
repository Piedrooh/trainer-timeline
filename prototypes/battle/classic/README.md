# Batalha clássica por turnos (CLASSIC-01)

**Arena de prova: regras limitadas, sem habilidades nem itens. Não é compatível com o Pokémon Champions.**

Protótipo isolado do sprint paralelo 06. Um contra um em campo, times de 1 a 6, no estilo dos jogos principais: os dois lados escolhem, o turno é resolvido, e a mesma semente com as mesmas ações dá sempre a mesma luta. É JavaScript puro em módulos ES, sem tela, sem rede, sem relógio, sem salvamento, sem dependências e sem ligação com o rancho.

Não substitui nem toca o Dojo de ação, e não usa nenhuma regra dele: aqui não há posição, alcance, recarga, esquiva nem vida esticada.

- **Branch:** `duet/classic-battle-core`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `45f25c1e51cf955be155a6e5d6aa542ce3ca2943` (o seguinte só põe este SHA aqui)
- **Rodada:** R1, sobre a entrega `bdcd520`, pela [revisão do Dot](https://github.com/Piedrooh/trainer-timeline/issues/4#issuecomment-8288599878)
- **Contrato:** seção CLASSIC-01 de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Regras, fontes e o que ficou de fora:** [REGRAS.md](REGRAS.md)

**Não está pronto para produção.** Falta habilidade, item, sono, congelamento, Mega Evolução, duplas, tela e qualquer teste em navegador.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/battle/classic/tests/*.test.js"
```

Resultado com Node 22.24, e também num clone novo: **91 testes, 91 passaram**, nenhum pulado, em uns 13 segundos. São os 78 da entrega anterior mais 13. Um dos 78 mudou, por causa da decisão sobre espécies: a luta com todas as fichas agora usa as 1.086 suportadas, e não 1.088.

| Arquivo | O que prova |
|---|---|
| `catalog.test.js` | Dado faltando, tipo inventado ou efeito desconhecido recusa o catálogo inteiro |
| `turn.test.js` | Ordem por prioridade e velocidade, empate sorteado, troca, PP, Struggle, substituto |
| `effects.test.js` | Dano de referência, imune, 0,25 a 4 vezes, crítico, precisão, paralisia, queimadura, veneno, confusão, recuo, Protect, Counter, Round |
| `actions.test.js` | Ação fora de turno, de fase, repetida, sem PP ou sem sentido: recusada com motivo e sem mudar nada |
| `ending.test.js` | Vitória, derrota, abandono, tempo, os dois caindo juntos |
| `replay.test.js` | 600 lutas ao acaso terminam; 120 replays iguais evento por evento; registro mexido é recusado |
| `shape.test.js` | R1: listas com buraco, e cada pedaço de um estado, de uma montagem, de um registro e de um catálogo trocado por 29 valores errados ou apagado. Ou é recusado com motivo, ou é uma luta possível que vai até o fim |
| `damage.test.js` | As contas soltas, no limite de cada faixa |
| `showdown.test.js` | 99 lutas guardadas com o que o Showdown mostrou em cada passo; aqui precisam sair iguais |
| `dojo-data.test.js` | O `dojo/data.json` real: 1.086 espécies e formas lutam até o fim; as 4 não suportadas são recusadas; dano igual aos exemplos do DOJO-BALANCE-V3 |

**Comparação com o Showdown.** `tools/compare-showdown.mjs` joga a mesma luta aqui e no simulador do Pokémon Showdown, com os mesmos sorteios, e compara a cada passo quem está em campo, HP, condição, PP, estágios, confusão e vencedor. Repetida na R1, com outras sementes: 16.000 lutas e 229.460 turnos, metade em cada regra, sem nenhuma diferença, com os 43 golpes em uso e Struggle. Foi ela que mostrou que Round dobra de poder, o que eu não tinha feito. Limites: só formas-base, nível 50, sem habilidade nem item, times de até 3. O Showdown é da comunidade; isto não prova igualdade com o jogo oficial. A ferramenta precisa de um checkout do Showdown e do Bun, não roda nos testes, e nada do código dele está aqui.

**Quebras de propósito.** Fora do repositório, troquei sinais, números e operadores do código, um por vez. Na primeira entrega foram 416, e os testes acusaram 409; das 7 restantes, 3 só mudam o texto de uma mensagem de erro e 4 não mudam resultado nenhum. Na R1, só nas linhas novas, foram 239: na primeira vez 10 passaram batido, viraram teste, e agora todas são acusadas.

## Usar

```js
import {createBattleEngine} from './prototypes/battle/classic/index.js';
import {catalogFromDojo, memberFromDojo} from './prototypes/battle/classic/adapters/dojo-data.js';

const engine = createBattleEngine({catalog: catalogFromDojo(dojoData), rules: 'champions'});   // ou 'mainline9'

mostrarAviso(engine.limits.notice);   // 'Regras limitadas, sem habilidades nem itens.'

let {state} = engine.start({
  seed: 2027,
  sides: [
    {id: 'bruno', team: [memberFromDojo(dojoData, {id: 'p1', species: '312', nature: 'Timid', moves: ['protect', 'thunderbolt']})]},
    {id: 'rival', team: [memberFromDojo(dojoData, {id: 'r1', species: '130', nature: 'Adamant', moves: ['waterfall', 'dragon-dance']})]}
  ]
});

engine.legalActions(state, 'bruno');   // só o que vale agora
const r = engine.reduce(state, {type: 'move', side: 'bruno', turn: 1, move: 'protect'});
if (r.ok) state = r.state; else mostrar(r.reason);
```

O primeiro de cada time começa em campo. O turno só é resolvido quando os dois lados escolheram.

| Ação | Campos | Quando |
|---|---|---|
| `move` | `side`, `turn`, `move` | fase `choose`; `move: 'struggle'` só sem PP em tudo |
| `switch` | `side`, `turn`, `to` | fase `choose` |
| `replace` | `side`, `turn`, `to` | fase `replace`, só o lado que perdeu alguém |
| `forfeit` | `side` | sempre |
| `time-up` | nada, ou `side` | sempre; é o host que mede o tempo |

`reduce` nunca altera o estado recebido nem lança por uma ação ou um estado ruim. Devolve `{ok, state, events, draws}` ou `{ok: false, reason, state}` com o mesmo estado. Motivos: `bad-state`, `bad-action`, `unknown-side`, `wrong-turn`, `wrong-phase`, `not-your-choice`, `already-chosen`, `unknown-move`, `no-pp`, `has-pp`, `unknown-pokemon`, `already-active`, `fainted`, `battle-over`.

**Eventos**, na ordem em que a tela deve mostrar: `chosen`, `turn`, `switch`, `move`, `damage`, `missed`, `immune`, `protected`, `protect`, `failed`, `nothing`, `cannot-move`, `stage`, `status`, `confusion`, `faint`, `replace-needed`, `end`. `draws` lista cada sorteio, para quê e o valor.

### Aviso e espécies não suportadas

- **Aviso:** `engine.limits` traz `notice` e `missing`, a lista do que falta. `start` devolve o mesmo `notice`. Quem fizer a tela precisa mostrar o aviso; o núcleo não tem como obrigar.
- **Espécie não suportada:** continua no catálogo, com os dados intactos e o motivo em `engine.catalog.species[id].unsupported`. `problemsOf` a recusa com `unsupported-species`. Hoje são quatro: Ditto, Smeargle, Shedinja e a forma em cardume do Wishiwashi. Isso vale só para esta arena e não tira ninguém do rancho.

### Entrada torta

| Entrada | O que acontece |
|---|---|
| Montagem errada, com buraco ou pela metade | `problemsOf` lista caminho e código; `start` lança `SetupError` com a mesma lista |
| Catálogo errado | `createBattleEngine` lança `CatalogError` com a lista |
| Estado que não poderia existir | `reduce` devolve `bad-state`, `legalActions` devolve `[]`, e `problemOfState` diz onde: `'sides.0.team.1.hp'`; `''` é o estado inteiro e `null` é tudo certo |
| Registro errado ou ações com buraco | `replay` devolve `bad-record`; `record` lança `TypeError` ou `SetupError` |

Um estado passa quando tem só os campos certos, com valores possíveis neste catálogo e nesta regra, e quando fase, quem caiu, escolhas pendentes e resultado combinam entre si.

### Replay

```js
const record = engine.record(setup, actions);   // setup do start, ações aceitas, impressão digital do fim
engine.replay(JSON.parse(JSON.stringify(record)));
```

O replay recusa regra, catálogo, sorteador ou versão diferentes, e avisa se o fim não bater. A impressão digital acha engano, não fraude. O estado é JSON: dá para guardar no meio da luta e continuar.

### Sorteio

O padrão é `mulberry32`, com o estado dentro da própria batalha. Para trocar, entregue `random: {id, start(seed), roll(state, n, label)}`, com `roll` devolvendo `{value, state}` e `value` de 0 a `n - 1`. `valid(state)` é opcional: sem ela, o núcleo não tem como saber se o estado guardado de um sorteador de fora presta.

### Dados

O núcleo recebe atributos prontos, nível e golpes; não conhece IV, EV nem Nature. Por isso não depende da TRAIN-01. As chaves são as mesmas do perfil dela: `stats: profile.stats` e `level: profile.format.level` entram direto, sem adaptador. Conferi com a entrega `6344a71`, sem treino, nas 1.090 fichas: os atributos do `champions-nv50` são iguais aos do adaptador daqui. O formato do catálogo está em `src/catalog.js`, com um exemplo inventado em `fixtures/synthetic.js`.

O adaptador do Dojo é só leitura. Ele monta o perfil de teste pedido, nível 50 com IV 31, sem EV e com Nature, e o time só entra com golpe que a espécie tem no repertório do catálogo.

## Limites

- **Segredo:** o estado guarda a escolha pendente e o sorteio. Num jogo entre duas pessoas, ele não pode ir para o aparelho de quem ainda não escolheu. Os eventos não revelam a escolha.
- **Estado possível não é estado verdadeiro:** trocar 80 de HP por 50 num estado guardado passa, porque 50 também poderia ter acontecido. Quem prova a história é o replay, feito desde o começo.
- **Só dados:** a entrada precisa ser o que cabe em JSON. Objeto com `get` próprio ou `Proxy`, que muda de valor entre duas leituras, não é coberto.
- **Sem formato:** nível 50, 3 de 6, repetição de espécie e lista de permitidos são do host.
- **Ordem de dois substitutos:** entram na ordem dos lados. Hoje não muda nada; com habilidade ou armadilha de entrada, vai mudar.
- **Custo no Node, num servidor:** montar o motor com as 1.090 fichas leva uns 12 ms, uma vez; cada ação leva 0,07 ms na mediana e 0,21 ms no percentil 99, com times de 6. Conferir o estado inteiro a cada ação custa quase metade disso. Não é medida de celular.

**Não testado:** navegador, celular, tela, perfil da TRAIN-01 com treino e comparação com um jogo de verdade rodando.

## Decisões do Dot nesta rodada

1. **Habilidades e itens:** a luta avisa que as regras são limitadas. Ninguém sai do rancho, e só fica de fora desta arena quem depende do que não existe aqui.
2. **Repertório:** os 47 golpes do Dojo são uma amostra para provar o motor. A meta, antes de qualquer lançamento, é ter todas as 900 e tantas espécies com repertório e regras reais, de fonte oficial quando houver. Showdown e Bulbapedia são referência secundária.
3. **Regras:** `champions` e `mainline9` continuam os dois, e `rules` continua obrigatório. Qual deles o jogo usa fica para depois, com conceito e aprovação.
