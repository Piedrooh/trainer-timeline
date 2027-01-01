# FABLE-REVIEW-07 — Combate e raids (Guardian Signs)

Revisão F07 do Fable. Estudo e documentação apenas: nenhum arquivo do jogo, da engine, da `main`, da `beta`, do Firebase ou dos módulos dos Duets foi alterado. A `main` foi apenas lida.

- **Base:** `66e651a` na branch `review/fable-ranger-systems`.
- **Método:** análise estática da cópia local do mantenedor. Sem emulador.
- **Cópia (SHA-1):** Guardian `4a59c624ec69c5fc4eb76b7653af47047e106567`.
- **PokéRanch lido em:** `main` @ `bf9b922` (`docs/dojo-manual.md` e o cabeçalho de `dojo/treino-regras.js`), mais o conceito `DOJO-BALANCE-V3.md` da branch de coordenação. Nenhum dado de conta.
- **Fica privado:** código descompactado, scripts, tabelas e listagens. Os algoritmos abaixo estão descritos com minhas palavras; nenhum script ou registro foi copiado.

Convenção: `G:ov03+0x…` = RAM `0x020D00C0` + deslocamento (`ov05` e `ov26` usam a mesma base); `G:arm9+0x…` = RAM `0x02000000` + deslocamento. Campos de tabela: `CPOK+0x20` é o deslocamento dentro do registro.

## Conclusão

1. **A F02 estava errada num ponto central.** Os padrões de ataque de Guardian não ficam só em código nativo. Existem 167 scripts de comportamento de Pokémon e 175 scripts de golpe que a F02 não viu, e as tabelas que realmente dirigem a captura (`CPOK`, `PSKL`, `PSAF`) estavam invisíveis por um erro do leitor de arquivos.
2. **A cadeia de dados é curta.** Pokémon (`CPOK`, até 4 golpes) → golpe (`PSKL`) → script do golpe → definição do efeito (`PSAF`, com as áreas de acerto).
3. **Todo golpe é anunciado.** O script manda "preparar" e só depois "disparar". O tempo de preparo e o de golpe ativo vêm da tabela, por Pokémon e por golpe. 85% dos golpes usam preparo de 30, 60 ou 90 quadros.
4. **Desviar é sair de exposição.** O teste de acerto só roda para o jogador que tem uma linha desenhada. Acerto de golpe quebra a linha e tira energia; encostar no corpo do Pokémon só quebra a linha.
5. **As áreas de acerto são simples.** Círculo com dois raios (um enquanto o efeito surge, outro depois) multiplicados pela escala, ou um segmento com largura. O efeito fere enquanto surge e enquanto dura, não enquanto some.
6. **Fases de boss são percentuais.** 64 scripts convertem o percentual restante em 4 fases por uma de 5 tabelas de limiares.
7. **Existe trava de fase com guarda.** Ao cruzar um limiar definido pelo script, o medidor para exatamente ali e o Pokémon entra num estado em que o medidor não anda até uma guarda ser gasta.
8. **O alvo é sorteado entre quem está em jogo.** O script pede "um jogador com a linha ativa" entre até 4, por sorteio. Sem ninguém, o golpe sai sem alvo.
9. **A derrota é coletiva.** A luta termina em derrota quando qualquer jogador presente fica sem energia; a vitória, quando não resta Pokémon com medidor.
10. **Missões co-op têm relógio em quadros.** O limite de tempo é MMSS na tabela (confirmado no código), vira contador a 60 por segundo, recebe bônus de 30 s por evento uma única vez e define a nota final pelo tempo que sobra.
11. **Tudo passa por uma tabela de comandos.** Ataque, acerto e laço viram comandos pequenos guardados como "último comando por ator, com número de sequência". Não estudei o que é transmitido.
12. **Para o PokéRanch:** o Treino de ação da `main` já tem aviso e esquiva. O que esta revisão acrescenta são fases, travas com guarda, regras de equipe e relógio de missão, em 20 cenários sintéticos com 6 controles negativos. A batalha clássica fica fora, sem mudança.

## Como reproduzir

```
# membros do arquivo, incluindo os guardados sem compressão, e cabeçalho de cada tabela
python fable-review/gs_acf.py /private/guardian.nds
# perfil agregado de CPOK, PSKL, PSAF, QSTD e CTPD
python fable-review/gs_capture_tables.py /private/guardian.nds
# estatísticas dos scripts de comportamento e de golpe (lidos direto da cópia)
python fable-review/gs_pokemon_script_stats.py /private/guardian.nds
# seletores dos scripts -> rotinas e códigos de comando; executores
python fable-review/gs_capture_ops.py /private/code/guardian
# constantes citadas neste relatório
python fable-review/gs_capture_consts.py /private/code/guardian
# cenários sintéticos (não dependem de nenhum jogo) e um controle negativo
python fable-review/raid_scenarios_check.py fable-review/raid-scenarios.synthetic.json --metrics
python fable-review/raid_scenarios_check.py fable-review/raid-scenarios.synthetic.json --control noGate
```

## 0. O que muda em relação à F02

| A F02 dizia | O que o código mostra |
|---|---|
| Os padrões de Guardian estão no código nativo, no despachante de 27 comandos de `CCapturePokemon` | Estão em scripts: 167 de comportamento (membros 1337–1503) e 175 de golpe (1513–1688). O despachante só executa os comandos que eles emitem |
| O módulo de captura tem 38 scripts, com vocabulário de direção de cena | Certo para o módulo 7. O comportamento usa os módulos 8 e 9, que a F02 não examinou |
| As tabelas `ETDT`, `ELDT`, `LPDT` e `CPDT` guardam os padrões | Ficam no meio dos gráficos de efeito e nenhuma rotina de captura que tracei as lê. Leitor não encontrado |

**Por que passou:** cada entrada do arquivo tem (posição, tamanho descompactado, tamanho compactado). Tamanho compactado zero significa "guardado sem compressão", e as ferramentas anteriores tratavam isso como vazio. Eram 142 membros, entre eles as quatro tabelas de captura. Os censos de scripts das revisões anteriores não são afetados, porque scripts são compactados.

## 1. Tabelas

### Fatos

| Tabela | Membro | Registros | Quem lê | Papel |
|---|---|---:|---|---|
| `CPOK` | 6846 | 770 × 80 bytes | `G:arm9+0x41F14` carrega; `G:ov03+0x20EE4` entrega o registro ao Pokémon | um registro por Pokémon de captura |
| `PSKL` | 6644 | 878 × 28 | carregada pela captura; registro via `G:arm9+0x567A0` | um registro por golpe |
| `PSKL` | 6643 e 6645 | 94 e 491 × 28 | inicialização e overlay de campo | golpes fora da captura |
| `PSAF` | 6642 | 260 × 36 | `G:arm9+0x567C0` | definição do efeito de um golpe |
| `PAST` | 6847 | 631 × 12 | `G:arm9+0x42040` | tabela de assistência (não estudada) |
| `QSTD` | 9447 | 25 × 108 | cena sem fio `G:arm9+0x4537C` | missões co-op |
| `CTPD` | 9448 | 770 × 16 | mesma cena | por Pokémon, só co-op (500 registros zerados; não estudada) |

**Campos de `CPOK`**

| Campo | Conteúdo | Situação |
|---|---|---|
| `+0x00` | bits; o bit 2 habilita travas de fase (122 registros) | bit 2 comprovado; resto desconhecido |
| `+0x04`, `+0x08` | duas velocidades (4096 = 1,0) | comprovado o uso em deslocamento |
| `+0x0C` | índice gráfico | comprovado |
| `+0x0E` | máximo do medidor (1 a 65.000) | comprovado |
| `+0x10` ×4 | poder de cada golpe (0 a 36; mais comuns 3, 2 e 4) | comprovado: entra no dano ao jogador |
| `+0x18` ×4 | id do golpe em `PSKL` (0 = vazio) | comprovado |
| `+0x20` ×4 | quadros de preparo | comprovado |
| `+0x28` ×4 | quadros de golpe ativo | comprovado |
| `+0x34` | valor somado a um total na captura | soma comprovada; "experiência" é hipótese |
| `+0x36`, `+0x38`, `+0x3A` | recuperação: passo, quadros parados antes de começar, quadros por passo | comprovado |
| `+0x3E` | valor da guarda | comprovado |
| `+0x40` ×4 | tipo de animação do golpe | comprovado |
| `+0x44` | diâmetro do corpo em px (6 a 44) | comprovado |
| `+0x30`, `+0x32`, `+0x3C`, `+0x46` a `+0x4E` | — | desconhecido ou só parcialmente lido |

- 358 Pokémon têm 4 golpes, 111 têm 3, 139 têm 2, 68 têm 1 e 94 não têm nenhum.
- A guarda vale 60% do máximo do medidor em 56% dos registros.

**Campos de `PSKL` e `PSAF` que importam aqui**

- `PSKL+0x17`: índice do script do golpe (tabela em `G:arm9+0xA8360`). `PSKL+0x06`: índice em `PSAF`. `PSKL+0x00`: velocidade do deslocamento do próprio Pokémon durante o golpe, quando o golpe pede.
- `PSAF+0x14` e `+0x15`: raio de acerto enquanto o efeito surge e depois de estabelecido. `+0x1A` a `+0x1D`: deslocamento do centro nos dois momentos. `+0x20` e `+0x21`: como o efeito surge e some (escala ou transparência).

### Hipóteses

- `ETDT`, `ELDT`, `LPDT`, `CPDT`, `EEDT` e `EICE` são dados do sistema de efeitos visuais. *Confiança baixa:* só a posição no arquivo; leitor não encontrado.
- Os 493 membros `COLL` (6848–7340) são colisão por quadro de animação. *Confiança baixa:* leitor não encontrado.

## 2. Scripts e comandos

### Fatos

- **Duas famílias de script.** Comportamento: 167 scripts, que chamam duas funções (`0x2000` comando do Pokémon, `0x2001` consulta a jogadores). Golpe: 175 scripts, com uma função (`0x2400`).
- **Biblioteca comum.** Os 167 scripts de comportamento começam com as mesmas 662 palavras. 121 dos 175 de golpe começam com as mesmas 346.
- **`0x2000` tem 58 seletores**, 57 tratados (`G:ov03+0x2D6A8`): 40 chamam 39 rotinas e 17 leem ou gravam um campo.
- **Um comando por vez.** O seletor 0 pergunta "terminou?". Na biblioteca, cada comando é seguido de uma espera até essa resposta ser sim.
- **Comando é um pacote de 12 bytes** entregue ao gerenciador de comandos: id do Pokémon, código e parâmetros. O executor (`G:ov03+0x22634`) tem caso próprio para 21 códigos.
- **`0x2400` tem 44 seletores**, 43 tratados (`G:arm9+0x570EC`): criar projétil num ângulo, posicionar, ler posição e direção do dono, ajustar parâmetros do efeito.

| Código | Seletores | O que faz | Confiança |
|---:|---|---|---|
| 4 | 1 | esperar N quadros | Alta |
| 5 | 44 | virar para um ângulo | Alta |
| 6 | 2, 3, 4, 5, 6 | ir até um ponto em N quadros | Alta |
| 7 | 8 a 13 | o mesmo, com arco de salto | Média-alta |
| 14 | 20, 21 | **preparar golpe** | Alta |
| 17 | 22 | **disparar o golpe preparado** | Alta |
| 18 | 23 | disparar indo até um ponto | Alta |
| 20 | 43 | disparar mirando num ponto | Alta |
| 9, 10, 11, 12, 13 | 7, 15 a 19, 14 | outros deslocamentos e poses | não lidos |
| 16 | 22, 23, 43, 46, 47, 49 (num dos ramos) | variante comum de disparo | não lido |
| 19, 21 | 49; 46 e 47 | variantes de disparo | não lidos |
| 22, 24, 25 | 53, 54, 24 | — | não lidos |
| 3, 26 | nenhum | têm caso no executor | origem não identificada |

Seletores de leitura usados pelos scripts: posição, direção, medidor restante (31), **percentual restante** (32), estado (33), **quantos Pokémon ainda restam** (40, em 83 scripts) e o círculo do corpo ligado ou desligado (36 e 39). O seletor 41 **troca um golpe** do Pokémon durante a luta.

### Hipóteses

- Os códigos não lidos de deslocamento são variantes de corrida, recuo e investida. *Confiança baixa.*
- Os scripts de golpe montam leques, rajadas e trajetórias com os seletores de criar e posicionar. *Confiança média:* li a biblioteca (leque de N projéteis com espaçamento fixo), não cada golpe.

## 3. Avisos e tempos

### Fatos

- **Preparar** (`código 14`): o Pokémon entra no estado "preparando", fica ocupado pelo número de quadros de `CPOK+0x20` daquele golpe, assume a direção do golpe, toca a animação de preparo do tipo do golpe (15 variantes), liga um elemento visual próprio daquele golpe e um pulso de 8 quadros, e solta o grito.
- **Disparar** (`código 17`): fica ocupado por `CPOK+0x28` quadros, toca a animação de disparo e inicia o script do golpe.
- **Distribuição do preparo** em 2.111 golpes: 30 quadros em 1.055, 60 em 519, 90 em 214. Mínimo 3, máximo 132.
- **Distribuição do golpe ativo:** 60 quadros em 814, 5 em 436, 180 em 114. Máximo 620.
- **O efeito também tem fases:** surgir, durar e sumir, cada uma com duração dada pelo script.

### Hipóteses

- A luta roda a 60 quadros por segundo, então os preparos comuns são 0,5, 1,0 e 1,5 s. *Confiança média:* o relógio das missões usa 60 por segundo; a taxa da captura não foi medida.
- O elemento visual ligado no preparo é o aviso que o jogador vê. *Confiança média:* não foi observado.

## 4. Acerto

### Fatos

- **Quem é testado.** A cada quadro, a rotina do jogador (`G:ov03+0xE900`) só testa golpes para o jogador local, com a caneta na tela e com linha desenhada. Sem linha não há teste.
- **O que é testado** (`G:ov03+0x11BB4`): para cada Pokémon, até 6 golpes ativos; para cada efeito do golpe, a forma dele contra a ponta da caneta e depois contra a linha.
- **Formas.** Círculo (centro e raio) ou, quando o efeito é do tipo 7, segmento com largura.
- **A caneta tem raio de 4 px** no teste contra o círculo.
- **Raio do círculo** (`G:arm9+0x56A44`): `PSAF+0x14` enquanto o efeito surge e `PSAF+0x15` depois, multiplicado pela escala atual do efeito.
- **Quando o efeito fere** (`G:arm9+0x56C28`): só nas fases surgir e durar, com raio diferente de zero.
- **Acerto de golpe** (pacote `0x81`): quebra a linha, mostra o efeito de impacto e tira energia do jogador.
- **Golpe de tela inteira** (pacote `0x82`): quando o Pokémon está num modo especial, acerta sem teste de forma.
- **Contato com o corpo** (pacote `0x83`, `G:ov03+0x11A74`): círculo do corpo (raio = metade de `CPOK+0x44`) contra caneta e linha. Quebra a linha, sem dano.
- **Dano à energia** (`G:ov03+0x128E8`): poder do golpe menos um percentual arredondado para cima, mínimo 1. Solo: 0, 20, 40 ou 50% conforme um nível de 0 a 3 do jogador. Co-op: 25% fixos quando um bit do jogador está ligado.
- **Alarmes** quando a energia cruza 40% e 20% do máximo.
- **Não há janela de invulnerabilidade nessa rotina.** O gancho que a antecede (`G:ov03+0x11FF8`) devolve sempre "não".

### Hipóteses

- Depois de um acerto, a proteção prática é a própria linha quebrada: sem linha não há novo teste. *Confiança média-alta:* decorre dos dois fatos acima; não observado.
- O nível de 0 a 3 é uma melhoria de defesa do equipamento. *Confiança baixa.*

**Não li:** a conta do ganho de medidor por laço (`G:ov03+0x12A3C`). Este relatório não traz fórmula de captura.

## 5. Fases de boss

### Fatos

- **Percentual → fase.** 64 dos 167 scripts passam o percentual restante por uma função da biblioteca que devolve 0, 1, 2 ou 3.

| Fase 1 abaixo de | Fase 2 abaixo de | Fase 3 abaixo de | Scripts |
|---:|---:|---:|---:|
| 90 | 80 | 70 | 21 |
| 95 | 70 | 50 | 20 |
| 95 | 70 | 60 | 15 |
| 80 | 60 | 40 | 8 |
| 95 | 90 | 60 | 1 |

A coluna soma 65 porque um script usa duas tabelas.

- **Trava** (`G:ov03+0x21CD4`): o script grava até 8 limiares percentuais (seletor 45, em 136 scripts). Valores mais usados: 50 (59 pontos), 40 (44), 60 (16), 70 (11).
- **Ao cruzar a trava:** o medidor é fixado exatamente no limiar, o índice da trava avança e o estado passa a 1.
- **Estado 1** (`G:ov03+0x21220`): uma guarda recebe `CPOK+0x3E`. Enquanto ela existir, o que tiraria medidor tira guarda.
- **Dois pesos contra a guarda.** O caminho usado pelo laço (`G:ov03+0x22140`) tira 1/10 do valor, mínimo 1. Um segundo caminho (`G:ov03+0x2229C`) tira o valor inteiro.
- **Recuperação** (`G:ov03+0x1FCC8`): depois de `CPOK+0x38` quadros sem perder medidor (180 em 711 registros), o medidor sobe `CPOK+0x36` a cada `CPOK+0x3A` quadros (6 em 767). Não recupera no estado 1.
- **Os scripts leem o estado** em 155 dos 167: comparam com 0 em 577 pontos, com 1 em 331 e com 2 em 20.
- **Fim:** medidor em zero marca o Pokémon como capturado (`G:ov03+0x2194C`).

### Hipóteses

- O estado 1 é o Pokémon "agitado" do jogo. *Confiança média:* o comportamento bate; o nome não foi verificado.
- O segundo caminho contra a guarda é o da assistência de outro Pokémon. *Confiança baixa:* não identifiquei quem o chama.
- A fase calculada pelo percentual pode voltar quando o medidor recupera; a trava não volta. *Confiança alta para a trava* (o índice só avança); *média para a fase* (a função é recalculada a cada decisão no que li).

## 6. Seleção de alvo

### Fatos

- **Jogadores em vetor de 4** (`G:ov03+0x2DD7C`).
- **Consulta 2** (`G:ov03+0x14CF0`): junta os jogadores com a linha ativa e sorteia um. Sem nenhum, devolve "ninguém".
- **Consulta 8** (`G:ov03+0x14D7C`): o mesmo para jogadores com um Pokémon assistente em campo.
- **Depois do sorteio** o script lê a posição da caneta daquele jogador (ou do assistente) e dispara mirando nela.
- **Sem alvo**, a biblioteca dispara o mesmo golpe sem mira.
- **Uso fora da biblioteca:** 146 scripts fazem a consulta 2 (460 pontos) e 145 a consulta 8 (159 pontos).
- **Diferença para Almia:** na F02, os scripts de Almia não liam a posição do jogador. Os de Guardian leem.

### Hipóteses

- Não há prioridade por dano causado, distância ou vida. *Confiança média-alta:* as duas rotinas só filtram e sorteiam; não li todos os scripts.

## 7. Vitória e derrota

### Fatos

- **Vitória:** o estado Normal pede Vitória quando não resta Pokémon com medidor (`G:ov03+0x2A9D0`).
- **Derrota** (`G:ov03+0x14E0C`): basta um jogador presente com energia zero.
- **Energia** é um byte por jogador. No co-op fica numa tabela compartilhada com um registro por jogador.
- **Co-op:** o contexto tem um predicado "tempo esgotado" (`G:ov03+0x2F918`): relógio em zero ou um bit global.

### Hipóteses

- O predicado de tempo leva ao encerramento da captura com falha da missão. *Confiança média:* não segui quem o consome.

## 8. Missões co-op

### Fatos

- **`QSTD`: 25 registros.** Campos lidos pelo código: dois ids de mapa (`+0`, `+2`), boss (`+4`), tempo (`+6`), alvo (`+8`), nível (`+0xA`, comparado ao do jogador), quatro valores de recompensa (`+0xE` em diante) e um tipo (`+0x16`).
- **Tempo em MMSS**, confirmado em três leitores (`G:ov05+0xC3C`, `G:ov26+0xB8E4`, `G:ov26+0xD064`): minutos = valor ÷ 100, segundos = resto. Nos 25 registros o resto é sempre menor que 60. De 1:00 a 30:00.
- **Relógio em quadros** (`G:arm9+0x4416C`): minutos × 3.600 + segundos × 60, guardado no estado compartilhado do co-op.
- **Bônus de tempo** (`G:arm9+0x46510`): 48 eventos possíveis; cada um, na primeira vez, soma um valor com sinal × 30 segundos. Uma máscara de "já dado" impede repetir.
- **Nota final** (`G:arm9+0x46F1C`): um contador de quadros é comparado com 18.000, 10.800 e 5.400 (5:00, 3:00 e 1:30), dando 4 níveis. O nível escolhe qual dos quatro valores de recompensa vale.
- **Os quatro valores são sempre decrescentes** nos 25 registros.

### Hipóteses

- O contador comparado é o tempo que sobrou. *Confiança média:* é exibido dividido por 60; não o liguei ao relógio.
- Os eventos de bônus são capturas e marcos da missão. *Confiança baixa.*

## 9. Comandos e estado compartilhado

### Fatos

- **Tabela, não fila** (`G:ov03+0x1114`): o gerenciador guarda o último comando de cada Pokémon e de cada jogador, com um contador de sequência de 3 bits que gira de 1 a 7.
- **Três faixas de código:** abaixo de `0x80` para Pokémon, de `0x80` a `0xBF` para jogadores, de `0xC0` em diante para a cena.
- **Tudo vira comando:** comando do Pokémon, acerto no jogador (`0x81` a `0x83`), laço fechado (`0x89`) e redução do medidor.
- **O acerto é julgado por quem sofre.** Cada aparelho testa só o próprio jogador e emite o comando.
- **Classe própria no co-op:** o gerenciador de comandos do modo sem fio acrescenta dois métodos à classe base.
- **Atores sabem se empacotar:** o ator de efeito tem um par de métodos que grava e restaura o próprio estado num bloco.

### Hipóteses

- O co-op replica a tabela de comandos e o estado dos atores. *Confiança baixa:* é a leitura natural da estrutura, mas não li o que é enviado.

**Fora do escopo:** formato das mensagens, ordem, confirmação, perda de pacote.

## 10. Fato × hipótese, por tema do briefing

| Tema | Comprovado | Em aberto |
|---|---|---|
| Tabelas de ataque | `CPOK`, `PSKL`, `PSAF` com leitores | `ETDT` e vizinhas; `COLL` |
| Bosses | fases por percentual, travas, guarda, troca de golpe | como a luta de boss é disparada no campo |
| Avisos | preparo por golpe em quadros; comando próprio | aparência do aviso; taxa de quadros |
| Efeitos | três fases; raio por fase; escala | montagem de cada golpe pelo script |
| Hitboxes | círculo de dois raios, segmento, corpo, caneta de 4 px | colisão por quadro (`COLL`) |
| Alvo | sorteio entre jogadores em jogo; sem alvo, golpe sem mira | — |
| Vitória e derrota | sem Pokémon restante; um jogador sem energia | destino do "tempo esgotado" |
| Missões co-op | campos, relógio, bônus único, nota | origem dos 48 eventos; `CTPD` |
| Dano | conta do dano à energia | ganho de medidor por laço |
| Online | tabela de comandos local | tudo o que é transmitido |

## 11. O PokéRanch hoje (só leitura)

- **Treino de ação do Dojo** (`dojo/treino-regras.js`): luta 1 contra 1 sem tela, passo fixo de 1/60 s, sorteio com semente, roda em Node.
- **Já tem aviso e esquiva:** o chão mostra onde o golpe vai pegar com a mesma conta que decide o acerto; esquiva em cima da hora abre uma brecha.
- **Dano dos jogos:** fórmula da nona geração, com dois números próprios (vida ×4 e peso do rival 1,8).
- **25 Natures** viram estilos de rival. Resultado gravado uma vez por luta.
- **Modo comandado por turnos** (`DOJO-BALANCE-V3.md`): conceito separado, com as fórmulas canônicas. É a batalha clássica.

Consequência: as propostas abaixo são para o combate de ação. **Nada aqui toca a batalha clássica, a fórmula de dano ou o que é salvo.**

## 12. Aplicações

### Núcleo de ação (vale para os três usos)

- **Golpe como registro de dados:** aviso, ativo, descanso, forma e dano de entrada. Poucas durações de aviso padronizadas, para o jogador aprender o ritmo. Vem de `CPOK`.
- **Comportamento como roteiro:** uma sequência de comandos com espera, um por vez, perguntando "terminou?". Vem dos scripts de comportamento.
- **A forma mostrada é a forma testada.** Já é regra do Treino de ação. Acrescento duas formas: círculo que começa pequeno e cresce, e faixa.
- **Dois níveis de consequência:** encostar interrompe; ser atingido interrompe e fere. Vem dos pacotes `0x83` e `0x81`.
- **Exposição explícita:** quem está esquivando ou fora de jogo não entra no teste nem no sorteio de alvo.

### Bosses de dungeon

- **Quatro fases por tabela de percentuais**, uma tabela por boss.
- **Travas com guarda:** o medidor para no limiar até a guarda cair. Garante que a troca de fase seja vista.
- **Golpes por fase:** a fase troca a lista de golpes, em vez de só acelerar.
- **Recuperação opcional:** o boss recupera se ninguém pressiona. A fase pode recuar; a trava, não.
- **Variante por lacaios restantes:** o roteiro consulta quantos ainda estão de pé.

### Dojo de ação

- Manter o módulo atual e as 25 Natures.
- Acrescentar, só para lutas de líder ou campeão, a tabela de fases e uma trava.
- Não mexer na fórmula de dano nem em `VIDA` e `PESO`.

### Raids

- **Alvo sorteado entre quem está em jogo**, com semente; sem ninguém, golpe sem mira.
- **Guarda que pede ação de equipe:** golpe comum tira pouco da guarda, ação combinada tira muito.
- **Regra de derrota como parâmetro:** "um caiu, todos perdem" (Guardian) ou "só quando todos caem". Decisão do mantenedor.
- **Relógio de missão** com bônus que só vale uma vez e nota pelo tempo restante.
- **Tabela de comandos** (último comando por ator, com sequência) como unidade de reprodução e de teste.

### O que não proponho

- Copiar números, tabelas ou roteiros dos jogos.
- Adotar a conta de dano do Ranger.
- Qualquer protocolo de rede.
- Mudar a batalha clássica ou o Dojo comandado.

## 13. Cenários sintéticos

`fable-review/raid-scenarios.synthetic.json` traz 20 cenários inventados; `raid_scenarios_check.py` é um modelo de referência determinístico que os confirma. Não é protótipo nem deve ser importado. **O modelo não tem fórmula de dano:** todo dano é número de entrada do cenário.

| Cenário | O que fixa | Origem |
|---|---|---|
| R01 | todo golpe é anunciado: nenhum acerto antes de 30 ticks do aviso | Guardian (preparar e disparar) |
| R02 | sair da área durante o aviso evita o acerto | Guardian e Treino de ação |
| R03 | reação lenta demais para o aviso é atingida | proposta (limite do R02) |
| R04 | quem não está exposto não é atingido | Guardian (sem linha, sem teste) |
| R05 | contato com o corpo interrompe sem dano; golpe interrompe e fere | Guardian |
| R06 | área pequena enquanto surge, cheia depois | Guardian (dois raios) |
| R07 | golpe em linha testado como faixa | Guardian (segmento com largura) |
| R08 | fases 0, 1, 2, 3 seguem o percentual restante | Guardian |
| R09 | a trava fixa o medidor em 50% e ergue a guarda por 60 ticks | Guardian |
| R10 | a recuperação faz a fase recuar, mas a trava não rearma | Guardian |
| R11 | cada fase tem seus golpes | Guardian (troca de golpe) |
| R12 | 240 alvos sorteados só entre quem está em jogo, ninguém esquecido | Guardian |
| R13 | sem ninguém em jogo, o golpe sai sem alvo | Guardian |
| R14 | ação de equipe derruba a guarda em até 80 ticks | Guardian (dois pesos) |
| R15 | sem ação de equipe, a mesma guarda leva 150 ticks ou mais | Guardian (peso de 1/10) |
| R16 | regra "um": um jogador caído encerra a raid | Guardian |
| R17 | regra "todos": a raid segue enquanto alguém está de pé | proposta |
| R18 | bônus de tempo vale uma vez; nota pelo tempo restante | Guardian |
| R19 | relógio zerado encerra a missão | Guardian |
| R20 | mesmas entradas, mesma luta; outra semente, outra luta | Treino de ação |

**Controles negativos** (cada um quebra uma regra e roda tudo de novo):

| Regra quebrada | Passam | Cenários que falham |
|---|---:|---|
| sem aviso (`noTelegraph`) | 12/20 | R01, R02, R03, R04, R05, R12, R16, R17 |
| ignorar exposição (`ignoreExposure`) | 17/20 | R04, R12, R13 |
| sem trava (`noGate`) | 16/20 | R09, R10, R14, R15 |
| sempre o primeiro alvo (`firstTarget`) | 18/20 | R12, R20 |
| bônus repetível (`bonusRepeats`) | 19/20 | R18 |
| guarda sem peso reduzido (`guardFull`) | 18/20 | R09, R15 |

## 14. Limitações

- **Só estático.** Nada foi observado em execução nesta rodada.
- **Só Guardian.** Almia fica como a F02 deixou.
- **Leitura integral:** um script de comportamento (o menor), a biblioteca comum, as funções de fase e o começo da biblioteca dos golpes. Os demais entram só nas estatísticas.
- **Os nomes de comandos e seletores são meus.** Onde a tabela diz "não lido", só sei que o código existe.
- **Sem fórmula de captura.** Não li a conta do ganho de medidor por laço.
- **Taxa de quadros da captura não medida.**
- **Leitores não encontrados:** `ETDT`, `ELDT`, `LPDT`, `CPDT`, `EEDT`, `EICE` e `COLL`.
- **Não revisitado:** disparo da luta de boss a partir da zona do campo, e o estado `Intrusion`.
- **Online:** só estruturas locais.
- **PokéRanch:** li o manual do Dojo e o cabeçalho do módulo de regras, não o código inteiro. Se alguma proposta esbarrar numa regra que eu não vi, vale a regra existente.
- **Os números dos cenários são do modelo de referência**, inventados para o teste. Não são balanceamento.

## 15. Próximos passos

1. O Duet portar os 20 cenários e os 6 controles para o protótipo de combate de ação.
2. O mantenedor decidir duas regras de raid: derrota "um" ou "todos", e o que conta como ação de equipe contra a guarda.
3. Se houver autorização para emulador numa próxima rodada: observar uma luta de boss de Guardian para confirmar a aparência do aviso, a taxa de quadros e a troca de fase na trava.
4. Ler a rotina do ganho por laço e achar quem chama o segundo caminho contra a guarda.
