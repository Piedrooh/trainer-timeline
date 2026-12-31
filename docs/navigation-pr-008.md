# PR-008: passeios raros, rotinas e visitas entre habitats

Base exata: `3e1701328cb930704af9c6b3594e210040bcd401` (PR-007 integrada, com persistência PR-002 e otimização PR-006). Diagnóstico de referência: PR-004 (Duet), confirmado com regressões independentes. Esta é uma branch candidata; não é publicação nem merge.

## Ajustes conservadores N1–N4

- **N1 — recuperação:** em casa ou durante descanso offline, curiosidade retorna gradualmente a um equilíbrio por Nature; caminhar pelo próprio habitat não esgota para sempre a vontade de viajar. O descanso iniciado por cansaço continua até 60 de energia, acima dos 58 necessários para uma nova viagem. Saves V3 antigos com curiosidade 0 e energia 38 voltam a permitir passeios sem resetar histórico.
- **N2 — lotação:** nem casa cheia nem área cheia eliminam o temporizador ou a condição de saúde. A primeira saída continua possível após 1–4 min. Após retornar, espera cerca de 10–20 min em casa (Nature pesa modestamente), e uma visita normal dura aproximadamente 3,5–6,5 min; se a casa estiver cheia, a visita pode durar 7–10 min e o Pokémon permanece no habitat aberto com espaço enquanto sua casa estiver lotada. As condições da tarde/noite continuam mandando a todos de volta. Isso evita o vaivém exausto e as migrações a cada minuto. O save mantém o temporizador longo ao recarregar (sanitização do limite futuro foi ampliada só para nextTrip).
- **N3 — exploração:** os destinos próximos seguem padrão; Natures com exploração >= 65 às vezes escolhem destinos elegíveis a duas etapas, e a partir de 80 podem chegar a três. A probabilidade de preferir a lista de destinos distantes é de aproximadamente 11–28%, apenas se houver opção segura e a casa não estiver lotada. Caseiros isolados continuam fazendo trajetos curtos. A casa lotada pode procurar alternativas antes de voltar, sem ignorar descanso, timer ou clima. Reservas de destinos e trechos recíprocos são respeitados; o cache de ocupação é invalidado imediatamente ao chegar ou mudar de habitat na ficha. Nenhuma decisão de viagem usa amizade.
- **N4 — rotina:** a pausa do dia e a volta se adiantam até 30 min para Natures caseiras. O período noturno (20h30–5h30) fica igual para todas. Clima grave (tempestade, granizo, areia) impede novas partidas, inclusive reservas ainda em casa, e pode pausar um trajeto de ida em habitat aberto; retorno seguro e travessia por um habitat fechado que seja passagem não são bloqueados.

Sem alterações na interface, mapas, regras de tipo/portais, segurança de saves, Firebase, tamanho do elenco, sistema de amizade, limite preexistente de eventos ou local de origem. A Neve, Vulcão, Usina e Pântano continuam restritos à casa de origem, o Celeiro não é destino de visitas, e nadadores não viajam sozinhos. N5 (passeio local/social) permanece fora desta entrega. Não se altera o pathfinding físico nem a lógica de chegada visível: continuam as máscaras e buscas já usadas por cada passagem.

## Comparação sintética independente

Mesmas sementes, Nature, casas, clock a cada 5s, grafo e máscaras reais das duas versões; sem rede nem contas reais. Os números abaixo são a simulação dos mapas fora da tela, não FPS nem um teste visual.

| Cenário/medida | PR-007 base | PR-008 |
|---|---:|---:|
| 13 moradores na Floresta + 12 distribuídos, 2h, pernas totais | 2656 | 232 |
| Pior morador da Floresta, pernas/h | 96 | 6 |
| Pior morador do cenário lotado, pernas/h | 96 | 9 |
| 96 moradores distribuídos, 14h–18h, partidas | 1127 | 673 |
| 96 moradores distribuídos, visitas multitrecho iniciadas | 3 | 67 |
| 96 moradores distribuídos, 14h–18h, pior minuto (pernas) | 27 | 17 |
| 96 moradores distribuídos, 16h–21h, pernas totais / pior minuto | 1374 / 27 | 740 / 17 |
| Morador sozinho no Campo, 4h de tarde, partidas por Nature (mín–máx) | 1–37 | 9–12 |
| Primeira sessão de 20 min, partidas por Nature (mín–máx) | 1–3 | 1–2 |
| 10º dia em sessões de 30 min, partidas por Nature (mín–máx) | 0–4 | 2 |
| Natures sem passeio no 10º dia | 15/25 | 0/25 |

O aumento de diversidade não exige aumento geral de partidas: elas caíram cerca de 40% no cenário distribuído e o pior caso de pingue-pongue caiu 94% na Floresta. Viagens multitrecho de exploradores apareceram a partir do Posto, Campo, Floresta, Lago, Montanha e Jardim. O cenário individual não produziu multitrechos para Natures de alcance curto. O ritmo real varia conforme relógio, clima, tamanho do elenco, mapas e atividade visível.

## Testes

`tests/open-world/navigation.cjs` verifica simulação comparável, teto de picos, 25 Natures, primeira sessão curta e repetição após 10 dias, recuperação de save esgotado, horário, tempestade/granizo/areia, lotação sem vaivém, cache atualizado, persistência do timer longo, ida/volta recíproca com geometria real, origem fixa e volta noturna fora da tela. Testa corpos de 17–78 px nas 26 passagens direcionadas.

`tests/open-world/performance.cjs` conserva os antigos SHA256 da PR-007 em modo histórico e verifica-os contra a base. Como as viagens novas são propositais, compara por padrão a versão rápida com a versão de referência equivalente, trocando SOMENTE o cálculo de cardinalidade ativo O(1) pela varredura lenta anterior. Os percursos/saves completos permanecem idênticos entre os dois motores novos, inclusive alteração de roster, histórico inativo, remoção/reinserção, companheiro e troca de conta. A diferença entre navegação antiga e nova não é mascarada como equivalência de comportamento.

```sh
node tests/open-world/navigation.cjs
node tests/open-world/navigation.cjs --baseline <(git show 3e1701328cb930704af9c6b3594e210040bcd401:tools/ranch-v3-engine.js)
node tests/open-world/performance.cjs --baseline <(git show 3e1701328cb930704af9c6b3594e210040bcd401:tools/ranch-v3-engine.js)
node tests/open-world/engine.cjs
for f in tools/test-ranch-{diary,garden,motor,steps,water,persistence}.cjs; do node "$f" || exit; done
python3 tools/test-page-bundles.py
```

Esses conjuntos passaram localmente, também as checagens de sintaxe e git diff --check. tools/pwa.py regenerou os bundles oficiais. O runner Chromium da base foi validado separadamente; o candidato ainda precisa desse teste e do aparelho Android real. A simulação não conta custo de movimentação local, tempo de passagem física, toque ou efeitos de composição/paint. No mapa aberto, a lógica existente pode dormir no destino e terminar a volta após a manhã.
