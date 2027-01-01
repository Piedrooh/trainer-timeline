# FABLE-REVIEW-04 — Missões, eventos, NPCs e estado persistente (Almia e Guardian)

Revisão F04 do Fable. Estudo e documentação apenas: nenhum arquivo do jogo, da engine, da `main`, da `beta`, do Firebase ou dos módulos dos Duets foi alterado.

- **Base:** `7850300` na branch `review/fable-ranger-systems`.
- **Método:** só análise estática das cópias locais do mantenedor. Nenhum emulador nesta rodada.
- **Cópias (SHA-1):** Almia `ca9c27752547e4d31fe5560265d9b7e09f9f83eb`, Guardian `4a59c624ec69c5fc4eb76b7653af47047e106567`.
- **Fica privado:** ROMs, código descompactado, scripts, listagens, textos e tabelas extraídas. Este relatório não reproduz enredo, diálogo nem script; traz endereços, contagens, formatos e exemplos inventados.

Convenção: `A:arm9+0x…` e `G:arm9+0x…` = RAM `0x02000000` + deslocamento; `A:ov00+0x…` = RAM `0x0211C9E0` + deslocamento. "Nativa `0x0881`" é o número da função que o script chama (módulo = número ÷ 1024).

## Conclusão

1. **Nos dois jogos a história é um número, não um mar de flags.** Um contador de progresso global decide quase tudo: em Almia ele é lido 5.208 vezes e comparado com 66 valores (0 a 75); em Guardian, 2.584 vezes em 412 scripts. O resto do estado são poucas dezenas de variáveis pequenas.
2. **Almia recalcula o mapa a cada entrada.** Cada mapa tem um script de entrada que lê o progresso e mostra, esconde e posiciona os NPCs. Por isso a consequência de uma missão "continua lá" ao sair e voltar: ela é refeita a partir do estado global, não guardada no mapa.
3. **Além disso, Almia guarda um registro persistente por ator.** Mostrar ou esconder um NPC, inimigo ou objeto grava 4 bits numa tabela indexada por tipo, mapa e índice, mesmo que o ator esteja em outro mapa. O carregador do mapa consulta a tabela logo depois de criar os atores.
4. **Objetivo de quest é consulta a esse registro.** "Limpar três obstáculos" é verificar se os três objetos deixaram de estar presentes. Não há contador de objetivo separado.
5. **Máquinas de estado curtas e de mão única evitam disparo duplo.** Quest de Almia: fechada → aberta → ativa → concluída, com asserções: não reabre concluída, não aceita com outra ativa, não conclui sem estar ativa. Missão principal: parada → iniciada → cumprida → relatada, na ordem.
6. **Só uma side quest ativa por vez em Almia.** Cancelar devolve a quest ao estado "aberta", sem perder a oferta.
7. **Almia normaliza o estado a cada capítulo.** A nativa que avança o progresso zera as 21 variáveis de cena, recalcula as variáveis derivadas só a partir do número novo e reposiciona o jogador por uma tabela. O estado de um capítulo é sempre reconstruível a partir do número.
8. **Pré-requisito é lógica de script, não campo de tabela.** Abrir uma quest depende de código: progresso mínimo, quest anterior concluída, quantidade de quests concluídas. Nunca de "visitou o lugar".
9. **Salvar é explícito.** Em Almia só dois pontos de script alcançam o código de gravação. Não há gravação no meio de um evento.
10. **Guardian usa a mesma ideia com outra organização:** progresso de 16 bits, 40 variáveis globais, uma tabela de 60 × 5 bytes e um byte de estado por quest. A ligação retângulo de evento → script e o gatilho de salvamento de Guardian ficaram sem resolver.

## Como reproduzir

Ferramentas novas em `fable-review/`. Todas leem uma extração privada e imprimem só endereços, números de nativa e contagens.

```
# Almia: quais objetos de estado cada nativa alcança
python fable-review/almia_native_targets.py /private/code/almia 208f304 0=208e334 2=208ce10
# Almia: famílias de script e pontos de entrada; leitura e escrita de estado por família
python fable-review/almia_script_census.py /private/Almia-FSB-raw
python fable-review/almia_story_stats.py /private/Almia-FSB-raw
# Almia: o que cerca aceitar (0x087f), concluir (0x08c8) e cancelar (0x08a7) uma quest
python fable-review/almia_quest_flow.py /private/Almia-FSB-raw --around 0x08c8
# Guardian: nativas por objeto global e estatísticas de estado
python fable-review/gs_native_targets.py /private/code/guardian /private/guardian_natives.json /private/guardian_profile.json
python fable-review/gs_story_stats.py /private/Guardian-Scripts
# Casos sintéticos (não dependem de nenhum jogo)
python fable-review/story_scenarios_check.py fable-review/story-scenarios.synthetic.json
```

Os perfis de nativa vêm de `native_profile.py` (F02), rodado nas pastas de script que não são de batalha. O papel de cada nativa abaixo foi lido no código do seu tratador, não deduzido do uso.

## 1. Dados × lógica executável

| O que | Almia | Guardian |
|---|---|---|
| Posição inicial de NPC, inimigo, objeto e retângulo de evento | dado (camadas do mapa) | dado (camadas de posicionamento) |
| Início de cada capítulo: texto, mapa e posição | dado: tabela de registros de 28 bytes indexada pelo progresso (`0x0208AC1C`) | não localizado |
| Missões cooperativas | — | dado (tabela QSTD, F01) |
| Quem aparece, onde e quando | lógica: script de entrada do mapa | lógica: scripts (famílias não nomeadas) |
| Condição de diálogo | lógica: script do NPC | lógica |
| Pré-requisito, oferta, objetivo, conclusão e cancelamento de quest | lógica: script da quest e da área | lógica; estado por quest em 1 byte |
| Avanço da história | lógica: scripts de capítulo | lógica: 43 scripts, uma chamada cada |
| Recompensa | número de recompensa passado por script; aplicação não rastreada | não rastreado |

Resumo: os jogos têm poucas tabelas de história. Quase toda regra é código de script que consulta um estado global pequeno.

## 2. Almia — estado persistente

### Fatos

Um ponteiro global (`0x0208F304`) leva ao contexto do jogo. 129 das 381 nativas de script o usam. Os objetos relevantes:

**Gerente de missão e quest (contexto +0x14A0)**

| Campo | Conteúdo | Nativas |
|---|---|---|
| byte +0 | fase da missão principal: 0 parada, 1 iniciada, 2 cumprida | `0x087a`/`0x0918` iniciar, `0x0963` cumprir, `0x091f` relatar (existe na tabela; nenhum script a chama diretamente) |
| byte +1 | há side quest ativa (0 ou 1) | `0x087f` aceitar, `0x08c8` concluir, `0x08a7` cancelar |
| byte +2 | número da missão atual (até 76) | `0x08c9` lê |
| byte +3 | quest ativa | `0x08a0` lê |
| palavra +4 | última missão relatada | — |
| palavra +8 | **progresso da história** (até 76) | `0x089b` lê; `0x0881` grava |
| bytes +0x14… | 62 bytes, um por quest: 4 bits de estado (0 fechada, 1 aberta, 2 concluída) e 1 bit "já aceita" | `0x0935` abrir, `0x0936` está aberta?, `0x089f` está concluída? |

**Variáveis (contexto +0x14B4)**

| Bloco | Tamanho | Uso | Nativas |
|---|---|---|---|
| A | 21 palavras | variáveis de cena; zeradas a cada avanço de progresso | `0x0883` lê, `0x0884` grava |
| B | 31 palavras | variáveis duráveis; várias são recalculadas a partir do progresso; a 27 e as 28–30 guardam 8 bits cada (flags pequenas) | `0x0885`/`0x0886`; bits: `0x093d`/`0x093e`, `0x0940`/`0x0941` |
| C | 11 palavras | rascunho da quest; zerado ao aceitar uma quest | `0x091d`/`0x091e` |

**Registro por ator (bloco global `0x020B26A0`, deslocamento +0x2988)**

- Chave: tipo (1 a 3) × mapa (441) × índice (até 48). Valor: 4 bits.
- O identificador usado nos scripts empacota os três: tipo nos 8 bits altos, mapa em 12 bits, índice em 12 bits.
- `0x0837` grava 3 e faz o ator aparecer; `0x0836` grava 1 e o remove. As duas gravam na tabela **mesmo quando o ator é de outro mapa**; só mexem no ator vivo se o mapa for o atual.
- `0x089c` devolve "presente" quando o valor é 3 ou 4.
- A rotina de montagem do mapa (`A:ov00+0x56F0`) chama o carregador de camadas e, em seguida, as funções de leitura e escrita dessa tabela e a de remover ator.

**Avanço de progresso** (`0x0881`, tratador `A:arm9+0x318B4`), nesta ordem: lê o registro do capítulo na tabela de 28 bytes, arma a troca de mapa com o mapa e a posição do registro, zera o bloco A, recalcula palavras do bloco B por limiares do número novo (`A:arm9+0x18E94`) e grava o progresso.

### Hipóteses

- O valor 4 do registro por ator é escrito pelo motor (ator criado por padrão e ainda presente). *Confiança média:* só vi quem lê.
- O bloco `0x020B26A0` inteiro faz parte do save. *Confiança média:* é o bloco de dados que 151 funções usam; não rastreei a serialização.
- O progresso só cresce. *Confiança média:* só scripts de capítulo gravam (44 chamadas, valores 3 a 68), mas não provei a ordem.

## 3. Almia — missões, quests e gatilhos

### Fatos

**Famílias de script** (3.283 scripts fora de batalha) e pontos de entrada:

| Família | Scripts | Pontos de entrada |
|---|---:|---|
| retângulo de evento | 1.410 | sempre 2: um corpo (mediana de 8 chamadas nativas) e um curto (mediana de 1) |
| NPC | 627 | 1 (22 têm 2) |
| mapa (entrada) | 441 | 1 |
| alvo de Pokémon, toque e objeto | 295, 181 e 91 | 1 a 3 |
| capítulo | 76 | 1 a 9 |
| quest | 62 | 1 a 7, a maioria de 3 a 5; três aparecem em quase todas (61, 60 e 59 de 62) |
| área | 41 | 1 ou mais |
| sistema | 2 | 34 e 21 |

O motor chama cada ponto de entrada por um hash do nome. Os nomes não estão nos arquivos.

**Quem lê e quem escreve** (scripts que usam / chamadas):

| Operação | Capítulo | Área | Quest | Mapa | NPC | Ret. de evento |
|---|---|---|---|---|---|---|
| lê progresso | 46 / 2.622 | 27 / 686 | 61 / 134 | 210 / 490 | 326 / 672 | 440 / 596 |
| lê variável | 35 / 606 | 24 / 106 | 11 / 18 | 168 / 447 | 92 / 235 | 335 / 559 |
| lê estado de quest | 7 / 45 | 18 / 302 | 59 / 335 | 41 / 147 | 64 / 130 | 2 / 4 |
| lê registro de ator | 2 / 10 | 2 / 4 | 18 / 94 | 60 / 94 | 11 / 11 | 1 / 1 |
| grava progresso | 44 / 44 | — | — | — | — | — |
| grava variável | 42 / 1.055 | 6 / 15 | 8 / 46 | 62 / 108 | 13 / 72 | 46 / 49 |
| abre quest | 14 / 65 | — | 60 / 74 | — | — | — |
| aceita quest | 1 / 1 | 17 / 61 | — | — | — | — |
| conclui / cancela quest | — | — | 61 / 61 e 60 / 60 | — | — | — |
| mostra / esconde ator | 47 / 6.560 e 6.962 | 17 e 14 | 50 e 59 | 165 e 109 | 1 | — |
| posiciona ator | 47 / 1.968 | 18 / 210 | 47 / 335 | 218 / 1.530 | 2 / 6 | — |

**Comparações com o progresso:** `<` 2.027, `==` 1.760, seleção por caso 907, `<=` 618, `>=` 271, `!=` 66, `>` 24. Predominam faixas ("antes do ponto N"), não igualdades.

**Ciclo da side quest**, lido no gerente e nos scripts:

1. *Abrir* (`0x0935`): falha por asserção se a quest já foi concluída. Chamado por capítulos e por um ponto de entrada das próprias quests que avalia condições, inclusive a contagem de quests concluídas.
2. *Aceitar* (`0x087f`): 62 pontos, quase todos em scripts de área. Exige nenhuma outra ativa e quest não concluída; marca ativa, guarda o número, liga o bit "já aceita" e zera o bloco C.
3. *Preparar o mundo:* um ponto de entrada da quest mostra os objetos e ajusta o NPC, inclusive em outro mapa, pelo registro por ator.
4. *Verificar objetivo:* ao falar com quem deu a quest, o script consulta `0x089c` para cada objeto.
5. *Concluir* (`0x08c8`): exatamente 1 vez em 61 dos 62 scripts. Exige quest ativa; grava estado 2. Em 41 dos 61 casos a janela de recompensa (`0x08fc`, com um número de recompensa de 1 a 42) está entre as 10 chamadas nativas anteriores.
6. *Cancelar* (`0x08a7`): 60 pontos, todos no ponto de entrada de "falar com quem deu"; 58 vêm logo depois de uma escolha do jogador. Zera a quest ativa e esconde os objetos; o estado volta a "aberta".

**Missão principal** (métodos do gerente): iniciar exige fase 0; cumprir exige fase 1; relatar exige fase 2 e guarda o número em "última relatada". Qualquer outra ordem cai em asserção. Os scripts chamam iniciar e cumprir (35 chamadas em 27 capítulos); o relato não é chamado por nativa direta.

### Hipóteses

- Dos dois pontos de entrada do retângulo, o curto é um teste ("vale disparar?") e o outro é o corpo. *Confiança média:* tamanhos e presença em 100% dos casos; não li o chamador.
- A recompensa é aplicada pelo motor a partir do número gravado pela janela. *Confiança baixa:* não rastreei.
- Desbloqueio de região é só progresso: a saída existe no mapa e o script do retângulo decide entre trocar de mapa e recusar. *Confiança média:* 440 scripts de retângulo leem o progresso; não identifiquei a nativa de troca de mapa.

## 4. Guardian

### Fatos

O estado fica num registro apontado por `0x020BD32C` (base + 4 × índice). 132 nativas o referenciam; 69 são usadas pelos scripts.

| Campo do registro | Conteúdo | Nativas | Uso |
|---|---|---|---|
| +0x00, bit 0 | bit de modo | `0x0cbd` lê | 1.814 chamadas em 118 scripts |
| +0x2E | capítulo (byte com sinal) | `0x0cc6` lê | 437 em 113 |
| +0x32 | **progresso** (16 bits) | `0x0cb9` lê; `0x0cb7` e `0x0cb8` gravam | lê: 2.584 em 412; grava: 43 em 43 |
| +0x1AD0… | 1 byte por quest: 4 bits de estado e 2 bits soltos | `0x103d` lê; `0x1040` liga um bit | 211 e 30 |
| +0x1B04… | 50 bytes | — | — |
| +0x1B36… | **40 variáveis** de 1 byte | `0x0c40` lê, `0x0c41` grava | 1.653 em 329; 855 em 65 |
| +0x1B5E… | **tabela 60 × 5** bytes | `0x0c42` lê, `0x0c43` grava | 6.624 em 202; 2.852 em 84 |
| +0x1C96… | 60 bytes (só recebem 1) | `0x0c46` lê, `0x0c47` grava | 1.254 em 22; 1.277 em 23 |

- 1.695 scripts decodificados; a maioria tem de 1 a 5 pontos de entrada (530 com 1, 377 com 2, 345 com 5).
- Comparações com o progresso: `==` 1.502, `>=` 769, `<` 165, `>` 101, `<=` 31, `!=` 15. Aqui predomina a igualdade.
- Cada script que grava progresso o faz uma única vez. `0x0cb7` recebe 31 valores distintos, de 3 a 44.
- Os valores gravados nas 40 variáveis vão de 0 a 5.

### Hipóteses

- A tabela 60 × 5 é espaço de variáveis por lugar: cada área usa a sua linha. *Confiança média:* é o bloco mais lido e o primeiro argumento cobre 0 a 59; não cruzei com os mapas.
- Os 60 bytes em +0x1C96 são marcas de "já aconteceu" (só recebem 1, em poucos scripts). *Confiança média.*
- O byte por quest segue o modelo de Almia (estado em 4 bits). *Confiança baixa:* só achei a leitura e um bit; quem muda o estado é o motor e não foi localizado.

## 5. As três perguntas extras

**Como eventos e recompensas evitam disparar duas vezes**

- *Fato (Almia):* a transição que paga é de mão única e protegida. Concluir exige "ativa" e leva a "concluída"; abrir recusa quest concluída; só há uma ativa. O script que paga só é alcançável no estado que a própria conclusão desfaz.
- *Fato:* eventos de história ficam atrás de comparações com o progresso, que o mesmo script avança.
- *Fato:* o avanço de capítulo zera as variáveis de cena, então um resto de estado não redispara cena antiga.
- *Hipótese:* não existe livro-razão de recompensas; a proteção é só a máquina de estados. Não achei nenhuma estrutura desse tipo, mas também não rastreei a aplicação da recompensa.

**Como NPCs mudam diálogo, posição, disponibilidade e comportamento**

- *Fato:* posição e presença vêm do script de entrada do mapa, por faixas de progresso (218 mapas posicionam atores; 165 mostram e 109 escondem).
- *Fato:* o diálogo é escolhido dentro do script do NPC: 326 de 627 leem o progresso, 92 leem variável, 64 leem estado de quest.
- *Fato:* a quest altera NPCs e objetos de outros mapas pelo registro por ator.
- *Hipótese:* comportamento (rota, animação) é trocado pelas mesmas nativas de ator dentro desses scripts; não classifiquei essas nativas.

**Como as consequências sobrevivem a sair e voltar**

- *Fato:* por dois mecanismos somados. O script de entrada refaz o mapa a partir do estado global; o registro por ator guarda o que foi mostrado ou escondido e é consultado na montagem do mapa.
- *Fato:* nenhum dos dois guarda estado "do mapa"; tudo está em estruturas globais pequenas.
- *Hipótese:* o motor também grava nesse registro quando o jogador remove um obstáculo; é o que o teste de objetivo das quests pressupõe.

## 6. Aplicações

### STORY-B (progressão multiquest V2)

- **Dois níveis de estado.** Um progresso de campanha monotônico mais estado por quest. Os jogos mostram que isso basta para uma campanha inteira. Flags de campanha entram como variáveis nomeadas e poucas.
- **Transições de mão única com recusa explícita.** `fechada → aberta → ativa → concluída`, e `ativa → aberta` no cancelamento. Cada transição fora de ordem devolve um motivo em vez de asserção. Isso cobre o caso "seleção de run desatualizado" da revisão R1: selecionar é uma transição e segue a mesma regra.
- **Livro-razão além da máquina de estados.** Os jogos não têm; o PokéRanch precisa, porque tem várias abas e rede. A máquina decide se pode pagar; o ledger garante que pagou uma vez.
- **Estado antes do efeito.** Gravar "concluída" e a entrada do ledger e só então emitir o aviso. Recarregar não reemite.
- **Pré-requisito avaliado, nunca por visita.** Um passo `avaliar desbloqueios` que percorre o catálogo com o estado atual. Entrar num mapa não abre nada.
- **Limite de quests ativas como parâmetro do catálogo.** Almia usa 1; o V2 quer várias. O limite vira dado testável.
- **Rascunho por tentativa.** Variáveis locais da quest zeradas ao aceitar, como o bloco C. Ajuda na identidade de tentativa da R1: cancelar e aceitar de novo começa limpo, com identificador novo.
- **Ponto de normalização.** Ao fechar um capítulo, recalcular o que é derivável do progresso e descartar variáveis de cena. Dá um critério para a continuidade monotônica da R1: depois do ponto, um snapshot com progresso maior e variáveis de cena vazias é legítimo; progresso menor não.

### FIELD-C (host e eventos)

- **Entrada de mapa como função pura do estado.** `montar(mapa, estado) → atores`. Chamar duas vezes dá o mesmo resultado; sair e voltar não exige guardar nada no mapa.
- **Registro por ator pequeno e global.** `mapa:ator → mostrado | escondido`, com precedência sobre a regra do mapa. Serve para objetos de quest e obstáculos removidos.
- **Objetivo como fato observável do mundo.** O host informa "ator X removido"; a progressão consulta. Evita contador paralelo que sai de sincronia.
- **Gatilho com duas partes.** Um teste curto e um corpo. O teste decide se dispara; o corpo roda uma vez por entrada, não por quadro. Portas pedem também a intenção (F03).
- **Diálogo por lista ordenada de variantes.** Primeira condição verdadeira vence; a última não tem condição.
- **Região bloqueada responde.** O mesmo gatilho devolve `transição` ou `recusa` com um texto; nunca silêncio.
- **Salvar só em ponto estável.** Fora de cena e fora de transição, como nos jogos.

## 7. Casos sintéticos

`fable-review/story-scenarios.synthetic.json` traz um catálogo inventado (4 quests, 2 mapas, 1 NPC, 2 gatilhos) e 16 cenários no formato dado / quando / então. `story_scenarios_check.py` é um modelo de referência de cerca de 100 linhas que confirma os 16. Não é protótipo nem deve ser importado: serve para provar que o esperado é coerente. Dois controles negativos foram rodados: com uma expectativa trocada o resultado cai para 15/16; sem o ledger e sem a guarda de estado, S07 e S14 falham.

| Cenário | O que fixa | Origem | Para |
|---|---|---|---|
| S01 | diálogo escolhe a primeira variante válida | §3, NPC | FIELD-C |
| S02 | entrar no mapa recalcula atores; repetir não muda | §2, script de entrada | FIELD-C |
| S03 | aceitar quest mostra objetos em outro mapa | §2, registro por ator | ambos |
| S04 | objetivos paralelos em qualquer ordem; concluir cedo é recusado | §3, passo 4 | STORY-B |
| S05 | objetivos em sequência recusam fato fora de ordem e repetido | recomendação | STORY-B |
| S06 | cancelar mantém a oferta e restaura o mapa | §3, passo 6 | ambos |
| S07 | segunda conclusão não paga | §5 e ledger | STORY-B |
| S08 | quest concluída não reabre nem é aceita de novo | §3, passo 1 | STORY-B |
| S09 | contagem de concluídas abre quest bônus; visita não abre | §3, passo 1 | STORY-B |
| S10 | fases da missão principal só andam em ordem | §3 | STORY-B |
| S11 | duas side quests ao mesmo tempo; a terceira espera | extensão nossa | STORY-B |
| S12 | portão pede gatilho, intenção e progresso | §3 e F03 | FIELD-C |
| S13 | gatilho de entrada dispara uma vez por entrada | recomendação | FIELD-C |
| S14 | salvar e recarregar mantém consequências e não reemite | §5 | ambos |
| S15 | progresso não volta | recomendação | STORY-B |
| S16 | rascunho da quest é zerado ao aceitar | §2, bloco C | STORY-B |

S05, S11, S13 e S15 são decisões de projeto nossas, não comportamento observado nos jogos.

## 8. Limitações

- **Só estático.** Nada aqui foi visto em execução nesta rodada. A única conferência cruzada com execução é antiga: os sete NPCs que a F03 viu na sala de aula batem com as chamadas de mostrar e esconder do script de entrada daquele mapa.
- **Save não rastreado.** Sei quais scripts alcançam a gravação em Almia, não o que é serializado nem em que ordem. Em Guardian nem o gatilho foi achado.
- **Recompensa:** localizei a janela e o número, não a aplicação.
- **Nomes dos pontos de entrada** são hashes; os papéis foram inferidos do conteúdo.
- **Guardian é mais raso que Almia:** os scripts não têm nome de família, a ligação retângulo → script continua em aberto desde a F01 e o ciclo de quest não foi reconstruído. O co-op não foi revisitado; vale o que está na F01 e na F02.
- **Falha e retomada:** o cancelamento de side quest está estabelecido. Falha de missão principal (derrota, tempo) e retomada não foram estudadas.
- **As contagens dependem do meu leitor de bytecode.** Ele cobre os scripts de história; a F01 registrou um resto de scripts de campo com palavras fora do conjunto de opcodes.
- **Nativas de troca de mapa, de rota e de animação de NPC não foram classificadas.**

## 9. Próximos passos

1. Com um save de campo (F05), observar o registro por ator mudando quando um obstáculo é removido e conferir o valor 4.
2. Rastrear a serialização do save de Almia para fechar o que persiste.
3. Classificar as nativas de troca de mapa e fechar "desbloqueio de região".
4. Em Guardian, cruzar a tabela 60 × 5 com os identificadores de área e achar quem escreve o estado de quest.
