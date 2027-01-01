# STORY-D · painel de missões

Protótipo isolado da lista de missões, com Main Story e Side Quests ao mesmo tempo. Branch `duet/story-journal-ui`, a partir da main `bf9b922`. Só `prototypes/story/journal/`. Nada foi juntado, publicado no site ou ligado ao rancho. **O visual desta versão não foi aprovado** e está sendo refeito; a lógica vale para o próximo.

Imagens de celular e computador: [`telas/`](telas/README.md).

## O que ela faz

- Abas História e Side Quests, com Em andamento, Pausadas e Concluídas.
- A missão aberta mostra a cena da região, o objetivo, as etapas e o progresso.
- Acompanhar, Pausar, Retomar e Abandonar. Abandonar pede confirmação, começa em "Ficar" e ignora um toque dobrado por 450 ms.
- No celular é uma folha que sobe. No computador e no celular deitado, a lista fica de um lado e a missão do outro.
- Setas ou WASD andam, esquerda e direita trocam de aba, Esc volta, Tab circula dentro do painel.

## O que ela não faz

Não grava nada, não avança etapa, não entrega recompensa e não mostra um pedido como feito antes de o `journal()` confirmar. Etapa, missão e capítulo trancados nunca aparecem pelo nome.

## Ligar

```js
import {mountJournalUI, placesFromCatalog} from './index.js';
const ui = mountJournalUI(root, {
  journal: () => host.journal(),
  command: (pedido) => host.command(pedido),   // {type, questId, runId, session}
  places: placesFromCatalog(catalog, mapas),   // mapas: {mapId: {name, thumb, scene, at}}
  onOpenChange: ({open, reason}) => {}         // para pausar o jogo atrás
});
ui.open(); ui.close(); ui.toggle(); ui.sync(); ui.isOpen(); ui.destroy();
```

- `root` precisa de `position` e tamanho; a página declara a família de letra `Round`.
- **Troca de conta:** chamar `host.sync()` e `ui.sync()` na mesma hora. O painel limpa a lista e fecha dentro dessa chamada.
- Chamar `ui.sync()` também quando o progresso mudar. Sem mudança, ela não redesenha.
- Linha de outra sessão é descartada. Antes de cada pedido a lista é lida de novo, e pedido velho não sai.

## Rodar

```sh
node prototypes/story/journal/previa/montar.mjs /tmp/previa-missoes
python3 -m http.server -d /tmp/previa-missoes 8123

cd prototypes/story/journal && node --test tests/*.test.js
```

`montar.mjs` lê as peças das outras frentes do git pelo SHA, sem copiar nem mudar nada: STORY-B `4ed9506`, STORY-C-R1 `c4933aa`, D03-R2 `da066c5` e o teclado da FIELD-C `9ad6e07`. Ele precisa do histórico ou de acesso ao GitHub.

As missões em `fixtures/` são exemplo para encher a tela, não proposta de história.

## Testes

- 45 de 45 no Node 22.24 com a árvore mínima da FIELD-C, 45 de 45 com jsdom e 45 de 45 no Node 24.24, com o host real da STORY-C-R1.
- 31 regras quebradas de propósito, uma por vez, na R1: 29 foram pegas. Uma das outras virou teste (nome de capítulo trancado). A outra é uma segunda trava em `destroy()`, sem efeito visível.
- Com 64 missões, `journal()` leva cerca de 0,3 ms e `ui.sync()` cerca de 0,35 ms, medido no Node. Não é número de celular.
- As telas de `telas/` foram vistas em um navegador real, como imagem parada: layout, letras e recortes.

### Achado da revisão (R2)

Com a confirmação de abandonar aberta, outra aba podia terminar as etapas e o "Abandonar" ainda saía, perdendo a recompensa. Agora uma regra só, `pode(q, type)`, vale para mostrar o botão, manter a confirmação e mandar o pedido. Dois testes cobrem o caso.

**Ainda aberto, fora desta pasta:** se a outra aba terminar e o host ainda não tiver relido o save, o painel não tem como saber, e a STORY-C-R1 aceita o abandono. A trava final precisa ficar no host ou no motor.

### Não testado

- A prévia interativa em um navegador real: cliques, rolagem, animação e foco.
- Celular real, toque real e leitor de tela.
- Duas abas de verdade, conta real e save real. Tudo usa memória.

## Decisões para revisar

1. **Região:** o `journal()` da STORY-C-R1 não traz região. Ela vem do catálogo por `places`, só para leitura. O Dot confirmou que fica assim por enquanto.
2. **Nome "Missões":** "Diário" já é o Diário do rancho.
3. **"Abandonar":** vale para a interface nova, por decisão do Dot. A D03 não muda nesta tarefa.
4. Missão disponível e ainda não aceita não entra na lista.
5. Com recompensa esperando, Abandonar não aparece, igual à D03.
6. Não há "parar de acompanhar"; acompanha-se outra no lugar.

## Arte

Só peças que já estão no repositório: miniaturas e cenas do rancho, `at-icones` e M PLUS Rounded 1c. Nada do material privado dos jogos entrou aqui.
