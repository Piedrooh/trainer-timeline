# PokeRanch — passos ambientais v1

- Usa o botão de som existente. Nenhuma alteração de save, IA, rotas, batalhas, mapa ou UI.
- Treinador e moradores em movimento, inclusive seguidores e brincadeiras. Distância realmente percorrida determina a cadência; passos no ar, pulos, repouso, colisões, teleporte e moradores ocultos não geram eventos.
- Ouvinte: treinador ativo; sem treinador, centro da câmera. Volume e pitch dependem do raio visual, distância e superfície. Som no mapa atual. Máximo de quatro vozes, uma reservada ao treinador; intervalo mínimo de 135 ms entre sons dos moradores. Nenhum limite na população ou no render.
- Grama/terra estimadas pela cor da textura do chão (amostra reduzida, uma vez por mapa); neve, madeira e pedra usam a superfície predominante do habitat. Aquáticos fazem pequenos respingos, não passos.
- Um único MP3 mono de aproximadamente 35 KB, carregado sob demanda e decodificado em memória. Não altera o som de ambiente, gritos, música ou pancadas.
- Sem áudio quando o botão está desligado, no descanso ou com a página oculta. A troca de mapa interrompe os sons anteriores.

## Fontes das amostras

Grama, terra e madeira: recortes de passos do conceito de foley original previamente aprovado pelo usuário, criado com Sound. As variantes de neve são adaptações filtradas da grama (não uma gravação independente de neve). Pedra e água: adaptações de `impact-light-hard.wav` e `props-splash.wav`, de [wyzowl/sfx-kit](https://github.com/wyzowl/sfx-kit), CC0. Cada amostra tem uma pequena folga e fade para evitar transições abruptas. Não foi utilizada música adicional.

## Verificação

`node tools/test-ranch-steps.cjs` simula o motor: mudo, passos somente por movimento, colisão/teleporte, água, voo, repouso, troca de mapa, suavização por distância, orçamento de vozes, treinador prioritário e reinicialização.
