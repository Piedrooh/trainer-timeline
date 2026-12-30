# PokeRanch — Mundo aberto, fase 2 (BH V3)

## Estrutura
- Os 13 mapas existentes definem o grafo; só passagens recíprocas são utilizáveis.
- A origem permanente vem do Trainer Card. O destino temporário, tempo de permanência, intervalo entre trechos e posição ficam no salvamento V3 local por conta. Evolução, mudança manual de habitat e salvamentos V3 anteriores conservam identidade, XP, vínculos e histórico.
- Exploração por Nature, curiosidade, energia, conforto e hora; nenhuma amizade determina viagens entre habitats. Encontros e relações locais continuam.
- Viagens ficam normalmente a um trecho; exploradores podem escolher até dois. Retorno por caminho de vizinhos, priorizado no fim do dia ou se cansado/desconfortável. Uma visita não altera o Trainer Card.
- Rotinas: manhã (exploração), meio do dia (pausa mais provável para Natures tranquilas), tarde (exploração/treino), fim do dia (retorno/repouso) e noite (sono). Moradores de origem Dojo priorizam voltar ao Dojo à tarde.
- Nadadores exclusivos não usam trilhas terrestres; voadores só partem a pé depois de pousar. Ambientes extremos (Neve, Vulcão, Usina, Pântano) recebem viagens apenas de seus próprios moradores no retorno, por enquanto. Eles podem sair para áreas adjacentes.
- No mapa ativo: A* com máscara corporal e candidatos de portal, desvio e nova tentativa se ocupado. A chegada por portal utiliza espaço livre. Fora do mapa: cada passagem é um evento adjacente entre pontos válidos, com atraso; não há simulação de cada quadro. Se o mapa ativo estiver bloqueado, adia; um visitante que ainda esteja visível ao anoitecer pode descansar ali e retornar depois. As camas antigas continuam válidas quando o morador está em casa.
- Posto: visitantes reais substituem amostras aleatórias na sessão jogável; o número de visitantes oscila naturalmente. O papel de parede/descanso conserva o elenco decorativo e não grava viagens.
- Colisões e detecção de encontros consultam células espaciais próximas, incluindo o treinador. O orçamento de busca adia trabalho; não limita indivíduos. Mantém-se o desenho de todos os moradores elegíveis ao mapa.
- PWA: novo JS com fingerprint e novo cache; os cards continuam usando o JS anteriormente publicado, sem mudança de UI. Sem novos arquivos de áudio, sem alteração de Firebase/online.

## Verificação
Com Node instalado: `node tests/open-world/engine.cjs`.

Com Playwright e Chromium instalados: `node tests/open-world/browser.cjs` (ou informe `CHROMIUM=/caminho/chromium`). O teste usa host sintético test.local, intercepta rede e simula autenticação; não toca Firestore de produção. A suíte de navegador requer o checkout completo com assets.

Executados no ambiente de desenvolvimento:
- 13 áreas, grafo, retornos com 2 trechos, bloqueio de ambientes incompatíveis, rotina para 25 Natures, independência de vínculos, migração de habitat/histórico, 30/100/300/500 identidades simuladas sem corte.
- Caminhada observada Campo → Posto, chegada Jardim, retorno Campo por Posto, persistência/reload, duas contas simuladas, 13 abas, ausência de duplicatas visíveis e luta do Dojo.
- Regressão do editor de habitats: Dratini → Dragonite, preservação de XP/vínculos, mudança de origem, Pokémon inserido, nadador, cama anterior e interface mobile.
- A medição de 500 é de simulação lógica, não de FPS com 500 sprites; falta medir em aparelho Android real, fazer sessões prolongadas e avaliar ajuste de frequência de viagens antes de ativar em produção.
