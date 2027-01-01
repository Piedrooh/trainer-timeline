# FIELD-03 + STORY V2: jornada integrada isolada

**Prova técnica, não protótipo artístico nem aprovação de produção.** Usa apenas fixture sintética e módulos reais fixados. Não altera a jornada V1, migra dados, acessa conta real ou publica assets. 

| Módulo | SHA |
|---|---|
| FIELD-A-R1 | `fea51fc9676c3e990edfab9708af413e5ede926a` |
| FIELD-B-R2 | `dcd9f3a7be309682d9efd9efe8f80d5889278ecb` |
| STORY-B-R1 | `4ed9506b89ee3d911ae4fc08d82425a645a57875` |
| STORY-C-R1 | `c4933aa638b08861f5773a60bd09fd3a5e752739` |
| D03-R2 | `da066c5db9c23f4d90480a356ffabc568f3c69f7` |
| FIELD-C-R1 (apenas input e DOM do teste) | `9ad6e07dcaa1a7cecba9b82d3b9e16128dcd256a` |
| adaptador V2 | `812a0a87d6a5c90f8d9eceeba0dd67e111819333` |

## Reproduzir
Usar checkout de estudo com os diretórios lado a lado: `integration/` desta branch, `motion/`, `render/`, `host/` de prototypes/ranger-field; `story-progression/` de prototypes/story/progression, `story-host/` de prototypes/story/host, `ui/` de prototypes/ilha/ui nos commits fixados. Incluir `host/tests/dom.js`, `motion/tests/helpers.js` e `render/tests/tela-soft.js`; UI é ESM (`package.json` com type module se necessário). Não copiar módulos alheios para esta branch.

```sh
node integration/story-interaction-probes.mjs
node integration/story-journey-probes.mjs
FIELD_SOFT=1 node integration/story-journey-probes.mjs
```

Node 24.24.0, Canvas nativo `@napi-rs/canvas` já instalado, DOM mínimo real da infraestrutura de teste FIELD-C; memória e locks serializados de teste. Sem navegador real ou instalação de dependências. A prova é de API/canvas/input/estado, não CSS, acessibilidade, Android ou lock de navegador.

## Resultados
Os **6/6** probes V2 anteriores passaram novamente no STORY-C-R1, sem alteração de adaptador, e a jornada completa passou. Execução final nativa: **2.827 frames, 168.892 draws**, p50 0,86 ms e p95 2,05 ms na CPU desta máquina, incluindo validações. Fallback software também PASS com os mesmos frames e draws, p50 13,10 ms/p95 18,56 ms. Não é FPS mobile/browser, nem carga de 900 Pokémon.

- Mesma geometria canônica FIELD-03 e dois quests sintéticos, um principal e um secundário. Aceites e ações via D03 real. Seleção/pausa/retomada via contrato de diário do host, não uma UI nova. Alvo de inspeção compartilhado só paga a missão selecionada em uma ação; outra ação depois de retomar permite o segundo progresso. Não injeta eventos diretamente no reducer.
- Caminha pelos quatro mapas por física real (rotas moveTo e joystick), sem teleporte de debug. Grama e copa validadas por píxeis; subida só pela escada, nível correto e sem elevação duplicada. Fonte única de posição/colisão, render não altera snapshot físico. Marcador contextual do Dive usa `scene()` → estado de objeto do renderer: não aparece antes de aceitar, aparece durante, some após completar.
- Portão do Farol fechado antes das duas etapas e atravessado só depois. Declaração de requisitos V2 mapeia nomes simples a quest + etapa no host. Em água funda, perda de Dive antes de novo sync recusa clique stale com returning e save invariável; retorno à margem revoga permissão; reativar capacidade autoriza coletar.
- Com a missão ativa e objeto visível, troca da conta A→B **antes** de sync: consultas ficam vazias e marcador não é desenhado. Após sync imediato, D03 sem missão/alvo e save B inexistente; comando da sessão anterior rejeitado, retorno a A restaura progresso sem gravação espúria. Segunda troca após conclusão mantém ambos os prêmios isolados.
- Claim da lateral e claim concorrente da principal em duas montagens de teste: dois prêmios duráveis no total, duas notificações de recompensa (uma por prêmio), uma única celebração para a disputa final. Terceira montagem/reload não repete prêmio, nem oferece claim ao conversar novamente. A posição inicial da segunda montagem é a posição fisicamente alcançada pela primeira, não persistência de pose implementada.
- Todas as coordenadas físicas verificadas em cada render; o movimento permanece contínuo. Mapa/altura/fase/câmera projetados à API de A conforme integração V1. Render sintético original, não arte aprovada.

## Limites explícitos
Sem cutover de V1, browser/Android, UI de diário, geometria FIELD-D/E, layouts finais, NPCs em movimento/contexto de reposicionamento, persistência de mapa ou rede real. O estado contextual nesta fixture é presença de marcador estático; reposicionamento de NPC requer integração de autoridade espacial futura. O renderer usa atlas sintético e estados existentes; animações push/swim podem usar fallback. Sem alterações em main/beta/Duet ou publicação. 
