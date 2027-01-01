# QA do adaptador regional — fronteira com a engine publicada

01/01/2027 — Dot. Este documento prepara a composição do protótipo, não autoriza alteração na main. Fonte conferida no SHA bf9b922a05bc4eacc16721989d9de68c0ccf83c0. Os três módulos Duet são testados isoladamente no contrato [SPRINT-ILHA-PARALELO-01](SPRINT-ILHA-PARALELO-01.md). Nenhum deles deve modificar os arquivos atuais.

## 1. Evidência no código publicado
| Ponto | Fonte | Consequência |
|---|---|---|
| Interação local | `expedicoes/explorar.js` J.opcao/J.age (linhas 62–82) | Só fase livre, seleção por proximidade <34px; tipos atuais explicitamente enumerados. Um botão de NPC novo não é uma descoberta antiga. Adaptador valida proximidade/mapa/ator e fase, e emite fato somente após sucesso real. |
| Troca de mapa | J.vai (linha 53) | Reinicia rota, trilha do companheiro, efeitos e campos visuais. Preservar IDs do mundo regional; não confundir evento mapa com missão concluída. |
| Saída | J.volta e loop (89, 102, 220–225) | Saída inicia fase e só termina depois. Não creditar recompensa nem concluir visita por clicar cancelar/fechar. Rotas de retorno e snapshot durável independentes. |
| Render | Separação modelo/desenho e HUD (138–173) | UI D03 somente emite intenção. Nenhum efeito de claim vindo do renderer, frame ou animação. |
| Colisão | Mapa.pode (21), Mapa.caminho (29) | Raio e 6 pontos de amostra; map preview D02 poderá ter regras diferentes, então compatibilidade com escala e colisão real deve ser validada antes de integrar. |
| Carregamento | prepara() (184–189) | Atualmente carrega X.mapas inteiro e imagens; aceitável para pequenas expedições atuais, mas **não reutilizar sem alteração** num destino regional. Futuro adaptador deve carregar setores sob demanda e adjacência limitada, com cancelamento e liberação de cache. |
| Dados de expedições | registroExpedicoes() em `expedicoes/expedicoes.js` (79–114) | JSON estrito, chave por scope, relê registro a cada atualização. Novo save independente. Uma escrita confirmada para progresso+claim; falha retorna erro e não deve sinalizar sucesso. |
| QA publicado | `tests/open-world/expeditions-save-browser.cjs` | Harness usa conta sintética A/B, tempo determinístico, armazenamento local, sem Firebase real. Reaproveitar o princípio, não editar o teste antigo. |

## 2. Event adapter (contrato de comportamento)
A UI conhece o snapshot e a ação pretendida, nunca um evento validado. O host mantém identidade de conta/run/ator, mapa ativo, coordenadas e sessão carregada; rejeita intenções fora do alvo, mapa, distância, fase ou sessão. Faz deduplicação por evento e atribui sequence monotônica só após validar. O reducer também verifica run, actor, mapa/alvo e sequência. A confirmação visual depende da escrita durável, não do evento bruto.

| Fato de protótipo | Verificação no host | Origem de fato (futura integração) |
|---|---|---|
| accept | NPC pescador, diálogo selecionado e disponível | interação confirmada, não `mapa` ou `entrou` |
| dialogue | conversa com NPC alvo e etapa válida | callback de fluxo de diálogo |
| inspect/collect | objeto alvo, distância e habilidade se necessária; objeto já movido não repete recompensa | término da interação, não início de animação |
| interact | mecanismo acessível e ambas peças no snapshot | confirmação da operação; gate por IDs de objetivos |
| pause/resume | sessão válida | saída de interface/retomada explícita, não caminhada |
| abandon | decisão explícita | host (UI recomenda confirmação); saída do destino NÃO abandona |
| claim | retorno ao pesquisador e ledger não reivindicado | transação local progresso+ledger confirmada antes do toast |

As demais callbacks existentes (`pista`, `mudou`, `descoberta`, `mapa`, `subiu`, `saiu`) pertencem às três expedições publicadas. Não remapear globalmente nem conceder quest nova ao visitar um mapa antigo. A Ilha tem identidade de destino própria; usar adapter apenas naquela sessão.

## 3. Cenários transversais de regressão para revisão
- Abrir e cancelar carregamento antes da chegada → sem missão/visita/recompensa nova; nenhum callback tardio aplica progresso.
- Trocar conta enquanto o mapa carrega → descartar sessão anterior; novo scope. Fechar janela e voltar à conta original retoma snapshot, sem mistura de moradores.
- Ativar duas vezes o último objetivo ou claim por teclado/touch → no máximo um ledger. Se storage retorna erro, não mostrar recompensa; retry explícito e idempotente.
- Trocar setor com gate dinâmico e retornar → preservar state, entrada caminhável, sem teleportar para dentro de objetos; mapa sem gate sempre acessível.
- Caminho normal sem habilidades de campo → missão base completa; Dive/Cut só benefícios opcionais; não inferir elegibilidade por tipo.
- Em 900+ espécies/formas, o host só usa identidade estável e learnset existente quando necessário; nada depende de sprites de uma espécie específica.
- Sem forced grind, timed failure, colisão artificial dos novos portões com habitats antigos, loot real ou alterações de Dojo; retorno ao rancho sempre disponível.

O harness independente `codex/ilha-integration` testa fixtures antes de testar os módulos submetidos. Quando os três módulos existirem, primeiro revisar código e escopo, depois executar testes em ambiente isolado, unir somente num candidato sem deploy, filmar/mostrar o fluxo ao mantenedor e aguardar decisão. A parte de combate/coop permanece em Fable F02; não bloqueia a prova de quest.
