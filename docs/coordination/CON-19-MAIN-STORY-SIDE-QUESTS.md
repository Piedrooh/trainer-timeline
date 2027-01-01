# CON-19 — Main Story & Side Quests (estrutura inspirada em Ranger)

**Pedido Midas (01/01/2027, 12h52 BRT):** incluir uma Main Story e Side Quests, com estrutura similar à trilogia Pokémon Ranger. Status: **concept a definir e validar**, não aprovação de história final, implementação ou publicação. O núcleo da nova engine de campo (CON-18) é prioridade técnica; D01/D03 são a prova de quest/UI, não uma campanha pronta. Preservar o rancho cozy, Trainer Cards, Dojo e 13 habitats.

## Direção de design
- **Main Story:** uma campanha original com capítulos, personagens recorrentes e situações que relacionam as regiões. Cada capítulo tem uma missão central com começo, apresentação do problema, investigação, objetivos que mudam com a história, utilização de habilidades de companheiros, clímax e consequência visível. Missões não são simples checklists ou cliques entre mapas. 
- **Side Quests:** histórias locais opcionais de NPCs, resgates, investigação, acesso a lugares, eventos, coleta e desafios com suas próprias cadeias de condições. Podem ocorrer antes, depois ou durante uma missão principal; não travam a campanha por falta de grind. O jogador escolhe aceitar, pausar ou retornar; nada expira por ficar fora do jogo.
- A inspiração é a organização de missões/capítulos/quests e narrativa ambiental de Ranger, **não copiar enredo, diálogos, scripts ou personagens protegidos do jogo original**. Cada mapa, NPC e história tem papel próprio na campanha PokéRanch.
- O jogador pode morar, treinar, personalizar e curtir o rancho sem iniciar ou terminar a campanha. Main Story define a progressão da aventura e abre novos destinos narrativos; **não bloquear os 13 habitats básicos, Trainer Cards nem recursos cozy já existentes**. Os capítulos abertos podem ser explorados livremente, com saídas e retorno ao rancho sempre seguros.
- Parceiros têm utilidade pelo que aprendem de verdade; habilidades abrem rotas/soluções alternativas, sem exigir uma espécie específica ou tirar do jogador a sua coleção. Guardiões/bosses podem ser clímax de algumas missões, não de todas. Coop e raids são desafios separados/expansões, não pressupor obrigatoriedade de conexão.

## Concept de estrutura (proposta, história ainda não definida)
| Camada | Exemplo de finalidade | Estado |
|---|---|---|
| Prólogo | apresentar o lar e o primeiro pedido de ajuda de um NPC recorrente | disponível sem cronômetro |
| Capítulo | viagem a um destino grande; situação muda entre setores e interiores | um conjunto de missões centrais em ordem causal |
| Missão principal | encontrar pista, agir sobre ambiente, resgatar, investigar, enfrentar ou resolver conflito | aceita → progressão em etapas → conclusão/resultado narrativo |
| Side quest | NPC da vila pede investigação própria, objetivo opcional e consequência local | independente, salvo e retomável |
| Pós-capítulo | novo destino/área ou transformação positiva visível; NPC reconhece o acontecimento | flags persistentes e acesso pela geografia |

O Farol Adormecido é a prova técnica de uma missão voluntária na Ilha das Marés; não declarar automaticamente capítulo 1. Decidir na próxima etapa o tema central, antagonismo/conflito, elenco recorrente, mapa dos capítulos, vínculos e consequências. A Ilha será reconstruída após a validação da engine FIELD. Evitar retomar campanhas 01–03 rejeitadas como se aprovadas.

## Arquitetura e dependências
- CON-04 quests é base, CON-07 expedições/dungeons define geografia, CON-18 engine de campo dá interações físicas, CON-11/12 bosses/raids e CON-15 recompensas/decoração complementam. Main story depende de multi-quest persistence V2: D01 V1 guarda uma missão por conta apenas no piloto; versionar e migrar sem apagar dados ou duplicar recompensa.
- Catálogo declarativo de capítulos e missões, IDs estáveis, pré-requisitos explícitos e grafo acíclico por campanha; separação de estado de missão, flags de mundo e história, narrativas/diálogos contextualizados por estado e mapas, escolhas/recompensas auditáveis. Side quests não dependem de ID de flag igual ao ID de quest. Fatos validados pelo host, ledger durável, sem progressão causada por render ou simples visita.
- Interface leve: Diário com abas **História** / **Side Quests**, objetivo ativo selecionável e resumo de missões concluídas; sem HUD de tarefas forçadas no rancho. NPCs e pistas ambientais indicam missão; marcador/prompt contextual opcional, não GPS obrigatório.
- Seguir conta individual, acesso/replay, abandono/retomada e efeitos em mapa seguros; definir unlocks de capítulo, save, migrações e política de repetição antes do protótipo.

## Próximos marcos
1. Criar pitch do universo e 3–5 atos possíveis, com um mistério/arco central e elenco recorrente; validar tom e propósito com Midas antes de escolher arco.
2. Desenhar capítulo piloto com início/clímax/desfecho, duas side quests contrastantes e recompensa concreta. Mostrar concept visual/fluxo e mapa real em prévia.
3. Após FIELD-03 aprovação do motor e multi-quest V2 validados, prototipar capítulo isolado e testar decisões, objetivos/caminhos, pause/reload, NPCs/flags, recompensas, retorno e visão de progresso sem grind.
4. Só escalar a história e regiões depois do playtest de capítulo. Nada de merge/deploy automático.

Critérios: liberdade de permanecer no rancho, ligações causais entre capítulos, objetivos de gameplay significativos, história própria, segredos e consequências no mundo, side quests opcionais, recompensas relevantes, todas as espécies elegíveis e ausência de bloqueio permanente por falta de habilidade/quest. Diferenciar missão principal de Campo/Raid/Dojo; não converter tudo em batalha.


### STORY-A — entrega revisada 13h17 BRT
[Concept original de campanha](https://github.com/Piedrooh/trainer-timeline/blob/531a788d16f4ea193c8587e1f2f3c544db303fa5/docs/story/concept/STORY-A-main-story.md), commit 531a788d16f4ea193c8587e1f2f3c544db303fa5, 1 commit/1 documento novo exclusivamente docs/story/concept. Três premissas: O Último da Fila (mistério do Lapras/bando migratório), O Lugar Certo (instituição que determina habitats), Cartas de Quem Foi Embora (mistério de Zoroark). Dot recomenda A pela ligação de regiões, tom e companheiros, condicionada a refinar ritmo e variedade de clímax de gameplay; evitar que campanha vire escoltas repetitivas. Proposta tem cinco atos, quatro missões e duas side quests, capítulo piloto ainda em concept. C pode servir de side arc, B alternativa de tom com maior ação. Midas deverá escolher ou ajustar; não iniciar enredo, assets, mapa ou implementação automática. A futura engine será pré-requisito para fila, navegação e eventos narrativos; não confundir mock/D02 com mapa final.


### F04 — eventos e persistência narrativa, 01/01 14h06 BRT
[Relatório](https://github.com/Piedrooh/trainer-timeline/blob/45323c4895eb04be54d1a03845f1eed1a93f9c77/docs/coordination/ranger-tools/FABLE-REVIEW-04.md) SHA 45323c4895eb04be54d1a03845f1eed1a93f9c77; 2 commits/9 paths, ferramentas próprias e exemplos sintéticos, sem arquivos proprietários. Dot reexecutou checker sintético Python 16/16, controle expectativa alterada 15/16, sem guarda conclusão+ledger 14/16 (S07/S14), não reproduziu números bytecode/ROM. Nenhuma execução de emulador. Censo de famílias listado soma 3.226 vs 3.283 total (57 não listados); números de ocorrência não provam fluxo de controle. Aplicação de recompensa e serialização save não rastreadas; "sem ledger no Ranger" é hipótese, não conclusão. Guardian menos mapeado. Não portar checker (scratch global é zerado ao aceitar outra quest, IDs de missão não verificados em algumas ações); preservar STORY-B-R1 e seu modelo por tentativa.
 
**Direção nossa:** grafo de capítulos, pré-requisitos e flags explícitas; progresso de campanha monotônico, sem copiar contador único nem limite de uma quest de Ranger. Registro pequeno de consequência por ator somente como projeção de fatos duráveis/ledger e identidade de mapa+ator (sem segundo save que conflita). Variáveis temporárias por quest/run/cena, sem apagar progresso independente. NPCs mudam posição/presença/diálogo conforme regras autorais, reconstruir idempotentemente ao retornar ao mapa. Não emitir fatos de história a partir de render/visita.
 
**Complemento STORY-C enviado:** usar expectativa S01 diálogo ordenado, S02 montagem idempotente, S03 manifestação de objetos entre mapas após aceitar, S06 abandono limpa apenas o run correspondente e restaura nova tentativa, S12 intenção + progresso durável de gate e retorno seguro, S13 token de entrada uma vez, S14 recarregar mantém consequência sem reemitir recompensa. V2 já tem equivalentes S04/05/07/08/10/15. S09 bônus opcional não trava main, S11 não introduzir cap arbitrário de quests, S16 scratch isolado se necessário. Não alterar schema ou progresso aprovados sem necessidade demonstrada; se novos recursos extrapolarem host atual, documentar casos para futuro. Main Story ainda sem escolha de enredo pelo Midas.
 
F05 encaminhada: prioridade de atores/camadas e colisão Guardian, efeitos de passo/troca de nível Almia, registro por ator e save. Midas não tem saves; análise estática primeiro; eventual emulação local silenciosa só com aprovação específica para F05 e avanço normal da cópia própria, sem baixar saves e sem publicar dados.
