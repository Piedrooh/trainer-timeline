# FIELD-03 — harness de QA transversal (Dot)

[CON-18](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/CON-18-MOTOR-CAMPO-RANGER.md) · [sprint FIELD 02](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/SPRINT-FIELD-PARALELO-02.md). Base main bf9b922a05bc4eacc16721989d9de68c0ccf83c0; branch isolada. Nenhum asset privado, sprite, música, D01/D03, engine publicada ou código dos outros agentes entra aqui.

**Cuidado:** fixture.mjs e reference.mjs são apenas geometria original sintética e oráculos para validar a suíte, **não** propostas de motor, mapa regional, simulação original Ranger ou candidato de implementação. Nenhuma rotina proprietária foi extraída. Dimensões em pixels nativos, célula 16; height é número de pixels, elevation é metadado separado (não duas chaves height!). Campo 384×256, interior 96×80, velocidade de teste 72px/s e raio do pé de teste 4px. A porta opcional do fixture tem requisito artificial Dive só para provar o retorno sem capacidade; não é lore nem gating obrigatório da ilha. IDs e geometria são sintéticos, conversíveis em grids/camadas dos módulos reais.

## Executar

Na raiz, Node 20+ e nenhuma dependência:
~~~sh
node prototypes/ranger-field/integration/field-qa.mjs
node prototypes/ranger-field/integration/field-qa.mjs --self-test
~~~
--self-test comprova que a suíte detecta sete defeitos deliberados nos mocks: diagonal rápida, atravessar parede, grama sem máscara, copa errada em frente, saída indevidamente condicionada à habilidade, recompensa indevida após falha e câmera fora do mapa. Não é prova de defeito em código real.

Resultado verificado pela entrada CLI em Node v24.24.0, em pasta temporária isolada: **21/21 grupos positivos, 7/7 negativos detectados**. Um adaptador vazio, label explícito, resultou em 1 validação do fixture + 20 SKIPs, comprovando que ausência de módulos não é apresentada como validação. Nenhum FIELD-A, B ou C real foi executado neste trabalho. Testes de propriedade de pixels usam o raster lógico retangular do mock; **nenhum Canvas/arte/browser real foi renderizado**.

## Adotar módulos reais quando chegarem

Revisar todos os diffs/arquivos antes de executar. Combinar somente diretórios autorizados em checkout descartável com SHAs registrados; não mesclar branches para facilitar teste. Criar um adaptador revisado localmente:
~~~sh
node prototypes/ranger-field/integration/field-qa.mjs --adapter ./caminho/adapter-revisado.mjs
~~~
O export default contém label com proveniência/SHAs reais e os grupos que estiverem disponíveis (motion, render, host). Pode testar B isoladamente e deixar A/C ausentes; os respectivos testes imprimem SKIP. Após integração completa, qualquer SKIP real necessário continua gate aberto. Adaptadores convertem formatos e coletam resultados observados; **não podem implementar o comportamento por conta própria para fazer teste passar**, retornar resultado pré-esperado, ajustar identidade para mascarar falha ou executar mock no lugar da entrega sem rótulo. Forma abaixo é a porta de teste, **não** exigência da API interna do Duet.

### Motion (FIELD-B)

motion.create(fixture,{mapId,x,y,level,abilities}) -> objeto com tick(dt,{dx,dy}) em segundos, snapshot() no formato de render do sprint + transitions (contador observável de trocas), transition(doorId) -> {ok}, setAbilities(ids) e requestPath(x,y) (últimos, probes opcionais caso sem API). Configurar velocidade/raio sintéticos declarados no fixture para os testes. Snapshot actor.x/y é pé físico, não posição arredondada de tela; level/zOffset separados. transition representa a operação validada e inspecionada, não teletransporte de debug. Se módulo observar porta automaticamente, adapter recolhe resultado real do gatilho e contador, sem ignorar colisor/gate.

Verifica diagonal + particionamento de dt, sweep 1.5s sob alta distância, canto interno, tronco e casa sólidos vs copa e grama passáveis, subida apenas pela escada (sem atravessar penhasco), volta segura, água rasa/funda e Dive, passos de caminho sem snap e saída de porta segura após perda de capacidade. O teste sintético de caminho só exige movimento limitado, pé livre, sem teleporte; não prova busca A*, replanejamento de obstáculos móveis ou seguir NPC real.

### Render (FIELD-A)

render.capture(fixture,snapshot,{width,height}) -> {camera:{x,y,zoom},commands,smoothing,ownerAtWorld?}. commands são observações de draw (id,kind:'actor'/'shadow'/etc.,screen:{x,y,w,h},anchor? em pixels de tela). O teste não exige determinada linguagem de rasterização. Normalizar IDs de qa-player, qa-npc-a/z, shadow:qa-player, grass, water, canopy no adapter. Anchor projetada deve vir do output de render, não recalculada a partir do resultado esperado.

ownerAtWorld(x,y) opcional lê a camada efetivamente visível naquele pixel do fixture (por ex., chamar getImageData e mapear cores opacas distintas da arte sintética de teste). O mock usa proprietário lógico de retângulos; **real adapter não pode inferir esse valor meramente da camada esperada sem verificar o pixel**. Sem acesso a pixel/diagnóstico real, os três testes imprimem SKIP. Verifica ordem determinística inclusive empate de pé, snapshot/fixture imutáveis, camera clamp, escala inteira/smoothing false e âncora pixel-alinhada com posição física fracionária preservada, sombra e projeção, máscara só das pernas na grama/água e copa atrás/em frente. Não prova alpha/sprite final, densidade física fracionária, perspectiva ou FPS.

### Host (FIELD-C)

host.create(fixture,{context:{scope,runId,actorId,session},location?},storage) -> objeto com:
- intent({type,targetId}) -> {ok,reason?,effects:[],rewardNotice:null|{id,session}};
- snapshot() -> {context,location,quest:{status,events,ledger},input:{dx,dy},modal:null|{mode,dialogueId},rewardNotice?}; normalize observações do host, não forje progresso;
- setLocation({mapId,x,y}), setInput({dx,dy}), modalChange({session,mode,dialogueId}), switchContext(context). setLocation é somente configuração do ponto de partida em prova isolada, não debug de gameplay ou mecanismo de bypass de validação.
- storage tem read/write e fail(flag) de memória; adapter mapeia **operações reais** de persistência para esse backend injetado (ou fornece wrapper documentado). Uma conta por chave de teste; não usa storage do rancho/Firebase. Instâncias diferentes devem ler o mesmo backend sintético sem mascarar estado desatualizado.

Prova oferta inicial sem fato, proximidade, mapa, tipo/envelope inválidos; modal separado de fatos + limpeza de input e fechamento de diálogo correto; recompensa só após commit e efeito próprio, falha e replay silenciosos; troca/reabertura de contexto e deixar campo sem abandono. O host de referência é síncrono exclusivamente para fixture; disputa entre duas instâncias é **sequencial** e não prova concorrência em múltiplas abas. D01-R1 locks reais e D03-R2 confirmação explícita de rewardNotice continuam obrigatórios no host candidato. Adaptador pode estender testes assíncronos; não usar fonte de produção para teste de conta.

## Gates não substituídos pelo harness

1. Revisar código e fixtures FIELD-A/B/C reais, comparar formatos/camada elevação, congelar interface após prova. 
2. Montar preview local autorizado e executar percurso contínuo grama curta→alta→árvore→parede→escada→água→porta e retorno, NPC/companheiro cruzando frente/trás. Capturar pixels/quadros e comparar fonte privada autorizada e material original produzido, sem publicar assets.
3. Real browser desktop/mobile: pan/câmera/clipping, DPR, touch/teclado/joystick, colisão com obstáculos móveis, entrada/fechamento modal, voltar do mapa, qualidade e acessibilidade; medir FPS/memória e dispositivos físicos, não prometer pelo mock.
4. Integração D01-R1/D03-R2 real sob lock do navegador, sem conta real; confirmar notice/acompanhamento de contexto, todos os fluxos/revisões; sem merge/deploy até aprovação visual/jogável do mantenedor.
