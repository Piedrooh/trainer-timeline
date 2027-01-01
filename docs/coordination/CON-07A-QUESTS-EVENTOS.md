# CON-07A — Contrato de expedições e quests (proposta)
01/01/2027 • Dot • Revisão independente Fable em paralelo • **Concept técnico; não autorizado para merge/deploy.**

## 1. Base real do projeto
Leitura da main em 01/01: `expedicoes/catalogo.json` versão 1 tem três expedições existentes (Gruta da Nascente/Dive, Galerias dos Fósseis/Dig, Bosque Escondido/Cut). Cada uma tem local de entrada, requisito de companheiro e habilidade, mapa, retorno e descoberta. `expedicoes/expedicoes.js` contém elegibilidade por forma/learnset, catálogo, registro de visitas/descobertas e painel. `expedicoes/explorar.js` expõe `Expedicao.Jogo`, `Mapa`, bitmaps de colisão e caminhos, interações por ID, fases mantidas pelo jogo e callback `ouve(tipo,dado)`; a cena é desenhada separadamente. O atual caminho usa busca em grid de 8 px, fila de prioridade, consulta de colisão e limite de mapa. Não substituir esses procedimentos sem medir necessidade. O teste `tests/open-world/expeditions-save-browser.cjs` cobre conta A/B, versões futuras/corrompidas, cancelamento de carregamento e PWA offline.

O registro v1 existente usa namespace de conta `pokeranch-expedicoes-v1:<scope>` e valida estritamente a estrutura. **Não estender esse JSON com campos não reconhecidos.** Preservar 13 habitats, três expedições atuais, UI, dados de treinador e Pokémon. O conceito regional é novo, baseado na Ilha das Marés; não converter as expedições atuais em salas de boss.

## 2. Separação em módulos
| Módulo proposto | Responsabilidade | Integração mínima |
|---|---|---|
| World catalog | Destinos, setores, mapas, portas, pontos de entrada, IDs estáveis | Carrega só setor ativo e adjacência; prefetch opcional |
| Quest definitions | Objetivos, condições, textos, etapas, recompensas, replays | Dados JSON declarativos, sem JS dinâmico |
| Event reducer | Recebe fatos validados, atualiza progresso e emite efeitos | Adaptador de `ouve`, ações e resultados de batalha |
| NPC runtime | Posição, rotina e diálogo por estado; deslocamento local | Consulta colisão e paths existentes, grafo local opcional |
| Inventory/ledger | Reivindicação idempotente e saldo sintético inicialmente | Contrato futuro de itens/decoração/IV-EV, sem economia live |
| Persistence | Snapshot versionado, escopo de conta e sessão | Chave nova separada de descobertas v1; migrações explícitas |
| UI | Quadro de missões, diálogo, objetivos e saída | Reutiliza visual e idioma do jogo; sem alterar Trainer Cards |
| Encounter | Instância de combate opcionais, sinais e resultado | Adaptador ao Dojo de ação; batalha clássica e raids são módulos próprios |

Princípio: regras puras independentes da cena, do renderer e do Firebase. Estados determinísticos, eventos com ID e efeitos declarados. A renderização não concede itens ou completa missões sozinha. Primeiro validar com fixture e testes Node; só depois com jogo real em branch isolada, por autorização.

## 3. Contrato de dados
Cada entidade/região/objeto tem `id` único estável e posição no seu mapa. Cada definição de quest declara `schemaVersion`, `id`, `revision`, `destinationId`, `giverId`, `availability`, `steps[]`, `reward`, `repeatPolicy`. Objetivo tem `id`, `type` (dialogue, inspect, trigger, collect, escort, clearEncounter, return), condições declarativas, IDs de alvos, política all/any e texto de diário. Rotas alternativas são `any`; objetivos opcionais não travam turno principal. Sem exigir tipo de Pokémon se a habilidade de campo é o que importa. A disponibilidade deve usar fonte de aptidões atual, não uma lista arbitrária inventada.

Eventos: `{eventId,runId,sequence,type,mapId,actorId,targetId,payload}`. Validador autoritativo local inicialmente verifica mapa, posição/alvo, run e aceitação de missão. Para coop futura, o servidor é autoridade: replays idempotentes, versão de missão fixa por sessão e progressão compartilhada apenas para membros confirmados. Não confiar em timestamps de cliente, nem usar payload livre como concessão final.

Estados: available → accepted → active → objectivesComplete → rewardPending → completed. Pausar/retomar sem punição; abandonar mantém recompensas adquiridas e não concede recompensa final. Boss opcional tem estado próprio, não bloqueia missão de investigação nem mapa regional. Repetição, quando permitida, usa novo runId e política explícita; relíquias permanentes não duplicam.

Quest storage proposto: `pokeranch-quests-v1:<scope>` com versão própria, `runs`, `claimedRewards`, `flags` e cursor de eventos. Payload versionado, limitado e validado antes de escrita. Falha de persistência não sinaliza sucesso. Guardar início de encontro separado do estado durável de quest para recuperação segura após fechar jogo. Uma transação local de ledger por recompensa; futuro servidor deve aplicar operação de forma atômica. Não alterar storage v1 atual.

## 4. Navegação e performance
- Mapa regional em setores com limites e portas reais. Coords de mapa, sprite e célula nunca confundidas. Renderizar janela visível; carregamento de interiores isolados e adjacências por portas.
- O Ranger Guardian confirma estrutura de grafos, não A*. PokéRanch já tem busca local de grid; acrescentar grafo de marcos apenas se grande região justificar. Seguir arestas válidas via caminho local; se porta/obstáculo muda, invalidar cache apenas no setor atingido.
- NPC ocioso dorme/anda em frequência controlada; orçamento por quadro, sem pathfinding por entidade em cada frame.
- Estado do companheiro no rancho (ID, habitat de origem, vínculo) permanece intacto; presença em expedição é temporária, retorno seguro para entrada original; todo Pokémon elegível pode participar da atividade apropriada.
- Não copiar mapas, áudio, diálogos ou binários do acervo privado para GitHub. Referências do Ranger inspiram contratos próprios.

## 5. Missão vertical proposta na Ilha das Marés
**O Farol Adormecido — provisório para concept, não aprovação de lore.** Região desenvolvida anteriormente; a missão não é um checklist de visitas.

1. Vila: pescador relata que as luzes do farol pararam depois de uma tempestade. Conversa opcional aceita a missão, e o jogador recebe uma indicação de região, não o GPS completo.
2. Cais/mata: duas rotas reais para encontrar a estação antiga. A trilha normal usa ponte; alternativa Cut abre atalho. NPC da mata oferece pista de sequência. Não é obrigatório ter Cut para finalizar.
3. Costa: instalar dois componentes recuperados em lugares diferentes. Um pode ser obtido examinando uma estrutura na praia; outro pode ser obtido por caminho costeiro ou via Dive. A restauração abre um interior, visível no mapa.
4. Farol/observatório: inspecionar mecanismo, consertar com interação, e devolver o relato ao pesquisador. Recompensa única sugerida: luminária temática para decoração futura; um item de treinamento como alternativa a validar. Não implementar loja antes do conceito econômico.
5. **Opcional, missão paralela:** enfrentar criatura guardiã em área própria, três padrões legíveis (zona anunciada, objeto de cobertura, investida), janela justa de esquiva; combate com controle direto do Pokémon, sem popup/minigame. Medalha ou troféu temático apenas se vencer. Dificuldade por padrão/decisão, não por inflar HP. Próximo concept define oponente e compatibilidade de moves/espécies.
6. Coop futuro: duas estações em lados distintos podem ser ativadas em dupla; solo tem alternativa de deslocamento. A missão básica nunca exige conexão. Compartilhamento de objetivos e recompensas por contribuição/participação, sem duplicação.

Exemplo reduzido de fixture JSON (dados sintéticos):
```json
{
  "schemaVersion": 1,
  "id": "ilha-farol",
  "revision": 1,
  "destinationId": "ilha-das-mares",
  "giverId": "npc-pescador",
  "repeatPolicy": "once",
  "steps": [
    {"id":"pista","type":"dialogue","targets":["npc-pescador"]},
    {"id":"peca-a","type":"inspect","targets":["caixa-praia"]},
    {"id":"peca-b","type":"collect","policy":"any","targets":["componente-litoral","componente-dive"]},
    {"id":"restaurar","type":"interact","targets":["mecanismo-farol"],"requires":["peca-a","peca-b"]},
    {"id":"relato","type":"dialogue","targets":["npc-pesquisador"],"requires":["restaurar"]}
  ],
  "reward":{"id":"recompensa-farol-v1","kind":"decorationUnlock","itemId":"luminaria-maritima"},
  "optionalEncounters":["guardiao-farol"]
}
```
A chave de deduplicação de recompensa é conta + questId + rewardId (para única) ou conta + runId + rewardId (para repetível). As duas rotas para a peça B são alternativas para o mesmo objetivo, nunca dois pagamentos.

## 6. Testes de aceitação antes de integrar
1. Aceitar missão só por interação válida; mover/visitar região sem aceitar não completa.
2. Inspecionar mesmo item duas vezes, reemitir o mesmo eventId ou repetir callback de vitória não duplica progresso/recompensa.
3. Registrar duas alternativas ao mesmo objetivo; uma basta, a outra não dá crédito extra.
4. Eventos inválidos de outra conta, mapa, run ou NPC são rejeitados.
5. Sair do mapa, recarregar, reabrir e retomar a etapa sem perder Pokémon, ondas ou itens adquiridos; cancelamento de carregamento não inicia missão.
6. Corrupção e versão futura: não sobrescrever save e mostrar bloqueio coerente.
7. Boss derrotado não é necessário para terminar missão principal; sair antes da luta sem punição.
8. Alta população não aumenta busca no setor sem limite (orçamento e métricas); controles desktop/mobile e sem interpolação.
9. Teste de rotas: nenhuma porta/quest impossível, alternativa sem Dive/Cut quando requisito não obrigatório.
10. Teste sintético com IDs de contas diferentes; sem Firebase real. Depois revisar regressões existentes de expedições.

## 7. Ordem
A. Revisar este contrato e a missão vertical com Midas, mostrar concept visual. B. Implementar reducer e fixtures isolados, sem assets nem mudança de runtime. C. QA e demonstração jogável com dados sintéticos. D. Só depois de aprovar integrar adaptadores à engine existente e revisar com Fable. E. Coop/raids e recompensas duráveis só após validar contrato e infraestrutura online. 
O Fable pode aprofundar os formatos/algoritmos sem bloquear A–C. Não assumir que o método de Ranger foi confirmado quando não foi.
