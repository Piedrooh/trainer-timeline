# Ilha das Marés: fonte

O que vai ao ar sai daqui por `ferramentas/publica.mjs`. Explicação em `docs/ilha-das-mares.md`.

`dados/`, `src/arte.js`, `src/percurso.js`, `src/malha.js` e `ferramentas/modulos.mjs` são os da R5.2 (`duet/exp-map-01-ilha-jogavel`, `00a81c2`). `src/motor.js` muda em dois pontos: a interação pela célula ao lado só vale no píer, e a tela aceita outro elenco. `elenco.js`, `toque.js` e `tela.js` são novos.

Os seis módulos de campo são buscados pelo SHA em `ferramentas/modulos.mjs`, com os dois encaixes propostos pelas próprias frentes.
