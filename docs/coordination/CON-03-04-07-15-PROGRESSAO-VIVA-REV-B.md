# Concept 03 — Progressão viva, revisão B: recompensas com função

> **Histórico, não aprovado:** Midas não curtiu a revisão e pediu recomeçar do zero. A nova direção é [Expedições como destinos independentes (Fallout 76)](CON-07-EXPEDICOES-DESTINOS.md). Não implementar este piloto nem circuito de agilidade. As decisões anteriores de não impor mochila, manutenção e grind permanecem restrições.
**01/01/2027:** após revisar a proposta inspirada em Stardew Valley, Midas questionou a existência da mochila. A mochila, slots, peso, limite artificial de inventário e upgrades desse limite saem do design. Não criar problema para vender solução. O [concept anterior](CON-03-04-07-15-PROGRESSAO-VIVA.md) e a [pesquisa de Stardew Valley](CON-03-04-07-15-PROGRESSAO-VIVA.md#1-pesquisa-por-que-stardew-valley-funciona) são histórico de design. Nenhuma alteração na main, Firebase ou saves está autorizada por este documento.

## 1. Regra para aprovar uma recompensa
1. **Muda o que o jogador pode fazer**, onde pode ir, com quem pode interagir ou como seu rancho se apresenta.
2. **Não tira capacidade que já existia** para vendê-la de volta. A loja básica vem disponível, não precisa construir um prédio para comprar a primeira decoração. Não há peso, limite de mochila, energia diária, cooldown de login, perda de Pokémon/relíquia/posse ou obrigação de manutenção.
3. **Tem identidade Pokémon:** objetos de convivência e atividades com os próprios companheiros, novas histórias e habilidades reais, não simplesmente minerar para comprar upgrade de mineração. O jogador pode ter diferentes prioridades e não há uma rota obrigatória de grind.
4. **É visual e verificável:** colocação modificando o rancho, nova cena com Pokémon, um novo percurso físico ou experiência jogável. Um ícone no Compêndio não basta.

### Novo loop central
**Escolher algo que quero conquistar → jogar explorar/treinar/pedido → obter recurso, moeda ou descoberta → gastar/encomendar ou investigar → experimentar a nova interação/área/desafio → escolher o próximo objetivo.** 
Três horizontes: curto = achado/ganho no mundo (poucos minutos); médio = objeto interativo, decoração, pista ou desafio desbloqueado; longo = rancho personalizado, histórias, novas regiões e campeonatos. O rancho segue sempre vivo sem intervenção. Nenhum morador se degrada se o jogador escolher não fazer nada.

## 2. Três trilhas de progressão, sem inventar barreira

| Trilha | Ação significativa | Recompensa que muda o jogo |
|---|---|---|
| **Exploração** | Achar pistas, recursos, segredos e vencer guardiões opcionais; progredir em andares/checkpoints físicos | Acesso novo a Cavernas de Cristal, sítio arqueológico, rota alternativa ou outro mapa. Conhecimento desbloqueado; não comprar habilidade fictícia. |
| **Rancho e coleção** | Vender loot excedente ou usar materiais obtidos de atividades diversas. Compras básicas disponíveis desde o começo. | Decorar espaços escolhidos, objetos interativos usados em atividades opcionais. Receitas temáticas e projetos descobertos em aventura. |
| **Treino e atividades** | Treino comandado e desafios reais, escolhas/estratégia, vitórias por Pokémon | Medalha individual + moeda para loja/projetos; novos percursos/desafios de treino e modalidades do roadmap, não bônus de PvP obrigatório. |

Quests de NPCs conectam trilhas: pesquisador dá pista de mapa, artesã faz encomenda, coordenador oferece desafio; cada pedido voluntário tem prêmio útil. Uma pessoa que prefira Dojo pode comprar itens básicos com ganhos do treino. Outra que prefira exploração pode encomendar objetos com materiais ou vender excedentes. Não obrigar explorar todos os sistemas.

## 3. Recompensas específicas com gameplay

### A. Objetos que os Pokémon realmente usam (CON-15 customização)
A loja básica existe no Posto, com catálogo de móveis e decoração desde o primeiro dia. A disponibilidade de temas especiais vem das descobertas, não de liberar a loja inteira. O jogador escolhe posição válida em um espaço pessoal próprio, com prévia de colisão e sem mover os habitats já aprovados. Pode remover/recolocar sem custo; itens adquiridos não desaparecem. A integração com rotinas usa pontos de interação existentes: escolha ocasional e contextual em vez de inventar mais atividades aleatórias frequentes. Se um Pokémon naturalmente quiser interagir, ganha uma cena, não XP/necessidade.

| Objeto | Como obter (proposal) | Efeito além de visual |
|---|---|---|
| Banco de piquenique | Loja básica: moeda de qualquer atividade | Você e seu companheiro podem sentar/relaxar; interações de convivência específicas, sem fome. |
| Fonte da Nascente | Projeto exclusivo obtido no marco da Gruta; encomendar usando materiais especiais **ou** preço alternativo em moeda após descobrir a receita. | Ponto de descanso e brincadeira para compatíveis. Pokémon que não nadam podem descansar na borda; não exigir novo golpe. Integração visual com rotina existente, rareza controlada. |
| Tronco de jogos | Encomenda/loja, material do Bosque ou moeda equivalente quando desbloqueado | Um local opcional de brincar/escalar/contornar para Pokémon adequados, todos os outros podem passar ou observar. Não criar colisão invisível nem prender pathfinding. |
| Jardim cristalino | Objeto temático após descoberta na câmara de cristais; escolher peça/variante | Iluminação noturna do local e ponto para cenas/descanso; não cria planta seca nem necessidade de cuidado. |
| Expositor fóssil | Achado original reconhecido, projeto novo | Um Pokémon companheiro pode examinar a exposição com você; NPC pesquisador dá contexto/pista. Relíquia original preservada, sem sacrificar peça. |

Itens decorativos puramente estéticos também são válidos, quando realmente bonitos e personalizáveis. Nenhum item exige fazer atividade diária ou altera saúde dos moradores. Interações concretas, não só balões genéricos. Espécies e tamanhos variados, animações disponíveis, sem obrigar 900 sprites novos para cada objeto: reaproveitar idle/rest/andar/contexto se houver; não mapear comportamento que não faz sentido.

### B. Desafios e novas atividades do rancho
**Pista de obstáculos do companheiro (conceito):** não é upgrade de velocidade, HP ou esquiva; é nova área física opcional, construída por um projeto de reconhecimento após um evento do Dojo ou comprável com recursos/ganhos equivalentes de qualquer atividade. O Pokémon passa a ser controlado diretamente em percurso com plataformas, zonas de precisão, mudança de direção e obstáculos reais; sem pop-up de timing, não modifica combate do Dojo. Enfrentar o circuito em três níveis opcionais, com medalha por execução e melhor tempo pessoal (temporizador somente do desafio aceito). Usa diferenças de locomoção de forma justa, categorias de força/mobilidade e rotas equivalentes. Não investir numa mecânica específica sem aprovação/teste.

**Área de piquenique e convivência:** ponto físico de ambientação escolhida; peças interativas como banco, fonte, cenário e brinquedos opcionais. Jogador pode chamar companheiro, sentar e registrar uma foto/momento sem tarefa obrigatória. Não é construção de upgrade que reduz quantidade de Pokémon ou muda habitat original.

**Centro de treino IV/EV, criação/breeding e torneios**, futuros conceitos já no roadmap: instalações novas que oferecem novas funções, mas só definir economia/regras quando forem aprovadas. Não bloquear acesso ao treino já publicado para revendê-lo; não colocar vantagens em PvP atrás de compra/grind. Breeding entre amigos precisa concordância da propriedade do ovo antes de gerar. Não implementar agora.

### C. Acessos reais, não passagens vendidas sem sentido
A Gruta permanece com entrada via Dive; Dig/Cut se mantêm. Descobertas de mapa/pista desbloqueiam novas entradas **no mundo**. Ex.: ao alcançar um marco e investigar uma inscrição, descobre fenda nas paredes; precisa da condição/aptidão real e entrar andando ou mergulhando. O Atlas final revela acesso a Cavernas de Cristal como próxima jornada; não se compra o mapa via menu nem se exige pagamento em moeda para liberar o que foi descoberto. 
O avanço em níveis da expedição dá checkpoints físicos e um novo desafio; não limitar quantos itens carrega. O jogador pode voltar para aproveitar achados, mudar companheiro ou investir no rancho quando quiser. A decisão de continuar é sobre descobertas e risco/estratégia de combate (HP/PP do encontro e novo marco), não capacidade artificial. Se perder a luta, retry seguro; nenhum item ou moeda conquistada já consolidada desaparece. 

## 4. Exemplo detalhado: uma sequência de 3 sessões
- **Sessão 1:** escolhe uma decoração na loja ou objetivo especial; entra no Lago com companheiro que aprenda Dive; acha pedras/fibras em interação contextual e moeda/recurso em segredo. No primeiro refúgio (andar 5 do piloto) recebe descoberta garantida, marca persistente e pista. Pode retornar; ganhos ficam. 
- **Sessão 2:** investiga pista até um ambiente mais profundo e acha um cristal de nascente, que libera receita temática. Escolhe encomendar fonte (materiais ou moeda, preço provisório para aprovação), vender excedentes ou guardar para outra decoração. Ao colocar a fonte, o espaço passa a ter uma interação própria; jogador pode chamar o companheiro, sentar/brincar; residentes próximos podem usá-la como parte da rotina existente. Não precisa fazer nada amanhã.
- **Sessão 3:** escolhe treino comandado do Dojo para moeda e medalha ou continuar nas profundezas para chegar a novo checkpoint. No último marco, boss de fases dá primeiro clear, Atlas e acesso físico a outro mapa. Esse mapa traz outro estilo de decoração, outros recursos, novas quests. Jogador que não gosta de combate pode explorar rotas pacíficas e comprar objetos básicos; boss é necessário apenas para o arco daquele mapa, não para acessar a coleção/rancho. 

## 5. Loot e economia simples
- Uma carteira de moeda fictícia, sem dinheiro real. Itens comuns aparecem novamente em incursões; recursos especiais têm garantias de primeiro marco, seleção alternativa depois, sem sorte obrigatória.
- Inventário por pilha, sem peso, slots, mochila limitada ou upgrade equivalente. Objetos únicos não vendáveis por padrão; quantidades e preços de exemplo são placeholders a balancear.
- Loja com itens básicos e temáticos desbloqueados por descobertas/narrativas; materiais podem encomendar objeto ou vender excedente. Não duplicar moeda/material com reload ou eventos reemitidos; adquirir, colocar e remover objeto deve ter ID estável e save por conta.
- Recursos e progressão de treino/EV/IV são separados da economia competitiva até conceito específico. Sem loot de atributos exigido no VS. 
- Pistas e itens-chave permanentes não desaparecem, relíquias originais preservadas.
- Recompensa garantida para objetivos necessários, raridade só opcional para cosméticos/segredos. Sem farming repetitivo por quantidades gigantes. 
- Não introduzir várias moedas, profissão, craft de dezenas de itens ou consumo diário no piloto. A narrativa de quests, bosses e raids usa essa economia depois de consolidada; não fazer sistemas isolados.

## 6. Próximo teste de gameplay (se aprovado)
1. Criar inventário/economia simples com recursos e catálogo básico; loja desde o início, uma aquisição e um placement seguro com item interativo (a fonte). 
2. Construir primeiro trecho real da Gruta (5 pisos/rooms como alvo de piloto; checkpoint e saída, coleta/loot, ponto de segredo, patrulha/desafio opcional). O projeto não faz alterações na quantidade ou condição dos Pokémon já existentes.
3. Fazer o loop jogável completo: explorar → obter cristal/material → retornar sem perder nada → escolher usar/vender → adquirir/colocar fonte → observar interação coerente → partir de novo para buscar nova recompensa ou batalhar no Dojo. Teste com mais de uma espécie, com contas sintéticas, save/recarga, sem writes Firebase real.
4. Quando houver evidência de motivação, validar expansão para 20 andares, objetos adicionais, novos projetos/áreas funcionais e quests. Adiar Compêndio como sistema principal, sem descartar candidato isolado.
5. Para Duet/Codex: acordar contrato itens/inventário/ledger/placement entre branches antes de paralelizar o conteúdo de dungeon e loja. Não alterar versões publicadas nem integrar sem aprovação do mantenedor.

**Métrica de design:** a pessoa consegue apontar de forma imediata o que quer ganhar e por quê? Depois de obter a recompensa, tem uma nova interação/atividade real, não apenas barra numérica maior? Existe outra maneira de aproveitar o rancho sem o mesmo grind? Se não, remover ou refazer.
