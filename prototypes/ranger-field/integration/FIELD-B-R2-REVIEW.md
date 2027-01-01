# FIELD-B-R2 — QA independente e início de integração real B/C/D01

Candidatos fixados: FIELD-B-R2 `dcd9f3a7be309682d9efd9efe8f80d5889278ecb`; FIELD-C-R1 `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a`; D01-R1 `f73045ad851c20696aa9008383534a79f467a6a8`. Diff B R2 vs R1: sete arquivos só em motion/, incluindo 24 novos testes. Módulos e testes revisados antes de executar. Node 24.24.0, checkout temporário isolado.

## Reproduzir

Com os módulos fixados em motion/, host/ e d01/ (d01/ = conteúdo de prototypes/ilha/core do commit D01-R1) ao lado de integration/ em checkout de estudo:

```sh
node --test "motion/tests/*.test.js"
node integration/field-b-probes.mjs
node integration/field-b-r1-extra.mjs
node integration/field-b-r2-probes.mjs
```

**127/127** testes originais B, **14/14** contraprovas iniciais e **6/6** contraprovas R1. Todos os três resíduos R1 corrigidos (busy em remoção, safePoint em parede, promessa rejeitada). Probes adicionais B+C+D01 **7/9 PASS**, dois FAIL reais descritos abaixo. Sem navegador, UI real ou produção (stub de intenção somente), sem A nesta rodada. Não é playthrough completo.

## Passes integrados

- B bloqueia linha através de parede, quina e desnível; aceita linha livre, rejeita nível incompatível. Portão exige resposta atual, não altera obstáculos dentro da consulta. Retorno de emergência recusa interação e volta à normalidade ao alcançar margem.
- C usa posição autoritativa de `world.state().actor` na consulta `clearInteractionPath`, não coordenadas enviadas pela UI. O B permite consulta geométrica arbitrária por design; não é operação de progresso e não deve ser exposta como autoridade de ação.
- C + D01 reais recusam coleta através de parede; item comum na mesma margem é coletado; alvo com requiresAbility explícita é recusado sem habilidade e aceito com habilidade confirmada.

## Falha material de interface: linha livre ≠ alcance físico

Fixture sintética: corredor de água funda de 16 px, x32..48, entre duas margens de chão. Treinador x27,y40, item legítimo da definição (`componente-litoral`) x53,y40, distância 26 < alcance 34. Sem Dive/cross-deep-water e sem requiresAbility no item. B `moveTo` não encontra caminho completo, mas `clearInteractionPath` retorna true (intencionalmente não trata água como parede). C verifica distância, linha e somente requiresAbility expressa no alvo. Resultado observado em D01 real, não simulado:

```json
{"ok":true,"effects":[{"type":"stepCompleted","stepId":"peca-b","targetId":"componente-litoral","questId":"ilha-farol","runId":"qa-run"}]}
```

O save contém peca-b após chamada, sem conseguir atravessar. Com requiresAbility explícita, mesma situação é recusada por ability-missing. Portanto a regra atual funciona para autoria corretamente marcada, mas permite progresso indevido se item na margem oposta não vier anotado. Conversar de uma margem à outra pode ser legítimo; não transformar toda água em parede de visão.

**Recomendação de integração:** preservar LOS geométrico para diálogo; para interação física (collect/inspect/interact, conforme objetivo), consulta adicional pura e limitada por material/capacidade/alcance real, sem usar moveTo (muta rota). Adapter deve derivar política de regra/metadata autoritativa do alvo e da definição, não da UI. A assinatura da C-R1 é `world.clearInteractionPath({mapId,from,to,targetId})`, sem intent.type. Se um alvo tem papel fixo, o adapter pode resolver por targetId e mapa/definição, escolher LOS ou consulta física, e falhar fechado para alvo sem metadata. Se um mesmo alvo precisa de modos diferentes conforme ação, é necessário ampliar contrato do host para passar tipo validado; o host é responsável por essa distinção, não por inventar regra de movimento. Preferir uma pequena extensão ou um adapter validado, não reescrever C.

Também pode ser adotada uma regra de autoria estrita, verificada automaticamente em toda fixture: nenhum alvo físico pode estar dentro do alcance Euclidiano mas fisicamente inacessível por material/porta sem política expressa; exige regressões de margem, não só inspeção manual. Um check físico reduz risco quando mapas e alvos são expandidos. O modelo ainda não é online/anti-fraude.

## Falha pequena de borda

`standsAt` aceita x<=map.width e y<=map.height. Em mapa 128px, from (120,40) to (128,40) passa true embora endpoint 128 esteja fora da grade [0,128). Usar limites superiores exclusivos e autorar targets válidos. Corrigir de forma localizada, não exigir footprint inteiro livre do corpo do alvo (objeto/NPC próprio pode ser sólido e precisa permitir interação).

Sem alterações ao Duet, main, beta, ROM, arte, arquivos privados ou dados reais. Este teste não mede fidelidade à F03 ou desempenho/dispositivo.
