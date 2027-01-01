# Regras da batalha clássica e de onde vieram

Nenhuma empresa publica a fórmula de dano nem os arredondamentos. "Fonte" aqui é documentação da comunidade e o simulador que ela usa: **referência secundária, e não documento oficial**. Quando houver fonte oficial, ela manda. O nome `champions` diz de onde vêm três números, não que a luta seja igual à do Champions. O manual oficial do Play! Pokémon para VGC não abriu para leitura automática em 01/01/2027, então nada abaixo se apoia nele.

**Fontes lidas em 01/01/2027**

- **[PS]** Pokémon Showdown, commit [`858c72b`](https://github.com/smogon/pokemon-showdown/tree/858c72bd444e79a7a6b39c0219f0d2ecbebcc0f8), licença MIT. Lido e usado como comparação. Nenhum trecho foi copiado.
- **[BP]** Bulbapedia: [Champions](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Champions), [Damage](https://bulbapedia.bulbagarden.net/wiki/Damage), [Priority](https://bulbapedia.bulbagarden.net/wiki/Priority), [Protect](https://bulbapedia.bulbagarden.net/wiki/Protect_(move)), [Confusion](https://bulbapedia.bulbagarden.net/wiki/Confusion_(status_condition)), [Struggle](https://bulbapedia.bulbagarden.net/wiki/Struggle_(move)), [Round](https://bulbapedia.bulbagarden.net/wiki/Round_(move))
- **[V3]** `docs/coordination/DOJO-BALANCE-V3.md`, na branch `coordination/pokeranch`
- **[DD]** `dojo/data.json` da base `bf9b922`: PokéAPI `acf7a9d`, BSD-3-Clause, com a licença em `docs/dojo-pokeapi-license.md`

## O que muda entre as duas regras

| | `champions` | `mainline9` (Scarlet e Violet) | Fonte |
|---|---|---|---|
| Paralisia impede de agir | 1 em 8 | 1 em 4 | [BP] Champions, [PS] |
| PP de cada golpe | 8, 12, 16 ou 20 | o PP base, sem PP Up | [BP] Champions, [PS] |
| PP de Protect | 8 | 10 | [BP] Protect, [PS] |

O PP do Champions sai do PP base: `(menor entre o base e 20, dividido por 5, mais 1) × 4`. O Champions trata o base de Protect como 5.

## O que vale nas duas

| Regra | Como está | Fonte |
|---|---|---|
| Ordem | Troca antes de golpe; depois prioridade; depois velocidade; empate é sorteado, metade para cada | [BP] Priority, [V3], [PS] |
| Dano base | `floor(floor((floor(2×nível/5)+2) × poder × ataque / defesa) / 50) + 2` | [BP] Damage, [V3], [PS] |
| Modificadores, nesta ordem | crítico 1,5; sorteio de 85 a 100%; mesmo tipo 1,5; tabela de tipos; queimadura 0,5; mínimo 1 | [BP] Damage, [PS] |
| Arredondamento | mesmo tipo e queimadura: metade exata desce; o resto: para baixo | [PS] |
| Crítico | 1 em 24; ignora ataque baixo de quem bate e defesa alta de quem apanha | [BP] Damage, [PS] |
| Estágios de atributo | `(2+n)/2` para cima, `2/(2+n)` para baixo, de -6 a +6 | [V3], [PS] |
| Precisão | `(3+n)/3` ou `3/(3+n)`, com precisão menos evasão limitada a ±6 | [V3], [PS] |
| Imunidade de tipo | dano zero e fim; golpe de status ignora, menos Thunder Wave | [V3], [PS] |
| Paralisia | metade da velocidade; não pega em Elétrico | [V3], [PS] |
| Queimadura | 1/16 do HP por turno, metade do dano físico; não pega em Fogo | [V3], [PS] |
| Veneno | 1/8 do HP por turno; não pega em Veneno nem Aço | [V3], [PS] |
| Confusão | 2 a 5 turnos; 33% de bater em si, poder 40, sem tipo nem crítico | [BP] Confusion, [PS] |
| Recuo (flinch) | perde a vez se ainda não agiu; some no fim do turno | [PS] |
| Protect | falha se for o último a agir; cada acerto seguido divide a chance por 3, até 1 em 729 | [BP] Protect, [PS] |
| Counter e Mirror Coat | o dobro do último dano físico ou especial do turno; sem ele, falham | [PS] |
| Round | poder dobra se o outro já usou Round no turno | [BP] Round, [PS] |
| Flail e Grass Knot | poder pela fração de HP e pelo peso | [PS], `dojo/treino-regras.js` |
| Alluring Voice | confunde só quem subiu atributo no mesmo turno | [V3], [PS] |
| Chilling Water | sempre baixa o ataque em 1 | [PS], `dojo/treino-regras.js` |
| Struggle | só sem PP em tudo; poder 50, sem tipo, não erra; custa 1/4 do HP máximo, com meio para cima | [BP] Struggle, [PS] |
| Impedido de agir | recuo, depois confusão, depois paralisia; não gasta PP | [V3], [PS] |
| Fim do turno | veneno antes de queimadura; do mais rápido ao mais lento | [PS] |
| Substituto | entra depois do fim do turno, antes do seguinte | [PS] |

## Como a luta termina

1. **Time caído:** perde quem ficou sem ninguém, na hora.
2. **Os dois ficam sem ninguém no mesmo golpe:** vence quem caiu por último. Com Struggle, o alvo cai antes de quem usou, então vence quem usou. Fontes: [PS] e [PokéBase](https://pokemondb.net/pokebase/370084/who-wins-the-battle-following-situations-where-pokemon-faint).
3. **Os dois cairiam no fim do turno:** o mais rápido sofre antes, cai antes e perde. Com a mesma velocidade, o sorteio decide. Mesmas fontes.
4. **Abandono:** o outro vence, em qualquer fase.
5. **Tempo:** o host mede e avisa. O tempo da partida esgotado dá empate; o de um jogador dá a vitória ao outro. Fonte: [ChampDex](https://champdex.com/guides/format-rules), que não é oficial. Esse é o único empate possível aqui.

Sem trocas, toda luta acaba: nada cura, o PP é finito e Struggle tira HP de quem usa. Se os dois lados só trocarem para sempre, quem encerra é o tempo do host.

## O que ficou de fora

Nada disto é simulado em silêncio. O que o time ou o catálogo pedir e o núcleo não souber é recusado com o motivo.

- **Habilidades e itens:** nenhum, para os dois lados. O núcleo avisa isso em `limits.notice`. Levitate também não existe, e quem perde uma habilidade que o segura, como Slaking e Regigigas, luta aqui mais forte do que deveria.
- **Mega Evolução:** existe no Champions e não está aqui. Terastal não existe no Champions.
- **Sono, congelamento e veneno grave:** nenhum golpe do catálogo autorizado causa. Para quando entrarem, o Champions usa números próprios: sono de 2 turnos em 1/3 das vezes e 3 no resto, e degelo de 25% por turno, garantido no terceiro ([BP] Champions).
- **Duplas, clima, terreno, armadilhas, Substitute, cura, golpes de vários acertos, golpes de dois turnos e troca forçada.**
- **Transform, Sketch e Teleport:** recusados.
- **Espécies não suportadas nesta arena:** só aquelas que não têm como agir, ou cujos atributos só existem por causa de uma habilidade. Nenhum golpe, número ou habilidade foi inventado para elas entrarem.
  - **Ditto:** só tem Transform ([DD]).
  - **Smeargle:** só tem Sketch ([DD]).
  - **Shedinja:** tem 1 de HP porque Wonder Guard o protege ([PS], [DD]).
  - **Wishiwashi em cardume** (`fix:wishiwashi`): os atributos são os da forma School, que o [PS] só permite com Schooling. A forma sozinha (746) entra.
- **Formato do Champions:** 3 a 6 registrados e 3 escolhidos, nível 50, 90 s de prévia, 45 s por turno e 7 min por jogador ([Serebii](https://www.serebii.net/pokemonchampions/rankedbattle/regulationm-c.shtml), ChampDex). O núcleo recebe o time já escolhido, de 1 a 6, e não confere formato, repetição de espécie nem lista de permitidos.

## Limites dos dados do Dojo

- O repertório de cada espécie vem de um jogo da série (Scarlet e Violet, Sword e Shield, Brilliant Diamond e Shining Pearl ou Ultra Sun e Ultra Moon), não do Champions. São 47 golpes do catálogo contra centenas nos jogos: uma amostra para provar o motor, que não serve de repertório final.
- No Showdown, oito dos 43 golpes usados constam como ausentes do Champions: Tackle, Splash, Tera Blast, Fairy Wind, Poison Sting, Peck, Astonish e Hidden Power. Aqui continuam, porque o pedido é usar o catálogo que já existe.
- Hidden Power está fixo em Sombrio, que é o tipo com IV 31 em tudo. Tera Blast é sempre Normal e especial, porque não há Terastal.
- Comparei com o Showdown atributos, tipos e peso das 1.025 espécies de número inteiro. Três diferem: Minior (774), que lá é outra forma, com atributos e peso próprios, e Maushold (925) e Okidogi (1014), só no peso, sem mudar o poder de Grass Knot. Não alterei `dojo/data.json`. As 65 formas alternativas não foram comparadas.
