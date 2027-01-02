# EXP-MAP-01: Ilha das Marés jogável (R5)

Liga o layout R9 aprovado ao motor de campo: ilha, estação de pesquisa e toca. Código, medidas e malha. Desde 2 de janeiro de 2027, com o ok do mantenedor, a arte e a prévia jogável da R5.2 estão em `pacote-r5.2/`; os GIFs e os arquivos de montagem seguem no pacote privado dele. Não toca em `main`, beta, contas, saves, Firebase nem nos 13 habitats do rancho.

Base: `c10b00b994b36fab63f7968f98ffe72582a5dd24`. Layout aprovado: `8970ee4364345b49800a677061b7e39d9d0e94a2`.

## O que mudou da R4 para a R5

O mantenedor andou na R4 e mandou quatro pontos. Os quatro foram refeitos, mais dois vistos na mesma área.

- **Frente da sede, na vila:** a árvore que nascia em cima do barranco saiu, e o barranco ganhou o canto de falésia da própria amostra. O mesmo foi feito no canto do silo, que é o espelho dele.
- **Clareira do leste:** no lugar das árvores emendadas ficaram duas, inteiras, cada uma com a sua moita de pé e chão aberto entre elas.
- **Atrás das copas:** o chão debaixo da copa de árvore solta agora é medido antes de a árvore entrar. Só o tronco e a moita barram. A copa inteira pesa no pé do tronco, e o chão visto por entre as copas nunca cobre ninguém.
- **Praia:** metade da perna coberta e a ondinha do rancho (`img/reserva/fx/agua.png`) na água rasa, que começa onde a areia vira água. Dá para entrar 22 px no mar. Na areia, cada passo deixa uma pegada, que some em 5,4 segundos, pelo `stepEffect` da FIELD-F. A pegada é a única marca feita aqui, e não de amostra: um sombreado de 4 × 4 px.
- **Estação da falésia:** a praça com o anel é um trecho só, da amostra da estação, com a cor levada para a da ilha por um ajuste contínuo. O lado da cerca virou um trecho corrido. Madeira, raízes e sombras de folha ficam com a cor da amostra.
- **Tom do chão:** entre trechos vizinhos sobrava um degrau de cor. `tom.py`, no pacote privado, soma um desvio suave de cor ao chão de grama e terra da ilha toda (no máximo 34 de 255), sem mexer no desenho. Por isso a cor do chão não é mais, pixel a pixel, a da amostra.
- **Celeiro e coluna do centro:** a sombra da direita do celeiro e das casas nasce em ponta e desce sem degrau, e a árvore do meio pisa no mato, e não na pedra. Saíram quadradinhos beges soltos no pé de troncos.

`ground` passa a ser só a areia da praia, porque é o material que marca pegada. A terra batida no meio do capim segue `shortGrass`, e a toca segue `stone`. Nenhuma velocidade mudou com isso.

Conferência: a ilha inteira vista ampliada 3 vezes, em 16 recortes, mais os pontos mexidos ampliados 4 a 6 vezes. O que apareceu foi consertado. Na comparação com a R4 ainda apareceram três: a base de madeira da estação azulada, capim cortando a perna atrás das copas e a chegada caindo na água ao lado do píer. Os três foram consertados e os testes rodaram de novo.

### R5.1: o treinador sumindo atrás das árvores

Depois de aprovar a R5, o mantenedor viu o treinador invisível atrás de uma palmeira. Os recortes de cobertura levavam junto o chão que aparece entre as folhas. Agora, na ilha toda, areia, capim e sombra no chão não cobrem ninguém: só folha, tronco, prédio e objeto. Troncos de palmeira ficaram inteiros. O desenho do mapa e a malha não mudaram. Atrás de uma copa fechada ele continua sumindo.

### R5.2: pé dos barrancos

Depois da aprovação, o autor achou um corte reto na rocha, no pé do barranco da sede e no do silo, e o mantenedor mandou consertar. A rocha agora termina no pé nativo da amostra: planta, pedrinha, capim e sombra. Fora desses dois pontos o mapa é o mesmo (o nivelamento de tom mexe em alguns pixels, no máximo 1 de 255).

## O que mudou da R3 para a R4

**Correção do registro da R3.** O README e o comentário da R3 diziam que a ilha tinha sido conferida ampliada em dez passadas. Não foi: o mapa inteiro foi visto ampliado uma ou duas vezes, e o resto foi busca automática de defeitos, conferindo só os pontos que ela marcava.

**Matas refeitas.** As copas soltas coladas na R3 saíram da ilha toda. As árvores agora são as da amostra, inteiras, com copas, galhos e tronco, sobre chão de mata da mesma origem e ordenadas pelo pé. Mudaram a coluna central, a mata do noroeste do celeiro, o canto do silo e o da sede, a borda do nordeste e a faixa de palmeiras do sul.

**Revisão de verdade.** Dez passadas completas, cada uma com 100% do mapa visto em recortes ampliados 4 vezes (16 a 25 por passada), mais uma na versão montada. Três foram do autor (1, 5 e 10) e sete de revisores separados, também agentes, como a da versão montada. O que apareceu foi consertado entre uma passada e outra. O registro e os recortes ficam no pacote privado. O que as passadas acharam:

- **1 a 4:** palmeiras sem copa ou sem tronco no sul, árvore tapando a porta da sede, retângulos no chão, bico na linha d'água.
- **5 a 7:** tocos, plantas cortadas em linha reta, tronco fatiado, areia reta na frente do celeiro.
- **8 e 9:** plantas em cima de pedra, canto reto do barranco, emendas entre a praia, o píer e o celeiro.
- **10:** quatro pontos pequenos.
- **Conferência final:** dois pontos visíveis, uma copa cortada pelo silo e uma planta cortada. Os dois foram consertados e conferidos um a um.

Ficaram alguns detalhes que só aparecem ampliados: retas curtas na areia perto do anel, degraus leves na areia molhada e um tronco sem raiz dentro da mata. Repetição e espelho entre áreas distantes fazem parte do desenho aprovado e não mudaram.

**Malha, cobertura e troncos** medidos de novo. Os testes acharam, e foram corrigidos, um bloqueio entre o celeiro e o silo e outro na saída norte aberta. Os recortes de cobertura largos e quase vazios, que derrubavam o jogo para 39 quadros por segundo, foram divididos em peças de até 150 px.

**Depois das passadas**, a mata ao lado do celeiro foi refeita mais uma vez, porque as duas árvores ainda estavam com tronco cortado. Esse trecho foi conferido sozinho, ampliado 6 vezes.

Layout, áreas, prédios, interiores, passagens e motor não mudaram.

## O que mudou da R2 para a R3

Emendas do chão, sombra do silo, halo da cerca, borda de capim da falésia, lasca de folha no toco oco e paredes invisíveis no sudeste, atrás da estação e ao lado do toco. As copas coladas nesta entrega foram refeitas na R4.

## O que mudou da R1 para a R2

O mantenedor aprovou a vista geral e recusou o acabamento de perto: recortes sujos, emendas, paredes invisíveis. O layout, as áreas, os prédios, os interiores e o motor são os mesmos.

- **Desenho da ilha refeito** com trechos nativos inteiros, cada pixel apontando para a sua origem. Árvores e plantas coladas por cima saíram; as emendas passam por onde os dois trechos já são iguais. A cor de fundo de cada paleta, que falta na extração, foi estimada de novo para o mapa inteiro. Continua sendo estimativa.
- **Paredes invisíveis:** a praia agora vai até a água, com a perna coberta no raso (`shallowWater`, 169 células); abriu também o trecho atrás da estação. Mar fundo segue fechado, e a cerca da falésia segue sólida.
- **Malha, cobertura e troncos** medidos de novo na imagem nova. Duas passagens ficaram mais largas.
- **Sombra das árvores:** nos mapas de referência ela é pintada no chão, abaixo do ator, e nenhum plano da frente traz sombra. Por isso o treinador não escurece embaixo dela. Conferido nos planos dos mapas, não numa cena do jogo rodando.
- **Teste novo:** andar da areia até a água em 12 pontos da praia.

## Peças fixadas

| Peça | SHA |
|---|---|
| FIELD-A-R1 desenho | `fea51fc9676c3e990edfab9708af413e5ede926a` |
| FIELD-B-R2 movimento | `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` |
| FIELD-D-R1 geometria | `bd495a21366ce64e801298065b560247c5d8a986` |
| FIELD-E-R5 mapa | `ad607617d28fcbaf375a8abf54882307b887e2ab` |
| FIELD-F-R2 grama alta | `4296d1dcf637966bf3efc3a36dda8a00b42d2473` |
| FIELD-G-R2 corpo circular | `a3a4e5d7d350bee50cc7ca9b4577f879e5d6e1cb` |

`ferramentas/modulos.mjs` busca cada uma pelo SHA e aplica, só na cópia temporária, os dois ganchos já propostos pelas próprias frentes (`effects/hook/field-a.patch` e `geometry-bridge/proposta/field-b-collider.patch`). As branches delas não mudam.

## Cenas

| Cena | Medida | Recortes de cobertura | Células abertas | Células com borda recortada |
|---|---|---|---|---|
| ilha | 1792 × 1728 | 2814 | 4610 | 1917 |
| estacao | 544 × 288 | 6 | 195 | 104 |
| toca | 384 × 704 | 3 | 190 | 163 |

Célula de 16 px. Treinador: círculo de raio 7 (`RAIO` em `src/motor.js`, configurável), 96 px/s, 8 direções, com deslizamento. Folhas do Piedro e do companheiro sem alteração, em escala inteira.

**Planos.** O chão é uma imagem só, inteira. Cada objeto que precisa encobrir o treinador é um recorte dos mesmos pixels, com a linha do pé (`pe` em `dados/planos-*.json`) e desenhado por profundidade junto com os atores. Somados sem ninguém em cena, os planos devolvem a imagem do chão pixel por pixel. Nenhum recorte acompanha o personagem.

**Autoria dos recortes dos interiores.** Nos mapas de referência o plano da frente está vazio. Quem decide o que cobre o treinador na estação e na toca (mesa, balcão, paredes, bordas de pedra) são máscaras feitas nesta frente sobre a imagem aprovada, não dados do jogo original.

### Passagens entre andares

| Passagem | Cena | Célula (x, y, largura) | Andares |
|---|---|---|---|
| descida-da-vila | ilha | 42, 59, 9 | 0 ↔ 1 |
| trilha-oeste | ilha | 1, 28, 4 | 1 ↔ 2 |
| descida-da-fazenda | ilha | 59, 66, 6 | 0 ↔ 1 |
| trilha-do-leste | ilha | 93, 36, 8 | 1 ↔ 2 |
| degraus-do-fundo | toca | 9, 25, 5 | 0 ↔ 1 |
| degraus-da-entrada | toca | 9, 10, 5 | 1 ↔ 2 |

Oeste (vila) e leste (fazenda) são as duas subidas. Fora dessas faixas ninguém muda de andar.

### Portas e pontos

| Porta | Gatilho | Retorno |
|---|---|---|
| ilha-estacao | 1326, 165 | 1335, 189 (andar 2) |
| ilha-toca | 1342, 1178 | 1352, 1208 (andar 0) |
| estacao-ilha | 258, 259 | 272, 240 |
| toca-ilha | 177, 99 | 184, 127 (andar 2) |

- Entrada e retorno da expedição: píer, 854, 1626; o embarque (`pier-embarque`) fica em 855, 1702.
- Saída norte: `saida-norte-fechada`, 648, 94. Abre só com a habilidade sintética `passagem-norte` (`campo.setNorte(true)`). Depois dela não há nada: o capítulo não foi inventado.
- Sede (`sede-porta`) responde, sem interior. Casas e celeiro respondem como fechados. O toco oco leva à toca e é opcional.
- Âncoras de NPC, missão, pesquisa, achados e descoberta: `entities` de cada mapa (`ancora-npc-*`, `ancora-missao-*`, `ancora-achado-*`, `mesa-de-pesquisa`, `armario-de-achados`, `beira-do-poco`). Todas vazias, para STORY-B/C e o diário.

## Recibo de testes

- `tests/mundo.test.js` 5/5: validador da FIELD-E com 0 erros nas três cenas e círculo de raio 7; 13 áreas alcançáveis, cada uma com ponto seguro.
- `tests/campo.test.js` 13/13: os dois percursos do píer ao píer; caminhadas sorteadas; bordas do relevo empurradas pelos quatro lados e diagonais; troncos; portas; saída norte; recuperação; alvos; grama alta; praia até a água; caminho aberto atrás das copas soltas e na frente da sede; chegada em cima do píer.
- `tests/planos.test.js` 8/8 com a arte privada (sem ela, fica pulado): soma dos planos, nada acompanha o personagem, oclusão em casas, silo, palmeiras, mesa, balcão e paredes, grama alta, pegada só na areia, água rasa com a ondinha, e o quanto do treinador aparece debaixo das palmeiras.
- Chromium 158, na página montada: os dois percursos completos (1280 × 720 e 390 × 844), recarregar dentro da estação, posição guardada inválida, portas pelo teclado, saída norte pelo menu e encerrar no píer. Nenhum pedido de rede.
- Desempenho no Chromium, 22 s de percurso em cada tela:

| Tela | CPU | Custo do quadro, mediana / p95 | Quadros por segundo |
|---|---|---|---|
| 1280 × 720 | normal | 2,1 / 4,3 ms | 60 |
| 390 × 844 @3x | 4× mais lenta | 8,0 / 18,0 ms | 55 |
| 844 × 390 @3x | 4× mais lenta | 7,5 / 18,5 ms | 54 |

## Limitações

- Não testado em celular de verdade, nem em Safari ou Firefox.
- As 10 moitas de grama alta (64 células; algumas andaram poucas células na R2, na R4 e na R5) são acréscimo ao layout R9, aprovado pelo mantenedor em 2 de janeiro de 2027.
- A pegada na areia é um sombreado feito aqui, porque não foi achada uma pegada pronta nas amostras.
- Samambaias e pedrinhas de até 12 px contam como chão e são atravessadas; as pedras maiores são sólidas.
- Os andares são lógicos. O relevo já está pintado na arte, então o desenho usa altura 0; `rise` 1 e 2 nos mapas existe só porque o formato da FIELD-E exige valores crescentes.
- Duas células diagonais, (17, 48) na ilha e (10, 34) na toca, foram abertas para a rota automática, que anda por células.
- O validador ainda dá avisos, sem erro: degrau sem face e áreas de fundo inalcançáveis, as duas esperadas.
- A `main` andou depois da base pedida; nada foi rebaseado.

## Montar

```sh
cd tests && node --test mundo.test.js campo.test.js
ARTE=<pasta privada> CANVAS=<módulo @napi-rs/canvas> node --test planos.test.js
ESBUILD=<esbuild> node ferramentas/empacota.mjs <pasta privada> <saida.html>
```

O empacotador se recusa a gravar dentro do repositório, para a arte nunca entrar num commit. `tests/planos.test.js` confere o sha256 de cada atlas contra `dados/planos-*.json`.
