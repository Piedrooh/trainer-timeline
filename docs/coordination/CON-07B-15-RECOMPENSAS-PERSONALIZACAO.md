# CON-07B + CON-15 — Tesouros de viagem e personalização do rancho

01/01/2027 — Concept para validação posterior de UX. Midas gostou da direção: cada expedição tem algo que o jogador queira levar para casa; loja de decorações básicas no rancho; objetos especiais conquistados por exploração. As ideias abaixo detalham esse conceito, não são código, preços ou integração aprovados. Não altera D01–D03, o piloto Farol, as três expedições atuais, o Compêndio adiado, o Dojo, a main ou o beta.

## 1. Motivação: trazer uma lembrança útil, abrir uma possibilidade
O jogador escolhe a viagem por uma razão pessoal: recuperar a luminária para decorar a entrada, procurar uma pedra evolutiva para um Pokémon específico, descobrir um novo local, vencer um desafio com seu parceiro. O rancho continua funcionando sem viagens. Não há grama seca, alerta de obrigação, energia diária, cap de mochila, peso, porcentagem global, grind para competir, FOMO, monetização real ou recompensa por meros cliques.

Cada destino tem 3 tipos de prêmio:
- **Achados de exploração**: descobertas únicas ou itens opcionais em lugares que dão vontade de investigar. Uma pista leva a uma abertura, interior ou objeto; não revelar coordenadas exatas em UI.
- **Recordações da região**: decoração que tem significado geográfico e uso visual/interativo no rancho. Desbloqueio permanente, sem manutenção e sem melhorar status competitivo.
- **Conquistas de habilidade**: prêmio por resolver desafio ou vencer boss; troféu, decoração temática ou recordação individual. Boss opcional, nunca bloqueia explorar toda a região.

Além de objetos, o prêmio pode ser conhecimento que realmente abre uma nova passagem, atividade ou interior. Não fazer um labirinto de chaves, exigir todos os itens ou travar a missão básica.

## 2. Primeiro conjunto: Ilha das Marés
| Prêmio candidato | Como obter | Por que obter |
|---|---|---|
| Luminária marítima | Concluir O Farol Adormecido: peças, mecanismo, relato | Luz quente na entrada do rancho à noite; decoração que lembra a história |
| Coral ornamental | Descobrir uma reentrância das piscinas seguindo pista; rota normal ou alternativa Dive | Colocar junto ao Lago; moradores podem se aproximar opcionalmente, sem regra de necessidade |
| Pedra evolutiva compatível | Encontrar em bolsões naturais com pista visível; catálogo futuro de evoluções define quais | Uso real quando/quiser; não conceder evolução incompatível nem mudar Trainer Cards |
| Mosaico das ruínas | Investigar uma câmara lateral e resolver a disposição de elementos | Memorabilia para o Posto ou Jardim; pode montar uma coleção visual sem checklist |
| Planta de uma passagem secundária | Exploração independente de quest na mata/observatório | Abre rota física a uma área menor; não é teletransporte ou repetição de menu |
| Troféu do Guardião | Vencer boss opcional respeitando os encontros de ação e regras futuras | Lembrança da vitória; não aumenta atributos competitivos |
| Banco, vaso, cerca e postes | Loja básica no rancho | Personalização inicial sem exigir exploração, desafios ou itens raros |

O mapa e o piloto D01 continuam como congelados: somente `luminaria-maritima` como recompensa sintética. Os demais são candidatos de um próximo content sprint, sujeitos a revisão visual e de gameplay. Corais/itens não são recursos de extração ambiental destrutiva na história; usar achados de objetos/fragmentos estilizados.

## 3. Loja e desbloqueios
**Recomendação:** híbrido simples: básicos disponíveis desde o começo, especiais liberados por experiências significativas. Para primeira iteração, experimentar catálogo de desbloqueio direto e colocação sem inventar economia complexa. Se Midas quiser uma moeda leve depois, ganhar por completar missões/exploração, gastos só para objetos a gosto (sem exigir farming); item especial pode ser desbloqueado pela quest e ser colocado diretamente, sem pagar duas vezes. Não estabelecer preços, receita, taxas de drop, raridade artificial ou saldo antes do teste do loop.

A loja tem quatro abas: Luzes, Plantas, Mobiliário, Recordações. O catálogo mostra miniatura pixel-art nativa, objeto colocado em escala, local compatível e adquirido/desbloqueado. Sem expor silhuetas de toda recompensa secreta; descobertas podem deixar dicas ambientais.

Fluxo: escolher objeto → preview fantasma encaixa no grid → confirmar → mover/remover livremente. Mover não cobra, remover devolve ao acervo; sem perda se trocar mapa. Objetos básicos podem ter variantes e cores. Interações opcionais, como Pokémon sentar perto ou visitar uma luminária à noite, apenas se houver regra coerente e orçamento de comportamento; nenhum Pokémon fica dependente do objeto. Troféus não viram requisito para competir.

## 4. Progressão sem grind
- Conclusão inicial: prêmio significativo garantido e imediato. 
- Viagens futuras: liberdade de buscar outros objetos, encontrar atividades ou concluir quests diferentes. Achados únicos não reaparecem como prêmio inflacionado. Não exigir repetir a mesma missão. 
- Itens consumíveis de evolução/treinamento requerem concept próprio e catálogo de compatibilidade; manter baseline de nível 50/IV max do Dojo, não introduzir meta paga, grind ou bônus de PvP. 
- Dungeons e raids futuras: recompensa por participação/resultado verificado, sem tirar prêmio de quem fez contribuição legítima; regras cooperativas serão definidas depois. O sistema de domínio de boss fica separado da economia.

## 5. Contratos futuros (não modificar o sprint atual)
Separar unlocks permanentes, itens consumíveis e instâncias posicionadas. Identidades estáveis de conta, item, aparência, mapa e posição; catálogo versionado, transação idempotente por origem. O ledger de quest D01 é o registro do piloto; não substituí-lo nem conceder itens a partir de animações/UI. No futuro, um único commit durável de recompensa + desbloqueio inventário antes do feedback visual. Não compartilhar com outras contas nem confiar no cliente para recompensas online. 
Armazenar layout por mapa com posições validadas, colisão e acesso; itens sem colisão visual não bloqueiam pathfinding. Não permitir bloquear portas, NPCs, transições ou missões; preservar habitat de origem e passagem. Limites técnicos de renderização e posição, não capacidade arbitrária de inventário. Sem reforma do Android neste trabalho.

## 6. Próximo concept visual
1. Uma vitrine de loja com seis peças básicas e variantes; estética HOME + PMD, simples e cabe no mobile.
2. A luminária do farol, uma decoração costeira alternativa e troféu no rancho diurno/noturno, em escala real de sprite.
3. Busca → descoberta → entrega da recompensa → preview físico → colocação, sem tela de inventário obrigatória.

Aprovação necessária antes de prototipar a loja, economia ou inserir assets nos mapas publicados. Manter a Ilha como destino grande e opcional, não uma fazenda de itens.

### Revisão visual do mantenedor (01/01, 12h38 BRT)
Três prévias foram apresentadas no chat: catálogo da Loja, notificação de desbloqueio após Farol, edição no mapa do rancho (preview de posição válida, girar/colocar/cancelar). Midas gostou muito da ideia; direção de UX aprovada. Arte, sprites e mapa das prévias são provisórios; não são assets de produção. Próximo concept técnico: catálogo/posicionamento e integração com ledger quando o sprint atual estiver validado. Não autoriza publicar a loja, preços, economia ou modificar habitats sem nova revisão.
