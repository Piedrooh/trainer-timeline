# MAP-01 — Modelo reutilizável de criação de mapas PokéRanch

**Decisão do mantenedor em 02/01/2027, 15h04 BRT.** O objetivo do Posto não é produzir um único PNG: é transformar as decisões visuais e técnicas já aprendidas em uma fábrica de mapas reutilizável, capaz de acelerar os 13 habitats e destinos de expedição. O mapa é um conjunto dados + arte, não outra engine. O Posto é o primeiro perfil urbano; mapas de fora serão mais naturais, sem copiar as plantas dos jogos de referência.

## 1. Uma única cadeia de autoria

| Etapa | Entrada / saída | Critério de conclusão |
|---|---|---|
| Briefing espacial | tipo de habitat, escala nativa, dimensões, entradas, serviços, atividades, identidade, zonas intocáveis | propósito e conexão de cada elemento; aprovar distribuição antes de desenhar detalhes |
| Blockout funcional | polígonos/grade editável e rotas, largura de corredores, posições de portas e serviços | caminhos conectados e acessíveis, área útil suficiente para vegetação real, evitar mover edifícios depois |
| Gramática de assets | catálogo de piso, bordas/cantos/remates, módulos completos, árvores, fachadas, móveis, sombra, camada e origem | cada módulo tem dimensões nativas, origem/âncora e classe; não confundir efeito animado com terreno |
| Geometria e composição | camadas de base, transições, vegetação, objetos, profundidade e variantes por perfil | contornos orgânicos, densidade plausível, pé dos objetos no solo, transições pedra/terra sem cortes; sem mixels |
| Dados físicos | material por célula e máscaras exatas, sólido/hull por objeto, altura, portal, ponto seguro, emitters/rooms | todos os elementos visíveis têm comportamento coerente; sem parede invisível nem passagem pelo prédio |
| Exportação | mapa editável Tiled + manifesto/source id e hash, planos PNG nativos, mapa JSON, perfis de atores e emitters | build determinístico, arquivos de dados independentes; mesmo engine FIELD-CORE-GATE |
| Prévia + revisão | tela inteira 1×, zoom 2× sem interpolação, vistas de pé/oclusão/som, comparativos da área alterada, requisitos já aprovados | inspeção de arte antes de integrar; teste de física/efeitos no mesmo motor, não bancada incompleta |
| Checkpoint / revisão final | fonte privada versionada, assets específicos autorizados, testes, hashes, inventário de diferenças | checkpoint antes de testes demorados; recuperação reproduzível após perda de executor. Só publicar com autorização e QA completo |

A ferramenta de autoria deve reutilizar o gerador procedural CON-23 e as rotinas de composição existentes, não reimplementar o motor. Plantas manuais e sementes procedurais devem produzir o mesmo formato de dados. O próximo mapa começa por um perfil e pela gramática já construída, não por uma imagem colada.

## 2. Regras de design aprendidas

- **Fixar planta e escala primeiro.** No Posto moderno, 1024×768 e composição urbana aprovada são invariantes; mexer somente nas zonas explicitamente pedidas. Uma alteração de vegetação não justifica expandir o mapa ou mover prédios.
- **Planejar espaço útil antes de adicionar vegetação.** Se um corredor estreito impede um módulo nativo inteiro, ajustar a geometria autorizada (como acercar sebes ao prédio) para liberar área contínua e preservar circulação; não enfiar dezenas de microtufts recortados.
- **Separar terreno de efeito.** O atlas A03 é o tufo animado de reação do Ranger, não piso estático. Usá-lo para preencher uma faixa gerou aspecto artificial nas R28/R29. As bordas são compostas a partir de módulos de **terreno real** completos, com interior, bordas/cantos/remates, franja e transição baixa/média/alta. Núcleo e franja devem se entrelaçar em uma única composição, não mosaico de fragmentos. Sem redimensionar pixels, interpolar ou repetir faixas retas.
- **Perfil urbano:** prédios e caminhos com propósito, praça de convivência ligada à rua, bancos com orientação e espaço para sentar; vegetação natural em volumes, perímetro de transição para habitats; fachadas e bases ancoradas à grama. Sem elementos aleatórios só para ocupar espaço.
- **Perfil selvagem:** rotas sinuosas, clareiras, costas e margens com continuidade; gramados orgânicos e árvores com raiz/contato e distanciamento real. Use o gerador por seeds para topologia e combinação de módulos, não transformá-lo numa grade de retângulos. Cada região tem motivo para explorar.
- **Sombras:** sombra de contato segue silhueta/footprint, luz comum do mapa; não pintar retângulo solto nem sobrepor soleira. Objeto recortado completo, profundidade dada pelos pés. Gramado e árvore nunca competem pela área física.
- **Transições:** materiais visualmente coerentes, conexão gradual da rua à terra e de terra à vegetação, bordas/tijolos inteiros. O material físico/sonoro deve corresponder ao pixel visto, inclusive margens/água.
- **Não inventar fidelidade:** estudar referência autorizada privada; layout final próprio. Usar a técnica original e declarar adaptações. Não redistribuir ROMs, música protegida ou pacotes privados. Recursos de runtime devem ser os autorizados necessários, não o acervo inteiro.

## 3. Contrato de dados (camada de autoria, não novos nomes obrigatórios de runtime)

O exportador normaliza para o adaptador comum atual. Cada mapa deve possuir:

- identidade/revisão, perfil (urbano/wild), seed se procedural, dimensões em pixels e tile size nativo;
- regiões editáveis e zonas congeladas; origem, dimensão, âncora e função de cada módulo; camadas base/oclusão/props;
- material de cada célula + máscara exata quando necessária (low grass, tall grass, terra, pedra, madeira, areia, água rasa/profunda, abrigo, etc.); profundidade e colisão, objetos com hull e ponto Y;
- entradas/saídas e safe points, spawn, emitter de fonte e dados building/door/floor/roof/interior onde aplicável;
- IDs/versões da engine compartilhada e perfis de atores (ex. Piedro reach13/cut8), sem lógica ad hoc por habitat;
- manifesto de fontes autorizadas, hashes de entradas e saídas, seed/comandos reproduzíveis, QA visual, resultados e limitações.

As tabelas/nomes concretos são os já adotados no adaptador FIELD-F/D e na ponte de mapas. O manifesto pode descrever o formato existente em vez de duplicar dados.

## 4. Inspeção em dez passes (gate; não bastam 10 cliques)

1. Planta/utilidade: proposta e requisitos atuais, circulação, serviços, dimensões congeladas.
2. Grid/escala: pixels nativos, alpha, sem mixels, fonte correta.
3. Terreno: testar bordas/cantos/remates e todos os encontros; nenhuma costura óbvia ou fragmento de efeito usado como piso.
4. Vegetação: contornos inteiros, continuidade entre alturas, densidade, afastamento das raízes/fachadas.
5. Objetos e sombras: ancoragem, contato, orientação funcional, nenhuma sobreposição incoerente.
6. Materiais: correspondência arte/máscara e sons, transição suave; água rasa/profunda correta.
7. Colisão: navegação 8 direções, portas/portais, áreas seguras e corpos; nada intransitável sem motivo.
8. Efeitos: executar **FIELD-CORE-GATE completo**, sem perder chuva, água, tufo animado frontal (parado, movimento e saída), folhas, passos, pegadas, profundidade e fonte/interiores onde existem. Desativar somente tufo em controle negativo: o teste de imagem deve falhar enquanto material/velocidade continua OK.
9. Revisão jogável: desktop/mobile, toque/teclado/controle, oclusão e telas, 500 atores sintéticos quando aplicável; não chamar emulado de aparelho físico.
10. Delta/release: comparar com última revisão aprovada e proteger áreas não pedidas; source+manifesto, log, capturas/GIF, checkpoint privado e hash; PWA não inclui material de revisão e roda offline se aplicável; integração/produção somente após autorização.

**Quality gates de entrega:** toda falha bloqueia até corrigir ou registrar limitação e proposta explícita; não repetir a mesma falha numa revisão posterior. Usar referência 1× e zoom 2×, não aprovação de screenshot bonito isolado. Conservar exemplos positivos/negativos de cada tipo de terreno e automatizar os verificáveis. Revisão independente deve ser crítica, não apenas contar etapas.

## 5. Plano incremental

- R30: ajustar sebes/gramados do Posto SEM alterar tamanho/serviços; comprovar novo fluxo de autoria, exportar mapa-modelo quando aprovado.
- Consolidar regras de bordas/caps e catálogo de módulos por material: terreno nativo completo + perfil urbano/wild, parâmetros editáveis e metadados. Usar Tiled/gerador para visualização e exportação; engine é a mesma.
- FIELD-CORE-GATE: prova privada já existente do único adaptador nos dados Posto, Lago e seed73 com 501 atores, chuva e FPS emulado. Fonte/interiores contínuos e Ilha de produção têm validações específicas antes de integração; não declarar release completo por esta prova.
- Próximo mapa: gerar uma região natural em fluxo replicável, reutilizar modelo de autoria e mesma engine, registrar tempo/diferenças/falhas. Antes de multiplicar aos demais, comparar resultado e aprender com o teste, corrigindo a gramática uma vez para todos.
- Duet continua com Ilha/UI; Dot assume modelo de autoria, motor comum e revisão. Não editar as mesmas áreas sem combinar; nenhuma publicação automática por esta diretriz.

Status: padrão de autoria definido e aprovado como direção; a primeira prova executável/documentada de R30 e integração de todos os mecanismos está em andamento. Não confundir processo formalizado com pipeline integral pronto.

## Resultado da primeira prova R30 (02/01/2027, 15h22 BRT)
A autoria tornou-se reproduzível por manifesto com seed, módulos, posições/âncoras, limites, máscara e SHA da referência. Exemplo urbano: sebes recolhidas para liberar espaço suficiente para 15 módulos de terreno completos 54×70, vegetação baixa onde a faixa estreita não comporta grama alta, sem redimensionar ou usar atlas de partículas como terreno. Exportação Tiled, 70.770 pixels de alterações autorizadas, zero alterações fora das zonas, 74 motivos baixos/médios, seis junções íntegras, zero sobreposição de material com edifício. Render idêntico em nova execução. QA local: 8.110/8.110 amostras conectadas, oito centros, oito direções, quatro bancos e quatro acessos.

**Prova do contrato único:** os dados Posto R29→R30 foram importados no adaptador comum V2, 38 arquivos JS/CSS byte-idênticos, dados Lago e seed73 imutáveis. Validado Posto R30 + Lago + gerador por seis combinações Chromium desktop/mobile, 501 atores e 24 amostras 59–62 FPS arredondadas, zero erros. Tufo/folhas/pisadas em oito centros nas duas plataformas, três maciços novos, água/pegadas/chuva, fonte 8 quadros com áudio, entrada contínua do Arquivo e retorno sem carregamento de cena. Fontes, manifesto, snapshots privados, GIFs e relatórios foram preservados na Library. Esta prova comprova autoria pixel-reproduzível e mudança de dados sem alterar engine; **a arte do Posto R30 ainda depende de aprovação visual do mantenedor**. Não publicar. Central/Expedições cutaways sob medida, integração da Ilha/conta/PWA e aparelho físico são pendências, não falsos resultados verdes. Ilha é a primeira expedição, mas o acabamento está explicitamente adiado enquanto o Posto é prioridade.

## Aprovação visual R30 e próximos ajustes (02/01/2027, 15h32 BRT)
Midas aprovou a direção visual do R30 (“Agora sim cara”), e autorizou dois ajustes isolados: refinar levemente os patches do jardim inferior esquerdo (R31, preservar restante do mapa 1024×768) e adaptar os interiores contínuos da Central e Expedições ao mesmo motor comum V2 que já integra o Arquivo. Não redesenhar praça/telhados/sebes/fonte/acessos ou alterar a arte aprovada fora da zona indicada. As novas plantas internas devem caber nos footprints reais, sem reduzir/interpolar sprites; manter câmera, soleira e posição na cena, paredes/colisão e ordem de render. Separar demonstração de mobiliário/serviços da ligação real às contas e menus, validar regressão completa. Duas frentes independentes em paralelo, sem publicar automaticamente e sem retomar a Ilha adiada.

## Regra permanente — reutilizar a técnica, não clonar a aparência (02/01/2027, 16h16 BRT)
Pedido explícito do mantenedor após avaliar R32–R34: **o objetivo do modelo de autoria é repetir o padrão de qualidade, não repetir o mesmo desenho.** Arquivo 1 é referência de uma mancha de grama alta pequena aprovada; altura, densidade do núcleo, escala, silhueta de folhas completas, franja e a relação entre o volume estático e o tufo ao pisar devem se manter coerentes. Os demais patches precisam ter contornos nativos distintos e orgânicos, não cópias, espelhamentos evidentes, fitas iguais, recortes de efeito ou simples aumento arbitrário da densidade. A grama animada não deve parecer maior/mais volumosa que o terreno onde emerge, especialmente em manchas estreitas. O efeito FIELD-F/Ranger, já aprovado, permanece íntegro e **não** deve ser substituído, removido ou redimensionado para esconder uma falha de autoria visual.

**Procedimento reutilizável de autoria:** escolher variantes completas do catálogo de terreno cuja altura, núcleo, franja e escala se aproximem do exemplar aprovado; variar silhuetas e agrupamento respeitando a fase da grade, materiais e espaço disponível. Não esticar assets, preencher todo corredor com retalhos ou mudar planta/dimensões só para acomodar grama alta. Se não houver espaço para um núcleo de grama alto convincente, usar transição baixa/média com material correto ou propor local adjacente. Não marcar área visualmente baixa como alta apenas para gerar efeito.

**Gate visual e funcional adicional:** antes de enviar um novo mapa, comparar ao exemplar aprovado em 1× e 3× nearest-neighbor, mesma escala, câmera, ator e direção; mostrar estático sem ator, entrada, parado com tufo vivo (três quadros), caminhada e saída em linhas transversais comparáveis do núcleo e da borda inferior. Verificar que posição/duração da reação não deriva de uma rota ou fase de tile discrepante, que a máscara de material coincide com o núcleo visível e que o efeito não sobresai artificialmente ao cruzar a borda. Testar terreno/material e assert pixel/âncora do tufo, incluindo controle negativo. Manter áreas previamente aprovadas intactas (delta local) e registrar a aprovação visual por variante. Este padrão de referência técnica e variação visual vale também para árvores, rochas, sebes, fachadas e demais assets nos próximos habitats. Não repetir os erros de cópia visual ou comparação enganosa de trajetórias.

## R35 aprovado e autorização de publicação (02/01/2027, 16h27 BRT)
Após R32–R35, Midas aprovou as variantes naturais da grama atrás das casas: Arquivo 1 como referência técnica, outras cinco com silhuetas variadas, não clonadas. Autorizou publicar (“Ok, agora sim, Pode subir”). A autorização cobre a versão Posto R35 e três interiores contínuos no rancho existente, mantendo Firebase preexistente, saves e controles, 12 outros habitats, Dojo e Ilha sem regressão. Não cobre revogar portais, publicar acervo bruto, introduzir novas credenciais/dados privados ou outras features. Candidato local usa adaptação Posto-only ao motor e testes sintéticos, ainda precisa ativação deliberada e CI em base atual, verificação de rollback, teste offline/multi-conta, segurança de metadata e cache, código de QA não acessível em produção. Revisão visual e testes aprovados não equivalem automaticamente a deploy. Executar QA final do candidato exato, PR isolado e publicação verificada, sem alterações paralelas na Ilha. Preservar rollback e tornar evidente a etapa real de deploy.

## R35 publicado — handoff para Duet (02/01/2027, 16h49 BRT)
**Publicado e verificado.** [PR #10](https://github.com/Piedrooh/trainer-timeline/pull/10) aprovado no CI (run 53347671818), squash na main `a9a7420cf87eb0f48880ce59008375760c25e7e8`, a partir de `c7f6e1caa457d07238f809d4be07d10f156623e6`. O candidato remoto `55c229aa8fa2b8caec8c4f7a54c6b28dd43bb1d1` corresponde à árvore local revisada `27fc271ea2972037ef6a1ea930dda42dc672789e`. Pages confirmado: rancho HTML carrega `tt.009d986b.ranch.js`, SW `0eec4071a9`, manifesto Posto e módulo bridge com MIME correto; tela renderizada no navegador. Testes locais de regressão, contas sintéticas, offline, controles, três interiores contínuos, 13 habitats, chegada de moradores, Dojo, Ilha e áudio/efeitos passaram. O teste físico de Bruno continua pendente; não confundir métricas sintéticas com o desempenho real.

**Handoff:** Posto R35 é a nova referência de produção em https://piedrooh.github.io/trainer-timeline/rancho.html. Rebasear novas frentes na main atual antes de trabalhar, consultar este padrão e manter a arte e o comportamento aprovados. Ilha das Marés permanece adiada (câmera, zoom, INPUT-04 e integração restante no roadmap); não reabrir por iniciativa própria. Os demais 12 habitats ainda usam seus mapas anteriores; a migração futura deve usar o mesmo contrato de motor e os gates documentados. A próxima tarefa visual não deve reproduzir o Posto como mapa, apenas seu padrão técnico.
