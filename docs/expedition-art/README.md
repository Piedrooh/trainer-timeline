# EXP-ART-01: conceito visual da Ilha das Marés

Conceito da primeira região de expedição, montado com os tiles reais das amostras privadas. As imagens foram entregues só ao mantenedor. Aqui ficam a descrição, os IDs das amostras e um layout sintético original, sem nenhum pixel do acervo.

- **Estado:** espera a aprovação visual do mantenedor. Não é mapa final nem colisão final.
- **Base:** `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Contrato:** `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`

![Esboço sintético da ilha](esboco.svg)

## A região

Uma baía aberta para o sul, com 2880 × 1960 px em escala nativa (180 × 122,5 células de 16). O jogador chega de barco no nível do mar, sobe por uma de duas rotas ao planalto e encontra dois pontos altos atrás dele. Num celular de 390 × 844 cabem cerca de 6% do mapa por vez.

| Área | Nível | Para que serve |
|---|---|---|
| Porto e cais | 0 | Chegada e volta. Cargas e uma casa de frente para a água |
| Vila | 0 | Praça com a sede ao fundo e três casas. Ponto de conversa e de aceitar missão |
| Estação da ponta | 0 | Prédio grande na beira da falésia. Candidata a interior de pesquisa |
| Praia grande | 0 | Exploração livre, com duas trilhas vindas da vila |
| Praia leste | 0 | Ponta mais calma, com vista para a ilhota |
| Toco oco | 0 | Marco no meio da trilha do leste. Pode virar entrada pequena |
| Escadaria | 0 → 1 | Subida curta, do lado do porto |
| Toca | 0 | Buraco na parede de pedra, ao lado da escadaria. Entrada de gruta |
| Trilha oeste | 0 → 1 | Subida longa, do lado da vila. Forma um circuito com a escadaria |
| Planalto e celeiro | 1 | Campo aberto, para encontro ou atividade |
| Torre | 2 | Ponto alto do leste, visto de longe |
| Clareira escondida | 2 | Segredo. A trilha passa por baixo das copas e some de vista |
| Ilhota | água | Só de barco ou com um Pokémon que nade |

Nenhum item desta tabela escolhe enredo, recompensa ou NPC.

## Camadas e colisão pretendidas

1. **Chão:** grama, terra, areia e água.
2. **Rocha:** degraus de relevo, paredão, falésias do mar e muro do cais. Bloqueia.
3. **Objetos com pé:** casas, árvores, palmeiras, pedras e cargas, ordenados pelo Y do pé junto com os atores. Nas casas só a parte de baixo bloqueia; nas palmeiras, só o tronco.
4. **Mata fechada:** bloqueia como área.

`layout.json` traz isso numa malha de 16 px, com três níveis e as trocas entre eles. As passagens de nível são intenção de design; a forma final depende do formato de mapa da FIELD-E.

## De onde vem cada peça

| Peça | Amostra privada |
|---|---|
| Grama, terra, mata, árvores, moitas, rocha clara, toco | Guardian `m002_01` |
| Areia, mar raso, palmeiras, pedras | Guardian `m002_00` |
| Mar fundo, falésia, estação, círculo da clareira | Guardian `m009_00` |
| Paredão marrom, escadaria, toca, muro do cais | Almia `m001_001` |
| Casas, sede, celeiro, torre, feno | Almia `m004_001` |
| Píer, lancha, caixas, barris, Piedro e Greninja | Já aprovados no rancho |

Almia `m003_001` foi estudada e não entrou. O traçado é original: nenhum mapa das amostras aparece inteiro.

## O que o tratamento mudou nos pixels

- As peças não foram redesenhadas nem escaladas. Algumas aparecem espelhadas. O chão é uma costura de retalhos das amostras, e a rocha clara são colunas delas deslocadas em pixel inteiro para seguir a curva.
- Nas três amostras do Guardian, uma cor de cada paleta veio transparente. Essas cores foram estimadas pela vizinhança.
- A passagem do mar raso para o fundo e as sombras das casas foram calculadas, com cores que não estão na amostra.
- O topo do telhado da estação vem cortado na amostra, e copas de palmeira cobrem o corte.

## Peças que faltam nas amostras

- **Píer e barco de Ranger:** usei os do rancho.
- **Ruínas ou templo:** por isso a área "Ruínas do Guardião" do CON-07 ficou de fora.
- **Farol, feira e placas.**
- **Rampa de terra entre níveis:** hoje a trilha só passa pela ponta do degrau.
- **Rio, cachoeira e ponte:** a Mata da Nascente do CON-07 também espera por isso.
- **Grama alta, interiores e animação da água.**

## Testes

`node --test docs/expedition-art/conferir.test.mjs`, com 8 de 8 no Node local. Confere que toda área é alcançável a pé a partir do píer, menos a ilhota; que fechar uma subida não prende ninguém; que a rocha não vaza entre níveis; e que a pasta não leva imagem do acervo.

Na resolução do pixel, o mesmo percurso passou com um corpo circular de raio 7.

**Não testado:** navegador, celular real, desempenho, FIELD-A a FIELD-H e Tiled.

## Para decidir depois da aprovação visual

1. Dividir em setores ou carregar a região inteira.
2. Quais portas abrem de verdade.
3. Se a toca, o toco e a estação ganham interior.
4. Se o toco oco fica: ele vem da amostra e tem um estilo de tronco diferente dos dois usados no rancho.
