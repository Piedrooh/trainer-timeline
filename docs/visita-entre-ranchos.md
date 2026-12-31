# Visita entre ranchos (Briefing 9)

Especificação de 31/12/2026. Nada aqui está ligado ao jogo, ao Firebase ou às regras publicadas.

- **Fundação:** `feature/public-beta-foundation`, commit `6b18867`. Esta branch parte dela e só acrescenta arquivos.
- **Jogo lido:** `main`, commit `6098aa8`. As linhas de `tools/tt.js` citadas são desse commit.
- **Proposta de regras e testes:** [`public-beta/proposals/visits/`](../public-beta/proposals/visits/).

## Resumo

O dono abre uma vitrine, que nasce fechada, e recebe um código. Quem tem o código vê até 24 Pokémon dele no Posto, oito por vez, e só olha. A vitrine é uma cópia separada, com cinco campos por Pokémon. `players_v1/{uid}` continua privado, sem nenhuma exceção.

## Decisões do mantenedor

| # | Decisão | Opções | Sugestão |
|---|---|---|---|
| 1 | Haverá vitrine pública? | (a) não; (b) sim, para contas do beta que tenham o código; (c) sim, para qualquer pessoa com o link | (b). Passar para (c) depois é trocar uma linha, `canVisit()` |
| 2 | Link ou lista de amigos? | (a) link e código; (b) lista de amigos | (a). A lista exige pedidos, aceite, bloqueio e uma busca de pessoas, que expõe mais dados |
| 3 | Quando, em relação ao Trainer Card Life? | (a) antes; (b) depois; (c) junto | (b). A vitrine copia os Pokémon de cada conta, e eles só existem quando os cards por conta estiverem no ar |

Tudo abaixo descreve o caminho 1b, 2a e 3b. Se a resposta da 1 for não, o documento fica arquivado e nada precisa ser desfeito.

## 1. O que a vitrine expõe

| Campo | Origem em `players_v1/{uid}/pokemon` | Limite |
|---|---|---|
| `nickname` | `nickname` | 16 caracteres, o mesmo limite do card; pode ir vazio |
| `dex` (espécie) | `dex` | número; o nome sai de `especies.json`, no aparelho do visitante |
| `form` | `form` | vazio, pasta de 4 dígitos ou palavra curta, como `cloaked` |
| `nature` | `nature` | uma das 25 |
| `home` (habitat) | `home` | um dos 13 |

Fora da vitrine: e-mail, UID, nome da conta, nome do rancho, notas, inspiração do apelido, IDs dos Pokémon e dos cards, amizade, medalhas, Diário e posição. O apelido é o único texto livre que sai da conta.

- **Shiny:** não está na lista do briefing, então o Pokémon aparece com a cor comum. Incluir é acrescentar um campo, mas é decisão do mantenedor.
- **Até 24 Pokémon, escolhidos pelo dono:** isso limita a vitrine, não a coleção, que continua sem limite. O número mantém a visita leve e impede que uma conta encha o banco.
- **Prévia antes de abrir:** o dono vê exatamente o que ficará visível e pode esconder qualquer apelido. O aviso lembra de não usar nome real nem contato.
- **A vitrine é uma foto:** só muda quando o dono toca em Atualizar.
- **O que não dá para esconder:** o Firestore informa, a quem lê um documento, a hora em que ele foi criado e alterado. O visitante consegue saber quando a vitrine foi atualizada.

## 2. Como se chega a um rancho

**Código:** 12 caracteres sorteados no aparelho do dono, mostrados em grupos, como `7K3M-Q9TX-B2RA`. O alfabeto não tem I, L, O nem U. Ao digitar, maiúsculas, hífens e espaços não importam, e a letra O é lida como zero.

**Link:** `rancho.html#visita=7K3MQ9TXB2RA`.

- O código vai depois do `#` de propósito. Depois de `?`, ele seguiria para o servidor da página, e o `sw.js` guardaria uma cópia da página para cada código.
- Hoje o `#` escolhe o mapa (`tt.js:3932`) e é trocado a cada mudança (`tt.js:2190`). O código precisa ser lido antes do primeiro `abre()`, e o endereço volta a `#centro` em seguida.
- O código não contém o UID nem é calculado a partir dele.

| Ação do dono | Efeito |
|---|---|
| Fechar | Ninguém mais lê, na hora. Reabrir mantém o mesmo link |
| Trocar o código | O link antigo cai na mesma gravação. Outro código novo só depois de 10 minutos |

Código errado, vitrine fechada e conta bloqueada mostram a mesma frase: "Esse rancho não está aberto para visitas."

## 3. O que o visitante pode fazer

Olhar. O treinador dele anda pelo Posto, e tocar num Pokémon abre uma plaquinha com apelido, espécie, Nature e, por exemplo, "Mora no Lago".

- **Botões da visita:** Ver outros (próximo grupo de até oito), Esconder apelidos e Voltar ao meu rancho.
- **Não existe:** Chamar, Vem comigo, Brincar, Treinar, Reunir, goma, golpes, corrida, torneio, expedição, comentário, curtida ou contador de visitas.
- **Saída:** as trilhas do Posto ficam fechadas, e só o botão leva de volta.
- **O dono não sabe quem visitou.** Registrar visitantes seria escrever no rancho dele e guardar dado de outra pessoa.
- **Sem internet, a visita não abre.** A vitrine não é guardada no aparelho do visitante, para que fechar valha de verdade.

## 4. Como os Pokémon do outro aparecem

São figurantes numa visita ao Posto, e nenhum morador do visitante aparece ali enquanto ela dura. Assim o máximo de 8 Pokémon por mapa vale sem conta especial, e os dois ranchos nunca se misturam.

### Regra

O figurante não entra em `D.mons`, não tem `id` e leva `npc:1` e `fig:1`. O motor já recusa quem é `npc` ou não tem `id` (`state()` em `ranch-v3-engine.js`), e o Diário também (`identity()`, `tt.js:1210`). As duas travas valem juntas.

| Sistema | Garantia |
|---|---|
| V3 | Sem estado, energia, vínculo, rotina ou contagem no mapa |
| Save | `salvaV3` e `posicoesV3` não rodam durante a visita |
| Diário | Nenhum evento. O tipo `visit` do Diário é outra coisa: um morador indo a outro habitat |
| Viagens | Figurante não usa trilha. A visita não é uma viagem e não consulta amizade |
| Amizade entre Pokémon | Continua sem visitas direcionadas a amigos. Figurantes não se relacionam entre si nem com moradores |

### Entrada e saída

1. Ler o código, buscar a vitrine e validar cada registro com `readShowcase()`.
2. Fechar o que estiver aberto (jogo, torneio, painel) e chamar `posicoesV3()` e `salvaV3()` uma última vez.
3. Ligar `VISITA`, abrir o Posto e criar só os figurantes do grupo.
4. Ao sair, desligar `VISITA`, passar os moradores pelo `V3.tick(..., {offline:true})` que o jogo já usa quando a aba volta, e reabrir o mapa anterior. O companheiro continua o mesmo.

### Pontos do código que precisam de atenção

- **`atualizaMundoV3` (`tt.js:1649`)** recria moradores no mapa aberto. Se não parar durante a visita, os do visitante entram no Posto do outro. `DOJO_MANUAL` já é um exemplo de pausa nesse mesmo ponto.
- **`livreP` (`tt.js:1108`)** não confere `npc`. Eventos aleatórios e a quebra de pedras (`tt.js:2098`) passam por ela, então precisam parar durante a visita. Além disso, a folha do figurante leva só andar, parado, dormir e voo.
- **Som:** tocar num `npc` hoje dá a saudação de gente (`tt.js:768`). Com `fig:1`, sai o grito da espécie.
- **Noite:** todos dormem à noite, mas `npc` é pulado nesse trecho (`tt.js:1807`). O figurante precisa deitar onde está, pelo relógio do visitante.
- **Montagem da folha:** `montaPMD` serve para qualquer espécie, e quem é de Água já anda em terra quando a área não é o Lago. Ela está dentro de uma função fechada e precisaria ser exposta. O tamanho segue a régua atual (`ttTamK`).
- **Espécie sem folha:** 41 entradas de `especies.json` ainda não têm folha e não viram figurante. A tela diz quantos ficaram de fora.
- **Descanso de tela:** `?descanso` ignora o código.

## 5. Riscos e como tratar

| Risco | Tratamento |
|---|---|
| Nome ofensivo | O visitante tem Esconder apelidos, e aí só aparece a espécie. O mantenedor bloqueia a conta criando `visit_blocks_v1/{uid}` pelo console: a vitrine some na hora, e o bloqueio vale para qualquer código novo. Filtro de palavras fica fora, porque erra em nomes comuns e é fácil de contornar |
| Denúncia | No beta fechado, a pessoa manda o código ao mantenedor, que acha a conta pelo console. Um botão no jogo exigiria uma gravação nova e outra aprovação |
| Raspagem | Listar códigos é proibido. O sorteio tem 2^60 combinações, e tentar uma por uma não rende. Visitar exige conta. Antes de produção, ligar o App Check e um alerta de consumo |
| Cópia do que está aberto | Não dá para impedir: quem vê pode copiar. Por isso são só cinco campos, e abrir é escolha do dono |
| Texto de terceiros | Entra sempre por `textContent`, em elemento criado com `createElement`. Nada da vitrine passa por função que monte HTML em texto. O endereço da sprite é montado só com `dex` e `form` já validados e presentes em `especies.json` |
| Texto que engana ou quebra a tela | Até 16 caracteres. O visitante valida de novo, porque um programa adulterado pode publicar o que a regra deixar passar. Site, @, telefone, emoji, caracteres invisíveis, texto invertido e acentos empilhados viram o nome da espécie |
| Pokémon que o dono não tem | Possível e aceito. A regra confere formato, não posse, como no resto da fundação. Sem ranking nem troca, isso não dá vantagem |
| Custo | Uma visita lê até 25 documentos, mais as consultas das próprias regras. Trocar de grupo não lê nada de novo |

## 6. Proposta de regras, só para emulador

```
visits_v1/{code}                    { schemaVersion }            leitura com o código, sem listagem
visits_v1/{code}/residents/{00-23}  { nickname, dex, form, nature, home }
visit_keys_v1/{uid}                 { code, rotatedAt }          só a própria conta lê
visit_owners_v1/{code}              { uid }                      ninguém lê pelo app
visit_blocks_v1/{uid}                                            só pelo console
```

- **Por que uma tabela só para o dono:** a regra precisa saber de quem é o código, e o Firestore não esconde um campo dentro de um documento legível. Se o UID ficasse na vitrine, todo visitante o leria.
- **Código aposentado não volta:** se pudesse ser apagado, outra conta pegaria o link que os amigos do dono ainda têm.
- **Um documento por Pokémon:** as regras não percorrem listas, então cada um é validado inteiro. O nome do documento só aceita `00` a `23`, e isso garante o máximo de 24.
- **Fechar apaga um documento só:** os moradores que sobram ficam ilegíveis no mesmo instante e podem ser limpos depois.
- **A fundação não muda:** `visits.rules.fragment` é um trecho, e `compose.mjs` o encaixa em `firestore.beta.rules` em memória. Não existe um arquivo completo que possa ser publicado por engano.
- **Exclusão de conta:** o fluxo previsto no README da fundação também precisa apagar a vitrine e a chave, e trocar o UID em `visit_owners_v1` por um valor vazio, para o código seguir aposentado.

### Testes

| Conjunto | Cobre | Situação em 31/12/2026 |
|---|---|---|
| `public-beta/test/unit.test.mjs` | Fundação, sem mudança | 8 de 8 passaram |
| `public-beta/test/emulator.test.mjs` | Fundação, sem mudança | 6 de 6 passaram no emulador local |
| `proposals/visits/test/unit.test.mjs` | Cinco campos, 325 combinações de Nature e habitat, 24 em grupos de 8, apelidos, códigos, encaixe das regras | 7 de 7 passaram |
| `proposals/visits/test/emulator.test.mjs` | Visitante só lê, anônimo recusado, nada listável, dono oculto, código alheio, fechar, trocar, bloquear, limites | 6 de 6 passaram no emulador local |

Para conferir os próprios testes, 14 proteções foram retiradas das regras, uma por vez, numa cópia temporária. Em todos os casos algum teste acusou.

O emulador (Firebase CLI 14.26.0, Java 21) não mostra custo nem demora de produção, e as regras não foram testadas num projeto Firebase real.

```bash
cd public-beta
npm ci
node --test proposals/visits/test/unit.test.mjs
npx firebase emulators:exec --only firestore --project demo-pokeranch-beta-config \
  --config firebase.emulator.json 'node --test proposals/visits/test/emulator.test.mjs'
```

Quando houver tela, faltam os testes dela: save e Diário iguais antes e depois de uma visita, nenhum morador do visitante no Posto visitado, apelido com `<` exibido como texto e um Android físico.

## 7. Achados para quem cuida do beta

Nada disto foi corrigido aqui.

### Posição recusada em três mapas

Confirmado. A fundação aceita `x` até 704 e `y` até 416, e três mapas de hoje são maiores:

| Mapa | Tamanho | Área livre fora do limite |
|---|---|---|
| Lago | 1536×560 | 59% |
| Celeiro | 704×576 | 30% |
| Montanha | 704×512 | 25% |

O limite está em três lugares, não só nas regras:

- `firestore.beta.rules`, em `position()`: o servidor recusa.
- `src/schema.mjs`, em `validData('state')`: o aparelho recusa antes de enviar.
- `src/migration.mjs`: não recusa, mas apaga a posição, e o Pokémon volta em outro lugar.

Sugestão: um limite por mapa, igual nos três arquivos, com um teste que leia os tamanhos de `tools/reserva.json` para acusar a próxima mudança. Nas regras:

```
function mapW(a) { return a == 'lago' ? 1536 : 704; }
function mapH(a) { return a == 'lago' ? 560 : a == 'celeiro' ? 576 : a == 'montanha' ? 512 : 416; }
```

### Campos novos do motor

O estado de cada morador no motor atual tem seis campos que a fundação não conhece: `target`, `visitUntil`, `legReady`, `routine`, `plays` e `lastPlay`. As regras exigem a lista exata, então um estado enviado inteiro seria recusado, e a migração descarta os seis. O companheiro (`follow`) também não tem lugar no esquema. Vale decidir quais vão para a nuvem antes de ligar a interface.

## 8. Ordem sugerida, quando houver aprovação

1. Corrigir os achados da seção 7 e ligar os cards por conta (Trainer Card Life).
2. Rodar de novo os testes do emulador sobre a fundação corrigida e revisar as regras.
3. Conceito em imagem do painel do dono e da visita, antes de qualquer prévia.
4. Visita com uma vitrine de mentira, sem rede, para validar os figurantes.
5. Projeto Firebase de teste, com contas sintéticas.
6. Aprovação específica do mantenedor para produção.
