# CON-07 — Concept 04: Ilha das Marés

**10:19 BRT — próximo concept:** [Planta navegável e fontes de mapas](CON-07-ILHA-BLOCKOUT.md) apresentada; blockout de 144 × 72, seis setores e dois interiores com alcance validado. Midas sugeriu aproveitar mapas existentes de Pokémon ou de fãs. Avaliar Renbow/Oblivia (referência visual), projetos Essentials e base Tuxemon (licença aberta); decidir fonte editável e autorizada antes de continuar arte ou implementar. O blockout original fica como estudo, nenhum deploy aprovado.

**Biblioteca permanente:** [Referências GameDev](REFERENCIAS.md) — 20 sites, repositórios, skills, assets, MCP e pesquisas; consultar pelo objetivo da tarefa, sem instalar automaticamente.
01/01/2027 — direção confirmada pelo mantenedor: expedições inspiradas na estrutura de Fallout 76, regiões independentes de grande porte, exploráveis, com estruturas e missões próprias. Autorização para conceituar uma região; não é autorização para implementar, fazer merge ou publicar. Base: [Expedições como destinos independentes](CON-07-EXPEDICOES-DESTINOS.md).

## 1. Princípio
O rancho é o lar cozy, sempre acessível, com os 13 habitats e sistemas existentes. Uma expedição é uma viagem voluntária a um destino regional; uma dungeon é uma estrutura explorável **dentro** desse destino. A ilha não é um menu de atalhos a salas, nem uma fila de missões, nem uma única batalha. O território tem identidade própria, geografia fixa, caminhos interligados, interiores, criaturas selvagens e NPCs. O concept panorâmico foi apresentado a Midas; é arte de direção, não tileset pronto para inserir no mapa. Nomes, acesso, dimensões, estrutura, spawns e recompensas ainda podem mudar.

## 2. Geografia
| Área | Ponto de interesse | Estruturas e caminhos | Função |
|---|---|---|---|
| Cais da Enseada (sudoeste) | Porto e barco de volta | Armazém, casa do barqueiro, praia, escadaria para vila | Chegada/retorno, conversar com NPCs, explorar litoral |
| Vila das Marés (oeste) | Praça, fonte e feira | Loja local, pequeno posto de atendimento, casas de NPCs, mural opcional | Base social, comércio e missões; itens temáticos |
| Mata da Nascente (centro) | Cachoeiras, riacho, clareira | Ponte principal, ponte secundária ao sul, trilha sombreada e caminhos de terra | Exploração livre, Pokémon selvagens, pistas e atalhos |
| Observatório de Maré (leste) | Estação de pesquisa | Laboratório acessível, estufa, torre de comunicação, mirante costeiro | Missões científicas e relatos sobre a região |
| Ruínas do Guardião (norte) | Estruturas de pedra e templo | Escadarias, pórtico, pátio, interior de templo e possíveis câmaras | Dungeon interna, história, segredos e boss opcional |
| Costa das Piscinas (sudeste) | Piscinas naturais, gruta costeira | Trilha sob o observatório, entrada da gruta, passagens internas | Exploração aquática, itens regionais e outra dungeon interna |

Conexões a validar: cais → vila → mata → ruínas → observatório → costa → mata/cais. Atalhos físicos coerentes e pontes mantêm mais de uma rota útil. Interior é um mapa conectado a entrada/saída da estrutura, sem alterar o habitat de origem de Pokémon. A região deve ser significativamente maior que uma área de expedição atual, dividida em setores com transição local e sem renderizar tudo simultaneamente. Medidas exatas dependem dos tiles atuais e do desempenho; evitar imagem panorâmica como mapa de colisão final. Reaproveitar estética/escala dos sprites PMD do projeto, assets autorizados, tiles nativos e renderização inteira.

## 3. Sessão do jogador
1. Ir quando quiser, escolhendo um companheiro que já existe no rancho. Entrada regional por transporte é proposta (barco no cais/estação de expedições); ponto de embarque no rancho será decidido. Não alterar entradas de Dive, Dig ou Cut atuais.
2. Chegar ao cais, jogar exploração livre ou conversar para aceitar uma missão. Não exigir missão ativa para acessar a vila, floresta, observatório e costa; segredos específicos podem ter requisito real de aptidão, não tipo inventado. As estruturas e moradores existem mesmo fora de missão.
3. Andar pelo mapa e entrar em estruturas, descobrir rotas, interagir com NPCs, coletar itens e, se desejar, combater. Os Pokémon do rancho continuam seguros; personagem pode controlar diretamente o Pokémon em batalha de ação, conforme o Dojo já existente. Missões de coleta e investigação não precisam terminar com batalha. Boss/raid não bloqueiam toda a ilha.
4. Retornar ao cais a qualquer momento, mesmo sem concluir missão. Sem energia diária, peso, limite de mochila, perda de acervo, penalidade por ausência ou obrigação de manutenção. Definir retomada de missão e estado de itens com persistência e proteção contra duplicação.

## 4. Missões exemplares (nenhuma aprovada isoladamente)
**A. Resgate na mata (vila — mata — costa):** um NPC relata que um Pokémon da estação não voltou. O jogador recebe a última localização, encontra sinais na mata (não setas para todos os pontos), escolhe atravessar a ponte ou seguir o riacho, descobre o Pokémon em um trecho da costa e o acompanha até um NPC. A via secundária pode ser aberta por Cut se o companheiro de fato aprender o golpe; caminho normal deve ter alternativa. Recompensa: pagamento local e item temático, a definir. O resgate não é repetir 10 coletas.

**B. O eco das ruínas (observatório — ruínas):** pesquisador pede ajuda para investigar uma abertura no templo. Explorar o pátio, entrar na estrutura, localizar o vestígio e decidir seguir até uma câmara opcional ou voltar com o achado. Uma rota com Flash pode revelar detalhes se disponível; não forçar todo residente a ter esse golpe. Possível encontro com guardião selvagem em área dedicada, não obrigação da missão básica. Recompensa própria de pesquisa e descoberta persistente, finalidade a validar.

**C. Tesouros das piscinas (cais — litoral — gruta):** seguir um relato sobre um item regional raro; procurar nas três zonas costeiras (praia, piscinas e gruta), podendo encontrar objetos menores, rota subaquática com Dive se elegível, ou retornar sem o item principal. Não usar cronômetro de maré/oxigênio. Recompensas possíveis: pedras evolutivas, itens úteis para Pokémon e decoração costeira; definir catálogo e regras antes de implementar.

**D. Guardião da ilha (missão de combate contextual futura):** encontro de ação opcional nas ruínas. Padrões avisados e contrajogo com controle do Pokémon, sem minigame, sem HP esponja. Boss/raid e Mega Evolução são conceitos CON-11/12/17, não implementações deste concept. Não bloquear a exploração sem vencer.

Cada missão usa lugares do mesmo mapa, mas tem personagens, objetivos e estados próprios. A exploração livre não depende dessas missões. Na segunda visita podem existir ocorrências distintas nos pontos da mesma região, com regras coerentes e sem reiniciar automaticamente geografia, quests únicas ou recompensas permanentes. Não inventar quota diária ou missões repetitivas obrigatórias.

## 5. Recompensas (categorias candidatas)
- Itens úteis aos Pokémon (pedras evolutivas, itens segurados, materiais de treinamento opcionais CON-16; compatibilidade com regras/dados oficiais).
- Recompensas exclusivas da ilha (decoração de tema costeiro, item de recordação, achado de pesquisa).
- Transformações temporárias (ex.: Mega Stones, apenas quando o conceito CON-17 e elegibilidade estiverem validados).
- Moeda/recompensa de missão, coleta de itens de exploração livre e encontros opcionais. Valor, chance e repetição a definir com Midas. Evitar inflar economia ou exigir grind/LOOT para competir.
 
## 6. Validação
Primeiro validar o mapa panorâmico, geografia e propósito com Midas. Próximo sprint de concept: planta de conexões à escala do rancho, dois interiores com portas/acessos, uma sequência jogável de missão e exploração livre (sem produção). Só após aprovação, definir contrato de mapas, colisões/transições, NPCs/missões, itens/saves, spawns e fronteiras de agentes; testar expansão com todas as espécies/formas elegíveis, mobile/desktop, ida/volta sem perda e sem compartilhamento entre contas. Preservar a main, beta, 13 habitats, Trainer Cards, Compêndio adiado, Dojo e expedições existentes. Não publicar nada desta proposta automaticamente.


## 7. Feedback e referências técnicas (01/01, 10:07 BRT)
Midas gostou do concept panorâmico. A [biblioteca](REFERENCIAS.md#1-onde-aplicar-primeiro-expedições-regionais) destaca Tiled para layout/colisões/portas e setores, Red Blob Games para navegação por grafo + grid, Game Programming Patterns para separar dados de missões, Lospec/Aseprite para arte e acessibilidade/UI. Próximo marco recomendado: blockout e planta navegável; sem autorização de implementação ou deploy.


### Trabalho paralelo ao Fable — 01/01, 11h34 BRT
[CON-07A: Contrato de quests, eventos e expedições](CON-07A-QUESTS-EVENTOS.md). Dot prepara design de módulos, dados versionados, missão vertical e testes isolados; Fable revisa engenharia reversa. Preserva o save v1, a main e o beta. Próximo passo: concept visual e aprovação; protótipo isolado em dados sintéticos, sem integração automática.
