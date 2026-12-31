# PokéRanch · Dojo, protótipo isolado

**Protótipo privado jogável e fonte de revisão isolada.** A versão HTML autocontida foi disponibilizada privadamente ao mantenedor. Nesta branch pública ficam apenas fonte, dados BSD, testes e instruções de montagem; as novas imagens de terceiros e o pacote HTML com imagens embutidas não são distribuídos aqui. Nenhum arquivo do jogo publicado, motor do rancho, Firebase ou Android foi alterado. Não publicar o protótipo ou distribuir a arte sem autorização.

## Como jogar

- Escolher seu Pokémon e adversário em "Montar luta" e até quatro golpes legítimos de cada um; são cinco espécies e 26 golpes curados neste protótipo. A semente controla decisões da IA, empate de velocidade e rolagens.
- A IA anuncia a intenção e fixa a área antes de sua escolha. Cada ação ocupa uma rodada; prioridade e velocidade efetiva decidem a ordem.
- **Esquivar** (E): escolher direção opcional, apertar Esquivar e tocar uma única vez/pressionar espaço na janela curta de impacto. A pista é uma contração visual, sem célula segura e sem faixa verde. Os golpes rápidos/pesados têm janelas e preparação diferentes (120–180 ms). Cedo/tarde/sem toque falham e consomem carga; acertar desloca uma célula legal, nunca concede invulnerabilidade. Earthquake e ataques largos/rastreadores podem acertar mesmo após o deslocamento. O rival usa a mesma regra, com erro temporal sorteado quando compromete a ação.
- Defender (D) tem prioridade +3 e reduz dano pela metade; Protect é um golpe legítimo de prioridade +4 e bloqueia ataques comuns. As três cargas defensivas são compartilhadas, recarga impede duas ações defensivas seguidas.
- Cada golpe mostra categoria, potência, tipo, PP, recarga, alcance e eficácia conforme aplicável. Teclas 1–4 escolhem golpe; W espera. As regras de cooldown/recuperação, zona e timing são adaptações do Dojo, não regras canônicas dos jogos principais.
- Nocaute vence; limite anunciado de 24 rodadas usa percentual de HP. A demo não grava medalhas, nem altera Pokémon reais do rancho.

## Arquivos e reprodução

`engine.js` é a lógica determinística independente de DOM/rede, `data.json` contém a base curada de espécies/learnsets/movimentos/tipos, `ui.js` contém interface e renderização, `index.template.html` é o visual, `assets.json` é um arquivo local gerado de imagens embutidas, não incluído nesta branch pública. `build_assets.py` recorta frames reais da cópia local (não altera arquivos originais) e gera assets.json; `build.py` embute os componentes em PokeRanch-Dojo-prototipo.html; `credits.html` e `build_final.py` adicionam atribuição/licença completa em PokeRanch-Dojo-prototipo-final.html. `test.cjs` testa o motor:

```sh
node test.cjs
# Gerar assets.json localmente a partir da cópia autorizada do rancho
# e dos arquivos 0129/0349 das fontes creditadas em assets/<id>/.
python3 build_assets.py
python3 build.py
python3 build_final.py
```

## Fonte e atribuição

- Dados: PokéAPI api-data, commit [b8b5ba7f990ced20bdffdb902685a9ea69df1931](https://github.com/PokeAPI/api-data/tree/b8b5ba7f990ced20bdffdb902685a9ea69df1931/data/api/v2), version_group scarlet-violet. IDs Minun 312, Garchomp 445, Gyarados 130, Magikarp 129, Feebas 349. O fixture mantém todos os nomes de learnsets SV, os 26 movimentos efetivamente implementados e suas informações/métodos, seis base stats, tipo e relações de todos os 18 tipos. A licença [BSD-3-Clause](https://github.com/PokeAPI/api-data/blob/b8b5ba7f990ced20bdffdb902685a9ea69df1931/LICENSE.txt) acompanha o HTML final integralmente. Pokémon e outros conteúdos de terceiros pertencem aos seus respectivos titulares; a licença do API não altera seus direitos.
- Referência de mecânica: [guia oficial Pokémon](https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/), [glossário oficial](https://www.pokemon.com/us/play-pokemon/about/video-game-glossary), [Pokémon Showdown 3d04c82](https://github.com/smogon/pokemon-showdown/tree/3d04c821e98f0eb57591433cd517e0a25963319e) (simulador independente). Código deste protótipo é implementação própria e aproximação Gen IX, não idade, balanceamento ou arredondamento bit-exato do cartucho.
- Arte existente PokéRanch: `Piedrooh/trainer-timeline` em referência **0f64f4f** (consultada via conector) confirma mapa `img/reserva/cena/dojo-1ece0bd3.webp` e os três residentes/sprites. Recorte 180,126→532,334 igual ao vídeo anterior; folhas locais `img/reserva/a/minun-{idle,attack,hurt}.png`, `garchomp-s-{idle,attack,hurt}.png`, `gyarados-s-forma-{idle,attack,hurt}.png`; treinador `img/reserva/treinador/piedro.png`. Sprites existentes Garchomp/Gyarados são as variantes shiny usadas pelo projeto, sem diferença de atributos de batalha. A imagem do treinador é apenas visual, não combatente.
- SpriteCollab: folhas Idle-Anim.png, Attack-Anim.png e Hurt-Anim.png + AnimData.xml, [Magikarp 0129](https://github.com/PMDCollab/SpriteCollab/tree/b3f6c564ab2aaa87b71878f6b78f48819a199f9b/sprite/0129), [Feebas 0349](https://github.com/PMDCollab/SpriteCollab/tree/b3f6c564ab2aaa87b71878f6b78f48819a199f9b/sprite/0349), commit b3f6c564ab2aaa87b71878f6b78f48819a199f9b. Todos os oito hashes de blobs baixados conferidos contra o commit. `credits.txt` lista CHUNSOFT para Idle, Attack e Hurt de ambas espécies; as folhas foram recortadas, sem redesenho. A [política de uso do SpriteCollab](https://github.com/PMDCollab/SpriteCollab/blob/b3f6c564ab2aaa87b71878f6b78f48819a199f9b/README.md) exige atribuição e finalidade não comercial [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Esta política cobre contribuições; não reivindica alterar direitos das artes oficiais Pokémon/Chunsoft. Uso somente para avaliação privada, sem autorização de distribuição pública.

## Validação e limites

`node test.cjs` passou, incluindo atributos e danos de referência, 18 tipos, imunidades e 4×, ações/PP/recarga, Magikarp/Feebas reais, esquiva correta/cedo/tarde, acerto legítimo mesmo depois da esquiva em ataque global ou rastreador, defesa/recuperação, precisão/estágios/efeitos curados, IA sem reação tardia, replay determinístico e 75 lutas variadas (24 vitórias, 51 perdas; escolhas sintéticas não representam playtest). Nenhum erro de sintaxe em engine/UI. A prévia privada foi publicada separadamente e o deploy confirmou sucesso; a tentativa de abrir no navegador de QA encontrou a tela de login de acesso privado. Não foi validada no browser real desse ambiente. Este é um treino 1×1, sem torneio persistente, medalhas, habilidades, itens, clima, Terastal e golpes complexos ou catálogo completo; não incorporar ao jogo antes de novos testes. O ambiente local tem Playwright instalado mas não contém binário Chromium, portanto o teste de navegador real neste computador não foi possível. A interface ainda requer avaliação no browser e Android físico.

Teste complementar do HTML final: smoke DOM com Linkedom, sem browser/canvas real. Com Linkedom disponível no ambiente de desenvolvimento, execute `node smoke-dom.cjs` após a montagem privada. Confirmou estado inicial, comandos, Protect, Magikarp/Splash, abertura e fechamento da janela de timing e falha tardia.
