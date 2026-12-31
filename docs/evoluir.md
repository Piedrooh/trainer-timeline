# Botão Evoluir (31/12)

Pedido do Bruno: "no card do pokémon, adicionar um botão Evoluir, que faz o pokémon evoluir in live no jogo". Conceito aprovado em imagem: "Construir assim".

- **Onde:** na Ficha do morador, dentro do rancho. Só aparece em quem tem para onde evoluir e só para quem pode gravar: cada conta no beta e a dona do rancho de sempre. Visitante não vê.
- **Para onde:** `evolucoes.json`, feito por `python3 -I tools/evolucoes.py pokedex.json` com os dados do Pokémon Showdown. As formas regionais têm a sua própria linha. Evolução sem folha de andar fica de fora; quando uma folha nova entrar em `avulsas.json`, rode de novo. A Floette da Flor Eterna não evolui.
- **O que fica:** id, apelido, Nature, shiny, amizade, relações, Dojo, Diário, cama e habitat. Quem não tem apelido passa a usar o nome da espécie nova.
- **O que grava:** o mesmo registro do lápis do Trainer Card (`ttEvoluiFixo`, `ttEvoluiNovo` e `ttEvoluiBeta` em `tools/tt.js`). Então o card muda junto, e o lápis desfaz. Lê a versão de agora antes de gravar e mantém tudo que já estava no registro. No card do beta, o habitat automático vira o lugar em que ele já mora.
- **Ordem:** baixa a folha, grava e só depois mostra a cena. Se algo falhar, nada muda e a ficha avisa. Trocar de mapa no meio da cena não perde a evolução.
- **Outro aparelho aberto:** ele continua mostrando a espécie antiga até recarregar. Enquanto isso, o Diário dele não inventa outra evolução, e o botão avisa em vez de gravar por cima (`ttEvoluiMudou`). O progresso da conta espera a cena acabar.
- **De noite:** ele evolui dormindo, na cama. Quem voa pousa antes. Lutando, treinando ou na lancha, a ficha diz que ele está ocupado.
- **Efeitos:** folhas prontas dos ataques (`giro`, `anel`, `flor-luz`) e a própria sprite em branco. Som: os gritos das duas espécies.
- **Testes:** `node tools/test-ranch-evoluir.cjs` (dados e registro) e `tests/open-world/evoluir-browser.cjs` (Chromium, contas de mentira).
