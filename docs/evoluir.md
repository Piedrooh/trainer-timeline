# Botão Evoluir (31/12)

Pedido do Bruno: "no card do pokémon, adicionar um botão Evoluir, que faz o pokémon evoluir in live no jogo". Conceito aprovado em imagem: "Construir assim".

- **Onde:** na Ficha do morador, dentro do rancho. Só aparece em quem tem para onde evoluir e só para quem pode gravar: cada conta no beta e a dona do rancho de sempre. Visitante não vê.
- **Para onde:** `evolucoes.json`, feito por `python3 -I tools/evolucoes.py pokedex.json` com os dados do Pokémon Showdown. As formas regionais têm a sua própria linha. Evolução sem folha de andar fica de fora; quando uma folha nova entrar em `avulsas.json`, rode de novo. A Floette da Flor Eterna não evolui.
- **O que fica:** id, apelido, Nature, shiny, amizade, relações, Dojo, Diário, cama e habitat. Quem não tem apelido passa a usar o nome da espécie nova.
- **O que grava:** o mesmo registro do lápis do Trainer Card (`ttEvoluiFixo`, `ttEvoluiNovo` e `ttEvoluiBeta` em `tools/tt.js`). Então o card muda junto, e o lápis desfaz. Lê a versão de agora antes de gravar e mantém tudo que já estava no registro. No card do beta, o habitat automático vira o lugar em que ele já mora.
- **Ordem:** baixa a folha, grava e só depois mostra a cena. Se algo falhar, nada muda e a ficha avisa. Trocar de mapa no meio da cena não perde a evolução.
- **Outro aparelho aberto:** ele continua mostrando a espécie antiga até recarregar. Enquanto isso, o Diário dele não inventa outra evolução, e o botão avisa em vez de gravar por cima (`ttEvoluiMudou`). O progresso da conta espera a cena acabar.
- **De noite:** ele evolui dormindo, na cama. Quem voa pousa antes. Lutando ou treinando, fica guardado na hora e a cena vem quando acabar. Na lancha ou no meio de uma brincadeira com o treinador, a ficha diz que ele está ocupado.
- **Efeitos:** folhas prontas dos ataques (`giro`, `anel`, `flor-luz`) e a própria sprite em branco. Som: os gritos das duas espécies.
- **Testes:** `node tools/test-ranch-evoluir.cjs` (dados e registro) e `tests/open-world/evoluir-browser.cjs` (Chromium, contas de mentira).

## Revisão (31/12, "Faz uma Review agora por favor")

- **Apelido perdido:** quem não tinha apelido e ganhou um no lápis (Deino chamado de Rex) voltava a ter o nome da espécie ao evoluir. `ttEvoluiSem` decide pelo nome da espécie, não pelo formato da plaquinha. Apelido igual ao nome da espécie, no [+] e no beta, conta como sem apelido.
- **Desfazer no lápis:** o nome volta junto com a espécie, e o Diário não escreve mais a volta como evolução.
- **Ocupado enquanto salvava:** a cena espera a luta ou o treino acabar. Antes ele era trocado no meio depois de 10 segundos. Enquanto uma evolução está em andamento, o botão some da ficha.
- **Shiny em folha avulsa:** a evolução seguinte continua shiny (`_brilha`).
- **Erros:** a ficha só mostra textos escritos aqui; erro de rede não aparece em inglês.

## Segunda revisão (31/12, "Revisa novamente")

- **Card aberto há tempo:** mudar só o apelido num Trainer Card aberto antes da evolução gravava o registro antigo e desfazia a evolução. O lápis agora confere o registro antes de gravar (`ttMesmo`), e o card se atualiza ao voltar para a página.
- **Noite no Vulcão:** quem dorme perto de uma fogueira sem cama própria (todo Fogo do [+] e do beta) continua na mesma fogueira.
- **Virou de água:** no Lago, evolui onde está e entra na água quando a cena acaba. Visitando um mapa sem água, a cena termina, o aviso diz que ele foi para o Lago, e nenhuma silhueta fica presa. Quem nadava continua na água.
- **Erro:** aparece junto dos botões, também em tela pequena. Se a ficha foi fechada enquanto guardava, o aviso sai no mapa.
- **Teclado:** o foco volta para o botão depois de "Agora não" e de um erro.
- **Conta:** a evolução sobe em segundos, como as brincadeiras.

## Terceira revisão (31/12, "Revisa mais uma vez")

As 495 evoluções foram montadas com as folhas de verdade do PMD, e 84 também em shiny: todas carregam, no tamanho da régua.

- **Retrato errado:** quem evolui para uma espécie de folha avulsa (Tranquill, Carracosta, Mabosstiff, Crustle, Zebstrika, Amoonguss) ficava sem `ret`. O morador fixo mostrava o rosto da espécie antiga, e o do [+] só a sprite. `montaAvulsa` agora guarda o retrato, também em quem entra pelo card.
- **Na água:** a silhueta aparecia inteira em cima da água e o evoluído surgia mais baixo, com o corpo mergulhado. `evoPosto` senta a silhueta onde o corpo senta: folha de nado, linha d'água do Lago ou perna na água rasa.
- **Internet lenta:** depois de 8 segundos a ficha diz "Internet lenta. Ainda tentando…" em vez de parecer travada.

## Revisão em todos os cenários (31/12, "revisa então em todos os cenários")

As 490 evoluções de quem já tem folha para morar no rancho passaram pela cena inteira, com as folhas de verdade e foto de quatro momentos. Depois, seis tipos de Pokémon nos 13 mapas, de dia e de noite, no computador e no celular em pé e deitado, oito climas, os moradores fixos que evoluem e 31 situações no meio da cena (corrida, torneio, reunião, lancha, ataque, troca de mapa, recarregar, girar o celular).

- **Dojo:** quem mora lá passa metade do dia lutando, e a ficha dizia "está ocupado agora". Agora guarda na hora, avisa "vai evoluir quando acabar a luta" e a cena vem quando a luta acaba, com o resultado contado. Só recusa no meio de uma brincadeira com o treinador (`evoBrinca`).
- **Corpo maior:** quando o evoluído não cabe no mesmo ponto, ou quem voava estava em cima da mata, a silhueta vai até o lugar livre (`evoLugar`) em vez de ele pular de lugar na troca.
- **Água rasa:** a perna coberta da silhueta nova é calculada com o corpo novo.
- **Silhueta de antes:** copia o boneco quadro a quadro até cobrir (`evoIgual`).
- **De noite:** quem não tem cama não se deita mais debaixo da silhueta, e a cena acaba sozinha; antes ficava presa até 18 segundos e segurava os ataques e o save.
- **Dormindo na toca:** quem não tem apelido aparecia no aviso já com o nome novo ("Zweilous evoluiu para Zweilous!"). Agora o aviso diz quem ele era.
