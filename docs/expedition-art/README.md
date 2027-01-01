# EXP-ART-01: conceito visual da Ilha das Marés

Conceito da primeira região de expedição, montado com os tiles reais das amostras privadas. As imagens foram entregues só ao mantenedor. Aqui ficam a descrição, os IDs das amostras e um layout sintético original, sem nenhum pixel do acervo.

- **Estado:** terceira versão (R2), espera a aprovação visual do mantenedor. Não é mapa final nem colisão final.
- **Base:** `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Contrato:** `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`

![Esboço sintético da ilha](esboco.svg)

## A região

Uma baía aberta para o sul, com 2880 × 1952 px em escala nativa (180 × 122 células de 16). O jogador chega de barco no nível do mar, sobe por uma de duas rotas ao planalto e encontra dois pontos altos atrás dele. Num celular de 390 × 844 cabem cerca de 6% do mapa por vez.

| Área | Nível | Para que serve |
|---|---|---|
| Porto e cais | 0 | Chegada e volta. Cargas e uma casa de frente para a água |
| Vila | 0 | Praça com a sede ao fundo e três casas. Ponto de conversa e de aceitar missão |
| Estação da ponta | 0 | Prédio grande na beira da falésia. Candidata a interior de pesquisa |
| Praia grande | 0 | Exploração livre, com duas trilhas vindas da vila |
| Praia leste | 0 | Ponta mais calma, com vista para a ilhota |
| Subida leste | 0 → 1 | Subida curta, do lado do porto: a trilha passa entre duas pontas de rocha |
| Toca | 0 | Toco oco ao pé da rocha, ao lado da subida leste. Candidato a entrada |
| Trilha oeste | 0 → 1 | Subida longa, do lado da vila. Forma um circuito com a subida leste |
| Planalto e celeiro | 1 | Campo aberto, para encontro ou atividade |
| Torre | 2 | Ponto alto do leste, visto de longe |
| Clareira escondida | 2 | Segredo. A trilha passa por baixo das copas e some de vista |
| Ilhota | à parte | Só de barco ou com um Pokémon que nade. Tem ponto de desembarque |

Ligações entre níveis, todas declaradas em `passagens`: subida leste e trilha oeste (0 → 1), trilha das copas até a clareira e trilha da torre (1 → 2). A ida e volta da ilhota está em `travessias`, do píer ao desembarque.

### Regras de altura

- **Parede:** 57 px nas pontas e 87 px no meio. O pé fica sempre no nível de baixo; é o topo que desce até a ponta, onde a trilha sobe.
- **Encosta:** todo degrau termina na mata ou numa subida. Nenhuma rocha fica solta no meio da grama.
- **Objetos:** o pé de cada árvore, moita e casa fica no chão do seu nível, nunca na parede.
- **Mar:** a falésia termina em pedras antes da areia, e o píer sai da praia, rente à água. O muro do cais é mais alto e não liga com ele.

Nenhum item desta tabela escolhe enredo, recompensa ou NPC.

## Camadas e colisão pretendidas

1. **Chão:** grama, terra, areia e água.
2. **Rocha:** degraus de relevo, falésias do mar e muro do cais. Bloqueia.
3. **Objetos com pé:** casas, árvores, palmeiras, pedras e cargas, ordenados pelo Y do pé junto com os atores. Nas casas só a parte de baixo bloqueia; nas palmeiras, só o tronco.
4. **Mata fechada:** bloqueia como área.

`layout.json` traz isso numa malha de 16 px, com três níveis e as trocas entre eles. As passagens de nível são intenção de design; a forma final depende do formato de mapa da FIELD-E.

## De onde vem cada peça

| Peça | Amostra privada |
|---|---|
| Grama, terra, mata, árvores, moitas, rocha clara, toco | Guardian `m002_01` |
| Areia, mar raso, palmeiras, pedras | Guardian `m002_00` |
| Mar fundo, falésia, estação, círculo da clareira | Guardian `m009_00` |
| Muro do cais | Almia `m001_001` |
| Casas, sede, celeiro, torre, feno | Almia `m004_001` |
| Píer, lancha, caixas, barris, Piedro e Greninja | Já aprovados no rancho |

Almia `m003_001` foi estudada e não entrou. O traçado é original: nenhum mapa das amostras aparece inteiro.

## O que o tratamento mudou nos pixels

- As peças não foram redesenhadas nem escaladas. Algumas aparecem espelhadas. Onde o recorte atravessava a folhagem, a borda foi aparada entre as folhas. O chão é uma costura de retalhos das amostras, e a rocha clara são colunas delas deslocadas em pixel inteiro para seguir a curva. Onde a parede é alta, são duas faixas nativas empilhadas.
- Nas três amostras do Guardian, uma cor de cada paleta veio transparente. Essas cores foram estimadas pela vizinhança.
- A passagem do mar raso para o fundo, a espuma ao pé das falésias e as sombras de casas, plantas e toco foram calculadas, com cores que não estão na amostra.
- O topo do telhado da estação vem cortado na amostra. Aparei o resto em linha paralela ao beiral, para a cumeeira fechar.

## Peças que faltam nas amostras

- **Píer e barco de Ranger:** usei os do rancho.
- **Ruínas ou templo:** por isso a área "Ruínas do Guardião" do CON-07 ficou de fora.
- **Farol, feira e placas.**
- **Boca de caverna no estilo Guardian:** por isso a toca é o toco oco. A boca da amostra de Almia tem outro traço e destoava.
- **Escada ou rampa no estilo Guardian:** a trilha sobe pelo vão entre duas pontas de rocha, como nos mapas da amostra.
- **Rio, cachoeira e ponte:** a Mata da Nascente do CON-07 também espera por isso.
- **Grama alta, interiores e animação da água.**

## Testes

`node --test docs/expedition-art/conferir.test.mjs`, com 11 de 11 no Node local. Confere que toda área é alcançável a pé a partir do píer, menos a ilhota; que a ilhota tem desembarque e volta; que fechar uma subida não prende ninguém; que toda troca de nível passa por uma passagem declarada; que a rocha não vaza entre níveis; e que a pasta não leva imagem do acervo.

Na resolução do pixel, o mesmo percurso passou com um corpo circular de raio 7.

**Não testado:** navegador, celular real, desempenho, FIELD-A a FIELD-H e Tiled.

## Para decidir depois da aprovação visual

1. Como dividir por dentro: a região é contínua para quem joga, e setores ou pedaços são só internos.
2. Quais portas abrem de verdade.
3. Se a toca e a estação ganham interior.
4. Se o toco oco fica: ele vem da amostra e tem um estilo de tronco diferente dos dois usados no rancho.
