# EXP-ART-01: conceito visual da Ilha das Marés

Conceito da primeira região de expedição, montado com os mapas reais das amostras privadas. As imagens foram entregues só ao mantenedor. Aqui ficam a descrição, os IDs das amostras e um layout sintético, sem nenhum pixel do acervo.

- **Estado:** oitava versão (R7), com o visual aprovado pelo mantenedor em 01/01/2027. Não é mapa final nem colisão final.
- **Base:** `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Contrato:** `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`

![Esboço sintético da ilha](esboco.svg)

## O que mudou nesta versão

O mantenedor marcou três junções quebradas no norte e pediu a revisão do mapa inteiro (R7).

- **Causa:** o chão da estação vem de `m009_00`, que tem outro verde e outra areia. As emendas com `m002_01` ficavam à mostra.
- **Chão do norte:** a grama e a areia da estação passaram para os tons de `m002_01`. As duas descidas para a clareira agora são trilhas nativas contínuas.
- **Pátio à direita da estação:** ganhou um trecho de trilha vertical de `m002_01`, com começo e fim naturais.
- **Resto da ilha:** palmeiras partidas, copas cortadas, troncos soltos e terra em corte reto foram cobertos ou trocados por plantas e chão inteiros das amostras.
- **Revisão:** quatro passadas pelo mapa inteiro ampliado, com correção entre elas. A última não mostrou junção partida.

O desenho da ilha e as 13 áreas são os mesmos da R6. O método também: trechos grandes e inteiros dos mapas de Guardian Signs, com emendas na grama e na mata.

## A região

São 1792 × 1728 px em escala nativa (112 × 108 células de 16). O jogador chega de barco ao sul, entra por uma das duas praias e sobe por dois lados até o norte. Os dois lados se encontram lá em cima e formam um circuito.

| Área | Nível | Para que serve |
|---|---|---|
| Píer | 0 | Chegada e volta de barco, entre as pedras da praia |
| Praia oeste e praia leste | 0 | Exploração livre. Cada uma leva a um lado da ilha |
| Campo do oeste | 0 | Campo aberto ao pé da encosta da vila |
| Toca no toco oco | 0 | Candidato a entrada |
| Recanto da rocha | 0 | Canto escondido ao pé da rocha, no lado leste |
| Vila | 1 | Sede e duas casas. Ponto de conversa e de aceitar missão |
| Recanto da vila | 1 | Canto escondido, atrás da casa da direita |
| Fazenda | 1 | Celeiro e silo em terraço aberto |
| Planalto oeste | 2 | Campo aberto, com uma trilha que segue para o norte |
| Trilha do norte | 2 | Liga o planalto à estação, por dentro da mata |
| Estação da falésia | 2 | Prédio com o pátio do círculo e um campo cercado até a falésia |
| Clareira do leste | 2 | Cruzamento entre a trilha, a estação e a fazenda |

Trocas de nível, todas em `passagens`: `descida-da-vila` e `descida-da-fazenda` (1 → 0), `trilha-oeste` e `trilha-do-leste` (2 → 1). Fechar uma delas não prende ninguém.

Nenhum item desta tabela escolhe enredo, recompensa ou NPC. A região é contínua para quem joga; setores ou pedaços são só internos.

**Fora desde a R3:** a ilhota, a torre e o cais de pedra. A saída do planalto termina na borda do mapa e fica fechada por enquanto.

## Camadas e colisão pretendidas

1. **Chão:** grama, terra, areia e água.
2. **Rocha:** degraus de relevo e falésia do mar. Bloqueia.
3. **Mata:** bloqueia como área.
4. **Objetos com pé:** casas, árvores soltas e cargas, ordenados pelo Y do pé junto com os atores.

Hoje as árvores dos trechos nativos fazem parte do fundo. Para o personagem passar atrás de uma copa, elas precisam ser separadas em camada na autoria do mapa.

## De onde vem cada peça

| Peça | Amostra privada |
|---|---|
| Encostas, trilhas, mata, toco oco | Guardian `m002_01` |
| Praias, mar raso, palmeiras, pedras | Guardian `m002_00` |
| Estação, pátio do círculo, falésia, mar fundo | Guardian `m009_00` |
| Casas, sede, celeiro, silo, feno | Almia `m004_001` |
| Píer, lancha, caixas, barris, Piedro e Greninja | Já aprovados no rancho |

Almia `m001_001` e `m003_001` foram estudadas e não entraram.

**Atenção:** os trechos são grandes e continuam reconhecíveis. O traçado geral é original, mas a mesma encosta aparece mais de uma vez, às vezes espelhada, porque só há uma nas amostras. O mesmo vale para a trilha do norte e para as praias.

## O que o tratamento mudou nos pixels

- Nada foi redesenhado nem escalado. Alguns trechos aparecem espelhados.
- Bloquinhos lisos de 8 × 8, que apareciam como manchas, receberam um pedaço vizinho da mesma amostra.
- Os tons da grama e da areia de `m009_00` foram trocados pelos de `m002_01`, pela ordem de luminosidade. O desenho dos pixels é o original.
- O gramado entre o círculo e a cerca é o do próprio pátio, espelhado, e de perto ainda dá para notar a repetição.
- As palmeiras acrescentadas juntam a copa e o tronco da mesma palmeira de `m002_00`, sem o contorno rosado.
- Nas três amostras do Guardian, uma cor de cada paleta veio transparente e foi estimada pela vizinhança.
- As sombras das casas, das plantas acrescentadas e do píer foram calculadas.
- O telhado da estação vem cortado na amostra, porque ela encosta na borda de cima do mapa. Aqui ela também fica na borda norte.

## Peças que faltam nas amostras

- **Mais encostas, falésias e praias de Guardian:** é o que mais reduziria a repetição.
- **Casas, píer e barco no traço de Guardian:** as casas são de Almia e têm um traço mais simples.
- **Boca de caverna no mesmo estilo:** por isso a toca é o toco oco.
- **Ruínas, farol, feira, placas, rio, cachoeira e ponte.**
- **Grama alta, interiores e animação da água.**

## Testes

`node --test docs/expedition-art/conferir.test.mjs`, com 10 de 10 no Node local. Confere que toda área é alcançável a pé, ida e volta; que cada âncora está no centro de uma célula firme; que nenhuma célula fica solta; que fechar uma passagem não prende ninguém; que a rocha não vaza entre níveis; e que a pasta não leva imagem do acervo.

Na resolução do pixel, o mesmo percurso passou com um corpo circular de raio 7.

**Não testado:** navegador, celular real, desempenho, FIELD-A a FIELD-H e Tiled.

## Em aberto depois da aprovação visual

1. Quais portas abrem de verdade.
2. Se a toca e a estação ganham interior.
3. Se o toco oco fica: ele tem um estilo de tronco diferente dos dois usados no rancho.
4. Para onde leva a saída norte do planalto.
