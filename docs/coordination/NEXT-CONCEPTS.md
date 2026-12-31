# PokéRanch — concepts da próxima fase

Decisões de design de 31/12/2026. Conceitos para aprovação e detalhamento, não código autorizado para publicação. A versão integrada de persistência, desempenho e rotinas está publicada na main (`0f64f4fb5fc53016253d0af603a1fdec15d41520`). A reformulação do Android será uma tarefa independente; preservar interface, Trainer Cards e mapas atuais.

## 01 — Talentos do companheiro

**Decisões confirmadas pelo mantenedor:** retirar Encore; manter os 11 demais golpes úteis; Follow Me convida até os 3 Pokémon elegíveis mais próximos, temporariamente. Os golpes úteis são disponíveis somente quando o Pokémon está seguindo o treinador, acionados por comando do jogador; não são novas atividades autônomas aleatórias. A Nature continua sendo o motor das rotinas já aprovadas. Pokémon sem golpe útil continuam participando normalmente das atividades.

Proposta de fluxo: no menu atual do companheiro, mostrar “Golpes úteis” apenas quando há golpe compatível. Ler a biblioteca de golpes/learnsets e disponibilidade de animação por espécie/forma; não inferir por tipo ou inventar golpes. A cobertura alegada pela auditoria externa precisa ser verificada na biblioteca exata, antes de codificar. Exigir contexto, raio local, duração e recarga; comunicar efeito com sprites de golpe e balões existentes.

| Golpe | Uso proposto |
|---|---|
| Protect | Escudo local temporário para moradores próximos na chuva |
| Sunny Day | Pequena área ensolarada temporária, sem mudar clima global |
| Follow Me | Convida até 3 elegíveis próximos por tempo limitado; não altera origem |
| Helping Hand | Auxílio moderado em treino, sem garantir vitórias |
| Flash | Ilumina o entorno no Pântano à noite |
| Wish | Conforto durante descanso, sem recarregar tudo |
| Water Sport | Refresca a área próxima no calor do Vale |
| Ember | Fogueira temporária em local seguro para descanso |
| Rain Dance | Chuva localizada que rega flores do Jardim |
| Sing | Interrompe briga momentaneamente; não apaga rivalidade |
| Heal Bell | Recupera uma parcela de ânimo/energia após treino |

O grupo de Follow Me não é uma segunda coleção, não muda o habitat de origem nem cria visita a amigos. Liberar membros quando contexto encerra ou passagem não é segura. Preservar limite de desempenho, sem limitar o elenco. Acompanhar o estado como temporário e verificar a regra existente de companheiro único. Testes com learnsets sintéticos, Pokémon sem golpe útil, formas, cooldown, clima, distância, cancelamento de acompanhamento e ausência de alteração em atividades autônomas.

## 02 — Álbum de descobertas

Extensão do Diário do rancho, sem trocar os Trainer Cards. Observar Pokémon da coleção que o treinador já possui, registrar momentos especiais e disponibilizar filtros por Pokémon, jornada e habitat. Exemplos: primeira visita ao Lago, recanto favorito encontrado, ajuda a outro Pokémon durante treino. O álbum conta memórias distintas; deduplicar por identidade estável do Pokémon e tipo/contexto do marco, não pela espécie ou apelido. Preservar o histórico de evolução e mudança de habitat, respeitar o isolamento de conta e o save existente. Sem nova captura obrigatória, moeda ou grind. Proposta visual: pequeno painel no Diário atual, cartões compactos e sprites já disponíveis, sem reformular a tela inicial nem Android.

## 03 — Pequenos acontecimentos

Oportunidades situacionais opcionais, derivadas das condições que já existem (clima, jardim, treinamento, descanso, noite), não novas tarefas aleatórias ou uma lista diária. Exemplo Jardim com flores necessitando água: sinal discreto quando treinador chega, possibilidade de usar Rain Dance de um companheiro elegível, reação local, registro único no Diário. Caso o jogador ignore, as rotinas naturais continuam sem punição. Outro exemplo: ajudar no treino ou iluminar o Pântano. Sem prazo obrigatório, moedas, bloqueio de conteúdo ou benefícios infinitos.

**Loop:** observar → ajudar se quiser → guardar uma memória. A atividade/estado natural fornece o contexto, a habilidade do companheiro oferece agência, e o Diário guarda o resultado.

## Ordem de trabalho sugerida

- A: contrato de elegibilidade, menu existente e pequeno piloto de golpes úteis (testes de efeito local, cooldown e companhia antes de ampliar aos 11).
- B: armazenamento/consulta de marcos do Diário com deduplicação e isolamento de conta.
- C: oportunidades opcionais que reutilizam o estado existente, sem aumentar o volume de atividades autônomas.
- Avaliar em branches isoladas, com testes, sem refazer a UI ou Android. O diagnóstico N5 sobre passeios a recantos locais fica separado e não deve modificar a cadência natural aprovada sem validação.
