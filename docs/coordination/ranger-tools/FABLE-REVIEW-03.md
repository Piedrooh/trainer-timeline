# FABLE-REVIEW-03 — Motor de campo (Almia primeiro, depois Guardian)

Revisão F03 do Fable. Estudo e documentação apenas: nenhum arquivo do jogo, da engine, da `main`, da `beta` ou do Firebase foi alterado.

- **Base:** `660fad4` na branch `review/fable-ranger-systems` (que parte de `coordination/pokeranch` @ `48e2385`).
- **Lidos antes:** `CON-18-MOTOR-CAMPO-RANGER.md` e o estudo FIELD-01 (`codex/ranger-field-layer-study`).
- **Cópias usadas (SHA-1):** Almia `ca9c27752547e4d31fe5560265d9b7e09f9f83eb`, Guardian `4a59c624ec69c5fc4eb76b7653af47047e106567`.
- **Emulador:** só Almia rodou (py-desmume, sem janela), com a autorização específica do mantenedor para a F03. Guardian ficou na análise estática.
- **Fica privado e não está neste repositório:** ROMs, código descompactado, listagens, grades de mapa, telas, savestates e logs das medições. Aqui há apenas ferramentas próprias, endereços, contagens e descrições de formato.

Convenção de endereço: `A:ov00+0x…` = deslocamento no overlay 0 de Almia descompactado (RAM = `0x0211C9E0` + deslocamento); `A:arm9+0x…` e `G:arm9+0x…` = RAM `0x02000000` + deslocamento. Posições em pixels do mapa, x para a direita e y para baixo; o jogo guarda em ponto fixo 20.12.

## Conclusão

1. **Almia não ordena o cenário por Y. Quem decide "na frente ou atrás do personagem" é a ordem das camadas do mapa.** Uma camada marcadora (`CharacterPriority`) divide a lista: o que vem antes fica atrás de todos os personagens, o que vem depois fica na frente de todos, em qualquer Y. Confirmado na tela: o personagem colocado sob um objeto de camada posterior aparece coberto mesmo com o pé abaixo da base do objeto.
2. **Os personagens são ordenados entre si pelo Y do pé** (Y maior = mais perto), em listas por grupo do mapa.
3. **A colisão é geométrica, não "tile cheio ou vazio".** Cada célula de 16 px tem um código que vira um polígono (26 formas distintas). O jogador é um **círculo de raio 7 px no ponto do pé**; ele desliza em paredes e diagonais. Medido: em todas as amostras bloqueadas a distância até a parede ficou em 7,000 px (6,93 a 7,07 deslizando em diagonal).
4. **Há três famílias de código de colisão:** 1–25, 26–50 (as mesmas 25 formas) e 63. O jogador a pé é barrado pelas duas primeiras; o código 63 só barra atores que carregam uma flag própria.
5. **O campo livre de Almia atualiza a 30 Hz, não a 60.** Com o jogador no controle, lógica e desenho rodam em quadros alternados; em cena roteirizada rodam em todos os quadros. O jogo guarda essa taxa numa variável e divide as velocidades (em px/s) por ela.
6. **Andar:** 3,6 px por atualização = 108 px/s, sem aceleração nem inércia, igual no direcional e na caneta. Diagonal normalizada (2,545 px por eixo). Encostado numa parede reta, sobra só a componente paralela.
7. **Atributos de piso são comportamento, não só material.** Pelos códigos reais: 15–18 empurram o jogador em quatro direções, 12 liga movimento com inércia, 6 e 8 trocam a velocidade, 14 e 23 deixam lento ou viram parede conforme o estado do jogador, e quatro grupos de código disparam efeitos de passo.
8. **Porta:** retângulo de evento no mapa. Atravessar o retângulo andando de lado não disparou; disparou ao pressionar na direção da saída. A transição medida levou 110 quadros até o jogador reaparecer e mais 32 de entrada roteirizada.
9. **Guardian:** o mapa é 1 plano base + 4 camadas de objetos com profundidades relativas fixas, desenhadas como quadros de 32×32 px pelo motor 3D. Isso casa com as 4 flags de sobreposição do FIELD-01. **Não determinei onde os atores entram nessa ordem**; é a principal pendência.
10. **O que não foi medido:** a rota grama alta → árvore → escada/ponte. As áreas externas exigem avançar a história; sem save, a medição ficou na sala de aula, na porta e no saguão. Grama alta e copa ficam como hipótese sustentada pela regra das camadas, não como medição.

## Como reproduzir

Todos os comandos usam cópias locais e uma pasta privada (`/private`). Ferramentas novas em `fable-review/`:

```
# camadas do mapa: tipos, ordem em relação ao marcador, códigos das grades
python fable-review/factory_map.py /private/code/almia 0 2125904
python fable-review/almia_field_layers.py /private/almia.nds census
python fable-review/almia_field_layers.py /private/almia.nds layers m001_007

# formas de colisão: executa só as 4 rotinas de forma do jogo, com uma célula sintética
python fable-review/almia_collision_shapes.py /private/code/almia --json /private/shapes.json

# emulador privado (SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy)
python fable-review/emu_almia_capture.py /private/almia.nds batalha.dst campo.dst /private/tela      # passa a captura de abertura
python fable-review/emu_field_probe.py /private/almia.nds /private/code/almia log.tsv load:controle.dst \
       run:20 grids:/private/grades.json log:on mark:direita right:34 mark:diag down+right:60 log:off
python fable-review/probe_summary.py log.tsv
python fable-review/almia_collision_check.py /private/almia.nds m001_007 /private/shapes.json log.tsv
python fable-review/emu_collision_probe.py /private/almia.nds consultas.tsv load:controle.dst log:on right:34 log:off

# Guardian: censo das grades de atributo (a partir da saída privada de guardian_gameplay.py)
python fable-review/gs_grid_census.py /private/Guardian-Gameplay
```

Caminho até o controle do jogador: novo jogo → captura de abertura (`emu_almia_capture.py` segue a posição do Pokémon na memória e desenha laços) → diálogos com A → tela de nome → mais diálogos. O passo `place:x,y` do `emu_field_probe.py` escreve a posição do jogador na sessão privada; foi usado só no teste de prioridade.

## 1. Almia — renderização

### Fatos

**Formato.** `data/field/map/<id>.map.dat.lz` (LZ10) é um NARC com `MPIF` (largura, altura, célula 16), `TXIF`, `LYR` e `CTA`. `LYR` é um NARC de grupos; cada grupo é um NARC de registros de camada, cada um começando pelo tipo.

**Tipos de camada** (fábrica `A:ov00+0x8F24`, tabela em `A:ov00+0x8F68`, classes por RTTI):

| Tipo | Classe | Camadas nos 441 mapas |
|---:|---|---:|
| 1 | CharacterPriority (marcador, registro de 4 bytes) | 420 |
| 2 | NormalView | 2.045 |
| 3 | Collision | 447 |
| 4 | Object | 336 |
| 6 | Attribute | 443 |
| 7 | EventRect | 436 |
| 8 | Npc | 297 |
| 9 | Enemy | 296 |
| 10 | MultiScroll | 23 |
| 11 | UVScroll | 68 |
| 13 | Static | 367 |
| 14 | CharaTrans | 190 |

Os tipos 5 (Static) e 12 (ColorAnime) existem na fábrica e não aparecem em nenhum mapa. 431 mapas têm 1 grupo e 10 têm 2. O marcador aparece 1 vez em 420 grupos e nenhuma em 31.

**Posição das camadas visuais em relação ao marcador:**

| | NormalView | Static | CharaTrans | MultiScroll | UVScroll |
|---|---:|---:|---:|---:|---:|
| Antes (atrás dos personagens) | 1.719 | 224 | 159 | 22 | 24 |
| Depois (na frente) | 183 | 120 | 25 | 1 | 44 |

**Regra de profundidade.** O carregador (`A:ov00+0x9348`) guarda, por grupo, o índice da camada marcadora, o ponteiro da camada Collision e o da Attribute. `A:ov00+0x8A8C` calcula a profundidade dos personagens do grupo: base `(grupo+1)×0x800 − 0x2001` menos a soma da "espessura" de cada camada posterior ao marcador. Valor maior = mais perto. Logo, as camadas posteriores ficam todas na frente dos personagens daquele grupo.

**Atores.** `A:arm9+0x3C590` enfileira cada ator para desenho com chave = Y do pé (posição +0x24) por inserção ordenada (`A:arm9+0x912C`, lista em ordem decrescente de chave). A lista normal é a do grupo do ator; duas flags do ator escolhem listas especiais. `A:arm9+0x9188` percorre a lista dando a cada nó a profundidade restante. Resultado: Y maior é desenhado mais perto.

**Confirmação na tela (emulador privado).** No mapa `m001_007` a ordem é `NormalView, NormalView, CharacterPriority, NormalView, Static, …` e o valor vivo do marcador é 2. A camada posterior contém um objeto de 3×3 células. Com o jogador posicionado:

| Pé do jogador | Resultado observado |
|---|---|
| dentro do bloco do objeto | objeto desenhado por cima; só o topo da cabeça aparece |
| abaixo da base do objeto (Y maior) | objeto continua por cima do corpo; só os pés aparecem |
| fora do bloco | jogador inteiro visível |

O segundo caso é o que separa esta regra de uma ordenação por Y: com ordenação por Y o jogador estaria na frente.

### Hipóteses

- **Copa de árvore, batente, telhado:** tiles em camada posterior ao marcador, com a colisão impedindo o jogador de ficar ao sul deles. *Confiança média-alta:* é o que a regra e o teste mostram para o único objeto alcançável; não foi medido numa árvore.
- **Grama alta:** não há máscara de perna no formato do mapa. O caminho provável é o efeito de passo ligado ao atributo (seção 3), que desenha folhagem por cima do ator. *Confiança baixa:* os números dos efeitos saíram do código, mas não identifiquei qual classe corresponde a cada número.
- **Sombra:** sprite próprio (`data/shadow.NCBR`) desenhado com o ator. *Não verificado.*
- **CharaTrans (tipo 14):** pelo nome, camada que fica translúcida sobre o personagem. *Não verificado;* só o censo é fato.
- **Segundo grupo (10 mapas):** segundo andar com colisão, atributo e marcador próprios; a base de profundidade sobe 0x800 por grupo. *Confiança média;* nenhum mapa de 2 grupos foi visitado.

## 2. Almia — colisão

### Fatos

**Grade.** Registro = tipo, célula (16), contagem, largura, altura, depois um `u16` por célula. Mesma estrutura para Collision e Attribute.

**Formas.** Quatro rotinas (`A:ov00+0xC820`, `0xCC4C`, `0xD0C4`, `0xD50C`) devolvem os segmentos de parede de uma célula para cada lado. Executadas isoladamente sobre uma célula sintética, dão 26 formas distintas para os 66 códigos:

| Código | Forma na célula de 16 px (vértices) |
|---|---|
| 0, 51–62, 64, 65 | nenhuma parede |
| 1, 26, 63 | quadrado cheio |
| 2 | triângulo (0,0) (0,16) (16,16) |
| 3 | triângulo (0,0) (16,0) (0,16) |
| 4 | triângulo (0,0) (16,0) (16,16) |
| 5 | triângulo (16,0) (16,16) (0,16) |
| 6, 7, 8, 9 | metade esquerda, direita, de cima, de baixo |
| 10 | cunha (0,0) (0,16) (8,16) |
| 11 | cunha (16,0) (16,16) (8,16) |
| 12 | cunha (0,0) (8,0) (0,16) |
| 13 | cunha (8,0) (16,0) (16,16) |
| 14 | trapézio (0,0) (16,8) (16,16) (0,16) |
| 15 | trapézio (0,0) (16,0) (16,8) (0,16) |
| 16 | trapézio (0,0) (16,0) (16,16) (0,8) |
| 17 | trapézio (0,8) (16,0) (16,16) (0,16) |
| 18 | trapézio (8,0) (16,0) (16,16) (0,16) |
| 19 | trapézio (0,0) (8,0) (16,16) (0,16) |
| 20 | trapézio (0,0) (16,0) (8,16) (0,16) |
| 21 | trapézio (0,0) (16,0) (16,16) (8,16) |
| 22 | cunha (0,16) (16,8) (16,16) |
| 23 | cunha (0,8) (16,16) (0,16) |
| 24 | cunha (0,0) (16,0) (0,8) |
| 25 | cunha (0,0) (16,0) (16,8) |
| 27–50 | igual ao código menos 25 |

**Uso nos 441 mapas:** código 0 em 187.635 células, 1 em 434.169, 26 em 113.677, 63 em 2.716; 2–25 somam 5.323; 27–50 somam 8.898; 51–62, 64 e 65 somam 510.

**Famílias.** Predicados: `A:ov00+0xEFF4` (1–25), `0xF010` (26–50), `0xF048` (63). A consulta recebe uma máscara: bit 1 = 1–25, bit 2 = 26–50, bit 4 = 63.

**Rotina comum de movimento** `A:arm9+0x3CF40(ator, segmento, raio, flags)`, em quatro etapas, cada uma podendo encurtar o destino:

1. contra um gerenciador de atores (pulada com flag 0x10);
2. contra outro gerenciador de atores (pulada com flag 8);
3. contra a grade Collision do grupo do ator: consulta fina (`A:ov00+0xD9C0`) se flag 1, senão grosseira (`A:ov00+0xB928`); máscara 3, mais 4 se flag 0x20;
4. se flag 4 e não flag 2: contra a grade Attribute, tratando como parede os códigos de atributo 14 e 23 (`A:ov00+0x11810`, máscara `0x804000`).

Quem chama: o jogador passa flags 1 (mais 4 quando a palavra de estado em posição +0x1A0 vale `0x8000`) e raio vindo do ator; Pokémon e inimigos passam flags e raio próprios.

**Medido.** Em 57 consultas seguidas do jogador: sempre a fina, raio `0x7000` (7 px), máscara 3, uma por atualização. No mapa `m001_007`, comparando o log de posições com a grade estática e a tabela de formas:

| Trecho | Amostras bloqueadas ou deslizando | Distância até a parede |
|---|---:|---|
| contra a parede de baixo (código 1) | 12 | 7,000 |
| contra um bloco (código 26) | 23 | 7,000 |
| diagonal (código 27), quina e parede esquerda (código 1) | 29 | 6,929 a 7,071 |

Ao deslizar na diagonal de 45° o passo caiu de 3,60 para 2,33 a 2,55 px. Ao andar na diagonal contra parede horizontal, o passo ficou (2,545; 0): só a componente paralela, sem renormalizar.

**Uso observado das famílias nesse mapa:** código 1 preenche o que está fora da sala; 26 e 27–32 são móveis e a faixa da parede do fundo. O jogador é barrado pelos dois.

### Hipóteses

- **Família 1–25 = parede alta; 26–50 = obstáculo baixo.** Dois chamadores da cena consultam só a família 1–25 (máscara 1, raio 4 px): `A:ov00+0x4F5C` e `A:ov00+0x25028`. Leitura provável: linha de tiro ou de visão que passa por cima de móveis e não atravessa parede. *Confiança média;* não li o que esses chamadores fazem com o resultado.
- **Código 63 = cerca de Pokémon.** Só barra atores com flag 0x20, que o jogador não passa. *Confiança média;* não observado em jogo.
- **Códigos 51–62, 64, 65:** sem parede nas rotinas de forma. Devem marcar outra coisa (borda, gatilho). *Desconhecido.*
- **Estado `0x8000`:** o jogador a pé mede 2 nessa palavra. `0x8000` é um estado especial em que os atributos 14/23 viram parede e os pisos 6/8 ficam mais rápidos; provável montaria. *Confiança baixa.*

## 3. Almia — atributos de piso

### Fatos (por código, lidos nos consumidores)

Uso nos 441 mapas: 0 em 593.839 células; 1 em 42.414; 3 em 36.604; 4 em 30.993; 11 em 10.555; 2 em 8.095; 17 em 3.784; 12 em 3.384; 13 em 3.201; 10 em 2.245; 8 em 1.696; 5 em 1.468; 9 em 1.346; 14 em 1.019; 15, 16, 18 entre 728 e 844; 6 em 720; 19–22 entre 62 e 131; 23 em 4. O código 7 não aparece.

| Código | O que o código faz | Onde |
|---|---|---|
| 15, 16, 17, 18 | somam ao movimento um mesmo deslocamento: para cima, direita, baixo, esquerda (assumindo x e y na ordem dos campos do ator) | atualização do jogador, `A:ov00+0x148DC` |
| 12 | liga o modo com inércia: a velocidade passa a se aproximar do alvo por média ponderada (peso em milésimos no ator) | idem |
| 6 | velocidade 60 px/s; 132 px/s no estado `0x8000` | idem |
| 8 | velocidade 72 px/s; 114 px/s no estado `0x8000` | idem |
| 14, 23 | velocidade 36 px/s; viram parede para quem se move com a flag 4 | idem e `A:ov00+0x11810` |
| 1, 6 | efeito de passo nº 11 | `A:ov00+0x18904` (gêmea em `A:ov00+0x3C17C`) |
| 3, 4, 8 | efeito de passo nº 10 | idem |
| 11 | efeito nº 10 com um parâmetro a mais | idem |
| 2, 5 | efeito de passo nº 38 | idem |
| 19, 20, 21, 22 | tratamento próprio na atualização genérica de ator | `A:arm9+0x3CBA8` |
| 1–8 / 9–12 / 13–24 | classes 1 / 2 / 3 de uma função de classificação | `A:arm9+0x107C4` |

As velocidades estão no código como px/s em ponto fixo e são divididas pela taxa de atualização (seção 4).

### Hipóteses

Não atribuí nome de material a nenhum código; isso exigiria ver o código em jogo. Pistas, todas de confiança baixa: o código 1 é o atributo não nulo mais comum (candidato a grama); 15–18 são corrente ou esteira; 12 é piso escorregadio; 14 e 23 são área onde só se entra em outro estado (candidato a água). O significado das classes 1/2/3 e dos códigos 9, 10, 13 e 19–22 está em aberto.

## 4. Almia — movimento, câmera e porta

### Fatos medidos

**Taxa de atualização.** A meia-palavra em `0x0208D58C` vale 60 em cena roteirizada e 30 com o jogador no controle. Nos mesmos dois estados, o enfileiramento de atores e o passo do interpretador de scripts rodaram em 300 de 300 quadros (cena) e em 300 de 600 (controle, quadros alternados, parado ou andando). As constantes de velocidade são divididas por essa meia-palavra (`A:arm9+0x81810`).

| Medida | Valor |
|---|---|
| Passo andando (direcional) | 3,5996 px por atualização = 108 px/s |
| Diagonal (direcional) | 2,5449 px por eixo (módulo 3,599) |
| Caneta | mesma velocidade; direção = toque − centro da tela; distância do toque não muda a velocidade |
| Partida e parada | imediatas, sem rampa |
| Posição | ponto do pé; o ator guarda também a posição anterior |
| Companheiro | segue 30 a 40 px atrás, acelera e freia suavemente, continua andando depois que o jogador para |

**Câmera.** Nas posições observadas o pé do jogador fica no centro da tela inferior (128, 96), inclusive encostado na parede da sala: a câmera não prendeu na borda do mapa e mostrou preto fora dele. Visto só em sala pequena.

**Porta** (`m001_007` → `m001_003a`). O registro EventRect do mapa, pela leitura que fiz do formato (inferida, não confirmada no código), tem dois retângulos; um deles, de 32×8 px, fica encostado na parede de baixo, e foi ali que a transição disparou.

| Quadro | O que aconteceu |
|---:|---|
| 482–490 | jogador atravessa o retângulo andando para a direita: nada dispara |
| 492 | direcional para baixo: jogador congela, taxa passa a 60 |
| 492–552 | 60 quadros parado (saída) |
| 553–601 | 49 quadros sem nenhum ator desenhado (troca de mapa) |
| 602 | jogador aparece no ponto de entrada do novo mapa |
| 605–636 | entrada roteirizada: 16 px em 32 quadros (0,5 px por quadro) |
| ~668 | taxa volta a 30 |

### Hipóteses

- **A porta exige andar contra a saída, não só estar no retângulo.** Uma única porta testada. *Confiança média.*
- **A velocidade base de 108 px/s vem de um dado do ator**, não de constante no código; a constante `0xF0000` (240 px/s) na mesma função deve ser de outro estado. *Confiança baixa.*
- **30 Hz vale para todo campo livre.** Medido em dois mapas internos. *Confiança média-alta,* porque a taxa é uma variável que o próprio jogo usa para converter velocidades.

## 5. Guardian — o que a análise estática mostra

### Fatos

- **Objeto do mapa** (`CLargeBmpMapBase`, criado em `G:arm9+0x13EE8`): 1 camada `CLargeBmpMapLayerPlane` e um vetor de **4** `CLargeBmpMapLayerObjects`, mais uma tabela de até 160 objetos, cada um com o índice da camada a que pertence.
- **Profundidades relativas** (`G:arm9+0x14E20`). Recebendo a profundidade P, o mapa reserva 5 unidades e distribui:

| Camada | Profundidade |
|---|---|
| Objetos[3] | P − 4 |
| Plano | P + 3 |
| Objetos[0] | P + 4 |
| Objetos[1] | P + 5 |
| Objetos[2] | P + 6 |

- **Desenho.** Cada camada de objetos grava a profundidade como translação Z do motor 3D e emite quadros texturizados de **32×32 px** (`G:arm9+0x15BFC`, `G:arm9+0x15D5C`). A origem da câmera é o centro da tela: posição − (128, 96).
- **Grades de atributo** (todas com célula de 16 px):

| Camada | Grades | Códigos presentes |
|---|---:|---|
| WallAttribute (tipo 9) | 775 | 0, 1, 2–25, 51, 55, 57, 59, 60, 61, 63 |
| FloorAttribute (tipo 8) | 235 | 0–26, sem 7 e 11 |
| Shadow (tipo 10) | 125 | 0–25 |

WallAttribute usa o mesmo espaço de códigos da Collision de Almia, **sem a família 26–50**. Células: código 1 em 983.384, 63 em 3.343, 2–25 somando 18.308.

### Hipóteses

- **As 4 camadas de objetos são as 4 flags de sobreposição do FIELD-01** (0x10, 0x20, 0x40, 0x80). *Confiança média:* a contagem casa; a correspondência flag → índice não foi lida.
- **Objetos[2] é a camada sobre os atores e Objetos[3] fica abaixo do plano.** O construtor dá a cada camada um valor inicial no campo +4: plano `0x8000000A`, Objetos[0] `0x8000001E`, [1] `0x8000001F`, [2] `0x801`, [3] `0x80000000`. A ordem é a mesma da tabela acima e só Objetos[2] vem sem o bit alto. *Confiança baixa:* não achei a rotina que posiciona os atores nessa escala, então não sei de que lado deles cada camada cai. A conclusão do FIELD-01 ("flag de sobreposição ≠ prioridade do ator") continua valendo.
- **A camada Shadow é uma segunda grade de formas**, com os mesmos 25 códigos de forma, possivelmente o papel que a família 26–50 tem em Almia. *Confiança baixa:* não localizei o consumidor nem as rotinas de forma em Guardian (não há tabela de 65 casos como em Almia).
- **As formas 2–25 de Guardian são as mesmas de Almia.** *Não verificado.*

## 6. Aplicações para os protótipos

**FIELD-A (renderer)**

- Modelar o mapa como lista ordenada de camadas com um marcador de personagens. Profundidade por Y só entre atores. É mais simples que ordenar tile por tile e é o que Almia faz.
- Copa, batente e telhado: camada "depois do marcador" mais colisão que impeça o ator de ficar ao sul. O teste mostra que sem essa colisão o ator apareceria coberto de forma errada; no editor, vale validar isso automaticamente.
- Grama alta: tratar como efeito ligado ao atributo do piso e desenhado sobre o ator, não como máscara do mapa. É hipótese; testar as duas formas no protótipo não custa caro.
- Andares: um grupo por andar, cada um com marcador, colisão e atributo próprios.
- Câmera com o pé do ator no centro. Prender na borda do mapa é decisão nossa; Almia não prendeu na sala testada.
- Desenhar em grade de pixel inteiro a partir de posição fracionária; a posição do jogo tem 12 bits de fração.

**FIELD-B (movimento)**

- Colisor do ator: círculo no pé. Em Almia o raio é 7 px para célula de 16 px (0,44 de célula).
- Grade de formas por célula em vez de booleano: quadrado, 4 triângulos, 4 metades, 8 cunhas e 8 trapézios cobrem diagonais de 45° e rampas 2:1. A tabela da seção 2 serve de referência de formato.
- Resposta: mover, empurrar para fora até a distância do raio, manter a componente paralela. Não renormalizar a velocidade ao deslizar.
- Máscara de famílias por ator (parede alta, obstáculo baixo, cerca só de criatura) resolve "o jogador passa, o Pokémon não" sem grade extra.
- Atributos como tabela de comportamento: empurrão em 4 direções, inércia, troca de velocidade, bloqueio por estado, efeito de passo.
- Velocidades em px/s e passo fixo. Almia usa 30 passos por segundo no campo; um passo fixo nosso pode ser 60 com as mesmas velocidades.
- Diagonal normalizada; parada e partida imediatas para o jogador; seguidor com suavização.

**FIELD-C (host e eventos)**

- Porta como retângulo de evento mais intenção de saída (andar contra a porta), para não disparar em quem só passa.
- Transição em fases com dono claro: congelar entrada → saída → troca de mapa → posicionar → entrada roteirizada curta → devolver o controle. O host só libera o controle no fim.
- Durante a transição o jogo muda de regime (roteiro a 60, campo a 30). No host isso vira um estado explícito "cena" contra "campo livre", que também decide quando salvar.

## 7. Limitações

- **Rota pedida não medida:** grama alta, árvore, escada/ponte. Precisam de área externa. Os mapas `m001_001`, `m001_002` e `m001_005` são os primeiros da região com atributos 1, 3 e 13 e camadas posteriores ao marcador; devem ser a área externa da escola e são o lugar certo para a medição. Um save com o jogador do lado de fora resolve.
- **Guardian sem emulador** e sem a posição dos atores na ordem de profundidade.
- **Uma porta, dois mapas internos, um objeto de camada posterior.** As regras saíram do código e valem para todos os mapas; a confirmação na tela é pontual.
- **Teste de prioridade com posição escrita na memória.** Em jogo normal a colisão impede aquela posição; o teste mostra a regra de desenho, não uma situação jogável.
- **Identidade dos efeitos de passo (nº 10, 11, 38) não resolvida.**
- **Câmera:** só o enquadramento foi observado; suavização, limites em mapa grande e rolagem não.
- **NPCs:** só o companheiro foi medido; rotas de NPC e de Pokémon selvagem ficaram de fora.
- **Emulação, não console.** A alternância exata de quadros e a variável de taxa sustentam os 30 Hz, mas o número vem de emulador.
- Missões, diálogo, flags e estrutura de história ficaram para a F04, como combinado.

## 8. Próximos experimentos

1. Com um save externo de Almia: andar por célula de atributo 1 e registrar efeito criado, velocidade e pixels cobertos; passar sob uma copa; subir escada ou ponte num mapa de 2 grupos e registrar a troca de grupo do ator.
2. Ler os dois chamadores de máscara 1 para fechar o papel das famílias de colisão.
3. Resolver a tabela número → classe dos efeitos de campo lendo a memória em execução.
4. Guardian: achar a rotina que dá profundidade aos atores e a ligação flag de sobreposição → índice da camada; depois repetir o teste de prioridade num save de Guardian.
5. Guardian: localizar o consumidor de WallAttribute e Shadow e comparar as formas com as de Almia.
