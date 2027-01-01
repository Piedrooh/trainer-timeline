# Mapas novos do PokeRanch (Mystery Dungeon)

Os 13 mapas são recortes de um mapa-múndi único, por isso as trilhas e as bordas combinam entre vizinhos.

## tools/reserva.json
- `cenas[k]`: `w`/`h` (cada mapa tem o seu tamanho; o Lago tem 1536x560), `chao`, `mini`, `fl` (folhas de peças), `sp` (peça -> [folha, x, y]), `objs` ([nome, x, y, z]), `saidas`, `m` (máscaras em células de 4 px: `b` bloqueado, `a` água), `baias` (camas), `lava`, `fios`, `alvos`, `luz`, `rasa` (água que dá para atravessar a pé, Pântano, Usina, Campo, Floresta, Jardim, Montanha e Vale; no Lago a máscara `m.f` marca a água funda, que bloqueia, e o resto é raso; na Neve os lagos gelados continuam fechados; quem entra perde metade da perna e ganha a ondinha do Effects.png do PMD, função `vadeia`).
- `tam[nome]` = [largura, altura, quadros, ms por quadro].
- As imagens têm o hash no nome (`img/reserva/cena/`). Os PNG antigos continuam na pasta só para voltar atrás.
- `reserva_build.py` e `reserva_colisao.py` são do formato antigo e não devem ser rodados neste arquivo.

## Desenho
- Todas as peças do mapa vão para um único canvas (`.cenario`), só na parte visível e só quando um quadro muda.
- Quem anda continua em DOM; `.frente` redesenha por cima dele as peças que estão à frente.
- Leveza automática: abaixo de 26 fps por 4 s, sobe um nível (0 a 2). Forçar com `?leve=0|1|2`. Medir com `?medir`.

## Voltar atrás
O site de antes é o commit `a96f57b`. Fazer `git revert` do commit dos mapas (`1ab8556`) e rodar `redesign.py` e `pwa.py`.

Sombras: a sombra de contato acompanha o contorno da base da peça (tocos, cercas vivas, palmeiras baixas e troncos do Vulcão), para nada parecer flutuar.

## Lancha do Lago (31/12)

- Pedido e conceito aprovados pelo Bruno: lancha azul, sem o efeito de gota.
- Arte: `tools/pixel-boats/motorboat.png` (Pixel Boats, MinZinn, CC BY 4.0, crédito na página) e espuma da folha do Lunick. `python3 tools/barco.py`, na raiz, gera `img/reserva/barco/*.webp`, põe `cenas.lago.barco` (lugar, ângulo e base do casco por quadro) e abre a grama das ilhotas em `m.b` (só pé de árvore e pedra seguram). Rodar por último ao remontar as cenas, depois do `fundo_lago.py`.
- Jogo (`tt.js`, bloco "Lancha do Lago"): `EU.nav=1` enquanto navega, e `pode()` passa a usar `navega()` (água com espaço para o casco). O toque na água navega, o toque na terra encosta e desce; setas, E e a plaquinha Subir/Descer também valem. Quem nada abre caminho. O companheiro sobe junto e senta na proa (`bordo`, funções `sobeBordo`/`sentaBordo`/`desembarca`), sempre olhando para a frente; quem passa de 32 px de largura ou 42 de altura (`cabe`) espera na margem (`ilhado`) e volta a seguir quando dá para chegar no treinador. O treinador é uma camada própria (`sentado-*.webp`). A lancha volta ao deque ao trocar de mapa ou de treinador.

**Som do motor** (Bruno, 31/12): `img/reserva/som/sfx/motor-lancha.mp3`, arquivo pronto do mod Motorboat, de APercy (MIT, licença em `tools/pixel-boats/`), preparado por `tools/reserva_motor.py`. `motorAudio` (tt.js) toca só com alguém a bordo; volume e tom seguem `BARCO.v`. Obedece ao botão de som; mudo no descanso. Teste: `node tools/test-ranch-motor.cjs`.

**Peças em cima de árvores e prédios** (Bruno, 31/12): os alvos que quebram (`alvos` e pedras do cenário acordadas) passam por `frenteAlvo`, então copa e prédio na frente cobrem o alvo. `tools/limpa_predios.py` tirou o verde chapado em volta da Base, da casa vermelha e da casa laranja (já rodado; não repetir). `tools/telhado_base.py` devolveu a mureta creme do telhado da Base, que o recorte tinha apagado junto com o chão (já rodado; rodar depois de refazer a folha do Posto, e em seguida `mapa_mundi.py` e `pwa.py`). No Dojo o caixote fica em 512,298, na grama livre.

**Ninguém some na mata** (Bruno, 31/12): `python3 tools/mata_fechada.py` fecha em `m.b` as células em que árvore, palmeira ou prédio cobriria mais de 60% de um Pokémon médio; saídas e camas ficam livres. Rodar de novo depois de mexer em árvores. Teste: `t25.cjs` (notas da tarefa) conta quanto cada Pokémon fica escondido.

**Caminho dos Pokémon** (revisão pedida pelo Bruno, 31/12): `busca()` chama `caminho()` (a mesma do treinador) com o corpo de cada um; `parados()` põe quem está parado, dormindo ou lutando como obstáculo já no plano; `rota()` serve cama, saída, treino e luta. Dois andando se cruzam: um espera (`W.pausa`) e o outro passa. Cama dentro da copa: some e aparece lá (`apareceEm`), sem atravessar nada. Ao anoitecer, `podePlanejar()` deixa uma busca longa por vez, e `aqueceGrades()` monta as grades aos poucos depois que o mapa abre. Medidas: `t30.cjs` (atravessar, saltar, travar), `t31.cjs` (custo) e `t32.cjs` (chegou aonde queria), nas notas da tarefa. Na boca da trilha (`naBoca`), o treinador parado não bloqueia ninguém: quem chega ou sai passa rente a ele.

**Treino jogável do Dojo** (Fase 5, conceito aprovado pelo Bruno em 31/12): perto do caixote ou da pedra quebrável, a plaquinha oferece Treinar no lugar de Brincar (`alvoPerto`, `treinar`). `JOGO.w==='treino'`; o punho é a linha 4 de `fx/baloes.png` (quadro 4 = brilho) e o toque vai em `bate()` (tela, espaço ou Enter). Na hora = golpe forte (vale 1), fora = fraco (vale meio), sem castigo. `golpesDe`: grande 2, médio 3, pequeno 5; a Nature (`ritmo().a`) e o porte mudam a velocidade. Sobe a amizade (`V3.play`) e vai para o Diário (`train`). Com o treinador perto, os Pokémon do mapa deixam o caixote livre. O canto do mapa foi aberto por `tools/dojo_treino.py` (já rodado). A relva verde-azulada em volta da terra é a Purity Forest que o Bruno escolheu, não é sobra.

**Corrida curta do Campo** (Fase 5, conceito aprovado pelo Bruno em 31/12; bloco "corrida curta" em `tt.js`): `python3 tools/corrida_campo.py` (pode rodar de novo; rodar depois de remontar o Campo) põe as duas bandeiras em `cenas.campo.objs` e a pista em `cenas.campo.corrida` (`l` largada, `c` chegada, `eixo`, `b` barris). Correr aparece na plaquinha em qualquer ponto do Campo: os barris surgem, ele vai na frente e espera, e a corrida começa quando o treinador chega perto da largada (`JOGO.w==='corrida'`, fases largada, linha, corre, fim). Toque, espaço ou seta para cima = `salta()`; de 0,10 a 0,34 s antes do barril é perfeito e dá impulso; bater atrasa 0,6 s. Barris somem e tudo volta ao normal no fim, no Parar, no Esc, ao trocar de mapa ou depois de 75 s de espera.
- Vale para qualquer espécie e Nature (regra do Bruno, 31/12): `velocidade.json` tem Speed base e peso das 1.025 espécies (PokeAPI) e das formas dos moradores; `fichaDe` aplica os 10% da Nature e decide quem é pesado (empurra o barril em vez de pular); `JEITO` tem um jeito de correr próprio para cada uma das 25 Natures (Bruno, 31/12), lido por `correPokemon`: ritmo, salto, paradas e para onde ele olha, sem depender da folha; sem Nature marcada vale o de `JEITO_FAM`. Quem voa ou empurra tem versão própria dos saltos; quem voa e tem folha de voo passa por cima. Folha nova entra sem mudar nada aqui.
- Quem mora no Lago corre quando está em terra com o treinador (Vem comigo).
- Diário: evento `race`, um por Pokémon por dia.

**Encontro de equipes** (Fase 7, conceito aprovado pelo Bruno em 31/12: "faz isso pra todos os trainers cards... e já deixa pronto pra quando outros players tiverem"; bloco "encontro de equipes" em `tt.js`, `JOGO.w==='encontro'`):
- No Posto, a plaquinha de quem está num trainer card com 2 ou mais no rancho ganha Reunir. Time com quem só nada (`m.n`) se encontra no Lago. Quem está em mais de um card (Champions, GO) escolhe o time na própria plaquinha. De noite não reúne.
- Fases: chega (cada um vem pela trilha do habitat dele), goma (tocar em cada um, ou E), festa. No fim ficam soltos e voltam para casa quando o treinador sai do mapa. Parar, Esc e trocar de mapa encerram sem registro.
- Times: `TIMES`, montado em `montaTimes` com `equipes.json` (gerado por `tools/equipes.py` dentro do redesign.py, lendo os próprios cards), as edições do lápis e os Pokémon do [+] pela `regiao`. Nenhum time ou Pokémon é citado no código: card novo, ou conta nova quando houver, entra sozinho. Card que só existe no Firestore usa o slug como nome.
- Máximo de 8 no mapa: quem não é do time sai pela trilha (os que só nadam mergulham). Time com mais de 8: vêm o tocado, o companheiro, quem nada e os primeiros do card; quem ficou de fora vem na próxima (`pokeranch-encontros:<conta>` no aparelho).
- Lugares da roda (`lugares`): os do conceito em `RODA` e, se não couberem, os livres mais perto, pelo tamanho do corpo.
- Jeito de cada uma das 25 Natures: tabela `GOMAJEITO`, uma sequência de passos por Nature (a família continua reconhecível).
- Gomas: `python3 tools/encontro_gomas.py` recorta `fx/gomas.png` da folha de itens do PMD, uma célula por tipo na ordem de `TT_GOMA`. Cores de Explorers of Sky; Fada (não existia) usa a magenta e Gelo a frutinha azul-clara, porque a folha só tem 17 gomas.
- Motor V3: `hold`, `unhold`, `gather` (ninguém de fora entra) e `disperse`. O que é salvo tem sempre todo mundo em casa.
- Sem data nem aniversário: existiu por alguns minutos em 31/12 e o Bruno mandou tirar.

**Regra: toda atividade vale para todos os Pokémon e todas as Natures** (Bruno, 31/12), estejam ou não no rancho dele. Na prática:

- Quem mora no Lago também acompanha o treinador (`segue`, `saiDaAgua`, `voltaAgua` em `tools/tt.js`): pula para a margem, anda e treina em terra, sobe na lancha se couber e volta para a água na despedida. Gyarados, Sharpedo e Wishiwashi usam no Lago a folha submersa e, em terra, `m.seco` (`tools/reserva_terra.py`). Eles não viajam sozinhos entre os mapas (`pilot` continua falso; `joins` diz quem pode acompanhar).
- Pokémon novo sem folha Attack ou Hurt usa o golpe mais parecido que tiver (Strike, Swing, Charge, Shoot, Double) e, em último caso, o passo e a pose parada. Animação que é cópia de outra (`CopyOf`) carrega a imagem da original.
- `ritmo(W)` dá um ritmo próprio a cada uma das 25 Natures: a família é a base e o perfil da Nature (`PERFIS`) ajusta.
- Conferido em 31/12 com as 1.042 folhas disponíveis (985 espécies e as formas) e com as 25 Natures, em terra e na água. As 40 espécies sem folha completa entram sozinhas nas atividades quando a folha chegar.

**Torneio do Dojo** (Fase 7, conceito aprovado pelo Bruno em 31/12; bloco "torneio do Dojo" em `tt.js`): `python3 tools/torneio_dojo.py` (pode rodar de novo; rodar depois de remontar o Dojo) põe o mural e a bandeira do punho em `cenas.dojo.objs`, os lugares em `cenas.dojo.torneio` e escreve `torneio.json` (tipos de cada morador pelo id), `fx/chave.webp` e `fx/torneio.png`. Só começa no toque dele: mural, Começar torneio. Teste no navegador: `rancho.html?rancho-teste#dojo`.
- Entram o companheiro, quem está no Dojo e quem faltar até oito, chegando pela trilha (`trazT`), com uma dupla de rivais na primeira fase quando houver. São visitas só do torneio (`W.visita`): não mudam casa, energia nem viagens, e no fim voltam pela trilha.
- `TOR` é o que está na tela (fases chega, entra, olha, pausa ou punho, golpe, fimluta, festa, fim). O estado (`ids`, `win`, `seu`) fica no aparelho, por conta, em `pokeranch-torneio-v1:`, e é salvo a cada luta: parar, sair do mapa ou fechar a página deixa a bandeira de pé e o mural oferece Continuar.
- Torcida: o toque quando o punho brilha faz o golpe do escolhido valer 1,3. Sem toque o golpe sai normal. As contas de `golpeT` são as mesmas na luta vista e na pulada.
- Vale para qualquer espécie e Nature: tipos do card (`m.tipos`) ou de `torneio.json`, tabela `TIPOT`; todos têm a mesma força. `TNAT` tem uma ficha por Nature; hoje as da mesma família são iguais (`TJEITO`) e a diferença de uma Nature entra em `TNAT_SO`. Cada jeito ganha perto de metade das lutas sem torcida. Entre rivais, tipo e Nature não contam.
- Quem mora no Lago luta com a folha de terra (`m.seco`).
- Diário: evento `tourney` (campeão e vice), um por torneio. Todos os oito ganham a mesma amizade.

**Revisão de tamanhos e comportamentos** (pedida pelo Bruno, 31/12):

- Quem entra ou evolui pelo card usa só a régua (`ttTamK`), sem piso: antes o mínimo de 1.1 deixava uns 230 maiores que os moradores. Exceções de propósito: Raichu e Dragonite.
- Voo: quem tem folha Hover ou FlapAround voa com ela (`tools/reserva_voo.py <pasta do SpriteCollab>` refaz as dos moradores). `NAOVOA` são os Voadores sem pose de voo, que só andam. Quem nasce no chão também decola.
- Sono: com energia sobrando ninguém passa o meio-dia dormindo, nem as Natures calmas; à tarde e à noite a rotina continua igual.
- Boca das trilhas: ninguém para, cochila ou escolhe destino a menos de 58 px de uma saída, mais o próprio corpo (`tapaTrilha`, `saiDaBoca`), porque fechava a passagem do treinador. Quem chega com o mapa fechado já aparece do lado de dentro, e quem levou um cutucão ali também sai andando. Se mesmo assim houver alguém na saída, o treinador passa por ele. Teste: `tests/open-world/boca-browser.cjs`.
- Sharpedo na régua (k 1.53, escolha do Bruno em 31/12: "Aumentar o Sharpedo"). Já não cabe na proa: quem é do Lago e não cabe no casco pula na água e vai nadando do lado da lancha (`passoSegue`).
- Saída do mapa: só conta quando o treinador anda para fora e o destino do toque é a própria saída (`vaiPraLonge`). Antes, tocar na lancha logo depois de chegar no Lago o levava de volta ao Posto.


**Golpes por tipo** (conceito aprovado pelo Bruno em 31/12, com um pedido: "Só ajusta melhor o hitbox"; bloco "Golpes por tipo" em `tt.js`): `python3 tools/golpes.py` (pode rodar de novo) monta uma folha pequena por tipo em `img/reserva/fx/golpe-*.webp` e os quadros em `golpes.json`, só com efeitos prontos (`tools/fx_src/golpes`). A folha de um tipo só baixa quando alguém dele vai lutar (`preparaG`).
- O tipo dá o golpe: Flamethrower, Hydro Pump, Leaf Storm, Thunder, Icicle Crash, Close Combat, Sludge Bomb, Earth Power, Hurricane, Psybeam, X-Scissor, Stone Edge, Shadow Ball, Draco Meteor, Dark Pulse, Flash Cannon, Moonblast e Hyper Beam. Dois tipos, dois golpes: sai mais o que tem vantagem. A coreografia está em `GOLPE_`.
- Hitbox: `lidoG` lê os pixels do quadro que está na tela e guarda corpo, centro, frente e boca; `corpoG` devolve isso em pixels do mapa. O especial sai da boca no quadro mais esticado do ataque (`batidaG`, que ignora quadro com risco de garra desenhado), a pose fica presa enquanto o golpe sai, e dor, recuo e som começam no tique em que ele encosta. O golpe comum corre até encostar (`encostaG`) e solta a faísca do tipo. `W.gdx` é só desenho, nunca muda o lugar no mapa.
- Onde: lutas soltas do Dojo (um especial no meio e o último, que é de quem vence), torneio (torcida na hora certa), o golpe que quebra o caixote ou a pedra, no treino e nos mapas. Encontros pelos mapas: só golpe comum.
- Natures (`GFAM`, `planoG`): perto (Adamant, Brave, Lonely, Naughty), longe (Modest, Quiet, Mild, Rash), rápido (Timid, Hasty, Jolly, Naive), revida (Bold, Relaxed, Impish, Lax), guarda para o fim (Calm, Gentle, Careful, Sassy) e reveza (Hardy, Docile, Serious, Bashful, Quirky).
- Regra do Bruno (31/12): "Faz isso pra todos os pokémon ok? 100% dos que tem sprite". Conferido com as 1.042 folhas (985 espécies e as formas), cada uma com o golpe de cada tipo dela. Nenhum nome de Pokémon no código.
- Quem pede menos movimento no aparelho (`calmo`) fica com o soco simples de antes. Celular que pediu leveza desenha os golpes em metade da resolução.

**Ataques com objetivo e eventos aleatórios** (conjunto aprovado pelo Bruno em 31/12; bloco `ATAQUES_V1` em `tt.js`): `python3 tools/ataques.py CAMINHO/effect.bin` (pode rodar de novo) monta `img/reserva/fx/at-*.webp` e `ataques.json`. Quem usa qual vem de `tools/fx_src/ataques-especies.json`.
- Regras do Bruno: "todos os ataques devem ter uma função, e cada pokémon só pode ter um"; só com quem está seguindo o treinador; a interação entre os Pokémon importa mais que "um show de luzes"; nada maldoso; sem obstáculos; à noite todos dormem.
- 24 ataques (`AT_CENA`): aparecem na plaquinha do companheiro só quando dá para usar (`pode`). Uma cena por vez (`CENA`); cada ator segue um roteiro (`W.rot`) e volta ao normal em `saiCena`. Clima forçado (`clima30`) dura 30 s e volta ao padrão. Quem não aprende nenhum (Ditto, Unown, Smeargle, Wobbuffet, Wynaut) copia o amigo mais perto.
- 10 eventos (`EV_CENA`): sozinhos entre os Pokémon, um por vez, no máximo um a cada 10 minutos, nunca à noite nem no meio de jogo. O horário do último, o doce do dia e a flor plantada ficam no aparelho, por conta, em `pokeranch-eventos-v1:`.
- `limpaCenas` desfaz tudo ao trocar de mapa, começar torneio, corrida ou encontro. O motor V3 não mudou.
- Conferido com as 985 espécies com folha. Página de teste, separada do rancho: `previa/ataques/`.

**Empoleon e Floatzel nadando, Torkoal na lava** (pedido do Bruno, 31/12, com a folha que ele achou: Kellyn, de Pokémon Ranger: Shadows of Almia): `python3 tools/nado.py && python3 tools/pwa.py` recorta os quadros em `img/reserva/nado/*.webp`, grava `tools/nado.json` (vira `D.nado`) e a máscara da lava `cenas.vulcao.m.l`, e troca só os dados dentro de `rancho.html`. Rodar de novo se o Vulcão for remontado.
- Não rodar `redesign.py` para publicar o rancho: `rancho.html` tem partes postas à mão (Expedições e créditos dos ataques) que ele apagaria.
- Empoleon mora em terra: às vezes entra na água funda do Lago, nada de 24 a 50 s e sai pela margem (`comecaBanho`, `passoBanho`). À noite, ou quando o treinador chama, ele sai. Floatzel com o Lago como área nada sempre.
- Torkoal pisa na lava (`W.lv`, `naLava`); os outros continuam contornando. As grades de caminho dele são separadas (`andaG`).
- Vale pela espécie, para qualquer card. Shiny e formas ficam com a folha do PMD, porque a cor não bate.

**Todos os Pokémon de Água nadam no Lago** (pedido do Bruno, 31/12, com o SurfEffect de Ranger 2 que ele mandou): quem não tem folha de nado própria usa a do PMD com a parte de baixo dentro da água e a ondinha de surfe em volta (`surfe`, `linhaDagua` em `tools/tt.js`; `D.nado.surfe` e `D.nado.agua` vêm de `tools/nado.py`).
- Vale pelo tipo Água (primeiro ou segundo), para qualquer espécie, forma e shiny. A largura da onda é a do corpo na linha d'água, lida da própria folha.
- A onda é só a curva da frente da quarta linha do SurfEffect, encostada no corpo de um lado ao outro. O Bruno recusou o anel fechado ("parece que ele tá num portal") e os braços soltos do lado (deixavam uma fresta de água). `surfe-*.webp` tem uma versão por largura (8 a 70 px), no pixel original, para a espuma não engrossar nos grandes; `linhaDagua` mede o corpo em cada quadro. A altura da água também é a de cada quadro: no pulinho, ou quando ele se estica, o corpo afunda junto e os pés não aparecem (conferido nos 152 de água com folha).
- Peso (31/12): a medida de cada folha (`linhaDagua`) é feita uma linha por vez nas folgas do navegador quando ele resolve entrar na água (`aqueceSurfe`), com a imagem aberta fora da linha principal, e fica guardada por espécie. O corte do corpo é calculado uma vez por quadro de folha (`corteSurfe`). O passo da espuma é trocado em `surfe`, sem animação de CSS. Com o processador 6x mais lento, o pior caso de uma entrada na água foi de 50 ms para 4 ms.
- Quem mora em terra entra, nada e sai como o Empoleon. Sharpedo, Wishiwashi e Gyarados continuam com a folha submersa deles.
