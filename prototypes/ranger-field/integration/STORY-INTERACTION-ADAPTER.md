# FIELD-03 ↔ STORY-C — ações físicas e diálogo do catálogo V2

Extensão do adaptador original, sem mudança nos módulos de terceiros ou produção. Candidatos reais no checkout de estudo:

- STORY-C `a10763129b2bf6e7d6f24d626332e9de5e6011c1` (entrega inicial, suas duas correções de revisão de identidade/mapa continuam pendentes; não foram remendadas aqui).
- STORY-B-R1 `4ed9506b89ee3d911ae4fc08d82425a645a57875`.
- FIELD-B-R2 `dcd9f3a7be309682d9efd9efe8f80d5889278ecb`.
- D03-R2 `da066c5db9c23f4d90480a356ffabc568f3c69f7`. FIELD-C-R1 para input e DOM mínimo de testes.

## Contrato

```js
import {createInteractionAdapter} from './interaction-adapter.mjs';
world.clearInteractionPath = createInteractionAdapter({
  field, maps, worldMap: () => trustedCurrentMapAndTargets(),
  catalog, validateCatalog: story.validateCatalog,
  idleDialogue: [{mapId: 'mapa', targetId: 'npc-sem-missao'}],
  footprint // exatamente o mesmo de B, ou default se B o usa
});
```

O catálogo é validado pelo STORY-B e a tabela de ações é compilada uma única vez, chave mapa + alvo. Contatos de aceitação/pagamento registram sua ação exata (accept/claim), além de dialogue para o botão de conversa. Etapas registram só seu tipo. NPC com fala ociosa requer entrada explicitamente autorada com mapId e targetId; não inferimos seu mapa de content.idle global. Alvo compartilhado pode ter ações físicas e diálogo; **não há fallback** de uma ação desconhecida para diálogo. Uma consulta V2 sem action, com ação não registrada, alvo/mapa ausente, coordenadas fora de [0,W)×[0,H), origem diferente do actor atual, alvo não único/diferente da posição autoritativa, ou retorno ativo recebe false. V1 continua com `definition` e política conservadora anterior, sem exigir action.

STORY-C passa action de fato/oferta validada pelo host em reach.js, não do payload arbitrário da UI. A consulta geométrica não decide que a missão está ativa, que a etapa pode progredir, ou que o prêmio é legítimo; C e STORY-B ainda validam antes da escrita. Para diálogo/accept/claim, usa LOS real de B. Para collect/inspect/interact, adicionalmente a varredura física de material com habilidades reais do B (não returnPermit). Mantém a política de água não ser parede para conversa; proíbe coleta através de material condicionado sem capacidade. Inspect de texto ocioso que não aparece como etapa inspect no catálogo fica conservadoramente fechado: se for necessário, especificar registro autoritativo desse papel em futura versão. Não usar o adapter como interface direta de intenção da UI. 

Mapas têm que ser as mesmas fixtures imutáveis compiladas por B, com o perfil real configurado; recriar adapter ao trocar geometria, mapa/catálogo ou perfil. Se scene() muda posição/presença de NPC com progresso, worldMap deve devolver a projeção de cena autoritativa (sem alterar a geometria compilada). A revisão de stale map/identity da STORY-C continua outra responsabilidade. Polígonos/círculos de FIELD-D requerem a futura API de sweep aprovada em vez de assumir caixa atual; sem comparação estética.

## Reproduzir

Em checkout temporário, `integration/` desta branch, `story-host/` do conteúdo prototypes/story/host no SHA acima, `story-progression/` do conteúdo prototypes/story/progression de R1, `motion/`, `ui/` e `host/` (inclui tests/dom.js) fixados. Para regressão V1 também `d01/` e `render/` dos pins do FIELD-03-UNIFIED.md.

```sh
node integration/story-interaction-probes.mjs
node integration/interaction-adapter-probes.mjs
node integration/unified-field-probes.mjs
```

Node 24.24.0 no checkout isolado:

- **6/6** novas verificações V2.
- **11/11** contraprovas V1 anteriores, intactas.
- **PASS** prova unificada V1 novamente (3055 frames, 181917 draws; Canvas nativo, DOM mínimo).
- V2 usa UI D03 real e C real; memória/lock sintéticos. Alvo misto no lado oposto do canal: aceita e recebe recompensa da missão de conversa sem Dive, depois a coleta da missão física é recusada por path-blocked e save byte a byte não muda; ação inspect não cadastrada recusada por host. Após adquirir Dive, coleta real e recompensa da segunda missão uma vez. Reenvio + reabertura não duplicam prêmio/aviso. Inspect/interact registrados também negados sem competência e aceitos com ela em consultas diretas. Teste de idle autorado, origem/endereço/borda adulterados, emergência bloqueando ambos os tipos.
- Não testa migração V1→V2, as duas falhas de STORY-C-R1 em revisão, navegador/real Web Locks/Android, layout, mapas reais, FIELD-D/E ou assets privados. Nenhuma alteração a Duet, main/beta/deploy.
