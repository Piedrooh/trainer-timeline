# Aba Expedições: concept, protótipo e especificação

**Versão 3.** A versão 2 trocou a ficha por uma cena viva e uma carta que se desenha. O Bruno achou explicativa demais e pediu algo como "explore e descubra", então a versão 3 tira as frases: sobram a cena, o nome do lugar, o selo da habilidade e os retratos.

- **Base:** `main` em `0f64f4fb5fc53016253d0af603a1fdec15d41520`. A `main` atual (`dcadc46`) já tem os ataques e a prévia dos mapas (`previa/expedicoes-mapas`); nenhum arquivo em comum com esta branch.
- **Branch:** `duet/expeditions-concept`. Data: 31/12/2026.
- **Concept:** [concept.png](../../../previa/expedicoes/concept/concept.png) e [expedicoes.gif](../../../previa/expedicoes/concept/expedicoes.gif), tirados da tela do protótipo.
- **Protótipo:** `previa/expedicoes/index.html`. Precisa de um servidor simples na raiz do repositório, por exemplo `http-server -p 8123`, e abre em `/previa/expedicoes/`.

## A aba

- **Onde fica:** um botão ao lado do nome da área, com o mesmo desenho dos outros. O Diário e os demais botões não saem do lugar no computador. No celular ele é só o ícone; em telas de até 389 px o alfinete ao lado do nome some, e até 350 px os botões ficam 6 px mais estreitos, para o nome da área caber. Não entrou na lista de Áreas porque ali cada toque leva direto ao mapa.
- **Painel:** o mesmo molde do Diário, da altura do conteúdo.
- **Card:** uma cena viva. Em cima, o deque do Lago; embaixo, a chegada da Gruta. Se o companheiro aprende Dive, ele pula, mergulha e nada, e a Gruta acende. Se não aprende, ele para no deque com o balão de dúvida e a Gruta fica no escuro. De texto, só o nome, "Embaixo do Lago" e o selo.
- **Qualquer Pokémon:** a cena usa a folha de andar que cada um já tem, com um tom azul embaixo da água. Nenhum desenho próprio por espécie.
- **Carta:** o mapa da expedição coberto de névoa, com "Explore e descubra" até a primeira visita. Cada trecho visitado aparece e fica. Sem porcentagem e sem lista de tarefas.
- **Retratos:** quem no rancho aprende a habilidade, com o nome e a área em que está.
- **Pistas:** ficam no mapa da Gruta, não na aba. O catálogo ainda guarda as anotações por trecho, mas a tela não usa.
- **Movimento reduzido:** com essa opção ligada no aparelho, a cena e a carta mostram um quadro parado.
- **Sem atalho:** nenhum botão ou link leva à expedição. O teste de navegador confere isso.

| Quando | Selo | Cena |
| --- | --- | --- |
| o companheiro aprende | verde, "Dive" | ele mergulha e a Gruta acende |
| não aprende, ou só outra forma aprende | laranja, "Precisa de Dive" | ele para no deque, com dúvida |
| espécie sem lista de golpes | laranja, "Precisa de Dive" | igual |
| ninguém está seguindo | cinza, "Precisa de Dive" | só o treinador no deque |
| todas as descobertas achadas | o mesmo do companheiro | a figura da descoberta no card e a carta completa |

O motivo por extenso ("Fita não aprende Dive") fica na descrição do card para leitor de tela.

Antes de achar, a tela não dá nenhum sinal. O nome e a figura não vão para a página nem escondidos, e a carta com as passagens abertas só é carregada depois da descoberta. O catálogo é um arquivo público, então quem abrir o código encontra.

## Gruta da Nascente

| Campo | Valor |
| --- | --- |
| ID da expedição | `gruta-da-nascente` |
| Habilidade | `dive` (golpe 291) |
| Entrada | Lago, ponta do deque, `x 1176, y 238`, raio 24, ação "Mergulhar" |
| Retorno | Lago, `x 1176, y 200`, a qualquer momento |
| Descoberta | `perola-de-agua-doce` |
| Mapa e chegada | `gruta`, `x 1306, y 223`, da branch `duet/expeditions-maps` |
| Trechos da carta | `chegada`, `bosque`, `campina`, `rio`, `jardim`, `travessia`, `fundo` |

**Por que essa entrada.** É a mesma ponta de deque que o mapa da Gruta já usa, então as duas entregas dão uma resposta só. Substitui a margem de baixo do Lago, proposta na versão 1. O treinador chega a pé desde o Posto e desde a Montanha. A lancha fica no mesmo deque: a plaquinha precisa mostrar as duas opções, "Subir" e "Mergulhar". Companheiro grande não cabe no deque; ele espera no pé dele, e o caminho do treinador (`caminhoAte`) é o que o leva até a água. Isso ainda precisa ser visto no motor.

### Requisito de acesso

Tudo ao mesmo tempo:

1. O treinador está a pé, dentro do raio, fora da lancha, de pulo, de brincadeira, de treino e de torneio.
2. O companheiro está seguindo e ao lado dele (`W.segue`, a mesma regra de proximidade do menu).
3. A forma exata do companheiro aprende Dive.

Com isso aparece "Mergulhar" na mesma plaquinha usada pela lancha. Se o companheiro não puder, um aviso curto diz o motivo.

### Learnset e forma

- **Regra:** vale se a própria forma aprende Dive em algum jogo da série ou no Champions, por nível, máquina, ovo ou tutor. Tipo, habitat, apelido e ID não contam.
- **Chave:** a do jogo (`ttChave`), como `658` ou `503/0001`.
- **Resultado:** 147 das 1.083 espécies e formas de `especies.json`. Vinte não são do tipo Água, como Lugia, Dragonite, Beartic e Dragapult. Vinte e nove entradas do tipo Água não aprendem, como Quaquaval, Magikarp e Toxapex.
- **Formas:** Wooper aprende e o de Paldea não. Qwilfish aprende e o de Hisui não. Por isso Clodsire e Overqwil não herdam.
- **Fontes:** PokeAPI, conferido com os dados do Pokémon Showdown. As duas concordam em 1.082 entradas. A outra é o Samurott de Hisui, que só aprende no Champions; a lista do Champions no Showdown confirma.
- **Separado dos golpes úteis:** saber Dive para uma expedição não ocupa o golpe útil do Pokémon.

### Retorno

- "Voltar à superfície" fica sempre disponível, sem perda e sem cronômetro.
- Treinador e companheiro voltam para o ponto de retorno, ainda juntos. O habitat de origem não muda, e a expedição não conta como visita a habitat.
- Se o jogo for fechado lá dentro, a próxima abertura começa no ponto de retorno.

### Recompensa

- Uma pérola por conta, registrada na primeira vez com quem estava junto e a data. Repetir não muda nada. Não dá XP nem item.
- O registro guarda o ID estável do Pokémon e a espécie daquele dia. Evoluir não apaga.

## Dados separados

| O quê | Onde | Relação com o jogo |
| --- | --- | --- |
| Catálogo | `catalogo.json` | não entra em `cenas`; só cita a área da entrada |
| Quem aprende | `aptidoes.json`, gerado por `gera_aptidoes.py` | por espécie e forma |
| Descobertas | chave própria, proposta `reserva-expedicoes-v1:` + escopo da conta | separada do save V3 e do Diário; sem Firebase |

Formato das descobertas, versão 1:

```json
{"version":1,"expedicoes":{"gruta-da-nascente":{"visitou":0,"trechos":["chegada"],"descobertas":{"perola-de-agua-doce":{"em":0,"com":{"id":"","nome":"","especie":""}}}}}}
```

Registro ilegível ou de versão futura é ignorado na leitura. Na integração, usar a mesma proteção do save V3 antes de gravar por cima.

Uma nova expedição entra com um item no catálogo, a lista da habilidade dela e as imagens da cena e da carta. Nada na tela é próprio da Gruta.

## Para integrar depois

1. Levar `Expedicoes` e `criaExpedicoes` para `tools/tt.js` e o CSS para `rancho-ui.css`, com os bundles refeitos pelo processo do README. O trabalho dos golpes úteis mexe nos mesmos arquivos, então vem depois dele.
2. Dar a chave de espécie aos moradores fixos. Os que vêm dos cards já têm `dex` e `fm`; os fixos de `reserva-dados` não têm. O modelo pronto é a tabela `id` de `velocidade.json`.
3. Marcar a entrada na água com as bolhas (`fx-bolha.png`) e avisar o registro a cada trecho visitado (`viu`).
4. Decidir como o mundo segue enquanto o jogador está na expedição.

## Testes

| Teste | Resultado |
| --- | --- |
| `node previa/expedicoes/teste.cjs` | 13 de 13: catálogo, entrada alcançável, learnset, formas, carta, anotações, segredo, registro repetido, estragado e segunda expedição |
| `teste-navegador.mjs`, Chromium 158 | passou em 1280×860, 1366×768, 1920×1000, 390×780, 360×740, 320×640 e 844×390 |
| Testes que já existiam (6 do rancho, 3 de mundo aberto e o de bundles) | 10 de 10 |

O teste de navegador também confere que nada sai para a internet, nada é gravado no aparelho e nenhum nome de área fica cortado ao lado do botão novo.

**Não testado:** Android físico, PWA instalada, leitor de tela e a aba dentro do rancho de verdade, com o motor rodando. Os testes de navegador do jogo não foram rodados, porque nenhum arquivo dele mudou.

## Peças e créditos

Só peças prontas, nada desenhado por código além de névoa, luz e recorte. A pérola vem da folha de itens de Pokémon Mystery Dungeon: Explorers of Time/Darkness, extraída por Null e redblueyellow (`tools/fx_src/itens.png`). O mergulho, as bolhas e o brilho vêm do PMDCollab/RawAsset (Explorers of Sky). A Gruta da carta e da cena é o mapa em produção em `duet/expeditions-maps`, com tiles de Mystery Dungeon; as imagens devem ser refeitas quando ele fechar. O balão de dúvida e a névoa já estavam no jogo. Os Pokémon do protótipo têm apelidos inventados.

## Arquivos novos

- `docs/coordination/results/EXPEDITIONS-CONCEPT.md`
- `previa/expedicoes/`: `index.html`, `prototipo.js`, `prototipo.css`, `expedicoes.js`, `expedicoes.css`, `catalogo.json`, `aptidoes.json`, `cenas.json`, `gera_aptidoes.py`, `gera_imagens.py`, `teste.cjs`, `teste-navegador.mjs`, `img/` e `concept/`
