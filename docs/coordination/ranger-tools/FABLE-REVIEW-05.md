# FABLE-REVIEW-05 — Lacunas da engine de campo (Guardian primeiro, depois Almia)

Revisão F05 do Fable. Estudo e documentação apenas: nenhum arquivo do jogo, da engine, da `main`, da `beta`, do Firebase ou dos módulos dos Duets foi alterado.

- **Base:** `45323c4` na branch `review/fable-ranger-systems`.
- **Método:** análise estática das cópias locais do mantenedor. Um único uso de emulador privado e silencioso, em Almia, para ler uma tabela na memória (seção 4). Guardian não rodou.
- **Cópias (SHA-1):** Almia `ca9c27752547e4d31fe5560265d9b7e09f9f83eb`, Guardian `4a59c624ec69c5fc4eb76b7653af47047e106567`.
- **Fica privado:** ROMs, código descompactado, listagens, savestates e mapas. Aqui há endereços, constantes, contagens e ferramentas próprias.

Convenção: `G:arm9+0x…` e `A:arm9+0x…` = RAM `0x02000000` + deslocamento; `G:ov02+0x…` = RAM `0x020D1B80` + deslocamento; `A:ov00+0x…` = RAM `0x0211C9E0` + deslocamento.

## Conclusão

1. **Guardian, ordem de desenho: fechada pelo código.** Tudo entra numa lista ordenada por uma chave. As cinco camadas do mapa têm chaves fixas; os atores usam o Y do pé. Do fundo para a frente: Objetos[3] → plano base → Objetos[0] → Objetos[1] → atores por Y → Objetos[2].
2. **Guardian, flags de sobreposição: fechadas.** O bit escolhe a camada: `0x10` → Objetos[0], `0x20` → Objetos[1], `0x40` → Objetos[2], `0x80` → Objetos[3]. Logo, só a flag `0x40` cobre os atores; `0x10` e `0x20` ficam sob os atores; `0x80` fica sob o próprio plano.
3. **Guardian, camada Shadow: não é colisão.** É máscara de sombra: o ator cuja posição cai numa célula marcada recebe uma flag e é desenhado mais escuro.
4. **Guardian, WallAttribute: mesmo esquema de códigos de Almia**, com as mesmas três famílias (1–25, 26–50, 63). Quem consulta são o jogador, o parceiro e o acompanhante. **Não achei a rotina que gera a geometria das formas parciais**; os três pontos de uso testam a célula inteira.
5. **Almia, grama alta: fechada.** É o atributo 6. Sobre ele o ator ganha um efeito "Bush" preso a si e tem o sprite ajustado; ao sair, o efeito é removido. O mesmo atributo já reduzia a velocidade para 60 px/s (F03).
6. **Almia, efeitos de passo identificados:** nº 10 é fumaça de poeira, nº 11 é folhas espalhadas, nº 38 é respingo de água, nº 37 é o Bush.
7. **Almia, níveis:** o grupo do ator muda de duas formas: por uma função de script (`0x08a8`) e por uma regra do jogador que o faz cair um grupo ao pisar nos atributos 14 ou 23 estando no grupo de cima.
8. **Almia, persistência:** além dos scripts, a montagem do mapa e a atualização da cena gravam no registro por ator. Há uma segunda tabela persistente de 48 entradas por mapa.
9. **Almia, save:** localizei onde vivem os três objetos de estado e o passo do menu que prepara e dispara a gravação. **Não rastreei quais faixas de memória são escritas.**
10. **Não confirmado na tela:** a ordem de Guardian, a grama alta, a copa e a escada. O que sustenta cada um está na seção 6.

## Como reproduzir

```
# Guardian: chaves das camadas, flag -> camada, rotina de inserção e chave do ator
python fable-review/gs_draw_order.py /private/code/guardian
# Guardian: quem pede cada tipo de camada de posicionamento
python fable-review/gs_layer_users.py /private/code/guardian
# Almia: quem cria cada efeito de campo (por número)
python fable-review/almia_effect_callers.py /private/code/almia 37 38 10 11
# Almia: tabela número -> classe do efeito, lida na memória de uma sessão privada
python fable-review/emu_effect_table.py /private/almia.nds /private/code/almia /private/campo.dst
# Almia: mapas com dois grupos
python fable-review/almia_field_layers.py /private/almia.nds census
```

## 1. Guardian — ordem de desenho

### Fatos

- **Lista de desenho.** Um gerente global (`0x020AB4A0`) mantém uma lista encadeada. `G:arm9+0xCE9C` insere cada nó em ordem crescente da chave com sinal guardada em nó+4; chaves iguais ficam na ordem de chegada. 12 pontos do arm9 e do overlay de campo inserem nós.
- **Percurso.** `G:arm9+0xCEF8` percorre a lista do início ao fim com uma profundidade que começa em 0 e cresce: cada nó recebe a profundidade corrente, devolve quanto usou e é desenhado. Quem vem depois na lista fica na frente.
- **Camadas do mapa.** `G:arm9+0x15418` insere cinco nós separados. As chaves são gravadas no construtor (`G:arm9+0x13EE8`):

| Camada | Chave | Valor com sinal |
|---|---|---:|
| Objetos[3] | `0x80000000` | −2.147.483.648 |
| Plano base | `0x8000000A` | −2.147.483.638 |
| Objetos[0] | `0x8000001E` | −2.147.483.618 |
| Objetos[1] | `0x8000001F` | −2.147.483.617 |
| Objetos[2] | `0x00000801` | 2.049 |

- **Atores.** `CActor::v3` (`G:arm9+0x1071C`) calcula a posição na tela, pede a chave ao método virtual +0x54 e insere o nó. A implementação padrão desse método, comum a 50 classes (`G:arm9+0x106E8`), devolve um valor fixo se o ator tiver a marca de prioridade fixa; senão, `deslocamento do ator + Y em pixels`.
- **Consequência direta.** As quatro chaves negativas ficam antes de qualquer ator. A chave 2.049 fica depois de todo ator cuja chave não passe de 2.048.

### Hipóteses

- Nenhum mapa tem atores com Y acima de 2.048, então Objetos[2] cobre sempre. *Confiança média-alta:* as coordenadas usadas nos scripts vão até 1.976; não medi a altura de todos os mapas.
- O caminho de profundidades relativas descrito na F03 (`G:arm9+0x14E20`) serve a cenas em que o mapa entra como um nó único. *Confiança média:* não tem chamador direto; no campo vale a inserção separada.

## 2. Guardian — flags de sobreposição

### Fatos

O carregador de bloco do mapa (`G:arm9+0x14FB0`) lê uma palavra de flags por bloco:

- **Bits 0 a 3:** quais dos 4 quadrantes de 16×16 px do plano base existem (cada um ocupa 0x80 ou 0x100 bytes, conforme o tipo do mapa).
- **Bits 4 a 7:** para cada bit ligado, reserva uma das 160 vagas de objeto, copia 0x200 bytes de textura (um quadro de 32×32 px), guarda a posição do bloco e grava **o número da camada = bit − 4**.

| Flag | Camada | Posição em relação aos atores |
|---|---|---|
| `0x10` | Objetos[0] | sobre o plano, sob os atores |
| `0x20` | Objetos[1] | sobre Objetos[0], sob os atores |
| `0x40` | Objetos[2] | **sobre os atores** |
| `0x80` | Objetos[3] | sob o plano base |

Isso fecha a pergunta do FIELD-01: a flag não é "prioridade do ator" em geral, mas uma delas (`0x40`) é exatamente a camada de cobertura.

### Hipóteses

- `0x80` serve a fundo visto através de partes transparentes do plano (água, vazio). *Confiança baixa:* só a ordem é fato.
- Um bloco com `0x10` e `0x20` empilha dois detalhes de chão. *Confiança média.*

## 3. Guardian — WallAttribute, Shadow e formas

### Fatos

- **Mesma classe de grade.** WallAttribute e Shadow compartilham o carregador (`G:arm9+0x40710`): cabeçalho, depois um valor de 16 bits por célula; **qualquer código fora de 0 a 65 vira 0**. É o mesmo espaço de 66 códigos da colisão de Almia.
- **Mesmas famílias.** `G:arm9+0x40948` testa 1–25, `G:arm9+0x40964` testa 26–50, `G:arm9+0x40980` testa 1–50 e `G:arm9+0x4099C` testa 63 ou 26–50.
- **Acesso.** `G:arm9+0x3FDD8(grupo, tipo)` devolve a camada do tipo pedido. `G:arm9+0x40910` converte posição em célula e `G:arm9+0x40834` lê o código.
- **Quem usa cada camada:**

| Tipo | Pontos de uso | Donos |
|---|---:|---|
| 9 WallAttribute | 3 | jogador e controle do jogador; estado do Pokémon parceiro e do acompanhante |
| 10 Shadow | 1 | atualização genérica de ator (`CFieldActor::v2`, `G:ov02+0x25264`) |
| 8 FloorAttribute | 10 | ator, NPC, controle do jogador, Pokémon |

- **Shadow.** A cada atualização o ator lê o código da célula onde está. Se for de 1 a 50, liga o bit `0x100` nas suas flags; senão, desliga. No desenho (`CFieldActor::v3`, `G:ov02+0x25994`) esse bit faz a cor do sprite passar por um cálculo por canal com o fator 26 antes de ser usada.
- **Nenhum seletor de formas.** Varri os 34 overlays e o arm9 atrás de uma tabela de salto como a de 65 casos de Almia. As únicas com 60 casos ou mais (221 e 81) estão num overlay que não é de campo.

### Hipóteses

- O fator 26 é 26/32, cerca de 81% do brilho. *Confiança média:* li a extração dos canais, não a conta inteira.
- Em Guardian a parede vale pela célula inteira nos pontos de teste, e os códigos 2–25 são herança do formato comum. *Confiança baixa:* os três usos que achei testam só "1 a 50"; pode existir geometria em código que não localizei.
- Se existir, a geometria é a de Almia. *Não verificado.*

## 4. Almia — efeitos de passo e grama alta

### Fatos

- **Tabela de efeitos.** O gerente de efeitos guarda 41 posições; 36 estão registradas. Li a tabela na memória de uma sessão privada já no campo (estado meu, criado na F03 a partir da cópia local):

| Nº | Classe | Disparo |
|---:|---|---|
| 10 | SpreadSmoke | passo nos atributos 3, 4, 8 e 11 |
| 11 | ScatterLeaves | passo nos atributos 1 e 6 |
| 38 | WaterSplash | passo nos atributos 2 e 5 |
| 37 | Bush | regra abaixo |

- **Regra do Bush** (`A:arm9+0x3D890`, chamada a cada atualização de ator com o atributo sob o pé). Cria o efeito 37 preso ao ator quando, ao mesmo tempo: o atributo é **6**, o ator está no chão (soma das alturas igual a 0), o ator é do tipo que aceita o efeito e ainda não tem um. Em qualquer outro caso, se o efeito existe, ele é removido. É o único ponto do código que cria o efeito 37.
- Logo após criar, para um dos tipos de ator, a rotina grava o mesmo valor em quatro campos do sprite.
- **Som de passo por atributo.** O seletor em `A:arm9+0x3CBA8` escolhe, numa tabela do próprio ator, um som por código: um para cada código de 0 a 14, um comum a 15–18 e um comum a 19–22. Isso corrige a F03, que tratou 19–22 como caso especial: é só o som.

### Hipóteses

- Os quatro campos gravados recortam a parte de baixo do sprite, e o Bush desenha a folhagem por cima. *Confiança média:* é o que a sequência sugere; não vi na tela.
- Atributo 1 é grama baixa (folhas, sem cobertura nem lentidão) e 6 é grama alta. *Confiança média-alta* para o 6, *média* para o 1.

## 5. Almia — níveis, registro persistente e save

### Fatos

**Níveis (grupos do mapa)**

- Dez mapas têm dois grupos: `m010_001`, `m010_023`, `m019_003`, `m019_004`, `m019_008`, `m019_012`, `m020_002`, `m020_013`, `m028_022b`, `m036_016`. Nenhum fica na região inicial.
- A função de script `0x08a8(ator, grupo)` chama o método virtual +0x30 do ator com o grupo novo; se o ator é o jogador, guarda o grupo também num campo global. É usada 19 vezes: 15 em scripts de campo, 1 em capítulo e 3 no sistema.
- No código do jogador (`A:ov00+0x169C0`): se o atributo sob o pé é 14 ou 23 e o grupo é maior que 0, chama o mesmo método com `grupo − 1` e passa duas constantes a uma rotina de movimento (leitura provável: um salto para baixo).

**Registro por ator** (tabela da F04)

| Quem grava | Onde |
|---|---|
| scripts: mostrar e esconder | `0x0837`, `0x0836` (F04) |
| scripts: outras duas funções | `0x084f` (59 chamadas) e `0x0911` (36), pela rotina `A:arm9+0x15C78` |
| motor: montagem do mapa | `A:ov00+0x56F0`, logo após carregar as camadas |
| motor: atualização da cena | `A:ov00+0x20B4` e `A:ov00+0x7830` |

**Segunda tabela persistente.** No mesmo bloco, em +0x30: 24 bytes por mapa, 48 entradas de 4 bits. `0x0876` grava 3 (320 chamadas) e `0x0877` grava 1 (371 chamadas).

**Save**

- A inicialização do contexto (`A:arm9+0xFB50`) fixa onde vive cada objeto: gerente de missão e quest em `0x020B2638`, bloco de dados em `0x020B26A0` (logo em seguida) e variáveis em `0x0210C0B0`.
- O passo de gravação do menu (`A:arm9+0x27B34`) faz, nesta ordem: carimba data e hora no bloco, copia três valores do objeto de campo para as variáveis duráveis 5, 6 e 26 (`A:arm9+0x10324`), cria a tarefa de gravação e a inicia.

### Hipóteses

- Escada é um retângulo de evento que chama `0x08a8`; a queda por 14/23 é o degrau ou a borda de onde se pula para baixo. *Confiança média:* os números de uso e a regra são fatos; não li nenhum script de escada nem vi em jogo.
- A segunda tabela guarda o estado ligado/desligado dos retângulos de evento. *Confiança média:* tamanho e uso combinam; não li quem a consulta.
- Os três valores copiados antes de salvar são mapa e posição do jogador. *Confiança média.*
- O save grava o bloco `0x020B26A0` junto com o gerente vizinho e as variáveis. *Confiança média:* a vizinhança dos endereços sugere; a escrita não foi rastreada.

## 6. O que sustenta cada ponto sem teste na tela

| Ponto | Sustentação | O que falta |
|---|---|---|
| Ordem em Guardian | chaves fixas e rotina de inserção lidas no código | ver na tela um ator sob um bloco com flag `0x40` |
| Grama alta em Almia | regra única de criação do Bush, atributo 6 | ver o efeito e o recorte |
| Copa em Almia | regra das camadas e teste de tela da F03 com um objeto | repetir sob uma árvore |
| Escada em Almia | função `0x08a8` e queda por 14/23 | ver a troca de grupo num dos dez mapas |

**Por que não avancei o jogo.** A autorização desta rodada cobria rodar até a área externa se o estático não resolvesse prioridade, grama, copa ou escada. O estático resolveu a ordem de Guardian e a regra da grama. A escada só existe em regiões distantes do início, fora do alcance de uma corrida curta. Avançar a história às cegas custaria muito e fecharia pouco. O único uso do emulador foi ler a tabela de efeitos num estado que eu já tinha.

## 7. Aplicações

**FIELD-A (renderer)**

- Um modelo serve aos dois jogos: lista ordenada por chave, camadas de mapa com chaves fixas, atores com chave = Y do pé. Três faixas bastam: "sob os atores", "atores" e "sobre os atores".
- Prever mais de uma camada sob os atores (detalhe de chão sobre chão) e uma camada abaixo do plano base.
- Zona de sombra como máscara por célula que escurece o ator, separada de colisão e de desenho de sombra no chão.
- Grama alta como efeito preso ao ator, ligado e desligado pelo atributo do piso e pelo estado "no chão".
- Dar ao ator um deslocamento de chave e uma prioridade fixa opcional, para casos especiais sem mexer no Y.

**FIELD-B (movimento)**

- Atributo de piso carrega quatro coisas independentes: velocidade, efeito de passo, som de passo e cobertura. Vale manter como quatro tabelas.
- Nível do ator como inteiro por mapa, trocado por gatilho explícito e por regra de queda em células marcadas. A queda só desce um nível.
- O teste "no chão" entra na regra da grama: pulando, o ator não é coberto.
- Famílias de colisão iguais nos dois jogos reforçam a máscara por ator da F03.

**FIELD-C (host)**

- Escada como gatilho que emite "trocar nível", no mesmo canal das portas.
- Estado ligado/desligado de gatilho persistente e pequeno, ao lado do registro por ator.
- Antes de salvar, o host grava mapa e posição do jogador no estado; o save não depende de ler o campo vivo depois.

## 8. Limitações

- **Nada novo foi visto na tela nesta rodada.** Todos os pontos da seção 6 continuam sem confirmação visual.
- **Guardian não rodou.** A abertura não foi tentada.
- **Geometria de colisão de Guardian não localizada.**
- **Serialização do save de Almia não rastreada** além do passo que a dispara.
- **O recorte do sprite na grama e o fator de sombra** foram lidos em parte.
- **Nenhum script de escada foi lido**; a ligação retângulo → `0x08a8` é inferida do uso.
- **A tabela de efeitos depende de uma leitura em emulador**, não do código: não achei a rotina que a preenche.

## 9. Próximos passos

1. Com um save de campo próprio do mantenedor em área externa de Almia: ver o Bush no atributo 6, passar sob uma copa e, se for num dos dez mapas, a troca de grupo.
2. Com um save de campo de Guardian: conferir um bloco com flag `0x40` sobre um ator e uma zona de Shadow.
3. Ler os consumidores de WallAttribute em `G:ov02+0x2F0EC` e `G:ov02+0x3002C` para decidir se a parede de Guardian é por célula.
4. Rastrear a tarefa de gravação de Almia para listar as faixas escritas.
