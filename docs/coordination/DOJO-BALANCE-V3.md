# PokéRanch — Dojo: turnos ativos, balanceamento V3

**Status:** concept refinado e cálculo de referência; não é implementação no jogo nem autorização de publicação. O mantenedor aprovou o estilo de turnos ativos e pediu balanceamento conforme os jogos. Preservar o Dojo autônomo e a chave atual; modo comandado separado. Não alterar main, Android, Firebase ou trabalho de Expedições/golpes úteis.

## 1. Fluxo e objetivo

1. Escolher um Pokémon individual e torneio/divisão; montar até quatro golpes válidos para espécie/forma e versão. Espécies com menos golpes (Magikarp etc.) não ganham movimentos inventados.
2. Início de cada rodada: mostrar intenção, área/alcance e preparação do adversário; jogador escolhe uma ação sem cronômetro. IA se compromete antes da escolha, sem ler o comando do jogador.
3. Resolver por prioridade real do golpe e velocidade efetiva; empate resolvido por sorteio reproduzível. Mostrar movimento/ataque na arena, colisão, dano, efeitos, recuperação e recargas. Aplicar condições de fim de rodada e mostrar HP numérico, estágios e estados.
4. Vitória por nocaute (ou regra de empate/limite anunciada em modo específico). A chave de torneio mantém quartas, semifinais e final. A medalha de campeão comandado pertence ao ID estável do residente; evolução preserva; não repetir nem conceder por lutas autônomas. Derrota não afeta a saúde/rotina persistente do rancho. 

## 2. Dados dos jogos e perfil de torneio

**Base proposta:** Gen IX, Scarlet/Violet; dados públicos versionados no [PokéAPI api-data, revisão b8b5ba7](https://github.com/PokeAPI/api-data/tree/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2) (dataset comunitário, não fonte oficial). Conferir biblioteca de learnsets que o Duet encontrou antes de importar; não instalar dependências externas sem necessidade. `especies.json` contém dex/tipos/formas; `velocidade.json` tem velocidade/peso; `golpes.json` é catálogo gráfico e não comprova que uma espécie aprende um golpe. Validar ID de forma, tipos, seis base stats, categoria, potência, precisão, prioridade, PP e efeitos do golpe por versão e método permitido. Para espécies fora de SV, usar repertório real de um jogo principal compatível, versionado e sinalizado como histórico; não inventar.

Padronizar todos no nível 50, IV31/EV0, Nature registrada (neutra se desconhecida). Não nivelar os base stats, nem criar multiplicadores de energia, amizade ou raridade. Perfil de torneio independente do save do rancho.

- HP = floor((2 × base + 31) × 50 / 100) + 60. Exceção Shedinja: 1 HP.
- Demais atributos = floor((floor((2 × base + 31) × 50 / 100) + 5) × multiplicador Nature), 1,1 / 0,9 / 1.
- Estágios de atributo -6…+6; s≥0: (2+s)/2; s<0: 2/(2-s). Estágios de precisão/evasão usam base 3 e diferença de etapas.
- Dano: B = floor(floor(22 × potência × ataque efetivo / defesa efetiva) / 50) + 2. Aplicar rolagem inteira 85…100%, STAB 1,5, produto dos tipos do defensor (0/0,25/0,5/1/2/4), críticos 1,5 e demais modificadores verificados, arredondando em etapas. Imunidade passa a zero antes do mínimo 1. Físico usa Atk/Def; especial SpA/SpD; golpe de status não tem dano direto. Calcular precisão por dados e estágios; nenhum dano de golpe que falhou, foi bloqueado ou errou a área. Crítico ignora redução de atributo do atacante e aumento defensivo do alvo, conforme mecânica de referência. A fórmula simplificada é inspirada na Gen IX, **não pretende ser bit a bit idêntica ao jogo**; antes de integrar comparar com casos de referência.
- Estados: paralisia reduz velocidade pela metade e pode impedir ação; imunidades Electric e Ground conforme origem; queimadura reduz dano físico pela metade e causa 1/16 HP por rodada; veneno regular 1/8, tóxico cresce em passos de 1/16; respeitar imunidades de tipo e habilidades. Confusão tem efeito específico, não bônus genérico. Alluring Voice só confunde quando alvo aumentou atributos no próprio turno. Golpes com efeitos ainda não implementados ficam indisponíveis, com explicação; não simular incorretamente.
- Habilidades passivas/itens: não ignorar passivas que mudem tipo/dano (Wonder Guard, Levitate etc.). Na prova de conceito, usar perfis em que não interferem. Antes do torneio geral, validar habilidades reais relevantes ou rotular explicitamente uma regra de sparring sem habilidades/itens para todos. Não copiar estado das batalhas para o rancho.

## 3. O que é adaptação do PokéRanch (não é mecânica canônica)

Uma ação por rodada, posição/alcance no grid e intenção inimiga visível. Golpes leves até potência 79: sem recarga; 80–99: 1 rodada; ≥100: 2 rodadas. Definir por metadata específica e exceções de status (Protect 2 rodadas); `readyAt = t + CD + 1`, sem decréscimo ambíguo. Golpes pesados de área explicitamente marcados, como Earthquake, exigem a próxima rodada de recuperação obrigatória do executor, simétrica para IA e jogador. É um parâmetro de protótipo a ajustar por playtest, não regra dos jogos principais. PP original consumido quando executado; falha por estado que impede execução não gasta PP.

Ações universais fora dos quatro golpes: defender (+3, reduzir dano recebido em 50%, não dá imunidade), esquivar/reposicionar (+3, mover uma célula dentro da arena **somente após acionar no timing correto** da preparação adversária). Revisão após feedback de 31/12 às 11h: não destacar casas seguras ou transformar a esquiva em clique garantido. Selecionar Esquivar consome a única ação; player precisa apertar no intervalo do golpe (janelas diferentes por golpe, cues visuais legíveis). Pressionar cedo/tarde falha sem movimento; mesmo com timing correto, se a nova posição continua coberta, sofre dano. Ataques rastreadores/que cobrem a área exigem estratégia de defesa/Protect. Nunca declarar esquiva automática contra ataques que ainda alcançam o Pokémon. Ajustar dificuldade no playtest; não depender de sorteio para a execução. Proposta de limite defensivo: três cargas compartilhadas, gasto 1, recuperar 1 após ação não defensiva; uma rodada entre ações defensivas. Protect mantém prioridade original +4 e bloqueio conforme golpe. Não substituir ataque real por ações inventadas. Sem combo gratuito. IA segue as mesmas regras; tem alternativas de golpes, não repetir o exemplo como roteiro fixo para todas as lutas.

## 4. Exemplo calculado — Minun vs Garchomp

Fonte de atributos e learnsets: [Minun (312)](https://raw.githubusercontent.com/PokeAPI/api-data/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2/pokemon/312/index.json), [Garchomp (445)](https://raw.githubusercontent.com/PokeAPI/api-data/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2/pokemon/445/index.json). Ambos têm Nature neutra, nível 50, IV31, EV0. Minun aprende Protect, Nasty Plot, Alluring Voice e Quick Attack em SV; Garchomp usa Earthquake e Dragon Claw. Elétrico contra Garchomp (Dragão/Terra) causa zero.

| Atributo | Minun | Garchomp |
| --- | ---: | ---: |
| HP | 135 | 183 |
| Ataque | 60 | 150 |
| Defesa | 70 | 115 |
| At. Especial | 95 | 100 |
| Def. Especial | 105 | 105 |
| Velocidade | 115 | 122 |

Earthquake causaria 242–288 HP (KO certo). Dragon Claw 97–115. Alluring Voice (Fada 80, especial, super eficaz 2×) causa 56–66 sem buff; com Nasty Plot +2 At. Especial =190, 110–130.

Traço determinístico com rolagens de dano de 94% e sem críticos:
| Rodada | Comando do jogador | Resolução | HP Minun / Garchomp |
| --- | --- | --- | --- |
| 1 | Protect | prioridade +4, bloqueia Earthquake | 135 / 183 |
| 2 | Nasty Plot | recuperação obrigatória de Garchomp (regra do Dojo); SpA +2 | 135 / 183 |
| 3 | Alluring Voice | Garchomp mais rápido usa Dragon Claw (108); Minun causa 122 | 27 / 61 |
| 4 | Protect | Earthquake disponível; Protect bloqueia | 27 / 61 |
| 5 | Alluring Voice | Garchomp recupera; Minun causa 122, KO | 27 / 0 |

Resultado plausível sob essas regras, não vitória garantida: críticos ou outras escolhas de golpes podem mudar a luta. O objetivo é demonstrar decisão, não forçar resultado. Outro exemplo independente de recargas: Minun contra Gyarados, Speed 115 >101; Thunderbolt (SV TM) STAB 1,5× e fraqueza 4× causa 168–196 HP contra 170 HP; rolagem 94% causa 184 e nocauteia. 

## 5. Divisões opcionais: como Magikarp pode conquistar medalha

Não igualar artificialmente os atributos. Proposta de divisões por soma dos base stats (BST), a calibrar por testes: ≤250, 251–400, 401–500, 501–600, ≥601 e Livre. Partidas pareadas pela faixa e dificuldade; Pokémon pode entrar em divisor superior de forma opcional. Medalha individual contém a divisão; vitória exige real combate, não concessão automática. Magikarp (BST 200) nível 50 HP95/Atk30/Def75/SpA35/SpD40/Vel100 aprende apenas Splash, Tackle e Flail no repertório SV; Splash não causa dano, Flail cresce em potência com HP baixo. Não inventar Water Gun ou ataque básico ofensivo sem learnset. Guard/Passo são comandos táticos universais; Magikarp contra Garchomp continua enorme desvantagem, e sua divisão deixa a conquista realista.

## 6. Critérios para primeiro protótipo

- Testar todos os tipos (incluindo 0× e 4×), STAB, dano físico/especial, etapas, velocidade e prioridade, PP, recarga e recuperação de ambos lados, precisão, dano residual, status e efeitos permitidos.
- Testar espécie/formas e learnsets reais; Magikarp (três golpes, Splash zero), status de passiva impeditiva, Pokémon fora SV e movimento sem implementação.
- Replay determinístico do exemplo; teste de estratégia errada (Earthquake nocauteia); IA não altera resposta após escolha.
- Verificar área e reposicionamento sem acerto fora do alcance, janela de timing correta/cedo/tarde, consumo de rodada e carga, ataques rastreadores/amplos e ausência de marcadores de casa segura; defesa não vira imunidade universal; derrotas/empates sem medalha. Campeão ganha medalha única por ID estável e categoria; preservada em save/reabertura/evolução; partidas IA continuam.
- Rodar simulação de partidas variadas com resultados e duração, calibrar intervalos e adversários sem mexer nos atributos oficiais. Só depois integrar torneio/bracket existente. Validar navegador, custo de renderização e persistência com dados sintéticos. Nenhum deploy antes de aprovação.

## Validação do recorte conceitual (31/12)

Uma simulação JavaScript independente em memória verificou legalidade dos oito golpes SV, PP, prioridade/velocidade, cooldown/recuperação, imunidades Ground/Ghost/Fairy, fraqueza dupla Electric contra Water/Flying e os HP de turno `[[135,183],[135,183],[27,61],[27,61],[27,0]]`. PP finais Minun: Protect 8, Nasty Plot 19, Alluring Voice 8, Quick Attack 30; Garchomp: Earthquake 8, Dragon Claw 14, Rock Tomb 15, Swords Dance 20. Teste da sequência proposta, não motor final implementado ou playtest. Próxima tarefa: protótipo jogável isolado, testes de integração e validação do mantenedor antes de qualquer publicação.

## Referências verificáveis

- [Guia de batalha oficial Pokémon Brilliant Diamond/Shining Pearl](https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/) e [glossário oficial Play! Pokémon](https://www.pokemon.com/us/play-pokemon/about/video-game-glossary).
- [Legends Z-A — mecânicas oficiais](https://legends.pokemon.com/pt-br/gameplay), referência de alcance e comandos, não fórmula dos turnos.
- [PokéAPI api-data, dataset fixado](https://github.com/PokeAPI/api-data/tree/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2), [Magikarp 129](https://raw.githubusercontent.com/PokeAPI/api-data/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2/pokemon/129/index.json), [Alluring Voice 914](https://raw.githubusercontent.com/PokeAPI/api-data/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2/move/914/index.json). Verificar termos de licença e proveniência antes de incorporar datasets.
- [Pokémon Showdown — referência independente de simulador](https://github.com/smogon/pokemon-showdown/blob/3d04c821e98f0eb57591433cd517e0a25963319e/data/moves.ts) (não oficial). Não copiar código sem verificar licença; validar a própria implementação.
