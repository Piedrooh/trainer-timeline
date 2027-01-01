# Adaptador de interação FIELD-03 — correção estreita de alcance físico

Esta entrega adiciona apenas código original de integração e testes. Candidatos lidos no checkout temporário: B-R2 `dcd9f3a7be309682d9efd9efe8f80d5889278ecb`, C-R1 `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a`, D01-R1 `f73045ad851c20696aa9008383534a79f467a6a8`. Não altera nenhum deles, main, beta ou FIELD-A; não copia código ou assets externos para Git. Nenhum save real ou V2.

## Por que existe

O teste anterior FIELD-B-R2-REVIEW.md reproduziu duas falhas na interface B+C: coleta da peça da missão através de um canal de 16px sem Dive (26px de distância), mesmo sem caminho físico; endpoint exatamente x=map.width aceito. A linha de visão de B deliberadamente não considera água como parede; queremos preservar a possibilidade de conversar de uma margem à outra.

## Usar no adaptador do mundo confiável

```js
import {createInteractionAdapter} from './interaction-adapter.mjs';

const clearInteractionPath = createInteractionAdapter({
  field,                     // o B-R2 real
  maps,                      // as MESMAS fixtures entregues a createField
  worldMap: () => currentMapAndTrustedTargets(), // fonte autoritativa atual, sem UI
  definition,                // D01-R1; roles fixos por mapa/alvo
  footprint                  // exatamente a configuração física do player em B;
                             // omitir só se B usa seu footprint default
});
world.clearInteractionPath = clearInteractionPath;
```

O callback continua retornando boolean, sem mudar a assinatura do C-R1. C determina a proximidade 34px, identidade, alvo e estado da quest; este adapter reforça a geometria, não gera fato/progresso/recompensa. Exige mapId e dimensões compatíveis com B, origem igual ao pé/nível atual real e endpoint igual ao único alvo autoritativo (objetos do mapa/atores do snapshot). Os limites dos dois endpoints são [0,width) e [0,height). Retorno de emergência não permite interação. Alvo desconhecido, duplicado ou com papéis mistos diálogo/físico é recusado. Roles derivam da definição confiável, nunca de um campo na intenção da UI. Accept/claim/dialogue usam LOS. Collect/inspect/interact usam LOS **mais** o teste de material.

O teste adicional usa `compileMap()` do B e seus `cellGate` reais: um segmento curto varrido pela caixa retangular assimétrica configurada em B recusa interseção com uma região cujo material exige uma habilidade ausente na lista real `field.status().abilities`. Não adivinha "água" por nome: também funciona com outros materiais condicionados. Acessos/objetos fechados, níveis, portas de missão e obstáculos continuam na LOS real de B. Retorno emprestado não entra como habilidade. A consulta não chama moveTo, setAbilities, tick ou save. Mapas são compilados uma vez no momento de criação; ao substituir fixture geométrica ou perfil, recriar o adapter com a mesma fonte usada por B (não são dados que a UI pode alterar).

**Limites:** isto é teste de alcance físico direto/curto e por material, não planejador de caminho completo e não prova que todo corpo do ator/objeto cabe em uma posição visual. É conservador perto de bordas: a caixa não entra em material proibido mesmo se o ponto visual do item estiver alcançável com a mão. Ao tocar uma face exatamente, a matemática aceita sem atravessar. Se uma atividade pede interação remota intencional, declare política explícita em futura versão, em vez de usar papel físico genérico. O perfil retangular é a versão B-R2; se a geometria mudar para círculos/polígonos ou outro perfil com F03, atualizar o teste de interseção e a API de geometria, não misturar medidas. O teste não substitui validação de autoria (roles, localização, alvos duplicados, transições/fixtures) nem um caminho real de IA. Para alvos com papéis mistos diálogo/físico, C-R1 não passa intent.type na query; por segurança, recusamos. Futuramente C pode passar o papel validado pela definição, evitando bloquear alvos legítimos. O mesmo tipo físico compartilhado usa a mesma política de alcance. Não vincular capabilities ao caller, nem autorizar online pela proteção do client.

## Reproduzir

Checkout temporário contendo motion/ do B-R2, host/ do C-R1 e d01/ = prototypes/ilha/core do SHA D01-R1, ao lado de integration/ desta branch:

```sh
node integration/interaction-adapter-probes.mjs
```

Node 24.24.0: **11/11 PASS**. Fixture sintética e UI stub de intenção (sem DOM real). O código real C e o D01 gravam/recusam factual progress com locks/memória sintéticos. A contraprova anterior de coleta sem Dive agora retorna path-blocked, progresso não contém peca-b e save permanece byte a byte, bem como snapshot/status do campo não mudam. Diálogo através do canal continua permitido na proximidade C. Testados: item na margem, repetição sem novo progresso, Dive legítimo com+sem metadata, habilidade explícita em alvo na mesma margem, item de água profunda com habilidade, emergência, endpoint de borda, spoof de origem/destino/papel, ID duplicado/desconhecido/misto, outros materiais, perfil assimétrico, parede sólida. Não é teste de arte, browser, FPS, contas reais, fluxo completo ou multi-player. A revisão anterior mantém as contraprovas negativas sem adapter; elas intencionalmente demonstram a diferença. Não alterar suas expectativas.

A aprovação do adapter vale só para integração isolada. A fixture compartilhada e o playtest visual/funcional ainda precisam passar. Nenhuma publicação do jogo.
