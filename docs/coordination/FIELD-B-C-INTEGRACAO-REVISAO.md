# FIELD-B e FIELD-C — fronteira de integração (01/01, 13h15 BRT)

- FIELD-B `duet/ranger-field-motion` @ 6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4. 2 commits, 21 arquivos novos exclusivamente motion. Dot reexecutou 73/73 testes Node. Não há tela, parâmetros de velocidade próprios e ainda não calibrados em Ranger.
- FIELD-C `duet/ranger-field-host` @ 5e6a526df9e6b17f4e514bc6847cf1cea16850e1. 2 commits, 22 arquivos somente host. Duet reporta 77 testes e prova Chromium de disputa em quatro abas. Revisão independente em andamento. Usa D01-R1 e D03-R2 (preferir R2). Não alterar nenhum deles. 
- **Sem aprovação de integração/produção ainda.** Contrato do [sprint FIELD](SPRINT-FIELD-PARALELO-02.md), base congelada, modo de renderização FIELD-A ainda pendente.

## Decisões comuns das sete lacunas FIELD-B e seis FIELD-C
1. Dimensão `height` é número em pixels; `elevation` é camada de nível/escadas; não chaves duplicadas. 
2. Portas: `requiresAbility` é capacidade confirmada de campo; `requiresSteps:string[]` são objetivos persistidos de missão. Não sobrecarregar requires com tipos distintos. FIELD-B mantém lógica física e chama `canPassQuestGate({mapId,doorId,requiresSteps})` síncrono para portão de quest, fail-closed se ausente/rejeitado. FIELD-C valida conta/run/ator/mapa, estado durável atual e etapas; adaptador mapeia IDs no mapa real. O núcleo de física não importa D01/D03. Portas sem requisito passam pela regra física; saídas não herdam requisito de entrada.
3. Retorno seguro: perda de habilidade não deve prender em água, ilhota/porta. Permissão é restrita à evacuação do trecho acessível com habilidade anteriormente confirmada (ou retorno seguro de estado restaurado), termina ao chegar em terra/caminho seguro, sem permitir novos portões, novos destinos, itens ou progressão. FIELD-C usa apenas habilidades legítimas, nunca emergency returnPermit. Não conceder permissão por qualquer porta gated em chão normal na inicialização.
4. `zOffset` é altura física/projetável em pixels que deriva de levelHeight. A arte que já inclui elevação não recebe deslocamento duas vezes; FIELD-A documenta a projeção e compara âncoras. A escada interpola; ID único e laterais bloqueadas. 
5. Snapshot: `actor` = treinador; `actors[]` = outros, sem duplicar actor. `camera` = foco do mundo; renderer aplica clamp e zoom inteiro. Enum 0 S,1 SE,2 E,3 NE,4 N,5 NW,6 W,7 SW. Adapter usa mapeamento explícito se FIELD-A divergir. 
6. FIELD-B `snapshotView()` → host world.state(), cancelMove() → world.stop(); catálogo do mapa e fontes de NPCs/objetos fornecidos por camada editorial/adaptador, incluindo ID, mapa, posição do pé, level, tipo e alvo. Não confundir objeto sólido com ponto de interação. Host precisa query/linha de interação entre pé e alvo: distância 34 px não basta se houver parede. Se mundo não puder validar acesso e houver obstáculo, fail-closed, não liberar item/quest através de parede.
7. `loadMap` e streaming ainda não implementados no FIELD-B; todos modelos carregados por createField, aceitável somente fixture pequena. Para região real, entrada/carregamento sob demanda, cancelamento, cache limitado, pré-validação do destino. 
8. Abandono: D01 mantém steps antigos até novo run; host considera inativos, fecha gate de entrada, retorno/saída sempre livre. Mudança de conta invalida mundo e UI da anterior. D03-R2 exige notice derivado de rewardGranted do commit próprio; never replay.

## FIELD-B R1 solicitado — contraprovas independentes
- Mapa sem portas com ilha e água funda: perde habilidade e canLeave() retorna true por não ter portas; jogador preso. Permissão precisa considerar caminho real ao ponto de segurança, não só porta.
- Entrada em Hub por porta gated, revogação de habilidade permite outro destino gated que não é retorno. Proibir uso geral/novas entradas. Inicialização em dry map com portas opcionais não justifica capability nova.
- Escadas distintas com IDs iguais permitem cruzar lateral indevida com salto z 8→24; rejeitar ID duplicado e conflito.
- Tick(NaN, input) cancela rota apesar de ignorado; dt finito gigantesco droppedTime Infinity, start direction toString aceito, soma de bounds pode estourar. Validar entradas antes de mutação e limitar valores.
- Gate de quest precisa API explícita conforme decisão acima. Preservar testes atuais, adicionar contraprovas. D01/D03/Field-A/C não editar.

## FIELD-C — revisão pendente
Host reconhece mesma conta/ator/mapa ao aceitar intenção e usa lock; no entanto canPass() lê estado da sessão em memória e precisa revalidar identidade/ator/scope atual e progresso durável (ex.: troca de conta antes de tick; outra aba abandona sem storage event ainda). Distância sem LOS requer integração real de física. Não liberar portão por estado stale. A saída sempre livre. Confirmar com testes independentes antes de recomendar correções adicionais.

Nenhum desses módulos é engine completa; a prova jogável conjunta precisará do renderer, cenário de teste e dados de mundo. Não construir a Ilha nem migrar rancho antes de validação visual/funcional.


### Resultado revisão independente FIELD-C, 13h16 BRT
Dot executou 57 testes da variante D01-R1 + D03-R2 reais, com Node e DOM mínimo do próprio módulo; todos passaram (não repetir casos R1 de UI). Não reexecutou Chromium real anunciado pelo Duet, nem teste físico. Cinco contraprovas adicionais: quatro falharam (canPass liberou portão após identidade A→B antes sync, actor de mundo trocado, abandono da missão por outra aba antes storage event; interação através de tile sólido a 32px) e rejeição de alvo em nível diferente passou. Solicitado C-R1 para revalidar progresso durável/identidade/mapa/actor na entrada, providenciar contrato de linha de interação com física e usar campos gate distintos. Saída sem requisitos sempre passa. Manter host.lock e rewardNotice D03-R2. C é protótipo e ainda não aprovado para integração. 
FIELD-B: além dos 73 internos reproduzidos, probes nativos de bancada passaram 10 e falharam 4 (permissão de retorno concedida indevidamente em solo normal sem capacidade, atravessa água funda sem Dive, porta opcional sem Dive e permissão não revogada na costa). Adaptador bruto tem diferenças de API (dt caps e porta direcional), não equivalem a falha física. B-R1 solicitado; não aprovar enquanto não corrigir.
