# Concept 03 — PokéRanch: progressão viva (referência Stardew Valley)

> **Revisão B substitui as propostas de mochila, slots/peso, obstáculos artificiais e loja bloqueada por projeto.** Consultar [Revisão B — recompensas com função](CON-03-04-07-15-PROGRESSAO-VIVA-REV-B.md) como direção atual. Pesquisa e contexto abaixo preservados como histórico.

**Decisão em 01/01/2027:** Midas considerou os conceitos anteriores de quests e dungeons pouco engajantes e pediu utilizar o sistema de Stardew Valley. Não se trata de copiar o farm sim, nem de aumentar quantidade de mapas. A prioridade passa a ser o loop sistêmico que cria motivos para explorar, colecionar, treinar e voltar ao rancho. Concepts 01 e 02 ficam como histórico/insumos (não aprovados para publicação); não ampliar dezenas de dungeons neste momento. Documento de concept, não autorização para implementar, alterar Firebase, merge ou publicar.

## 1. Pesquisa: por que Stardew Valley funciona
O próprio [Dev Update #25](https://www.stardewvalley.net/dev-update-25/) e a [descrição oficial](https://www.stardewvalley.net/about/) destacam progressão através de mineração, coleta, pesca, combate, atividades do campo, profissões, receitas, ferramentas, vida social e áreas abertas por progressão não linear. O atrativo está na interdependência dessas atividades, não apenas em quests. O [changelog 1.5](https://www.stardewvalley.net/stardew-valley-1-5-update-full-changelog/) introduz uma grande região e pedidos especiais; o [changelog 1.6](https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/) acrescenta, entre outras recompensas, tickets de prêmio e maestria. Referências abaixo consultadas em 01/01/2027. Wiki é referência de mecânicas detalhadas, não documentação oficial de implementação.

| Sistema observado | Motivo de engajamento | Adaptação ao PokéRanch |
|---|---|---|
| [Minas](https://stardewvalleywiki.com/The_Mines): 120 andares; elevador de cinco em cinco; andares de recompensa; encontros e coleta | Uma sessão curta já rende recursos, mas avançar mais um trecho oferece novas possibilidades. | Uma expedição expansível, marcos persistentes, salas/loot variáveis, decisão de voltar ou continuar. Não copiar perda de itens, energia ou horário. |
| [Centro Comunitário e conjuntos](https://stardewvalleywiki.com/Bundles): conjuntos de atividades diversas dão recompensas e mudanças grandes como estufa e ônibus | Conecta sistemas, fornece metas de médio prazo e recompensa que muda o mundo físico. | Projetos voluntários do rancho; oficina, loja, áreas de convivência/expansão e acessos. Sem prédio deteriorado sinalizando abandono. |
| [Profissões](https://stardewvalleywiki.com/Skills), [Maestria](https://stardewvalleywiki.com/Mastery_Cave): atividades desbloqueiam receitas e especializações | O jogador fica melhor em sua atividade favorita; mudar de interesse não invalida o progresso. | Domínios de treinador (Exploração, Pesquisa, Treino e Convivência), progressão por feitos reais, não aumentar stats do Dojo automaticamente. Não bloquear funções essenciais em talentos permanentes. |
| [Ilha Gengibre](https://stardewvalleywiki.com/Ginger_Island), [nozes douradas](https://stardewvalleywiki.com/Golden_Walnut): exploração, puzzles, coleta e encontros dão recurso para novas áreas/serviços | Objetivos diferentes convergem e o mundo amplia fisicamente. | Achados de pesquisa úteis a projetos e novas passagens, opções por várias atividades; não reproduzir moeda ou quantidade exata. |
| [Museu](https://stardewvalleywiki.com/Museum) e [itens especiais](https://stardewvalleywiki.com/Special_Items_%26_Powers): descoberta única recompensa e abre funções | Colecionável tem contexto, valor e consequência. | Registro automático de relíquias e exposição opcional; recompensa para descobertas significativas. Compêndio vem como registro, não conteúdo principal. |
| [Bosque secreto](https://stardewvalleywiki.com/Secret_Woods), conhecimento do urso via nota | Segredo é descoberto com ferramenta/pista; a recompensa altera possibilidades do jogador. | Rumores e pistas que indicam passagem física por Dive/Dig/Cut; encontrar por exploração, compatibilidade real do companheiro. |
| [Pedidos especiais](https://stardewvalleywiki.com/Special_Orders) e [amizades](https://stardewvalleywiki.com/Friendship): histórias, eventos pessoais e recompensas/receitas | NPCs e locais tornam-se relevantes, existem diferentes razões para jogar. | Visitantes recorrentes com pedidos autorais, diálogos e desbloqueios. Sem decay de amizade, presentes obrigatórios, calendário perdido ou prazo compulsório. |

Não copiar ativos, textos, elementos de narrativa ou interface exata; apenas padrões de design. Não transformar em Stardew clone, não impor agricultura diária, horário de dormir, cobrança de saúde de Pokémon, energia, fome, morte ou perda de coleção. Não iniciar milhares de quests para preencher a ausência de loop.

## 2. A mudança principal: três horizontes de objetivo

**Curto prazo (minutos):** escolher um Pokémon; explorar um trecho, encontrar minério/recurso, descobrir sala rara, lutar no Dojo, cumprir pedido, conhecer outro residente; ganhar algo palpável e tomar uma decisão.

**Médio prazo (sessões):** juntar recursos ou moeda fictícia, escolher um projeto, melhorar a mochila de expedição, comprar decoração ou liberar um serviço. O progresso de todos os caminhos conta; não obrigar uma única rota a todos.

**Longo prazo:** expandir a área de convivência, abrir regiões físicas inéditas, chegar ao fundo de uma dungeon, tornar-se mestre em uma atividade, completar projetos e conquistar títulos por desafios. Cada desbloqueio muda o que é possível fazer.

**Loop central:** sair do rancho com um objetivo escolhido → obter recursos/achados, recompensas e vínculo jogando → decidir usar, vender, pesquisar ou reservar → investir em melhorias reais/decoração/novas áreas → voltar com novas possibilidades. A quest é um estímulo a esse loop, não o loop inteiro. O rancho permanece lar, não obrigação de administrar.

## 3. Economia e itens (conceitos, nomes/quantidades a balancear)

Uma moeda fictícia única, nome provisório **Pokédólares** (não comprável com dinheiro real). Ganhos: explorar, vender excedentes, concluir quests únicas/contratos variados, torneio comandado e desafios futuros. Não pagar por entrar todo dia, clique de menu, esperar, auto-torneio farmável sem regra de abuso ou mero número de Pokémon; evitar inflação incentivando só uma atividade. O rancho de uma coleção grande não recebe vantagem multiplicativa automática. Custos estimados de concept, nunca economia final.

| Família de itens | Origem / utilidade |
|---|---|
| Materiais comuns de expedição | Minerais, pedra lisa, fibras, madeira encontrada, argila. Coletar em pontos físicos e baús; reservar para projetos/receitas ou vender. Não cortar vegetação de um rancho saudável para grind. |
| Materiais especiais | Cristal de nascente, fragmento fóssil, âmbar etc. em camadas/rotas específicas. Descoberta fixa inicial garante progresso, depois reposição opcional; alternativas por contratos, troca na loja ou outro desafio equivalente quando possível. |
| Consumíveis de expedição | Curativo/recuperação de PP e item de reconhecimento de pista próxima; slots limitados, uso só em aventura, não vantagem no VS. Quantidades e balanceamento pendentes. |
| Ferramentas/equipamento do treinador | Bolsa de campo (+slots PvE), kit de escavação (interagir com pontos adicionais), lanterna (revela sinais já próximos), caderno do pesquisador (identifica vestígios), nunca ensinam golpe falso ao Pokémon. Equipamento cria novas escolhas. |
| Relíquias únicas | Mesma coleção histórica preservada; registro por conta e Pokémon participante, não vender nem consumir sem decisão. Projetos usam cópia de pesquisa/registro, não entregam Pokémon ou destroem relíquia. |
| Recompensa de decoração | Objetos/receitas para a customização realmente posicionável no rancho. Loja tem opções básicas desde o começo; aventura desbloqueia estilos exclusivos, não a única forma de decorar. |
| Troféus de torneios e bosses | Por feito verdadeiro, com identidade do Pokémon, persistente após evolução; sem duplicar nem obrigar completar. |
| Recursos de treino (CON-16 futuro) | EV, treinamento e outros sistemas oficiais conforme formato aprovado; não inventar mecânica de IV/EV e não alterar ação Dojo/VS enquanto não aprovada. |

Escolhas com custo de oportunidade: vender minério para comprar objeto hoje, ou guardar para a oficina; usar espaço da mochila para material de projeto ou itens de aventura; escolher descer mais um trecho ou voltar para investir. Materiais comuns são recuperáveis e têm uso repetível; não multiplicar 30 moedas. Loja e economia funcionam local/individual no piloto e não permitem duplicação quando recarregar/janelas. Online requer autoridade do servidor, idempotência e regras distintas antes de transferências. 

## 4. Projetos do rancho — a ponte entre aventura e recompensa

Interface proposta **Projetos** no Posto. Um NPC apresenta opções sem obrigar nada. Escolher qual financiar/realizar; requisitos úteis, poucos itens de origens distintas, moeda como alternativa para parte dos insumos. Melhorias levam a mudanças visíveis no mapa com saída segura/collision. Não vender versão estética do bem que o jogador já tem; criar espaços/modelos novos, opcionalmente posicionáveis. Projetos não bloqueiam o acesso à Gruta inicial nem aos habitats existentes.

| Projeto de exemplo | Requisitos de concept | Desbloqueio físico/utilidade |
|---|---|---|
| Oficina de Campo | 6 minerais comuns + 3 fibras **ou** compra equivalente de parte dos insumos | Bancada de consumíveis e receitas de equipamento de expedição. |
| Quiosque de decoração | Moeda obtida de exploração, Dojo ou pedido; 1 projeto de demonstração | Loja e acervo de decoração (CON-15); comprar itens básicos, mudar o lugar conforme editor seguro. |
| Mochila de Campo I | Oficina + 2 cristais e moeda **ou** desafio equivalente | Mais 2 slots de carga útil (sem stats de combate) para escolha de loot PvE. |
| Mirante do Lago | Materiais ou contrato de pesquisa | Área bonita adicional para sentar com companheiros; ponto de observação de fenômenos e pistas de passagem futura. Não exige reparar lago degradado nem muda origem dos Pokémon. |
| Estação de Expedições | Registro de 3 descobertas diferentes (por exploração, investigação ou desafios), materiais comuns | Novo ponto físico para preparar incursões e escolher companheiro; novas pistas de regiões. Preserva Dive/Dig/Cut nos acessos físicos. |
| Sala de Pesquisa | 3 registros de achados distintos (alguns existentes contam) + moeda | Investigar relíquias, receber informação sobre segredos/recompensas e cadeia de visitante. Não sacrificar relíquias; Compêndio futuramente registra. |
| Centro de treinamento | Futuro CON-16 após aprovação de treino | Áreas ou serviços para treino de EV/IV conforme políticas/formatos; ação Dojo/PvP não perde equilíbrio. |
| Expansão da área de convivência | Projetos e materiais/contratos de caminhos diferentes | Lote/clareira nova para decorar e ter novos momentos de interação. Não capar quantidade de Pokémon; os 13 habitats atuais ficam como estão. |

Escolher 2 projetos primeiro (Oficina + um funcional ou de decoração) para validar se recompensa é concreta. Loja deve ter catálogo inicial sem depender de duras dungeons. Tamanhos de item, slots, preço/quantidade acima são hipótese de design, ajustar com playtest. Sem espera obrigatória no relógio real. 

## 5. Expedições estilo mina, com replay de verdade

Em vez de transformar a Gruta num corredor narrativo único, **Galerias da Nascente** preserva a área original como entrada física e relicário. Depois, há um acesso às profundezas. Primeiro piloto tem **20 andares** como meta de design (iniciar construção por 5, validar). A equipe de design utiliza salas pré-construídas ou variações seguras, conectadas com validação de caminhos, seed por incursão (não mudar toda vez que a aba abre). Cada camada tem identidade, não apenas HP/coloração. Pode sair a qualquer momento pela subida segura ao refúgio/entrada; voltar literalmente à entrada com Dive e usar marcadores de elevador/atalho físicos já conquistados dentro das galerias. Não teleportar por menu, não modificar habitats.

| Andares | Identidade de ambiente / atividade | Marco garantido |
|---|---|---|
| 1–5 | Raso iluminado: pedra lisa, fibras aquáticas, pontos de coleta, correntes leves, encontros evitáveis. Apresenta escolha de rota. | Andar 5: refúgio/atalho persistente, material para primeiro projeto. |
| 6–10 | Fendas de cristal: minerais especiais, salas raras, passagens que exigem observar sinais/aptidão opcional, patrulhas mais estratégicas. | Andar 10: baú com ferramenta/projeto à escolha (ex. lanterna ou mochila), atalho. |
| 11–15 | Ruínas: comportas e canais que alteram geometria e rota, elites opcionais, achados arqueológicos. | Andar 15: registro de relíquia, receita/equipamento e atalho. |
| 16–20 | Águas profundas: terreno de leitura mais difícil, combinação de desafios, arena de guardião com fases; caminho de retorno. | Andar 20: desafio de boss e Atlas/acesso físico a nova região. Boss escolhido depois de testar combate de ação, não esponja de HP. |

**Gameplay recorrente no andar:** observar opções de passagem; procurar recursos em pontos de interação; explorar baú/sala especial; evitar ou combater guardiões; achar entrada para próximo piso (pistas reais, não azar puro). Pode haver caminho por recurso, encontro ou mecanismo, com alternativa coerente. Rota curta desce rápido; rota longa dá mais loot e segredos. Pontos de coleta/encounters comuns reorganizam-se a cada nova incursão, descobertas únicas persistem. Salas raras/baús aparecem de forma variável, mas conteúdo-chave e recompensa de marco são determinísticos. QoL: checkpoint grava andar alcançado, loot garantido entregue uma vez, mochila/inventário consistente, retorno não exige refazer pisos passados. A variável é a aventura, não a propriedade do rancho.

Sem perder Pokémon, relíquia, moeda bancária ou save. HP/PP somente da incursão; recupera em refúgio/retorno. Discussão a testar: se desmaiar, retornar ao último refúgio e reiniciar trecho; possível perder apenas bônus de exploração não consolidado (ex.: extra de contrato), nunca o achado permanente. O desafio deve estar no risco/recompensa e na escolha de continuar, não num cronômetro de oxigênio ou relógio real. Dificuldade opcional altera padrões e desempenho tático, preserve atributos/learnsets oficiais no nível 50/IV31 conforme Dojo; testar todas as espécies/formas elegíveis sem inventar habilidades.

**Variedade de salas:** passagem com corrente (habilidade/posição); depósito (baú/material); vazio raro pacífico (descoberta); guardião territorial (combate/contorno); ruína com pista/escolha; bifurcação de risco; refúgio; chefe marcado. Não gerar salas vazias repetitivas. Conteúdo com duas rotas; itens finais raros não podem bloquear progressão. Colecionável único reconhecido se já tinha sido conquistado, sem reset.

### O momento "só mais um andar"
Midas entra com Empoleon para chegar ao andar 10 e conseguir material. No andar 7, acha dois cristais necessários à mochila, mas também recebe uma pista rara que aponta a sala lateral do andar 8. Tem PP limitado e um curativo. Pode voltar com os cristais e investir na Oficina; ou aprofundar a expedição para procurar a sala e chegar ao checkpoint. Se recuar, o próximo jogo oferece outra possibilidade. O loot de hoje muda a preparação da próxima expedição. Isso é uma decisão real, não uma quest dizendo "vá ao próximo mapa".

## 6. Quests e NPCs entram como camada opcional, não como trilhos
- Cartógrafa no Posto: investigação de criaturas/locais desconhecidos → novas pistas e atalhos.
- Artesão da Oficina: projeto de bancada → receitas e itens realmente utilizáveis.
- Pesquisador itinerante: achou uma inscrição ou artefato raro, quer estudar com você → informações que ajudam outra expedição. Aceitar ou mostrar depois; sem calendário compulsório.
- Coordenador Dojo: percurso e medalhas por Pokémon; recompensa em moeda/recurso de projeto, sem aumentar vantagem de PvP. Treino de ação comandado válido; torneios clássicos CON-09 separados.
- Visitante/mercador: pedidos de materiais ou exploração temática, opção de comprar matéria-prima em vez de grind. Sem FOMO de oferta única que desaparece para sempre.

Pedidos simples ocasionais têm contexto (ex.: artesão quer cristal específico para um projeto) e contribuem para outro objetivo; não lista de matar N Pokémon. Contratos de desafio oferecem missão de exploração, boss, recolha variada ou rota alternativa com prêmio diferente, sem obrigar aceitar toda semana. Quests maiores liberam regiões/serviços, histórias de Pokémon preservam identidade e não exigem espécie capturada só para entrega. 

## 7. A própria coleção ganha utilidade
O DNA do PokéRanch continua: Pokémon das Trainer Cards. Companheiro elegível usa Dive/Dig/Cut e outros golpes contextuais reais, natureza influenciando reações e estilo de companhia sem limitar o jogador; nenhum Pokémon é consumido, substituído ou mantido refém. A expedição cria oportunidades para escolher Pokémon diferentes. Ex.: um Pokémon de água para Dive; um Pokémon que aprende Dig para ponto de escavação; outro adequado para combate. Proposta de até 2 reservas escolhidos voluntariamente dentro da expedição ainda não aprovada: para piloto use um companheiro, permita troca no refúgio se aprovada e sempre ofereça rota mais longa com habilidade de entrada + interações de cenário; não exigir três espécies na campanha. Segredos adicionais podem ter aptidão específica, não bloquear história essencial.

Domínios possíveis do treinador (deixar para depois do primeiro loop): **Exploração** (pistas e receita de mochila/lanterna), **Pesquisa** (identificar achados/pedidos), **Treino** (reconhecimento, torneios, projetos de treino), **Convivência** (momentos e opções de decoração). Ganho por descoberta, diferença de desafios, realizações e primeiros feitos, não clique repetitivo ou presença diária; melhorias de exploração/cosméticas, não alterar stats de PvP. Não atrelar atividades básicas ou as 13 áreas ao nível.

## 8. Sequência prática e critérios
1. **Concept de economia/projetos e inventário:** UI com carteira, 1 moeda, 4 famílias de recurso e loja inicial; duas melhorias concretas com assets/mapas; protótipo usando dados sintéticos, nenhuma migração real sem aprovação.
2. **Piloto de exploração de 5 pisos:** entrada via Dive, salas/rotas de jogo, coleta, batalha opcional e um marco. Loop completo: escolha do projeto → explora → depósito de loot → decide vender/construir → vê a oficina ou área nova → volta e joga diferente.
3. **Estender Gruta para 20 pisos e outros mapas após validar:** B1 início, fendas, ruínas, chefe. Manter a pérola original. Usar Galerias/Bosque com recursos e mecânicas realmente diferentes, não clonar 20 mapas azuis em outra cor. Expedições podem ser mapas extensos, minas replayáveis e histórias autorais (MMO). Primeiro enriquecer o sistema.
4. **Adicionar quests, NPCs, projetos/loja e Compêndio de forma integrada:** CON-04/07/15 e CON-02 após existir material de verdade. IV/EV training é etapa separada. Dojo clássico/online, bosses de dungeon, raids e social continuam no roadmap, não dependem de copiar Stardew inteiro.
5. **Expandir depois do teste de engajamento:** pergunta-chave não é duração nem número de andares, mas o que o jogador quer fazer na próxima sessão e por quê. Validar se consegue progresso em 5–10 minutos, se há escolhas divergentes reais de gasto/rota/companheiro, se dois jogadores podem escolher atividades diferentes e ainda evoluir, se não há grind obrigatório. Quests e recompensas devem dar utilidade clara. Testar recarga/crash, duas janelas, ações atômicas, nenhum overwrite de coleção, mobile touch/perf, múltiplas espécies, checkpoint e balanceamento; Firebase real não utilizado para teste. Medir resultados com playtest, não alegar antecipadamente que está divertido.

**Desenho técnico:** manter catálogo de dados versionados para itens/loot, projeto/requisitos/recompensas, quests e salas, eventos reais emitidos pela simulação, ledger de aquisição por conta e IDs estáveis, idempotência e save migration. Separar game data, engine e visual; validar grafo das salas transitáveis, entradas/saídas e seed. Integração de economia online e transferências não autorizada. Antes de implementar, subdividir contratos e branches Codex/Duet; não modificar main, Android nativo ou candidatos rejeitados sem pedido explícito.

**Ponto para revisão:** o sistema deve engajar por progresso pessoal, decisões e liberdade, não pelo roteiro narrativo de 13 dungeons. Validar primeiro duas melhorias, uma incursão curta e o loop completo, e só então multiplicar o conteúdo.
