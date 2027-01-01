# Treino de ação do Dojo

Pedido do Bruno em 31/12 ("Treino de ação manual, que está BEM, mas BEM cru mesmo"), conceito aprovado em imagem ("Montar o treino") e publicação liberada ("Pode subir já, não precisa da página de teste"). Abre pelo mural do Dojo, em **Treino de ação (manual)**, e ocupa a tela inteira.

## Como se joga
- **Contra quem?** Um rival, um amigo e mais um, com o retrato de cada um, e "Outro" com todos os moradores. Quem luta é o companheiro que está seguindo; sem companheiro, o morador com mais amizade. Tocar nele troca o Pokémon, e tocar num golpe troca o golpe (só nesta visita).
- **Punho:** golpe rápido, em sequência de três; o terceiro empurra. Segurar continua batendo.
- **Asa:** esquiva. Em cima da hora de um golpe avisado, o rival fica zonzo: é a brecha, e tudo dói quase o dobro.
- **Quatro golpes do Pokémon**, com recarga e sem PP. A setinha mostra vantagem ou desvantagem de tipo.
- **Aviso do rival:** o punho acende em cima dele e o chão mostra onde vai pegar, com a mesma conta que decide o acerto (`contains`).
- No computador: WASD ou setas, J, Espaço e 1 a 4. Esc volta.

## O que fica no rancho
Tudo passa por `V3.training` (em `tools/ranch-v3-engine.js`, com a mesma cópia em `tools/tt.js`), pelo Diário (`dojo`) e por `salvaV3()`. Não existe save novo, então vai junto com o progresso da conta.
- Amizade com o treinador: sobe igual para os dois, ganhando ou perdendo, na escada de brincar (4, 3, 2, 1 por treino seguido).
- Entre eles: amigos se aproximam (+4); os outros viram rivais em oito treinos (−4 cada, limite −30). Dragões continuam rivais entre si.
- Cada um gasta 8 de energia. Sair no meio não grava nada. Contra o próprio espelho (rancho com um morador só) também não.

## Arquivos
- `dojo/treino-regras.js`: a luta, sem tela, em passo fixo de 1/60 s. Funciona em Node.
- `dojo/entrada.js`: confere o que veio do rancho. `dojo/tela.js`: câmera, desenho, botões e painéis. `dojo/arena.html`: a página e o estilo.
- `tools/tt.js`, bloco `DOJO_MANUAL`: manda moradores, cenário, plateia, luz da noite e laços; toca os sons (só os arquivos que o rancho já tem) e grava o resultado uma vez por luta.
- `dojo/data.json` e `dojo/fx.json`: os mesmos de antes (PokeAPI, revisão `acf7a9d3a061c6865648e8dc6ce970ae664962fc`; efeitos do catálogo do rancho). Nenhuma imagem nova.
- Se um destes `.js` mudar de um jeito que não combina com a versão anterior, troque também o nome do arquivo: o service worker antigo serve a cópia guardada até ele próprio atualizar.

## Regras que valem para todos
- **Espécies:** as 1090 fichas usam a mesma conta, a dos jogos: nível 50, atributos oficiais, IV 31 e a Nature valendo 10% (ver Equilíbrio dos jogos).
- **Natures:** o atributo que sobe dá o estilo do rival (ataque de perto, defesa que revida, velocidade que bate e sai, ataque especial que usa mais golpes, defesa especial que aperta no fim) e o que desce dá o ponto fraco. As cinco neutras têm jeito próprio. São 25 conjuntos diferentes, conferidos no teste.
- **Plateia:** só quem está mesmo no Dojo e acordado. De noite não há plateia, e a roda fica iluminada.
- **Movimento reduzido:** sem tremor, zoom, clarão nem rastro. Aparelho lento: a tela passa a desenhar com menos pontos, a luta não muda.

## Equilíbrio medido
Jogadores simulados, 400 lutas cada: quem só ataca vence perto de 4 em 10, quem esquiva metade dos avisos 7 em 10, quem esquiva quase todos 9 em 10. A luta fica entre 17 e 31 s nas simulações, um pouco mais com gente jogando. Para mexer: `PESO` (um número, só para o rival), `VIDA`, `UP`, `DOWN` e `NEUTRAL`.

## Testes
- `node tools/test-dojo-manual.cjs`: dados, 1090 lutas até o fim, 47 golpes, Natures, equilíbrio e regras.
- `node tools/test-dojo-browser.cjs [pc|celular|deitado|pequeno]`: no rancho, pelo mural, com teclado ou dois dedos; confere tela cheia, gravação única, saída e troca de conta. Precisa do Playwright; `CHROMIUM=` e `PLAYWRIGHT=` apontam para outra instalação.
- Falta: Android e iPhone de verdade, e ouvir os sons.

## Revisão de 31/12 (pedido do Bruno: "dá uma revisada agora")
- O joystick travava quando os botões eram refeitos no meio da luta (aparelho lento, Transform, celular virado). Agora ele nunca é refeito com a luta em andamento.
- Ao trocar o Pokémon pelo quadro, os rivais e amigos dele não apareciam. O voltar do aparelho no meio da luta volta para a escolha, e o rancho sempre retoma.
- Efeitos seguem a mira: raios em leque, bolas e vento viajam pela linha. O Earthquake levantava fogo e agora levanta terra. A bolha do Protect ficou transparente.
- Na beira da roda o empurrão volta para dentro. Os golpes de perto correm até o alvo e não erram mais por sorteio, só com a mira baixada.

## Segunda revisão de 31/12
- Quem ainda batia no Golpe quando a luta acabava apertava sem querer o "Sair" que surgia no mesmo lugar, e o toque dobrado no × fechava o treino. Agora o painel do fim e a escolha ignoram o toque por um instante (`segurar`).
- A lista de acontecimentos da luta não é mais cortada no meio: numa luta muito longa a tela perdia os golpes e o fim.

## Terceira revisão e tela nova (31/12)
- O resultado vai para o rancho na hora em que a luta acaba (`registra`), não mais quando o painel do fim aparece: sair logo depois de vencer perdia a vitória. O × nesse instante mostra o painel do fim.
- A tela usa as cores da Ficha e do Diário (`--papel`, `--tinta`, `--verde`) e o laranja da bandeira do Dojo para o Golpe e para o rival. Golpe com nome é uma ficha na cor do tipo (`ficha`), com o símbolo do tipo dos jogos (Bruno, 31/12: "pega uma sprite do tipo, dos jogos mesmo"): `img/reserva/fx/tipos-*.webp`, os 18 de Sword e Shield, do acervo PokeAPI/sprites. Na luta o nome aparece embaixo do botão, porque dois golpes do mesmo tipo têm o mesmo símbolo. O nome diminui até caber (`encaixa`).
- Vida em verde, amarelo e vermelho; três bolinhas sobre o Golpe mostram a sequência; a amizade com você aparece em cinco corações, como na Ficha.
- `treino.js` virou `entrada.js` e `treino-tela.js` virou `tela.js`: o app instalado guarda os .js pelo nome, e a página nova não funciona com os antigos.

## Revisão da tela nova (31/12, à noite)
- Apelido comprido não quebra mais no meio da palavra (Hydrargyros) nem passa por baixo do ×: ele diminui até caber, e só quebra quando não há outro jeito.
- Os nomes dos golpes ficam em uma linha e não encostam um no outro, mesmo os mais longos.
- No tablet em pé o painel fica do tamanho de um painel, no meio, em vez de esticar de ponta a ponta.
- App instalado: conferido que quem está com a versão anterior guardada abre a nova sem erro, antes e depois de recarregar, e também sem internet.

## Quinta revisão (31/12, à noite)
- Navegador que não conhece `dvh` (Chrome de antes do fim de 2022): o treino abria numa faixa de 150 px. Agora a tela tem 100% de altura e só depois pede 100dvh.
- No teclado, o foco entra na grade e na troca de golpe, em vez de se perder.
- Conferidos sem mudança: noite, Reduzir movimento, girar o aparelho com cada painel aberto, tela dividida, Transform (os botões viram os golpes copiados), o beta (conta com cards, conta vinculada e rancho vazio) e o joystick, 577 toques com o aparelho até seis vezes mais lento, sem falha.

## Sexta e sétima revisões (31/12, à noite)
- Golpe em si mesmo (Protect, Swords Dance, Dragon Dance...) não toca mais a pose de ataque: o Pokémon avançava e a bolha ou a espada ficavam vazias atrás dele.
- O raio deitado da folha de efeitos só aparece em golpe de linha ou cone. Em Bite, Nasty Plot e Hidden Power ele saía para a direita, longe do alvo.
- O relógio da luta para no fim: quem vencia logo depois de apanhar ficava piscando no painel. Nada que dependa dele continua na tela.
- Conferidos sem mudança: os 47 golpes quadro a quadro, Wailord, Eternatus, Steelix, Joltik e Comfey no [+], 18 lutas seguidas e 26 aberturas sem acumular memória, aparelho sem espaço para gravar e 51 mil lutas aleatórias sem estado impossível.

## Equilíbrio dos jogos (01/01/2027)
Pedido do Bruno: "achei meio desbalanceado" e "Tem que ser balanceado com os jogos". Antes a força entre as espécies era aproximada, a vantagem de tipo era amansada e um golpe com nome tirava metade do que tira a sequência de três socos.
- **Dano:** a fórmula da nona geração, com mesmo tipo x1,5, tabela de tipos inteira (x4, x2, x0,5, x0,25 e imune), crítico x1,5 e aumentos de atributo como na série. Conferido com a calculadora do Showdown em 40 mil combinações de espécie, Nature e golpe: mínimo e máximo iguais em todas.
- **Golpe rápido:** a sequência de três socos vale um Tackle (poder 40).
- **Brecha:** a esquiva perfeita garante um crítico (x1,5).
- **Queimadura** corta metade do dano físico, **paralisia** corta metade da velocidade e o veneno dói o dobro da queimadura.
- **O que é deste jogo:** a vida de todos é esticada quatro vezes (`VIDA`), para a luta não acabar em dois golpes, e o rival bate 1,8 vez mais forte (`PESO`), porque avisa cada golpe e bate menos vezes. São dois números iguais para todos, então a proporção entre espécies, tipos e golpes não muda. Habilidades e itens não existem aqui. Shedinja usa 45 de vida base, porque sem o Wonder Guard não lutaria.
- **Resultado medido** (84 moradores, lutas simuladas de quem esquiva metade dos avisos): contra alguém do mesmo tamanho, uns 9 em 10; um Pokémon pequeno contra um bem mais forte, uns 2 em 10. É o que se espera dos jogos.
