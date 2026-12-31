# PokeRanch — Água espacial V1

- Reutiliza a gravação já presente no projeto em `img/reserva/som/amb/rio.mp3`. O derivado `rio-espacial-v1.mp3` é mono, 24 kHz, 40 kb/s, com 20 segundos e crossfade de 1,2 s. O original e suas atribuições permanecem intactos.
- As células de água (`~`) de cada habitat são a fonte da posição sonora; não há coordenadas codificadas por mapa. Não muda mapas, colisões, IA ou regras de jogo.
- Distância até a borda do azulejo de água, alcance de 180 px no mapa e ganho máximo 0,19, com atenuação quadrática, estéreo opcional e suavização. Baseado no treinador ou no centro da câmera se não houver treinador.
- Um único loop compartilhado; carrega apenas perto da água com som ligado, pode ficar em cache após o primeiro uso e encerra quando inaudível, no modo descanso, ao mudar de mapa, ocultar a aba ou silenciar. Atualização espacial de até 5 Hz. O rio global do Lago foi substituído; vento, chuva, gotas, passos e demais efeitos permanecem.
- Teste: `node tools/test-ranch-water.cjs`. Também executar `node tools/test-ranch-steps.cjs`, `node tests/open-world/engine.cjs` e `python3 tools/test-page-bundles.py`.
