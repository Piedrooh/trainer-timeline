# CON-02 — Compêndio do Rancho: prévia visual

**Status:** primeiro recorte implementado/testado em branch isolada `codex/con-02-compendio` (`40eed6383d5ad84eea25ff7662cd6ba9402f96e9`). Em 01/01/2027, o mantenedor pediu priorizar a expansão das Expedições antes de retomá-lo. Adiado, sem integração na main/sem publicação. Base consultada `3cdc016adb3e18d38e387a925176a45fe54b4476`; preservar o trabalho atual de Diário, Expedições e Dojo.

## Objetivo

Dar motivo para explorar e dominar desafios, sem transformar o rancho em checklist. O Compêndio reúne conquistas reais que o jogador escolheu perseguir. O Diário mantém suas memórias e Rivalidades atuais; não duplicar seus registros ou alterar suas regras.

## Interface proposta

- Terceira aba **Compêndio** no painel do Diário do Rancho, ao lado de Memórias e Rivalidades atuais, para não lotar a barra de comando. Três categorias: Relíquias, Medalhas e Troféus.
- Relíquias: cards de descobertas, usando os sprites e imagens de expedições existentes; nome, contexto, data e companheiro da descoberta se disponível. Item ainda não encontrado não revela nome, arte ou descrição. Sem porcentagem, obrigação ou tarefas.
- Ao tocar uma relíquia, mostrar seus metadados de primeira descoberta e descrição do catálogo. Ações de exposição propostas: selecionar relíquias favoritas para uma vitrine física no Posto; o local e a arte da vitrine ainda precisam de aprovação. Não inventar novo mapa nem obstruir passos.
- Medalhas: exibir campeões por identidade do Pokémon (sprite/forma atual e evento histórico), data e medalha; Pokémon ainda sem conquista podem aparecer discretamente, mas não recebem falsa medalha. O modo comandado do torneio precisa ser completado antes de conceder a medalha. Treino 1×1/autônomo não equivale a ganhar o torneio.
- Troféus: futuras recompensas únicas de dungeons, chefes, raids e torneios quando os desafios forem aprovados. Nenhuma recompensa por visitar mapas via menu; nenhum prêmio de gameplay ainda inexistente. Tela vazia explica o propósito sem checklist de tarefas.
- O protótipo apresentado usa dados fictícios para ilustrar os estados. Reaproveita os sprites existentes de Pérola de água doce, Amonite e Folha dourada; a descoberta escondida permanece sem spoiler. Nenhum dado real de conta.

## Direção de recompensas — 01/01/2027

O mantenedor gostou da direção de tornar as dungeons mais recompensadoras e solicitou customização do rancho (CON-15). A proposta é que algumas conquistas rendam decoração exclusiva, outras revelem pistas/acesso a novos segredos, e outras concedam troféus; possíveis cosméticos/interações ficam a avaliar. A vitrine é um primeiro recorte de exposição; não substitui o sistema próprio de customização, que o mantenedor esclareceu incluir loja ou método para adquirir/desbloquear itens e decorar o rancho. Dungeons são uma fonte complementar de recompensas, não a única. Consultar CON-15; modelo de aquisição, economia e posicionamento ainda em concept. Exemplos (a conceitualizar): decoração aquática por concluir a Gruta, câmara secreta nas Galerias dos Fósseis e árvore ornamental rara no Bosque. Sem benefícios de poder que tornem exploração obrigatória no competitivo.

## Vertical slice após aprovação do concept

1. Integrar aba e visualização responsiva em branch isolada; usar a leitura atual de `Expedicoes().progresso` com filtro de itens descobertos. Não reescrever o registro.
2. Ler as três descobertas atuais a partir do catálogo e save por conta; já existe primeira descoberta por expedição/ID, timestamp e companheiro {id,nome,especie}. Não retroregistrar data ou nome ausente. Histórico não muda após evolução; IDs estáveis.
3. Se a vitrine for aprovada, implementar seleção persistente e exibição opcional de relíquias reais, sem duplicar propriedade. Validar localização, colisão e arte PMD antes de tocar no mapa.
4. Projetar contratos de medalhas e troféus, integrando à modalidade de torneio comandado somente após validação da vitória legítima (F4). IDs por conta/desafio/Pokémon, deduplicação, registro histórico; sem criar troféu de teste em save real.
5. Ampliar repertório de recompensas significativas com CON-07A/B/C, CON-11 e CON-12, sem depender de completar todas as dungeons.

## Dados e testes

Reutilizar save autenticado, backup, proteção de versão e junção entre janelas. Nenhuma escrita no Firebase real durante desenvolvimento/testes. Não criar uma coleção paralela de descobertas. Testar: descoberta antiga já registrada; duplicação/reabertura; item não encontrado sem spoilers; evolução e remoção/reinserção de Pokémon; troca de conta; versão futura/corrompida; sincronização/duas janelas; viewport desktop/mobile, touch/teclado, movimento reduzido. Não registrar uma medalha em derrota, cancelamento, treino comum, torneio autônomo ou evento duplicado.

Fontes: `expedicoes/catalogo.json`, `expedicoes/expedicoes.js`, `tools/tt.js`, `docs/expedicoes-aba.md`, `docs/save-na-conta.md`, `docs/dojo-manual.md`. Este briefing é um concept, não uma autorização para alterar main ou publicar.
