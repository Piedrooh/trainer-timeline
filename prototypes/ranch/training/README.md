# Treino opcional de IVs e EVs por Pokémon (TRAIN-01, revisão R2)

Protótipo isolado do sprint 06: o que cada Pokémon tem de IV, EV e Stat Points, os limites de cada formato, a mudança e o "zerar" com confirmação, e um perfil pronto para a batalha. JavaScript puro em módulos ES, sem dependências, sem tela, sem rede, sem Firebase e sem ligação com o rancho. Os dados de teste são inventados.

- **Branch:** `duet/ranch-training-model`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Código e testes:** commit `77a7e66cc32366b1b873f526ced47ceab9979721` (o seguinte só põe este SHA aqui)
- **Entregas anteriores:** `6344a714718d27193ccc9f86011cc396bd35e929` e R1 `1a7f12be52ac3216da93d2a10a7d7f1f7434bffc`
- **Contrato:** `SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md` (TRAIN-01) e CON-16 em `NEXT-CONCEPTS.md`, na branch `coordination/pokeranch`

O Dojo publicado não muda e não lê nada daqui. Não há preço, tempo, grind, prêmio nem bônus de PvP: o módulo só diz o que cabe no limite. Quem dá os pontos, e por quê, é decisão futura.

## O que mudou na R2

Um evento com ID inválido que não vira texto JSON (BigInt, objeto circular) fazia o `dispatch` lançar erro. Agora ele responde `invalid-event`, como qualquer entrada inválida, e evento inválido não fica na memória da sessão. Por isso `invalid-values` também passou a vir antes de `stale-revision`. Regras, limites, contas e formato do save não mudaram.

## O que mudou na R1

1. **IV 31 para todos no `serie-nv50`**, escolha do mantenedor em 01/01/2027. O formato calcula com 31, e nada é preenchido no registro: IV desconhecido continua `null`. Antes ele recusava quem não tinha IV.
2. **Histórico impossível é recusado** (revisão do Dot): `reset` só pode terminar em zeros, `add` nunca tira, `hyper` só vai de 0 a 1, e o que já existia antes das linhas visíveis precisa caber nas mudanças que saíram do histórico. O save inteiro é recusado, nunca reparado.
3. **Evento e revisão são um par fixo** (revisão do Dot): o mesmo `eventId` com outra `rev` responde `event-rev-changed`. Veja [Repetição](#repetição-e-novas-tentativas).

O formato do save é o mesmo da entrega anterior.

## Os três formatos

| Formato | Nível | IV | Treino | Limite por atributo | Limite total |
|---|---|---|---|---|---|
| `dojo-atual` | 50 | todos 31 | nenhum: ignora o que estiver guardado | – | – |
| `serie-nv50` | 50 | todos 31 (escolha do projeto) | EV | 252 | 510 |
| `champions-nv50` | 50 | todos 31 | Stat Points | 32 | 66 |

As regras dos jogos variam mesmo. No Pokémon Champions não existem EVs nem IVs para treinar: existem os Stat Points. Por isso EV e Stat Points têm distribuições separadas no registro, e uma nunca vira a outra sozinha.

`defineFormat({...})` monta outro formato. Ele pode apertar os limites, nunca passar deles, e o campo `source` é obrigatório: limite sem fonte não entra. Para usar o IV de cada um, com recusa de quem não tem (`iv-missing`):

```js
defineFormat({...FORMATS['serie-nv50'], id: 'serie-iv-proprio', ivs: 'own', hyper: true, source: 'README, fontes F1 a F4'});
```

Hoje nenhum dos três formatos lê o IV original nem o IV treinado. Os dois ficam guardados para um formato assim.

## Contas

- **Série:** vida = ⌊(2 × base + IV + ⌊EV/4⌋) × nível / 100⌋ + nível + 10. Os outros = ⌊(⌊(2 × base + IV + ⌊EV/4⌋) × nível / 100⌋ + 5) × Nature⌋.
- **Champions:** vida = base + pontos + 75. Os outros = ⌊(base + pontos + 20) × Nature⌋. Só vale no nível 50.
- **Nature:** 1,1 no atributo que sobe e 0,9 no que desce, nunca na vida. A conta é feita em inteiros.
- **Vida fixa** (Shedinja): 1 nos dois formatos dos jogos. O `dojo-atual` usa 45 de base, a regra própria do Dojo.

## Fontes

| | O que sustenta | Onde |
|---|---|---|
| F1 | EV: 252 por atributo (da sexta geração em diante) e 510 no total; conta de 4 em 4 | [Bulbapedia, Effort values](https://bulbapedia.bulbagarden.net/wiki/Effort_Values) |
| F2 | IV: de 0 a 31, fixo; no Champions todos valem 31 | [Bulbapedia, Individual values](https://bulbapedia.bulbagarden.net/wiki/Individual_values) |
| F3 | As duas contas, os arredondamentos e o exemplo do Garchomp nível 78 | [Bulbapedia, Stat](https://bulbapedia.bulbagarden.net/wiki/Stat) |
| F4 | Treinar o IV faz valer 31 sem trocar o IV original | [Bulbapedia, Hyper Training](https://bulbapedia.bulbagarden.net/wiki/Hyper_Training) |
| F5 | Os mesmos limites e contas, em código: [limites](https://github.com/smogon/pokemon-showdown/blob/858c72bd444e79a7a6b39c0219f0d2ecbebcc0f8/sim/team-validator.ts), [série](https://github.com/smogon/pokemon-showdown/blob/858c72bd444e79a7a6b39c0219f0d2ecbebcc0f8/sim/battle.ts), [Champions](https://github.com/smogon/pokemon-showdown/blob/858c72bd444e79a7a6b39c0219f0d2ecbebcc0f8/data/mods/champions/scripts.ts) | Pokémon Showdown, `858c72bd` |
| F6 | Stat Points: 32 por atributo e 66 no total | [Bulbapedia, Stat point](https://bulbapedia.bulbagarden.net/wiki/Stat_point) |
| O1 | Oficial: existe limite por atributo e no total, e dá para encher dois atributos com uma sobra pequena para um terceiro | [pokemon.com, Raising Battle-Ready Pokémon](https://api.pokemon.com/us/strategy/raising-battle-ready-pokemon/) |
| O2 | Oficial: no Champions os atributos mudam pelo treino; o que foi treinado se perde se o Pokémon sai e volta em outra forma | [champions.pokemon.com](https://champions.pokemon.com/en-us/pokemon/) |
| O3 | Oficial: na competição, todo Pokémon luta no nível 50 | [Regras do Play! Pokémon](https://play.pokemon.com/en-us/resources/documents/play-pokemon-vg-rules-formats) (Scarlet e Violet, edição antiga) |

**Regras e contas secundárias, não oficiais:** os números 252, 510, 32, 66 e 31, e as duas contas. As páginas oficiais que li confirmam que os limites existem, mas não dizem os valores. Eles vêm da Bulbapedia e do Showdown, que concordam entre si. Nenhum código do Showdown foi copiado para cá.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo, sem instalar nada:

```sh
node --test "prototypes/ranch/training/tests/*.test.js"
```

Resultado com Node 22.24: 77 testes, 77 passaram, nenhum pulado. São os 63 da primeira entrega, 9 da R1 e 5 da R2. Na R2, nenhum teste anterior mudou. Na R1, mudaram só os que dependiam do IV próprio no `serie-nv50`: eles usam agora um formato de teste com `ivs: 'own'`. A comparação com o Dojo usa o `dojo/treino-regras.js` e o `dojo/data.json` desta árvore, só para leitura.

Fora do repositório, comparei 1,2 milhão de atributos sorteados com o trecho de conta real do Showdown (F5), nos dois formatos: todos iguais. Na primeira entrega, também plantei 500 erros no código, um por vez. Os testes pegaram 478; os 22 que sobraram não mudam uma resposta do módulo, a não ser no texto interno do código de confirmação, no nome do formato ou por uma unidade em tetos de tamanho. Na R1, plantei 126 nos trechos que mudaram: 121 foram pegos, e os 5 que sobraram não mudam resposta.

| Pedido do contrato | Onde está |
|---|---|
| Limites por atributo e no total, estouro e entrada inválida | `limits.test.js` |
| Zerar consciente, redistribuir, evento repetido, 20 mil mudanças sorteadas | `changes.test.js` |
| Evolução e forma preservadas, treino opcional, população sem alteração, sem vantagem inventada | `profile.test.js` |
| Dojo igual ao publicado, nas 1.090 fichas e 25 Natures | `profile.test.js` |
| Bordas de tamanho e de tipo, achadas ao plantar erros | `edges.test.js` |
| R1: histórico impossível, evento com a revisão trocada | `r1.test.js` |
| R2: entrada que não vira JSON, memória da sessão | `r2.test.js` |
| Contas A e B, versão futura do save, save corrompido, duas abas, falha ao gravar, tamanho | `store.test.js` |

## Usar

```js
import {FORMATS, exportProfile, openTraining} from './prototypes/ranch/training/index.js';

const {ok, reason, session} = openTraining({storage: localStorage, locks: navigator.locks, scope: 'conta-teste-a'});   // não grava nada
const treino = session.training('a1b2c3d4');        // null se ele nunca treinou
const evento = {
  eventId: novoId(), scope: 'conta-teste-a', pokemonId: 'a1b2c3d4', rev: treino?.rev ?? 0,
  type: 'add', target: 'sp', values: {speed: 4}, confirm: null
};
const previa = session.preview(evento);             // {ok, before, after, lowers, needsConfirm, confirm}
const feito = await session.dispatch(evento);       // {ok: true, training} ou {ok: false, reason}
```

| `type` | `target` | `values` | O que faz |
|---|---|---|---|
| `ivs` | `ivs` | os seis, de 0 a 31 | Registra o IV original. Corrigir depois pede confirmação |
| `hyper` | `hyper` | lista de atributos | Marca o IV como treinado (vale 31). O original fica guardado |
| `add` | `ev` ou `sp` | só os que sobem | Soma pontos |
| `set` | `ev` ou `sp` | os seis | Troca a distribuição. Pede confirmação se algum atributo perder |
| `reset` | `ev`, `sp` ou `hyper` | `null` | Zera. Sempre pede confirmação |

**Confirmação.** Quando a mudança apaga algo, `dispatch` responde `confirmation-required`. A tela mostra o `before` e o `after` da prévia, pergunta, e só depois do sim manda o mesmo evento com `confirm: previa.confirm`. Esse código vale só para aquela mudança, naquele Pokémon, conta e revisão. Ele evita engano, não é segurança.

**Voltar atrás.** `training.history` traz as últimas 10 mudanças, com antes e depois. Para desfazer um "zerar", mande um `set` com o `before`.

**Gravação.** Uma chave por conta (`pokeranch-training-v1:<scope>`), fora do save do rancho. Cada mudança pede a trava da conta, relê, aplica, grava e confere. Save corrompido, de versão futura ou de outra conta não abre e não é sobrescrito. Ao trocar de login, o host abre outra sessão.

### Repetição e novas tentativas

`rev` tem de ser a revisão atual, senão a resposta é `stale-revision`. Um evento repetido responde `already-applied` e não soma de novo.

**Regra para o host:** `eventId` e `rev` nascem juntos e nunca mudam.

- Para tentar de novo, mande o mesmo objeto. É sempre seguro, mesmo depois de o evento sair do histórico.
- Se voltou `stale-revision`, mostre o treino atual. Se a pessoa ainda quiser a mudança, crie outro evento, com outro `eventId`.

A sessão lembra a revisão com que cada evento chegou e recusa a troca com `event-rev-changed`. Essa memória guarda uma entrada por evento válido, menos de 1 KB cada, e cresce enquanto a sessão existe. Nada é podado, para não perder a garantia em silêncio. Uma sessão por conta aberta, largada ao trocar de login ou fechar o rancho, basta. A memória acaba quando a sessão fecha: se o host guardar o evento, trocar só a `rev` e abrir outra sessão, ele é aplicado. Por isso a regra é dever do host, e há um teste que mostra esse limite.

### Identidade e evolução

O registro guarda só conta, ID do Pokémon e números. Espécie, forma, Nature, apelido e Trainer Card não são copiados para ele e nunca são escritos. Evoluir ou mudar de forma não toca no treino: na exportação, a mesma distribuição vale com os atributos da espécie nova. Se o host mandar os atributos da fase anterior, a resposta é `species-mismatch`.

## Perfil para a batalha

```js
const {ok, reason, problems, profile} = exportProfile({
  format: FORMATS['champions-nv50'], scope: 'conta-teste-a',
  card: {id: 'a1b2c3d4', species: 'Brasinha', form: '', nickname: 'Faísca', nature: 'Timid'},   // pode ter outros campos
  species: {species: 'Brasinha', form: '', base: [40, 50, 35, 60, 45, 70], fixedHp: null},       // base na ordem de dojo/data.json
  training: session.training('a1b2c3d4')                                                          // ou null
});
```

```json
{
  "schema": "pokeranch-battle-profile",
  "version": 1,
  "format": {"id": "champions-nv50", "level": 50, "formula": "champions"},
  "pokemon": {"id": "a1b2c3d4", "species": "Brasinha", "form": "", "nickname": "Faísca", "nature": "Timid"},
  "base": {"hp": 40, "attack": 50, "defense": 35, "special-attack": 60, "special-defense": 45, "speed": 70},
  "ivs": {"hp": 31, "attack": 31, "defense": 31, "special-attack": 31, "special-defense": 31, "speed": 31},
  "points": {"system": "sp", "values": {"hp": 0, "attack": 0, "defense": 2, "special-attack": 32, "special-defense": 0, "speed": 32}},
  "stats": {"hp": 115, "attack": 63, "defense": 57, "special-attack": 112, "special-defense": 65, "speed": 134}
}
```

Quem luta só precisa de `stats` e `format.level`. O resto explica de onde os números vieram. O perfil é uma cópia solta em JSON, sem a conta e sem o histórico. Tipos, golpes, habilidade e item não estão nele: vêm do catálogo da batalha. A CLASSIC-01 não depende deste módulo, e a frente dela conferiu que as chaves servem sem adaptador (com `6344a71`, sem treino, nas 1.090 fichas).

- **Sem treino:** `training: null` funciona nos três formatos, igual a zero pontos.
- **IV:** `ivs` no perfil é o valor usado na conta. Não quer dizer que o Pokémon tenha esse IV registrado.
- **Treino acima do formato:** o perfil é recusado com a lista do que passou, e o treino guardado fica inteiro. `checkFormat(format, training)` dá a mesma lista antes da luta.
- **Nature vazia** conta como neutra e sai como `null`. Nature desconhecida é recusada.

## Motivos de recusa

- **Mudança:** `invalid-event`, `invalid-values`, `stat-limit`, `total-limit`, `no-change`, `stale-revision`, `event-rev-changed`, `already-applied`, `event-id-reused`, `confirmation-required`, `confirmation-mismatch`, `scope-mismatch`, `revision-limit`.
- **Save:** `invalid-scope`, `storage-unavailable`, `corrupt-save`, `future-version`, `scope-mismatch`, `lock-unavailable`, `save-too-large`, `write-failed`, `write-conflict`, `write-unconfirmed`.
- **Perfil:** `invalid-format`, `invalid-scope`, `invalid-card`, `invalid-nature`, `invalid-species`, `invalid-training`, `species-mismatch`, `scope-mismatch`, `pokemon-mismatch`, `format-limit`.

## Limites conhecidos

- **Tamanho:** é um teto técnico do armazenamento, não um limite de Pokémon do rancho. No pior caso medido, cada Pokémon treinado ocupa 1.657 letras, e cerca de 1.200 cabem no teto de 2 milhões. Depois disso a mudança é recusada com `save-too-large`. Quem nunca treinou não ocupa nada.
- **Histórico:** só as últimas 10 mudanças de cada Pokémon. As mais antigas saem; o treino não.
- **Pokémon que sai do rancho:** o treino dele continua guardado. Apagar é decisão futura, com aprovação.
- **Dois aparelhos:** não há junção entre saves. O formato só cuida de abas no mesmo aparelho.
- **Save futuro:** só existe a versão 1. A versão 2 dos testes é hipotética, e não há migração escrita.
- **Jogos de fora:** Let's Go, Legends: Arceus e as duas primeiras gerações têm outras contas e não estão aqui.
- **Nível mínimo para treinar o IV** (50 em Scarlet e Violet): não é conferido, porque o rancho não tem nível.
- **Não testado:** navegador, celular, `localStorage` e `navigator.locks` reais, CLASSIC-01 real e save real.

## Para decidir

1. **Qual formato a batalha clássica usa.** O CON-09 fala em Pokémon Champions, e para ele o caminho é `champions-nv50`.
2. **Mudar de forma.** No Champions oficial o treino se perde quando o Pokémon volta em outra forma (O2). Aqui ele fica, como o contrato pede.
3. **EV para Stat Points.** A F6 descreve a conversão que o jogo faz ao trazer alguém do HOME. Não está implementada, porque juntaria dois sistemas que aqui são separados.
