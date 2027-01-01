# Batalha clássica por turnos (CLASSIC-01)

Protótipo isolado do sprint paralelo 06. Um contra um em campo, times de 1 a 6, no estilo dos jogos principais e do Pokémon Champions: os dois lados escolhem, o turno é resolvido, e a mesma semente com as mesmas ações dá sempre a mesma luta. É JavaScript puro em módulos ES, sem tela, sem rede, sem relógio, sem salvamento, sem dependências e sem ligação com o rancho.

Não substitui nem toca o Dojo de ação, e não usa nenhuma regra dele: aqui não há posição, alcance, recarga, esquiva nem vida esticada.

- **Branch:** `duet/classic-battle-core`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `3aeffc23ba6379d329e80f78206da809425f3920` (o seguinte só põe este SHA aqui)
- **Contrato:** seção CLASSIC-01 de `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`
- **Regras, fontes e o que ficou de fora:** [REGRAS.md](REGRAS.md)

**Não está pronto para produção.** Falta habilidade, item, sono, congelamento, Mega Evolução, duplas, tela e qualquer teste em navegador.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/battle/classic/tests/*.test.js"
```

Resultado com Node 22.24, e também num clone novo: **78 testes, 78 passaram**, nenhum pulado, em uns 6 segundos.

| Arquivo | O que prova |
|---|---|
| `catalog.test.js` | Dado faltando, tipo inventado ou efeito desconhecido recusa o catálogo inteiro |
| `turn.test.js` | Ordem por prioridade e velocidade, empate sorteado, troca, PP, Struggle, substituto |
| `effects.test.js` | Dano de referência, imune, 0,25 a 4 vezes, crítico, precisão, paralisia, queimadura, veneno, confusão, recuo, Protect, Counter, Round |
| `actions.test.js` | Ação fora de turno, de fase, repetida, sem PP ou sem sentido: recusada com motivo e sem mudar nada |
| `ending.test.js` | Vitória, derrota, abandono, tempo, os dois caindo juntos |
| `replay.test.js` | 600 lutas ao acaso terminam; 120 replays iguais evento por evento; registro mexido é recusado |
| `damage.test.js` | As contas soltas, no limite de cada faixa |
| `showdown.test.js` | 99 lutas guardadas com o que o Showdown mostrou em cada passo; aqui precisam sair iguais |
| `dojo-data.test.js` | O `dojo/data.json` real: 1.088 espécies e formas lutam até o fim; dano igual aos exemplos do DOJO-BALANCE-V3 |

**Comparação com o Showdown.** `tools/compare-showdown.mjs` joga a mesma luta aqui e no simulador do Pokémon Showdown, com os mesmos sorteios, e compara a cada passo quem está em campo, HP, condição, PP, estágios, confusão e vencedor. Foram 16.000 lutas e 227.786 turnos, metade em cada regra, sem nenhuma diferença, com os 43 golpes em uso e Struggle. Foi ela que mostrou que Round dobra de poder, o que eu não tinha feito. Limites: só formas-base, nível 50, sem habilidade nem item, times de até 3. O Showdown é da comunidade; isto não prova igualdade com o jogo oficial. A ferramenta precisa de um checkout do Showdown e do Bun, não roda nos testes, e nada do código dele está aqui.

**Quebras de propósito.** Fora do repositório, troquei 416 sinais, números e operadores do código, um por vez. Os testes acusam 409. Das 7 restantes, 3 só mudam o texto de uma mensagem de erro e 4 não mudam resultado nenhum.

## Usar

```js
import {createBattleEngine} from './prototypes/battle/classic/index.js';
import {catalogFromDojo, memberFromDojo} from './prototypes/battle/classic/adapters/dojo-data.js';

const engine = createBattleEngine({catalog: catalogFromDojo(dojoData), rules: 'champions'});   // ou 'mainline9'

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

`reduce` nunca altera o estado recebido nem lança por uma ação ruim. Devolve `{ok, state, events, draws}` ou `{ok: false, reason, state}` com o mesmo estado. Motivos: `bad-state`, `bad-action`, `unknown-side`, `wrong-turn`, `wrong-phase`, `not-your-choice`, `already-chosen`, `unknown-move`, `no-pp`, `has-pp`, `unknown-pokemon`, `already-active`, `fainted`, `battle-over`.

**Eventos**, na ordem em que a tela deve mostrar: `chosen`, `turn`, `switch`, `move`, `damage`, `missed`, `immune`, `protected`, `protect`, `failed`, `nothing`, `cannot-move`, `stage`, `status`, `confusion`, `faint`, `replace-needed`, `end`. `draws` lista cada sorteio, para quê e o valor.

### Replay

```js
const record = engine.record(setup, actions);   // setup do start, ações aceitas, impressão digital do fim
engine.replay(JSON.parse(JSON.stringify(record)));
```

O replay recusa regra, catálogo, sorteador ou versão diferentes, e avisa se o fim não bater. A impressão digital acha engano, não fraude. O estado é JSON: dá para guardar no meio da luta e continuar.

### Sorteio

O padrão é `mulberry32`, com o estado dentro da própria batalha. Para trocar, entregue `random: {id, start(seed), roll(state, n, label)}`, com `roll` devolvendo `{value, state}` e `value` de 0 a `n - 1`.

### Dados

O núcleo recebe atributos prontos, nível e golpes; não conhece IV, EV nem Nature. Por isso não depende da TRAIN-01. As chaves são as mesmas do perfil dela: `stats: profile.stats` e `level: profile.format.level` entram direto, sem adaptador. Conferi com a entrega `6344a71`, sem treino, nas 1.090 fichas: os atributos do `champions-nv50` são iguais aos do adaptador daqui. O formato do catálogo está em `src/catalog.js`, com um exemplo inventado em `fixtures/synthetic.js`.

O adaptador do Dojo é só leitura. Ele monta o perfil de teste pedido, nível 50 com IV 31, sem EV e com Nature, e o time só entra com golpe que a espécie tem no repertório do catálogo.

## Limites

- **Segredo:** o estado guarda a escolha pendente e o sorteio. Num jogo entre duas pessoas, ele não pode ir para o aparelho de quem ainda não escolheu. Os eventos não revelam a escolha.
- **Estado confiado:** `reduce` confere versão, regra, catálogo e sorteador, mas não procura HP ou PP adulterado num estado editado à mão.
- **Sem formato:** nível 50, 3 de 6, repetição de espécie e lista de permitidos são do host.
- **Ordem de dois substitutos:** entram na ordem dos lados. Hoje não muda nada; com habilidade ou armadilha de entrada, vai mudar.
- **Custo no Node, num servidor:** montar o motor com as 1.090 fichas leva uns 9 ms, uma vez; cada ação leva 0,04 ms na mediana e 0,12 ms no percentil 99, com times de 6. Não é medida de celular.

**Não testado:** navegador, celular, tela, perfil da TRAIN-01 com treino e comparação com um jogo de verdade rodando.

## Para o Dot decidir

1. **Habilidades:** a próxima etapa precisa delas para Levitate e Wonder Guard fazerem sentido. Enquanto não existirem, a luta deve avisar "sem habilidades nem itens" ou barrar essas espécies?
2. **Catálogo:** os 47 golpes do Dojo bastam para provar o motor, mas não para um formato do Champions. Quem traz o repertório do Champions, e de qual fonte?
3. **Regra padrão:** deixei `rules` obrigatório. O modo clássico do rancho será sempre `champions`?
