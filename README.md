# Trainer Timeline

Linha do tempo do treinador dos dioramas Pokémon 1:35, região por região.
Cada capítulo abre o Trainer Card, o Hall of Fame e, quando existe, o concept sheet da região.
Instalável como app no celular e funciona sem internet.

Site: https://piedrooh.github.io/trainer-timeline/

## Como atualizar
- `src/` guarda as páginas geradas do canvas "Trainer Card — Conceito" (fonte dos quadros em pixel art).
- `python3 tools/redesign.py` gera `index.html`, `regiao/*.html` e `tt.css` (visual da Champion Academy) a partir de `src/`.
- Concept sheets: `img/concept/<capítulo>.webp` (2400 px) e `-full.webp` (tamanho cheio). Aparecem sozinhos na página do capítulo.
- Depois de mudar qualquer arquivo: `python3 tools/pwa.py` (põe o app nas páginas e gera um `sw.js` novo, para o celular baixar a versão nova).

## Roadmap e coordenação do PokéRanch

A fonte única de planejamento do PokéRanch, compartilhada entre Dot/Codex e Claude Duet, fica na branch `coordination/pokeranch`:

- [Roadmap técnico](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/ROADMAP.md)
- [Concepts e briefings](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/NEXT-CONCEPTS.md)
- [Fila de trabalho e status](https://github.com/Piedrooh/trainer-timeline/blob/coordination/pokeranch/docs/coordination/QUEUE.md)

Consultar esses documentos antes de iniciar uma tarefa; não duplicar nem manter uma segunda versão do roadmap na main. Concepts ainda a definir não autorizam implementação. Mudanças exclusivamente documentais não alteram o site nem precisam regenerar o PWA.
