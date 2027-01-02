# EXP-ART-01: conceito visual da Ilha das Marés

Conceito da primeira região de expedição, montado com os mapas reais das amostras privadas. As imagens foram entregues só ao mantenedor. Aqui ficam a descrição, os IDs das amostras e um layout sintético, sem nenhum pixel do acervo.

- **Estado:** décima versão (R9). O visual da ilha foi aprovado pelo mantenedor em 01/01/2027, na R7. A arte dos dois interiores foi aprovada por ele no mesmo dia, às 23h30. Essa aprovação não cita os ajustes da R8 no exterior (tom do toco, plantas em volta e mata na saída norte), que ele já recebeu. Não é mapa final nem colisão final.
- **Base:** `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`
- **Contrato:** `docs/coordination/SPRINT-PARALELO-06-FRENTES-ADICIONAIS.md`, na branch `coordination/pokeranch`

![Esboço sintético da ilha](esboco.svg)

## O que mudou nesta versão

O mantenedor respondeu às quatro escolhas que estavam em aberto (01/01/2027, 23h02):

1. Abrem as portas das construções que tenham função na ilha, incluindo a estação.
2. A estação ganha um interior de pesquisa, e a toca, um de exploração.
3. O toco oco fica, como esconderijo de uma descoberta opcional, com a arte ajustada ao estilo Ranger.
4. A saída norte leva a uma região futura, desbloqueada por uma missão da história.

O que a R8 faz com isso:

- **Portas (`portas`):** sede, estação e toca abertas. As duas casas e o celeiro ficam fechados até ganharem função; essa divisão é uma proposta. Na arte, os vãos deles ainda parecem abertos.
- **Toco oco:** já era peça nativa de `m002_01`. A madeira amarela passou para os tons dos troncos da mesma mata, e mais plantas o escondem.
- **Saída norte (`saidas`):** começa fechada pela mata. Com a missão feita, volta a trilha original.
- **Interiores (`interiores`):** arte montada na R9, só em particular. As malhas daqui foram medidas nela. Veja abaixo.

O resto da ilha é o da R7.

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

**Fora desde a R3:** a ilhota, a torre e o cais de pedra. A saída do planalto termina na borda do mapa e abre com a missão da história.

## Interiores

![Plantas sintéticas dos interiores](interiores.svg)

- **Estação, pesquisa (34 × 18 células):** uma sala só. Bancada com radar à esquerda, estante e armário de achados no fundo, mesa de mapa no meio, balcão com computador, fogão e caldeira à direita. As paredes e os postes são os mesmos do exterior.
- **Toca, exploração (24 × 44 células):** entra-se pelo fundo do toco, onde cai a luz. Degraus descem ao salão de pedra, e outros degraus levam à sala funda, com o poço, reservado para a descoberta opcional.

Legenda: `.` chão, `m` móvel ou pedra, `=` degraus, `P` porta. Da entrada se chega a todo ponto.

**Mudou em relação às plantas da R8:** a estação deixa de ter três cômodos e a toca perde as galerias, a fenda estreita e o atalho. A planta seguiu o que as peças nativas permitem montar sem emenda.

**De onde vem a arte:** Guardian `m009_03` (estação), `m027_04` (toca) e `m019_09` (bancada, cadeira e painel da mesa). São composições novas, não cópias dos mapas: a sala é 96 px mais larga, sem a escada, a porta lateral e o desenho do tapete; a toca junta duas salas. Onde a peça tapava o fundo, o trecho foi refeito com pixels nativos da mesma superfície. As amostras vieram achatadas, sem plano de cobertura: balcão, mesa e paredes da frente ainda precisam ser separados para o personagem passar por trás.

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
- **Interiores com planos separados:** as três amostras de interior vieram em uma imagem só cada.
- **Grama alta e animação da água.**

## Testes

`node --test docs/expedition-art/conferir.test.mjs`, com 13 de 13 no Node local. Confere que toda área é alcançável a pé, ida e volta; que cada âncora está no centro de uma célula firme; que nenhuma célula fica solta; que fechar uma passagem não prende ninguém; que a rocha não vaza entre níveis; que as portas e a saída norte são alcançáveis; que nos interiores se chega a todo ponto; e que a pasta não leva imagem do acervo.

Na resolução do pixel, o mesmo percurso passou com um corpo circular de raio 7.

**Não testado:** navegador, celular real, desempenho, FIELD-A a FIELD-H e Tiled.

## Em aberto

1. Se as casas e o celeiro ganham função, e se a sede também ganha interior.
2. O que é a descoberta opcional da toca.
3. Qual missão da história abre a saída norte.
