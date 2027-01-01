# CON-17 — Mega Evolução e transformações temporárias

**Solicitação do mantenedor (01/01/2027):** permitir Mega Evolução e outras formas similares em dungeons e atividades adequadas, aproveitando o botão de evolução que já existe. Concept a detalhar; não autoriza alterações de gameplay, publicação ou mudança nos Trainer Cards.

## Objetivo
Adicionar uma escolha estratégica e visual durante a aventura/combate com o Pokémon do jogador. A forma temporária deve fazer sentido no modo escolhido, preservar a identidade do Pokémon da jornada e respeitar os dados oficiais da forma. Não substituir o sistema existente de evolução permanente.

## Escopo e UX
- Reutilizar a posição, componente e linguagem do botão **Evoluir** atual. No contexto de rancho/ficha, ele continua com a função de evolução permanente que existe hoje. Em dungeon/encontro elegível, o mesmo espaço pode mostrar uma ação explícita como **Mega Evoluir**, **Transformar** ou o nome da mecânica habilitada, nunca um clique ambíguo com a evolução permanente.
- Antes de ativar, exibir forma/efeito e condições; botão só aparece habilitado para Pokémon e modo elegíveis, com feedback quando não puder usar. Confirmar de forma leve se necessário; o combate de ação não deve parar por minigame/modal longo. Não dar acesso por menu às entradas físicas das expedições.
- Começar pelo concept de **Mega Evolução**; avaliar separadamente transformações similares e formatos (ex.: Reversão Primal, Dynamax/Gigantamax, Terastalização e outras formas/mecânicas compatíveis), sem presumir que têm as mesmas condições/duração, que estão todas disponíveis ou que podem ser combinadas.
- Dungeons, encontros de ação e bosses/raids são usos candidatos. Avaliar se alguma transformação permanece durante a exploração de um trecho, ou se só vale durante o combate/encontro; reverter ao evento definido (fim de encontro, saída, derrota ou duração/regras específicas). No Dojo clássico e VS online, regras próprias por formato (CON-09/06/10/12); não alterar balanceamento atual do Dojo sem aprovação.
- Se a descoberta de uma relíquia, Mega Stone ou outro item vir a ser recompensa de dungeon, desenhar acesso legítimo com obtenção garantida/alternativa. Não obrigar grind de item raro para PvP competitivo, nem bloquear espécies sem transformação.

## Dados e equilíbrio
- Verificar catálogo de espécies, formas, sprites/efeitos, learnsets/habilidades e regras oficiais da geração/formato antes de definir requisitos. Não inventar forma/golpe para espécie inelegível; preservar TODOS os 900+ Pokémon jogáveis, com caminhos e estratégias equivalentes para quem não possui transformação.
- Atributos, tipos e habilidades mudam temporariamente conforme dados/regras validadas; derivar do Pokémon de origem e formato escolhido (atual referência do Dojo: nível 50/IV máximo; EV/IV conforme CON-16). Verificar tratamento de HP atual, PP, status, efeitos, troca/faint e retorno sem exploração por ativar/reverter. Avaliar limites de usos por encontro, custo, timing/telegraph e restrições a empilhar mecânicas conforme formato; não inventar balanceamento oficial. 
- Visual: sprites da forma correta, escala/pixel grid, footprint/colisão, direção, animação de ativação legível, efeitos e HUD de duração/estado para desktop e touch. Não permitir que tamanho de sprite altere colisão de forma injusta ou comprometa o mapa.
- Identidade persistente: ID, espécie/forma de origem, apelido, Trainer Card, habitat, histórico, atributos salvos e evolução permanente continuam intactos. Estado de transformação é temporário, vinculado a sessão/encontro; ao recarregar, reconectar, sair ou falhar, restaurar/reverter corretamente. Registrar conquista com contexto da forma usada, sem duplicar Pokémon, criar evolução permanente ou gravar a Mega como morador por engano.
- Online futuro: resultado/ativação autoritativos, checagem de elegibilidade, limite, sessão e permissão; não confiar em estado arbitrário enviado pelo cliente, tratar reconexão. Sem Firebase de produção em QA.

## Sequência e aprovação
1. Auditar botão Evoluir, dados de formas e condições; concept de contexto/telas/efeitos Mega em dungeon, testável sem tocar fluxo de evolução permanente.
2. Definir formato de combate, elegibilidade/item, ativação/reversão, regras reais, como funciona fora/entre encontros, e relação com recompensa.
3. Prototipar isoladamente após aprovação com Pokémon que tenha Mega, Pokémon que não tenha, formas especiais e espécie fraca; verificar sprites, regras, entrada/saída, retry, salvar/recarregar, duas contas, touch e performance.
4. Integrar com CON-07 (expedições), CON-11 (bosses), e CON-09/06/10/12 conforme formatos aprovados. Validar cada mecânica similar separadamente. 
5. Sem alteração da main, Trainer Cards reais, coleção ou deploy sem autorização específica. Alinhar os contratos/arquivos com Dot/Codex e Duet antes de paralelizar.

**Status:** solicitado para roadmap, aguardando conceitualização detalhada e decisão de quais mecanismos/formatos serão incluídos.
