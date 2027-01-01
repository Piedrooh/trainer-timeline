# Briefing Fable — revisão independente de sistemas Ranger

Objetivo: aprofundar as descobertas já verificadas para orientar **implementações próprias** de expedições, quests, NPCs, Dojo de ação e raids no PokéRanch. Não alterar a main nem o beta.

## Entradas
- Repositório: Piedrooh/trainer-timeline, branch coordination/pokeranch.
- Leia docs/coordination/ranger-tools/GAMEPLAY-STUDY.md e README.md.
- O mantenedor possui o acervo privado de estudo das próprias cópias, inclusive os quatro ZIPs de gameplay e relatório de análise interna. Se tiver acesso autorizado à conta do mantenedor, leia o índice 01-LEIA-ME-SISTEMAS-E-GAMEPLAY.txt e abra os pacotes localmente. Não publique links privados, ROMs, executáveis, imagens, diálogos, música ou bytecode.

## Tarefa do Fable (revisão em paralelo)
1. Avaliar a análise estática de combate: confirmar classificação dos módulos, fluxo de comandos, máquina de estados e referências a tabelas; identificar lacunas.
2. Aprofundar a leitura dos parâmetros e scripts de batalha: procurar uma amostra verificável de ações, transições, condições e temporização. Não atribuir significado só pelo nome de um símbolo; registrar evidência, limites e o método de validação. Não presumir que a captura Ranger equivalha ao combate clássico.
3. Avaliar navegação: verificar nos dados locais de Guardian os grafos, referências, geometria e relações entre camadas; investigar a lógica de busca e movimentação, distinguindo estrutura de algoritmo efetivamente demonstrado. 
4. Rever a estrutura de 24 missões multiplayer e os catálogos de eventos/quests; propor uma adaptação original para expedições/raids, respeitando o rancho cozy, exploração voluntária, todos os Pokémon e recompensas significativas.
5. Priorizar as descobertas aproveitáveis na engine atual: combate de ação controlado pelo jogador, NPCs orientados por eventos, navegação eficiente e missões cooperativas. Não programar features ainda.

## Entrega
Criar branch review/fable-ranger-systems a partir de coordination/pokeranch. Entregar apenas um relatório original em docs/coordination/ranger-tools/FABLE-REVIEW.md com tabelas: sistema, evidência confirmada, hipótese, teste reproduzível e recomendação. Ferramentas próprias opcionais em diretório de revisão, sem dados proprietários embutidos. Inclua limitações e três próximos experimentos que valem o tempo. Não mover/redistribuir o acervo, não fazer merge nem deploy. Informe commit e arquivos ao mantenedor para revisão pelo Dot.
