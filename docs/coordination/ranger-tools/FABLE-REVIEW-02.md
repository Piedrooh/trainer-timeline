# Revisão Fable F02 — combate e bosses em profundidade

**Status:** revisão de estudo, 01/01/2027. Branch `review/fable-ranger-systems`; base `35b4fd3` ([FABLE-REVIEW.md](FABLE-REVIEW.md)); ferramentas desta rodada a partir do commit `387e61c` (dois auxiliares pequenos entraram junto com este relatório). Nenhuma mudança na engine, na `main`, no beta ou no Firebase. Sem merge e sem deploy.

**Entradas:** as mesmas três ROMs da F01 (mesmos SHA-1). O acervo privado continuou sem acesso.

**Novidade de método:** o mantenedor autorizou, nesta rodada, executar as cópias locais em emulador privado. Isso vai além da regra do README de que as ferramentas não executam a ROM; vale só para medição em sessão privada. Nenhuma tela, savestate, gravação ou dado extraído foi publicado.

## 1. Conclusões

1. **1 tick = 1 quadro de vídeo (cerca de 16,7 ms), medido.** No título e numa batalha real de Almia a cena atualiza uma vez por quadro; na batalha, cada script executa um passo por quadro. Um deslocamento pedido com duração 60 levou 60 quadros.
2. **A máquina virtual está decodificada por completo.** Todos os opcodes usados foram lidos no interpretador; há um desmontador próprio que gera listagens legíveis.
3. **As 30 funções nativas mais usadas em batalha de Almia estão rotuladas**, 22 delas com confiança alta ou média-alta.
4. **O padrão de combate de Almia é uma tabela de ações em ciclo:** deslocar, avisar, preparar, atacar, recuperar, esperar. O aviso de ataque dura sempre 30 ticks, em 1.035 de 1.035 ocorrências.
5. **Os ataques são atores de efeito criados pelo script**, com área de colisão circular recalculada a cada quadro e multiplicada pela escala do ator.
6. **Bosses mudam de padrão por dois gatilhos:** percentual do medidor (o limiar mais comum é 30%) e número de Pokémon presentes na luta.
7. **Interrupção existe via código de estado:** com estado 1 o ataque é cancelado no disparo; com estado 3 os deslocamentos levam o dobro do tempo.
8. **Guardian Signs não segue esse modelo.** Só 38 dos 1.695 scripts usam o módulo de captura, e são roteiros de cena. O combate de Guardian é nativo e dirigido por tabelas.
9. **Ficaram sem resposta:** janela de invulnerabilidade, fórmula de dano, semântica das tabelas de Guardian e protocolo de rede.

## 2. Método reproduzível

Ambiente: Python 3 com `ndspy`, `capstone` e, para a parte dinâmica, `py-desmume` (rodar com `SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy`). Convenção de endereços igual à da F01 (`A:` Almia, `G:` Guardian).

```sh
# tabelas de nativas e ranking
python fable-review/native_tables.py /private/code/almia 210ced8 2044c9c /private/almia_natives.json 0 1
python fable-review/native_tables.py /private/code/guardian 20c20cc 2065a80 /private/guardian_natives.json 2 3
python fable-review/native_profile.py /private/Almia-FSB-raw/battle /private/code/almia 1 30 0=208e334 1=2141038
python fable-review/gs_capture_scripts.py /private/Guardian-Scripts /private/Guardian-Capture-Scripts
python fable-review/native_profile.py /private/Guardian-Capture-Scripts /private/code/guardian 3 30 0=20a96b0 7=211c9c8 8=211c608 15=211c610

# leitura local de tratadores e de scripts (saída privada)
python fable-review/handlers_compact.py /private/code/almia 1 /private/almia_top30.json
python fable-review/fsb_disasm.py /private/Almia-FSB-raw/battle/pokemon__p012.fsb --summary
python fable-review/fsb_pattern.py /private/Almia-FSB-raw/battle/pokemon__p255.fsb /private/names.json
python fable-review/almia_pattern_stats.py /private/Almia-FSB-raw/battle

# medição em emulador privado
python fable-review/emu_drive.py /private/almia.nds --hook tit2=211e250 --hook vm=2044c9c run:1500 reset-stat run:600 stat:titulo
python fable-review/emu_drive.py /private/almia.nds --hook bat2=211f11c --hook vm=2044c9c load:/private/batalha.dst reset-stat run:1200 stat:batalha
python fable-review/emu_native_trace.py /private/almia.nds /private/batalha.dst 2045084 210ced8 1800 /private/Almia-FSB-raw /private/trace.json
python fable-review/trace_timeline.py /private/trace.json /private/names.json
```

O savestate de batalha é obtido com `emu_drive.py`: novo jogo, escolha do personagem e avanço de diálogo levam direto à captura de abertura. O módulo 0 de Almia não é registrado por chamada com constantes; o endereço da sua tabela (`0x0208E334`) foi lido da memória em execução. `Guardian-Capture-Scripts` sai de `gs_capture_scripts.py`, que separa os scripts que chamam o módulo 7. Os rótulos que dei às nativas de Almia estão em `fable-review/almia_native_labels.json`; são nomes meus, não do jogo.

Saídas de `handlers_compact.py`, `funcs_compact.py`, `private_listing.py`, `fsb_disasm.py`, `fsb_pattern.py` e dos traços do emulador descrevem código ou scripts do jogo: ficam só na máquina local.

Graus de confiança: os mesmos da F01.

## 3. A duração real do tick

| Medição | Título | Batalha real |
|---|---|---|
| Janela | 600 quadros | 1.200 e 1.800 quadros |
| Atualização da cena | 1 por quadro em 600 de 600 | 1 por quadro em todas |
| Passos do interpretador | nenhum em 1.500 quadros (não há script rodando) | 2 ou 3 por quadro, de 3 objetos de script |
| Passos por objeto | — | 1 por quadro: 1.800, 1.800 e 1.740 passos em 1.800 quadros |
| Duração pedida × observada | — | deslocamento com duração 60 consultado por 61 quadros seguidos, 2 vezes |

**Diferença entre título e batalha:** a cadência é a mesma, uma atualização por quadro. A única diferença é que no título nenhum script está ativo.

**Conversão:** o DS exibe cerca de 59,8 quadros por segundo. Portanto 8 ticks ≈ 0,13 s; 30 ≈ 0,5 s; 40 ≈ 0,67 s; 60 ≈ 1 s; 80 ≈ 1,34 s. Confiança alta para Almia. Guardian não foi medido em execução; o interpretador é o mesmo, mas a cadência da cena não foi conferida.

## 4. Máquina virtual

Estrutura do objeto de script: contador de programa, pilha de dados, pilha de chamadas, base de variáveis locais, registrador de resultado e contador de espera. Lido em `A:arm9+0x44C9C`; `G:arm9+0x65A80` tem a mesma forma.

| Opcode | Função |
|---|---|
| `0x01` | chama nativa (argumentos no segundo byte; módulo = ID ÷ 1024, índice = ID mod 1024) e guarda o resultado |
| `0x02` | pausa: espera N ticks (embutido ou da pilha) ou cede um tick |
| `0x03`, `0x04` | chama sub-rotina local (deslocamento curto ou em palavra seguinte) |
| `0x05` | chama rotina de outro script (importação) |
| `0x06` | retorna, com ou sem valor, descartando N argumentos |
| `0x07`, `0x0F` | reserva locais; descarta N valores |
| `0x08` | desvios: incondicional, se verdadeiro, se falso, as duas formas que também cedem o tick (laço de espera), E e OU em curto-circuito, comparação de caso |
| `0x0A` | desvia se o topo da pilha é igual a uma constante pequena |
| `0x0B`, `0x0C`, `0x0D` | lê local; grava, soma ou subtrai em local; copia valor da pilha |
| `0x10`, `0x11` | empilha constante de 16 ou 32 bits |
| `0x12` | empilha o resultado da última chamada |
| `0x13`, `0x19` | empilha endereço de dado global do script ou de dado embutido no código |
| `0x14` | aritmética e lógica: soma, subtração, multiplicação, divisão, resto, e, ou, ou-exclusivo, negações |
| `0x16` | comparações: igual, diferente, maior, menor, maior ou igual, menor ou igual |
| `0x18` | deslocamentos de bits |
| `0x1A`, `0x1B` | lê e grava memória de 1, 2 ou 4 bytes, com índice opcional |
| `0x15`, `0x17`, `0x1C` | caem em rotina de erro |

Os registros de 12 bytes do contêiner são exportações: hash do arquivo, hash do nome e ponto de entrada em palavras desde o início do arquivo (subtraindo as 8 do cabeçalho). Isso fecha a dúvida da F01. Os scripts de Pokémon de batalha exportam três rotinas, que as mensagens de depuração do próprio script tratam como inicialização, processamento e término. O laço de espera típico é "chama predicado; empilha resultado; desvia cedendo o tick".

## 5. As 30 nativas mais usadas

### 5.1 Almia — scripts de batalha

549 scripts, 112.417 chamadas, 78 nativas distintas. Os argumentos são contados a partir do topo da pilha; "ator" é o número da vaga do Pokémon ou do efeito. Tratadores em `A:arm9` (módulo 0) e `A:ov01` (módulo 1).

| # | ID | Arg. | Chamadas | Efeito | Evidência | Confiança |
|---:|---|---:|---:|---|---|---|
| 1 | `0x0020` | 2 | 10.128 | multiplica dois valores em ponto fixo 20.12 | `arm9+0x4666C` | Alta |
| 2 | `0x0024` | 1 | 7.310 | inteiro aleatório em [0, n) | `arm9+0x46720` | Alta |
| 3 | `0x040F` | 3 | 7.233 | troca a animação do ator (animação, variante) | `ov01+0xDCF4` → `arm9+0x12114` | Alta; significado dos ids, Média |
| 4 | `0x0407` | 4 | 5.624 | move o ator em linha reta até (x, y) em N ticks; 0 teleporta | `ov01+0xDAAC` → `arm9+0x11AB0`; conferido em execução | Alta |
| 5 | `0x0427` | 1 | 5.150 | lê a posição x do ator | `ov01+0xE480` | Alta |
| 6 | `0x0428` | 1 | 5.148 | lê a posição y do ator | `ov01+0xE4A0` | Alta |
| 7 | `0x0450` | 1 | 5.064 | cosseno por tabela (65.536 = uma volta) | `ov01+0xEB04` | Alta |
| 8 | `0x044F` | 1 | 5.064 | seno por tabela | `ov01+0xEAE0` | Alta |
| 9 | `0x0003` | 3 | 4.669 | mensagem de depuração; sem efeito no jogo | `arm9+0x46654` | Média |
| 10 | `0x044A` | 1 | 4.542 | toca som (ids 11–143) em canal próprio | `ov01+0xEA10` → `arm9+0x34C44` | Média |
| 11 | `0x0426` | 1 | 4.494 | lê o código de estado do Pokémon (campo +0x18C) | `ov01+0xE460` | Alta; significado de 1 e 3, Média |
| 12 | `0x042E` | 1 | 4.287 | predicado: deslocamento em curso | `ov01+0xE5DC` | Alta |
| 13 | `0x0406` | 4 | 4.060 | cria um ator de efeito (tipo, x, y, parâmetro) e devolve seu número | `ov01+0xDA1C` | Alta |
| 14 | `0x0418` | 3 | 3.584 | gira até um ângulo pelo caminho mais curto, a um passo por tick; passo 0 é imediato | `ov01+0xDF98` → `arm9+0x12990` | Alta |
| 15 | `0x002B` | 1 | 3.412 | aleatório em [−a/2, +a/2) | `arm9+0x467A4` | Alta |
| 16 | `0x0416` | 4 | 3.131 | interpola dois fatores do ator em N ticks; esses fatores multiplicam a área de colisão (escala) | `ov01+0xDF2C` → `arm9+0x12A3C` | Alta (interpolação); Média-alta (escala) |
| 17 | `0x0403` | 1 | 2.380 | pré-carrega recurso de som (ids 71–137) | `ov01+0xD93C` → `arm9+0x34870` | Média |
| 18 | `0x003C` | 1 | 2.106 | converte ponto fixo em inteiro | `arm9+0x46920` | Alta |
| 19 | `0x0419` | 1 | 2.068 | encerra o giro e fixa a direção | `ov01+0xE050` → `arm9+0x1287C` | Média-alta |
| 20 | `0x0417` | 3 | 1.986 | interpola um byte do ator em N ticks | `ov01+0xDF60` → `arm9+0x129F4` | Média; que seja transparência, Baixa |
| 21 | `0x0431` | 1 | 1.968 | predicado: animação em curso | `ov01+0xE64C` → `arm9+0x12AFC` | Média-alta |
| 22 | `0x040E` | 3 | 1.795 | efeito temporizado (valor, ticks); aparece com som de salto e em projéteis em arco | `ov01+0xDCBC` → `arm9+0x12860` | Média |
| 23 | `0x0451` | 4 | 1.757 | ângulo entre dois pontos | `ov01+0xEB30` → `arm9+0x610F4` | Alta |
| 24 | `0x0409` | 3 | 1.698 | movimento contínuo numa direção (ângulo, velocidade) | `ov01+0xDB64` → `arm9+0x11C90` | Alta |
| 25 | `0x042B` | 1 | 1.424 | lê o ângulo do ator | `ov01+0xE530` | Alta |
| 26 | `0x0400` | 1 | 1.397 | pede um recurso por id (4–284) à cena | `ov01+0xD8B8` | Baixa |
| 27 | `0x0414` | 1 | 1.174 | desativa ou oculta ator ou efeito | `ov01+0xDE7C` | Baixa |
| 28 | `0x041A` | 3 | 1.167 | passa a encarar um ponto (x, y) | `ov01+0xE078` → `arm9+0x12894` | Média-alta |
| 29 | `0x044C` | 1 | 1.098 | toca som (ids 4–492) alternando dois canais | `ov01+0xEA60` → `arm9+0x34CF4` | Média |
| 30 | `0x041C` | 3 | 1.039 | marcador temporizado no Pokémon (tipo, ticks) | `ov01+0xE100` → `ov01+0xAEA8` | Alta (temporizador); Média (é o aviso visual) |

Fora das 30, mas decisivas para bosses: `0x0425` devolve o percentual de um medidor do ator, atual × 100 ÷ máximo (`ov01+0xE3A8`, Alta); `0x043A` conta quantas das 8 vagas de Pokémon estão ativas (`ov01+0xE73C`, Alta); `0x0432` é o predicado de giro em curso; `0x0415` prende um efeito a um dono; `0x0429` e `0x042A` extrapolam a posição de um ator alguns ticks à frente.

### 5.2 Guardian Signs — módulo de captura

38 scripts (ACF 1299–1338), 12.296 chamadas, 223 nativas distintas. Tratadores em `G:ov03`; tabela do módulo 7 em `G:ov03+0x4C908`. As posições são pixels inteiros e os atores vão de 0 a 31.

| # | ID | Arg. | Chamadas | Efeito | Evidência | Confiança |
|---:|---|---:|---:|---|---|---|
| 1 | `0x1C48` | 2 | 713 | chama um método do ator com um valor ou máscara | `+0x332C0` | Baixa |
| 2 | `0x1CC4` | 2 | 397 | abre texto (banco, índice 1–468) | `+0x34F18` | Média |
| 3 | `0x1C4D` | 1 | 367 | chama um método do ator sem argumentos | `+0x333E0` | Baixa |
| 4 | `0x1C52` | 2 | 338 | define a direção do ator | `+0x334E8` → `arm9+0x10968` | Média-alta |
| 5 | `0x1C3D` | 4 | 333 | move o ator até (x, y) em N quadros (4–1.440) | `+0x32EC8` | Média-alta |
| 6 | `0x1C5C` | 3 | 331 | interpola um valor 0–31 do ator em N quadros | `+0x33768` | Média |
| 7 | `0x1CC8` | 4 | 322 | janela de texto ligada a um ator | `+0x34FF0` | Média |
| 8 | `0x1C3F` | 5 | 322 | movimento com um parâmetro extra | `+0x32FA8` | Média |
| 9 | `0x1CC9` | 0 | 309 | predicado: texto ainda aberto | `+0x35050` | Média |
| 10 | `0x1C64` | 3 | 301 | gira o ator em graus ao longo de N quadros | `+0x33910` | Média-alta |
| 11 | `0x1C00` | 1 | 301 | inteiro aleatório em [0, n) | `+0x321DC`; código idêntico ao de Almia | Alta |
| 12 | `0x1C3E` | 5 | 286 | movimento que espelha as coordenadas conforme um bit do ator | `+0x32F20` | Média |
| 13 | `0x1C5B` | 3 | 274 | interpola a escala (4.096 = 1,0) em N quadros | `+0x33740` | Média-alta |
| 14 | `0x1C53` | 1 | 260 | encerra o deslocamento em curso | `+0x33518` | Média |
| 15 | `0x1C42` | 1 | 254 | predicado: deslocamento em curso | `+0x33098` | Média-alta |
| 16 | `0x1CBF` | 1 | 248 | toca som (ids 24–453) | `+0x34E88` → `arm9+0x2208C` | Média |
| 17 | `0x1C44` | 4 | 241 | posiciona o ator com um terceiro valor | `+0x330E8` | Baixa |
| 18 | `0x1C4F` | 1 | 234 | chama um método do ator | `+0x33478` | Baixa |
| 19 | `0x1CCB` | 1 | 230 | fecha ou avança o texto do ator | `+0x3507C` | Baixa |
| 20 | `0x1C73` | 7 | 227 | cria um efeito visual (id, x, y e outros) | `+0x33BF4` | Média |
| 21 | `0x1C02` | 3 | 220 | esmaecimento de tela (tela, quadros, modo) | `+0x32230` → `arm9+0x22538` | Média-alta |
| 22 | `0x1C03` | 1 | 185 | predicado: esmaecimento em curso | `+0x3224C` | Média-alta |
| 23 | `0x1C0A` | 0 | 173 | lê um bit de um registro global | `+0x32464` | Baixa |
| 24 | `0x1C5E` | 4 | 158 | efeito temporizado com amplitude (tremor) | `+0x337C4` | Baixa |
| 25 | `0x1C4A` | 6 | 154 | cria um efeito visual (variante) | `+0x33344` | Média |
| 26 | `0x1C55` | 2 | 154 | define um parâmetro de 1 a 5 do ator | `+0x335D4` | Baixa |
| 27 | `0x1C83` | 5 | 152 | ação com ponto e dois parâmetros | `+0x3408C` | Baixa |
| 28 | `0x1C5F` | 1 | 149 | encerra um efeito temporizado | `+0x337F4` | Baixa |
| 29 | `0x1C01` | 3 | 137 | esmaecimento de tela (par de `0x1C02`) | `+0x32214` → `arm9+0x224F0` | Média-alta |
| 30 | `0x1C7E` | 3 | 134 | predicado composto de distância e ângulo | `+0x33F6C` | Baixa |

**Leitura:** é vocabulário de direção de cena (texto, esmaecimento, mover, girar, escalar), não de inteligência de combate. Os padrões de Guardian estão no código nativo, no despachante de 27 comandos de `CCapturePokemon` visto na F01, e em tabelas: `ETDT` (257 arquivos, 31.341 registros de 32 bytes), `ELDT` (61), `LPDT` (38) e `CPDT` (18). A semântica dessas tabelas não foi decodificada.

## 6. Padrões de três Pokémon (Almia)

Os três scripts têm a mesma arquitetura: a rotina de processamento chama, em laço, uma tabela de ações; cada ação devolve a próxima. Uma biblioteca comum de rotinas de deslocamento se repete entre scripts.

**Regras comuns observadas**

- Direção de passeio: sorteia um ângulo, projeta o destino e aceita se cair dentro da arena (±96 px por ±48 px em torno do centro); tenta 4 vezes e, se falhar, ruma ao centro.
- Um passeio comum dura 80 ticks, ou 160 quando o código de estado é 3.
- Toda rotina de disparo começa lendo o estado; se for 1, retorna sem criar o efeito.

### 6.1 Bidoof (comum, corpo a corpo) — script p173

Tabela de 14 ações. Não cria efeitos: o ataque é a própria animação.

| Fase | O que acontece | Duração |
|---|---|---|
| Deslocamento | dois passeios seguidos | 80 ticks cada |
| Aviso | som e marcador tipo 0 | 30 ticks |
| Ataque | animação de ataque, estágio 1 | até a animação terminar |
| Recuperação | animação de ataque, estágio 2 | até a animação terminar |
| Deslocamento | espera variável e dois saltos com arco | metade e um terço da duração de passeio |
| Espera | parado | 50 ticks |

### 6.2 Pikachu (ataque à distância) — script p012; variante p309 observada em execução

Ciclo de 10 ações; o processamento começa na ação 0 ou 1 por sorteio.

| Fase | O que acontece | Duração |
|---|---|---|
| Deslocamento | passeio de 64 a 76 px | 80 ticks |
| Aviso A | som e marcador tipo 0 | 30 ticks, junto com a preparação |
| Preparação A | animação parada | 40 ticks |
| Ataque A | animação de ataque; após 16 ticks cria 3 projéteis em leque (0° e ±120°) a 3 px por tick, com escala 0,5 | 16 + 16 ticks |
| Recuperação A | segundo estágio da animação | até terminar |
| Espera | parado | sorteio de 0 a 29 ticks; em outros passos, 30 fixos ou 50 mais sorteio |
| Aviso B | som e marcador tipo 1 | 30 ticks |
| Preparação B | vira para um ponto sorteado e trava a direção | 40 ticks |
| Ataque B | animação por 60 ticks; depois um projétil cruza 50 × 30 px em 30 ticks, em arco, no quadrante para onde o Pokémon olha | 60 + 30 ticks |

Conferência em execução (variante da abertura): a sequência marcador, virar para ponto, travar direção, animação de ataque e criação de efeito aparece no traço nessa ordem, e os deslocamentos duram exatamente o valor pedido.

### 6.3 Drapion (boss) — script p255

37 ações em cinco blocos: 0–12, 20–25, 40–45, 60–65 e 80–85.

| Mecanismo | O que acontece | Confiança |
|---|---|---|
| Escolha do bloco | na ação 0 o script conta os Pokémon ativos: 1 fica no bloco base; 2, 3, 4 e 5 ou mais vão para 20, 40, 60 e 80 | Alta |
| Gatilho de medidor | no bloco base, ao fim de cada ação, se o medidor estiver em 30% ou menos a próxima ação é a 12 | Alta (regra); Média (qual medidor) |
| Ação 12 | reposiciona, avisa e chama duas vezes uma rotina de anéis maior (80 pontos de criação, a 24 e 32 px do corpo) | Alta (estrutura) |
| Rajada | 3 projéteis em leque estreito, um a cada 4 ticks, na diagonal do quadrante para onde olha; a rotina é chamada duas vezes | Alta |
| Chuva | espera 50, avisa, e cria 4 efeitos em pontos sorteados a cada 20 ticks | Alta |
| Anel | espera 64, anima e cria 48 projéteis em 9 ondas (8, 4 e 4, três vezes), uma a cada 8 ticks, a 16 e 24 px do corpo | Alta |
| Blocos 20 a 80 | um ataque, três ou quatro deslocamentos e uma espera de 20 a 50 ticks | Alta |

Com mais Pokémon na arena, o boss usa ciclos mais curtos e simples.

## 7. Hitboxes, alvo, interrupção, invulnerabilidade e fases

| Tema | Fato confirmado | Hipótese | Confiança |
|---|---|---|---|
| Área de colisão do efeito | A cada quadro, `A:ov01+0xA41C` lê do registro do tipo de efeito um deslocamento (2 bytes com sinal) e um tamanho (1 byte), multiplica pela escala do ator, gira pelo ângulo quando o registro pede, soma à posição e guarda centro e raio no ator (+0x430 a +0x438) | É o círculo testado contra a linha do jogador | Alta (cálculo); Média (uso) |
| Tamanho por script | Como o raio é multiplicado pela escala, o script muda o alcance de um golpe com a nativa de escala | — | Alta |
| Dados por tipo | `BattleEffect` tem 288 tipos e 16 campos; `BattlePokemon` tem 500 linhas e 21 campos | Uma coluna de `BattleEffect` (valores 8, 16, 20) é o raio; duas outras (16 e 8) formam uma caixa; em `BattlePokemon` a segunda coluna (66, 645, 22.000 para Bidoof, Pikachu e Drapion) é o máximo do medidor | Baixa a Média |
| Formas disponíveis | O ARM9 tem classes de primitiva para linha, retângulo, quadrilátero, esfera e triângulo | São as formas de colisão | Média |
| Seleção de alvo | Nos 346 scripts de Pokémon não há leitura de posição com a vaga 0 (0 ocorrências) nem uso das nativas de extrapolação (0 arquivos). As direções vêm do próprio ângulo, de pontos sorteados e do centro da arena | Os golpes são padrões espaciais, não perseguem o jogador | Alta para o que foi buscado |
| Aviso | O marcador temporizado aparece em 336 de 346 scripts, sempre com 30 ticks; tipos 0, 1 e 2 em 611, 319 e 105 ocorrências | Os tipos distinguem a natureza do golpe | Alta (contagem) |
| Interrupção | Comparação do estado com 1 em 869 pontos (cancela o disparo) e com 3 em 3.539 pontos (dobra a duração do passeio). O campo é gravado por rotina das classes `CBattleAssist…` (`A:ov01+0x99C4`) | 1 = imobilizado, 3 = lento, aplicados pelos Poké Assists | Alta (mecanismo); Média (nomes) |
| Invulnerabilidade | Não medido. Na captura de abertura a energia do jogador não mudou em 5.882 quadros com a caneta na arena | Essa luta é um tutorial sem dano | — |
| Fases de boss | A nativa de percentual aparece em 20 de 346 scripts. Limiares: 30 em 24 pontos; 40 e 50 em 6 cada; 80 em 4; 35, 55, 60, 65, 70, 75 e 85 em 1 a 3 | — | Alta |
| Variantes por grupo | A contagem de Pokémon ativos é usada por 121 scripts; 41 têm blocos de ação a partir de 20 | — | Alta |
| Scripts em execução | Na luta medida rodavam três objetos de script; dois foram identificados pelos bytes: um de sequência e um de Pokémon | — | Alta |

## 8. Missões cooperativas (Guardian)

| Tema | Fato confirmado | Hipótese | Confiança |
|---|---|---|---|
| Vitória e derrota na captura | Mantém-se o mapa da F01: Normal pede Win quando não restam alvos e Lose por um predicado do jogador | Derrota = energia zerada | Alta (transição); Média (condição) |
| Solo × co-op | Um byte do contexto (+0x4F) vale 0 no contexto solo e 1 no cooperativo | — | Alta |
| Entrada de jogador | O estado `Intrusion` só é pedido em co-op e depende de outro byte do contexto (+0x31). Esse byte é copiado de uma estrutura recebida pela cena sem fio (`G:arm9+0x47EA0`), a mesma rotina que copia +0x30, +0x4E e +0x4F. O próprio estado o limpa | `Intrusion` é a entrada de um parceiro numa captura em andamento | Alta (cópia e limpeza); Média (significado) |
| Sincronização | A cópia acima mostra estado replicado byte a byte para o contexto local | O modelo é de estado compartilhado, não de troca de comandos | Baixa |
| Ativação de boss | `CFieldTargetObjectBossZone` redefine só três métodos curtos (36 a 48 bytes) da classe base | É uma zona marcadora; o disparo da luta fica em outro lugar | Alta (estrutura) |
| Tempo limite | Busca por divisão por 100 junto da leitura do campo +0x06 em `arm9` e `ov02` não achou nada | O formato MMSS da F01 continua sem confirmação em código | — |
| Protocolo | Nada novo | — | — |

## 9. Aplicações originais para o PokéRanch

Tudo abaixo é desenho próprio. Cada item indica se parte de fato confirmado ou de hipótese.

**IA geral**

1. Ação como rotina cooperativa com `esperar(n)` e laços "espere enquanto predicado". *Fato:* é o formato que sustenta 346 padrões com cerca de duas dúzias de instruções.
2. Tabela de ações em ciclo, cada ação devolvendo a próxima. *Fato.*
3. Passeio por sorteio com limite de arena, 4 tentativas e retorno ao centro. *Fato.* Barato e sem pathfinding.
4. Códigos de estado que o roteiro consulta em pontos fixos: cancelar antes do disparo, dobrar a duração do deslocamento. *Fato.* Dá interrupção previsível sem matar o roteiro.

**Dojo de ação**

5. Regra única de aviso: todo golpe tem um marcador de 0,5 s. *Fato:* 1.035 de 1.035.
6. Preparação de 0,67 s a 1 s entre aviso e golpe; recuperação até a animação acabar. *Fato nos três scripts lidos.*
7. Golpe como ator de efeito com círculo de colisão ligado à escala. *Fato.* Crescer o sprite cresce o alcance, e o jogador lê isso na tela.
8. Golpes como desenhos no espaço (leque, anel, diagonal, chuva), não como mira no jogador. *Fato para Almia.* Favorece leitura e esquiva.

**Bosses**

9. Limiar de medidor que troca a próxima ação, com 30% como padrão. *Fato.* Um único gatilho visível vale mais que muitas fases ocultas.
10. Variante por contexto: com aliados em campo, ciclo mais curto. *Fato.* No PokéRanch o mesmo eixo pode ser o número de jogadores.
11. Dificuldade por padrão e janela, nunca por vida inflada. *Recomendação; coerente com os fatos 5 a 10.*

**Dungeons, expedições e raids**

12. Direção de cena por roteiro separado do combate (texto, esmaecer, mover, escalar). *Fato em Guardian.* Entradas de boss e eventos de sala usam o vocabulário de cena; a luta usa o de combate.
13. Entrada tardia de jogador como estado explícito, com começo e fim. *Hipótese apoiada em estrutura.* Evita casos especiais espalhados.
14. Zona de boss como marcador simples no mapa, com a regra de ativação no sistema de missão. *Fato estrutural.*
15. Co-op por estado compartilhado pequeno e explícito. *Hipótese de baixa confiança;* tratar como escolha de projeto, não como lição comprovada.

## 10. Limitações

- A medição dinâmica cobre Almia, em uma luta. Guardian e Ranger (2006) não foram executados.
- A luta medida é a de abertura; não houve dano ao jogador, então invulnerabilidade e dano ficaram sem medida.
- Três scripts foram lidos por inteiro; as regras gerais vêm de contagens no conjunto dos 346.
- Os nomes dados às nativas são meus. Onde a confiança é Baixa, o efeito é só o que o tratador faz estruturalmente.
- Qual medidor a nativa de percentual lê (progresso da captura ou outro) não foi confirmado.
- As tabelas `ETDT`, `ELDT`, `LPDT` e `CPDT` de Guardian continuam sem semântica.
- Nada aqui descreve protocolo de rede.

## 11. Próximos experimentos

1. **Dano e invulnerabilidade em luta real.** Avançar o save até a primeira captura fora do tutorial e repetir a sonda de energia. Critério: registrar pelo menos 5 acertos e o menor intervalo entre eles.
2. **Decodificar `ETDT` de Guardian.** Ligar um arquivo a um Pokémon pelo despachante de 27 comandos. Critério: explicar todos os 16 campos de um registro e reproduzir uma trajetória.
3. **Rotular as nativas de confiança Baixa pela execução.** Traçar chamadas com seus argumentos e observar o efeito quadro a quadro. Critério: subir a Alta as 8 nativas de Almia que estão em Média ou Baixa.
