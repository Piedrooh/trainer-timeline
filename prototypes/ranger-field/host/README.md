# Host de quests, diálogo e interação (FIELD-C)

Protótipo isolado do sprint paralelo 02. Liga o motor de missões (D01) e a UI (D03) a um mundo de campo. JavaScript puro em módulos ES, sem dependências e sem ligação com o rancho. O mundo aqui é de mentira: grades sintéticas, sem arte e sem nada do D02.

- **Branch:** `duet/ranger-field-host`
- **Base:** main em `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **R1 (portões e interação segura):** código e testes no commit `2372b08491e099a0d7ffd8d9636a39bd208b88fc` (o commit seguinte só atualiza este README)
- **Entrega anterior:** `5e6a526df9e6b17f4e514bc6847cf1cea16850e1`
- **Contrato:** `docs/coordination/SPRINT-FIELD-PARALELO-02.md` e `FIELD-B-C-INTEGRACAO-REVISAO.md`, na branch `coordination/pokeranch`
- **Testado com:** D01-R1 `f73045ad851c20696aa9008383534a79f467a6a8`, D03-R1 `1a0609b68566bef691e7c67e97c82ff62551744b` e D03-R2 `da066c5db9c23f4d90480a356ffabc568f3c69f7`

Nenhum arquivo do D01 ou da D03 está nesta branch. Os testes leem os dois do git, pelo SHA, para uma pasta temporária que é apagada no fim.

## O que mudou na R1

1. **Portão lê o agora:** a cada pergunta, o host confere conta, ator, mapa e execução, e relê o save. Trocar de conta, trocar o ator ou largar a missão em outra aba fecha o portão antes de qualquer `sync` ou evento de `storage`. Save corrompido, futuro ou ilegível também fecha.
2. **Campos separados:** `requiresSteps` (etapas, conferidas aqui) e `requiresAbility` (habilidade, conferida pela física). A física chama `canPassQuestGate({mapId, doorId, requiresSteps})`. Vale o que está no mapa: se o pedido não bate, fica fechado.
3. **Nada através de parede:** o mundo precisa responder `clearInteractionPath`. Sem um `true` dele, nenhum alvo é oferecido nem aceito, nem para conversar.
4. **Sem mudança:** trava por conta, `rewardNotice`, montagem da UI e D01/D03.

**Para quem já usava:** na porta, `requires` virou `requiresSteps`; no alvo, `ability` virou `requiresAbility`; `clearInteractionPath` é obrigatório. Porta que ainda tiver `requires` preenchido fica fechada, porque o campo antigo misturava os dois tipos.

As quatro falhas que o Dot reproduziu (conta, ator, abandono em outra aba e alvo atrás de célula sólida a 32 px) viraram testes em `gates.test.js` e `facts.test.js`.

## Rodar os testes

Na raiz do repositório, com Node 22 ou mais novo e sem instalar nada:

```sh
node --test "prototypes/ranger-field/host/tests/*.test.js"
```

Se os commits do D01 e da D03 ainda não estiverem no clone, o teste busca os dois no `origin`. Sem jsdom, a UI real roda numa árvore de página mínima (`tests/dom.js`). Com `NODE_PATH` apontando para um jsdom, roda nele.

Resultado com Node 22.24 e 24: **93 testes, 93 passaram**, nos dois modos.

| Arquivo | O que prova |
|---|---|
| `journeys.test.js` | Os quatro percursos (A e B nas duas ordens, B pelo litoral e mergulhando), andando pela grade e apertando a UI, com teclado e joystick |
| `facts.test.js` | Conversar sem aceitar, aceite explícito, intenção forjada, distância, nível, mapa, ator, habilidade, portão, parede, mundo que não responde, permissão de retorno |
| `gates.test.js` | Portão com conta ou ator trocado, abandono e recomeço em outra aba antes do evento, save ruim, pedido diferente do mapa, metadado torto, saída sempre livre |
| `save.test.js` | Falha em cada um dos sete fatos, duplicatas, duas abas, trava ausente ou presa, save corrompido, futuro ou apagado, pausar, retomar, largar, recarregar, 25 partidas aleatórias em duas abas |
| `modal.test.js` | Tecla e dedo mantidos, recompensa aberta, só a conversa certa é limpa, troca de mapa, perda de foco, saída do campo |
| `account.test.js` | Troca de conta com conversa aberta, dentro do aviso de fechamento, com a trava esperando e logo depois de gravar |
| `notice.contract.test.js` | Contrato do `rewardNotice`, com uma UI mínima separada da D03 |
| `world.test.js` | O mundo de mentira segue o formato do contrato |

Também quebrei o código de propósito. Na entrega anterior foram 31 pontos, e os testes pegaram 28. Os outros três são conferências dobradas, em que a segunda barreira segurou: a trava do movimento (no `input` e no `tick`) e o mapa do fato (no host e no D01). Na R1, quebrei cada conferência nova do portão e da parede: as que nenhum teste pegou ganharam teste ou saíram do código, por serem repetidas.

### Num navegador de verdade

```sh
node prototypes/ranger-field/host/tests/servir.js
```

Abra o endereço que aparece. Quadrados e círculos ficam no lugar da arte. Anda com setas, WASD ou arrastando o dedo no mapa. `?ui=r1` troca para a D03-R1 e `&mergulho` libera o mergulho.

`tests/navegador.mjs` joga sozinho nessa página (precisa de `playwright-core` e de um Chromium; o comando está no arquivo). Resultado no Chromium 158 sem janela, com a R1 e com a R2:

- Os quatro percursos, com teclado e com toque emulado em 390×844, e recarregar depois de receber.
- Tecla e ponteiro mantidos ao abrir e fechar a conversa.
- **Quatro abas apertando Receber juntas, 12 rodadas em cada versão:** um pagamento por rodada, e só a aba que recebeu comemorou. Como controle, a mesma corrida sem a trava pagou quatro vezes em todas as rodadas.

Na R1 repeti os percursos, a tecla mantida, a troca de conta e as quatro abas, com o mesmo resultado; o controle sem trava é da entrega anterior. À parte, na entrega anterior, 400 disputas de quatro abas só com o D01-R1 e o `navigator.locks` do Chromium deram um pagamento em cada uma.

### O que não foi testado

- Celular e toque físicos, Safari, Firefox e leitor de tela.
- A junção com o FIELD-A e o FIELD-B. Só conferi à parte que `locateTarget` lê o `snapshotView()` do FIELD-B em `6917916`.
- Conta real, Firebase, app Android e save de verdade.

## Usar

```js
import {createFieldHost, createFieldInput} from './prototypes/ranger-field/host/index.js';
import {content} from './prototypes/ranger-field/host/content/ilha-farol.js';

const input = createFieldInput();
const host = createFieldHost({
  core, mountQuestUI,                     // módulos do D01 e da D03, entregues de fora
  definition, content,                    // missão do D01; falas e rótulos provisórios
  root, world, input,
  storage: localStorage, locks: navigator.locks,
  identity: () => contaEmUso && {scope, actorId},   // null = ninguém entrou
  abilities: () => ['dive'],              // só as confirmadas pelo jogo
  onOutcome: (r) => {}                    // opcional: resultado de cada intenção, para diagnóstico
});
host.bind(window);                        // teclado, foco e outras abas

host.tick(dt);                            // uma vez por quadro, em segundos
input.stick(dx, dy); input.stickEnd();    // joystick da tela
host.sync();                              // depois de trocar de conta, se não quiser esperar o próximo tick
host.canPassQuestGate({mapId, doorId, requiresSteps});   // a física pergunta, e a resposta é na hora
host.canPass(doorId);                     // a mesma pergunta, para uma porta do mapa atual
host.doorClosed(doorId);                  // o treinador encostou numa porta fechada: mostra o aviso
host.status();                            // {session, mode, busy, error, quest}, só leitura
host.destroy();                           // sair do campo: não pausa nem abandona
```

### O que o mundo precisa ter

| Peça | Formato |
|---|---|
| `state()` | O estado do contrato: `mapId`, `actor {id, x, y, level}`, `actors[]` |
| `map()` | O mapa atual: `id`, `objects[] {id, x, y, level, requiresAbility?}`, `doors[] {id, requiresSteps?, requiresAbility?}` |
| `clearInteractionPath({mapId, from, to, targetId})` | `true` só se nada barra a linha entre os dois pés (`{x, y, level}`), sem contar o corpo do próprio alvo. Resposta na hora: promessa não vale |
| `tick(dt, {dx, dy})` | Anda. O vetor tem tamanho 1 ou zero |
| `stop()` | Opcional. Larga a rota do toque |

`actor.id` precisa ser o `actorId` da conta. Enquanto o mundo ainda for do jogador anterior, nada é oferecido nem aceito.

## Como uma intenção vira fato

1. A UI manda `{type, targetId}`. Campos a mais são ignorados.
2. O host confere a montagem, a conta, o que está aberto na tela, o alvo, o mapa, o nível, a distância (34 px entre os pés), a parede, a habilidade e o estado da missão.
3. Ele pede a trava da conta (`withAccountLock`). Lá dentro, relê o save, confere tudo de novo e só então monta o envelope, com `eventId` único e a próxima `sequence`.
4. O D01 grava e relê. Só depois disso a tela muda.

Apertar "Falar" só abre a conversa. `accept`, `claim` e as etapas de diálogo só valem como resposta escolhida numa conversa aberta. Olhar um objeto fora da hora mostra um texto e não conta etapa.

**Portão:** a resposta é só leitura. Não remonta a UI, não grava e não pede a trava, porque a física pergunta no meio do passo. Porta sem `requiresSteps` é livre em qualquer situação, até sem conta ou com o save ruim. Porta que não existe no mapa atual fica fechada. `requiresAbility` não muda a resposta daqui: quem decide é a física.

**Recompensa:** o `view` leva `rewardNotice: {id, session}` em um único render, quando o `dispatch` desta ação devolveu `rewardGranted`. O `id` é o `eventId` do fato, que fica no save. Falha, `already-committed`, recarga, sincronização e outra aba não mandam aviso. Se a missão aparecer paga sem ser por esta ação, o host remonta a UI antes de desenhar. Com isso, nem a D03-R1, que se confunde nesses casos, comemora à toa.

**Conversa e movimento:** ao abrir e fechar conversa ou recompensa, o host zera teclado, joystick e rota. Tecla ou dedo que já estavam presos só valem depois de soltar. O caderno de objetivos não prende o treinador, como o Dot decidiu na D03.

**Conta e execução:** cada montagem da UI vale para uma conta e um `runId`. Trocou, ela é desmontada, a espera pela trava é cancelada, e respostas da montagem velha são descartadas.

### Motivos de recusa do host

`session-changed`, `account-changed`, `run-changed`, `invalid-intent`, `quest-unavailable`, `busy`, `not-offered`, `modal-open`, `needs-conversation`, `wrong-target`, `world-not-ready`, `wrong-actor`, `target-not-here`, `wrong-level`, `out-of-range`, `path-blocked`, `path-unverified`, `ability-missing`, `not-eligible`, `wrong-map`, `host-error`. Os do D01 passam como vieram.

## Limites

- **Sem trava, só consulta:** sem `navigator.locks` (página fora de HTTPS, navegador antigo) dá para conversar e ver, e nada é gravado.
- **Parede é com a física:** o host só repassa a pergunta. A conta que existe em `mocks/world.js` serve para a fixture e não é física de verdade.
- **Portão e outra aba no mesmo instante:** o portão lê o save sem a trava. Se outra aba largar a missão no mesmo momento, o treinador ainda pode entrar. Nenhum fato passa por isso, porque cada um é conferido de novo dentro da trava, e a saída é livre.
- **Gravou sem confirmar:** se o navegador acusa erro depois de ter gravado, a recompensa fica guardada e não há comemoração. É o que o contrato pede.
- **Toque rápido demais:** a D03 ignora o mesmo pedido repetido em menos de 600 ms. Quem abre a conversa e responde "O que você viu?" nesse tempo vê a conversa fechar sem contar. Nada se perde; é só falar de novo.
- Uma missão por conta, como no D01. `scope` e `actorId` são sintéticos: a conversão da conta real ainda não existe.
- Falas, rótulos e nome da recompensa são provisórios.

## Para a integração

1. **FIELD-B em `6917916`** ainda usa `requires` e não tem `canPassQuestGate` nem uma pergunta de caminho livre. Com ele, hoje, nenhum alvo é alcançado. Os dois dependem da FIELD-B-R1.
2. **Adaptador de mundo:** `state()` vem de `snapshotView()` e `stop()` de `cancelMove()`. NPCs e pontos de interação vêm da camada editorial, como o Dot decidiu.
3. **Permissão de retorno:** nunca vale como habilidade, porque o host só usa a lista que recebe do jogo. O host não sabe quando ela está ativa, já que `snapshotView()` não mostra. Um alvo sem `requiresAbility` dentro do trecho de retorno ainda poderia ser pego. Para impedir, a FIELD-B pode responder `false` em `clearInteractionPath` enquanto a permissão vale.
4. **D03:** recomendo a R2. A R1 também passa em todos os testes.
