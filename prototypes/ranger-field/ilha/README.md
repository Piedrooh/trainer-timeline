# EXP-MAP-01: Ilha das Marés jogável (R3)

Liga o layout R9 aprovado ao motor de campo: ilha, estação de pesquisa e toca. Só código, medidas e malha. **Nenhum pixel está aqui**: a arte, os GIFs e a prévia jogável ficam no pacote privado do mantenedor. Não toca em `main`, beta, contas, saves, Firebase nem nos 13 habitats do rancho.

Base: `c10b00b994b36fab63f7968f98ffe72582a5dd24`. Layout aprovado: `8970ee4364345b49800a677061b7e39d9d0e94a2`.

## O que mudou da R2 para a R3

O mantenedor pediu a revisão do mapa inteiro. A ilha foi conferida ampliada 4 vezes ou mais, em dez passadas, uma por tipo de defeito. O que cada uma achou foi refeito:

1. **Emendas do chão:** degraus retos entre trechos, no campo e ao lado do celeiro.
2. **Recortes:** copas e plantas cortadas em linha reta, trocadas por árvores e plantas inteiras.
3. **Palmeiras:** copas sem tronco e troncos sem copa na faixa do sul, e um trecho espelhado atrás do píer. Agora são palmeiras inteiras, com a copa do plano da frente da amostra.
4. **Sombras:** a do silo acompanha o contorno dele e não escurece a planta ao lado.
5. **Pixels soltos:** halo claro em volta da cerca, nas folhas e em três marcas no chão.
6. **Falésia e barrancos:** borda de capim refeita com a rocha inteira por baixo.
7. **Prédios e objetos:** uma lasca de folha no recorte do toco oco.
8. **Praia e mar:** uma sombra cortada na areia, ao lado do píer.
9. **Paredes invisíveis:** chão aberto que estava bloqueado entre as palmeiras do sudeste, atrás da estação e ao lado do toco oco.
10. **Percurso:** os dois roteiros completos no navegador, depois da última mudança.

Ficou como está: manchas quadradas pequenas, de uma cor só, que já vêm assim nos mapas de referência. Layout, áreas, prédios, interiores, passagens e motor não mudaram.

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
| ilha | 1792 × 1728 | 2222 | 4389 | 1959 |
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

- Entrada e retorno da expedição: píer, 855, 1627; o embarque (`pier-embarque`) fica em 855, 1702.
- Saída norte: `saida-norte-fechada`, 648, 94. Abre só com a habilidade sintética `passagem-norte` (`campo.setNorte(true)`). Depois dela não há nada: o capítulo não foi inventado.
- Sede (`sede-porta`) responde, sem interior. Casas e celeiro respondem como fechados. O toco oco leva à toca e é opcional.
- Âncoras de NPC, missão, pesquisa, achados e descoberta: `entities` de cada mapa (`ancora-npc-*`, `ancora-missao-*`, `ancora-achado-*`, `mesa-de-pesquisa`, `armario-de-achados`, `beira-do-poco`). Todas vazias, para STORY-B/C e o diário.

## Recibo de testes

- `tests/mundo.test.js` 5/5: validador da FIELD-E com 0 erros nas três cenas e círculo de raio 7; 13 áreas alcançáveis, cada uma com ponto seguro.
- `tests/campo.test.js` 11/11: os dois percursos do píer ao píer; caminhadas sorteadas; bordas do relevo empurradas pelos quatro lados e diagonais; troncos; portas; saída norte; recuperação; alvos; grama alta; praia até a água.
- `tests/planos.test.js` 5/5 com a arte privada (sem ela, fica pulado): soma dos planos, nada acompanha o personagem, oclusão em casas, silo, palmeiras, mesa, balcão e paredes, grama alta.
- Chromium 158, na página montada: os dois percursos completos (1280 × 720 e 390 × 844), recarregar dentro da estação, posição guardada inválida, portas pelo teclado, saída norte pelo menu e encerrar no píer. Nenhum pedido de rede.
- Desempenho no Chromium, 22 s de percurso em cada tela:

| Tela | CPU | Custo do quadro, mediana / p95 | Quadros por segundo |
|---|---|---|---|
| 1280 × 720 | normal | 1,2 / 1,8 ms | 59 |
| 390 × 844 @3x | 4× mais lenta | 4,5 / 10,3 ms | 58 |
| 844 × 390 @3x | 4× mais lenta | 5,0 / 10,1 ms | 58 |

## Limitações

- Não testado em celular de verdade, nem em Safari ou Firefox.
- As 10 moitas de grama alta (64 células; algumas andaram poucas células na R2) são acréscimo ao layout R9, aprovado pelo mantenedor em 2 de janeiro de 2027.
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
