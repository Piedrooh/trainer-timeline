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


## PokéRanch — documentação de coordenação
- [Roadmap completo](docs/coordination/ROADMAP.md)
- [Biblioteca de referências GameDev](docs/coordination/REFERENCIAS.md) — 20 sites, GitHubs, skills, assets, ferramentas, MCP e pesquisas; organizada por finalidade.
- [Concepts](docs/coordination/NEXT-CONCEPTS.md)
- [Fila Dot/Codex e Duet](docs/coordination/QUEUE.md)
