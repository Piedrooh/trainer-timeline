# Diário do Rancho v1

O botão Diário abre um painel independente do mapa, adaptado ao celular.
O diário não gera ações, amizade, rivalidades, deslocamentos ou batalhas.

## Memórias
- Passeio com Pokémon acompanhante: deslocamento real do treinador, próximo ao acompanhante; uma memória por Pokémon/habitat/dia.
- Primeira visita: chegada confirmada pelo V3 a um habitat que não é o de origem; uma memória por Pokémon/habitat.
- Brincadeira: devolução efetiva da bolinha.
- Corrida: corrida do Campo terminada, uma memória por Pokémon por dia (`race`).
- Torneio: campeão e vice de cada torneio do Dojo (`tourney`), com a medalha no lugar do segundo retrato; `from` guarda se ele torceu pelo campeão e `to` é a hora, que torna cada torneio único.
- Encontro de equipes: encontro terminado (todos ganharam a goma), uma memória por time por dia (`team`). É o único tipo com até 8 Pokémon; o nome do time vai em `from`.
- Dojo: apenas lutas concluídas, com vencedor e perdedor (não altera a luta).
- Reencontro: reação positiva espontânea entre membros da mesma jornada.
- Evolução: alteração observada da espécie de um morador com ID estável, após a primeira observação. A primeira leitura não inventa histórico anterior.
- Navegação por dia, filtros, memória favorita e link para o Trainer Card, quando conhecido.

## Rivalidades atuais
Lista consultiva das regras existentes: pares explícitos, vínculo V3 <= -30 e rivalidades entre dragões. Busca por nome/apelido, sem duplicar pares, 20 por página. Habitat apresentado a partir do estado atual V3. A lista não inicia confrontos. Nenhum limite no número de Pokémon.

## Persistência e desempenho
Memórias e favoritas ficam no localStorage, separadas por escopo V3 (conta autenticada ou visitante), com gravação agrupada e flush ao ocultar/sair. Sem alteração de Firebase, sem migração de dados e sem sincronização entre dispositivos nesta versão. Não registra no modo Descanso. O código de registro é passivo e tolera erros de armazenamento. O painel possui paginação; a lista de rivalidades é calculada apenas quando aberta, sem pré-alocar todos os pares de dragões.

### Formato v2 (PR-009)
Chave nova `pokeranch-diario-v2:<escopo V3>`: cada Pokémon aparece uma vez numa tabela (`ids`) e cada memória é uma lista curta que aponta para ela. Ocupa cerca de 85% menos. O diário antigo (`pokeranch-diario-v1:`) é lido e juntado, e só sai depois que o novo foi gravado e conferido. Versão desconhecida não é sobrescrita; texto corrompido vai para `:recovery`.
Nenhuma memória é apagada sozinha. Acima de 1 MB o painel mostra o tamanho e "Arquivar antigas": baixa o arquivo e só tira do aparelho num segundo toque, sem mexer nas favoritas.
O pé do painel tem o Backup do rancho (Exportar e Importar), que leva o save V3, o diário e os outros registros locais da conta, sem o id da conta e sem falar com a nuvem.

Teste: `node tools/test-ranch-diary.cjs`. Também executar `node tests/open-world/engine.cjs`, `node tools/test-ranch-steps.cjs` e `node tools/test-ranch-water.cjs`.
