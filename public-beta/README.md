# PokeRanch — preparação para beta público
**Fase 0.1 (30/12/2026).** Base publicada: Behavior Tree V3 / Open World piloto, commit `e54547e257647497938d4c66288c674749fff52f`.
A implementação desta pasta é isolada da versão pública. Nenhuma configuração do Firebase de produção é instalada por estes arquivos. Não aponte os testes para o projeto real.

## Decisões
Cada conta Google autenticada pelo Firebase tem um UID imutável no contexto da conta. O UID, não o endereço de e-mail nem um ID informado pela interface, identifica o rancho. Um novo jogador começa com perfil sem dados do rancho legado. Os 13 mapas, animações, assets e templates de cards são compartilhados como arquivos estáticos, não como progressão. O jogador pode registrar várias jornadas. A espécie não identifica um indivíduo: dois da mesma espécie, até do mesmo jogo, mantêm IDs distintos.

### Espaço de dados privado
Todos os documentos novos estão sob `players_v1/{uid}/{collection}/{id}`. Não há leitura/listagem pública desse espaço nesta fase.

| Coleção | Chave | Conteúdo | Alteração |
|---|---|---|---|
| profile | main | Nome, nome do rancho, sprite escolhido | revisão |
| ranch | main | Companheiro atual (`follow`), vazio quando não há | revisão |
| cards | ID da jornada | Jogo/template, treinador, ordem, notas | revisão + tombstone |
| pokemon | ID do indivíduo | Card de origem, dex, forma, shiny, apelido, Nature, habitat e presença no rancho | revisão + tombstone |
| state | Mesmo ID do indivíduo | Cinco necessidades, emoção, área/posição, destino e rotina, XP, vitórias, brincadeiras e horários V3 | revisão + tombstone |
| bonds | SHA-256 do par ordenado | Amizade/rivalidade, encontros, horário | revisão + tombstone |
| dojo | ID estável do evento | Vencedor, perdedor, horário, turnos | somente inclusão |

Todos os documentos têm `schemaVersion`, `revision`, `mutationId`, `updatedAt` (timestamp do servidor), `deleted`, `data`. A exclusão lógica conserva a revisão para o outro dispositivo detectar que seu dado está desatualizado. Um fluxo autenticado de exclusão completa da conta e retenção será implementado antes do beta.

O estado tem a mesma lista de campos do motor (`STATE_FIELDS`), e um teste acusa campo novo do motor que não esteja nela. A posição vai até o tamanho real de cada mapa (`MAP_SIZES`, igual nas regras), e outro teste compara com `tools/reserva.json`. O snapshot devolvido por `loadPlayer` leva `calm: 1`; sem essa marca, o motor subiria toda rivalidade para -15 ao carregar.

### Controle de acesso e sincronização
- `firestore.beta.rules`: nega por padrão; autoriza apenas UID autenticado igual ao UID no caminho; valida coleção, campos, intervalos, Nature/área e revisão. Nega criação de tombstone, mudança de batalha registrada e exclusão física. Não contém regras das coleções antigas. **Este arquivo é somente para o emulador**, não deve substituir as regras em produção.
- `schema.mjs`: esquema comum, validação e endereçamento dos tipos.
- `player-service.mjs`: primeiro acesso vazio ou recuperação de dados parciais, criação de perfil/cards/moradores, validação de card pertencente à conta, reconstrução do snapshot V3. Ainda não conectado à UI publicada.
- `repository.mjs`: API injetável para o SDK modular Firebase/Firestore. Cada instância é vinculada à conta ativa. Trocar a conta invalida a instância anterior. A fila offline é isolada por UID e preservada em erro de rede, quota ou conflito. Em browsers com Web Locks, a fila também usa essa coordenação entre abas. Sem Web Locks, usar uma única aba editora até uma camada completa de coordenação. O localStorage não é uma fronteira de segurança.
- `runTransaction` compara a revisão esperada com o servidor; rejeita conflito, não sobrescreve silenciosamente. ID da mutação permite confirmar um retry que já foi gravado quando a fila ainda não havia sido limpa. Uma operação posterior no documento invalida esse retry como conflito. A fila guarda apenas uma operação pendente por registro, e a interface futura concatenará alterações antes de enfileirar. Conflito fica pendente até escolha explícita. Timestamp e versão do Firestore destroem a dependência do relógio do dispositivo para concorrência.
- Leituras do servidor têm paginação. A interface futura usa cache explicitamente enquanto offline, exibindo se a cópia está desatualizada; não interpreta ausência de conexão como conta vazia. Novos registros de jogador não serão criados até a sessão ter sido confirmada pelo Firebase.
- O V3 continuará simulando movimento no dispositivo. Atualização em memória a cada 5 s não deve gerar 5 s de gravações na nuvem. A integração futura agregará mudanças, salvará apenas estados alterados em checkpoint de 60–120 s configurável, e eventos importantes no momento da confirmação. Ao retornar, restaurar a rotina resumida, sem punição por ausência. Sem limite artificial de moradores.
- A transação implementada é por documento. A integração do Dojo precisa de uma transação de grupo para gravação atômica do evento com os dois estados; a integridade referencial entre card, Pokémon e vínculo também pertence à próxima etapa. Este esquema isola contas e valida formatos; **não é anti-cheat**. O resultado de gameplay de um rancho privado é produzido pelo cliente. Rankings, comércio ou competição exigiriam lógica confiável no backend.

### Plano de migração sem arriscar o legado
A rotina `migration.mjs` produz apenas um plano de importação de estados V3, vínculos e batalhas. Ela valida IDs, conserva identidade, ignora órfãos e acusa dados ruins. IDs de par e evento são determinísticos para reconhecer uma importação repetida. A função não é autorizador: o operador precisa garantir, antes de chamá-la, que os dados e a lista de moradores pertencem ao UID. Jamais permitir que todo novo login importe o rancho público legado.

1. Identificar o UID real do proprietário por sessão administrativa confiável; inventariar as coleções atuais de time/edições, cards estáticos, IDs/V3 do navegador e versões dos dados.
2. Exportar backup e comparar contagem, IDs/nomes e relações. Preparar mapeamento card → indivíduo. Nenhuma exclusão ou renomeação de coleção existente.
3. Teste em projeto Firebase separado ou Emulator Suite. Mesclar o novo namespace às regras reais após revisão; não abrir acesso a `time` e `edicoes` para todos. O projeto de teste deve começar vazio por jogador.
4. Dry-run de estado V3 com lista verificada de moradores. Revisar relatórios de órfãos/falhas. Importar sob UID correto com transações e verificação de idempotência. Não sobrescrever revisões já existentes.
5. Carregar o novo perfil num preview somente para as contas de teste, preservar escolha de sprite, estrutura da timeline, mapas e passeios.
6. Confirmar sessões A/B: mesmas IDs locais não interferem; recarregamento; PC → Android → PC; perda de rede; conflitos; histórico; logout e troca de usuário no mesmo dispositivo.
7. Liberar beta por feature flag; preservar fallback read-only de snapshot para o dono e plano de rollback. Não permitir gravação dupla sem reconciliação, não apagar legado automaticamente.
8. Após aceite, operar o serviço público com métricas de custo, falhas e desempenho, regras revisadas, política de retenção e exclusão de conta. Qualquer recurso de visita virtual/share no futuro usa projeção separada com opt-in, nunca acesso global aos dados privados.

## Próximos incrementos
1. Integrar adaptador de autenticação Google, UI e dados individuais dos Trainer Cards no preview; fluxo primeiro login sem cards.
2. Construir a ponte entre IDs do novo roster e o motor já publicado; usar transação de Dojo, edição de avatar e tombstones; carregar/sincronizar por UID.
3. Migração controlada do rancho atual, revisão da publicação e beta fechado.
4. Expansão das visitas para os demais habitats, SFX Kit, passeios, diário e atividades. Não alterar o motor 2D nem o layout aprovado.

## Executar somente em ambiente local
Requer Node >=22, Java 21+ e dependências do package-lock. O CLI usado nos testes é fixado em 14.26.0 para compatibilidade com Java 21; dependências são exclusivamente de desenvolvimento nesta etapa.
```bash
cd public-beta
npm ci
npm test
npm run test:rules
```
O projeto `demo-pokeranch-beta-config` existe apenas no emulador. O teste de Rules recusa execução sem endereço local de emulador. **Não execute firebase deploy usando este arquivo.** Nenhuma chave de serviço nem credencial do Firebase real é necessária.
