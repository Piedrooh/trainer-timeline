# Hitomi — montagem da folha enviada
Atribuição preservada: **Hitomi – Batonnage – rip by Ragey**, conforme texto impresso na folha original (tenchionline.com/ragey/hub-Main.htm). Arte original do jogo Pokémon Ranger: Shadows of Almia; a montagem não presume licença de redistribuição pública. Fonte nativa recuperada pelo responsável do projeto na página do autor do rip: https://randomhoohaas.net/spr/az/PokemonRanger2-Hitomi.gif. Recorte verde 256 × 296, correspondente ao anexo de 420 × 480, mantido intacto no pacote.

## Entregas
- **Corrida**: cinco direções existentes na folha S/SW/W/NW/N; 26 quadros de ciclo incluindo repetições, a 110 ms; cabeça e corpo separados em duas camadas editáveis. GIF geral é sincronização visual; GIF individual preserva o ciclo exato de cada direção. Três direções refletidas SE/E/NE apenas em arquivo separado (18 quadros), opcionais e não originais; a reflexão muda a lateralidade visual.
- **Repouso**: cinco poses completas de repouso do original, com três reflexos opcionais em arquivos separados. Não há sequência inequívoca de respiração/piscar na folha enviada, portanto o GIF de repouso é estático. Não foram fabricados quadros.
- **Poses**: 39 poses transparentes reais, incluindo recortes completos e encaixes manuais dos fragmentos de cabeça/corpo/braços com coordenadas registradas no JSON. A pose agachada é estática.
- **Ações**: nove sequências com 73 quadros no total: comando frontal, comando diagonal, gesto de costas, gesto de perfil, braços erguidos, braços abertos frente/diagonal/costas e giro frente/costas. A ordem e duração são uma montagem visual coerente, **não dados de animação extraídos do ROM**. Cada ação tem GIF separado e tag no Aseprite. A pose de transição é reutilizada onde apropriado. Foram conservadas as poses de origem; não houve interpolação de arte.
- **Partes e efeitos**: atlas de recortes adicionais, incluindo cabeças/mangas/traços azuis/peça de efeito; partes cuja montagem não é inequívoca ficam separadas. Não há uma sequência de mergulho reconhecível nem uma folha submarina nesta imagem.
- Arquivos .aseprite, .png, .json: fontes editáveis, atlas, pivô fixo (20,39), células de 40×44 no tamanho nativo, tags, durações e coordenadas.

## Fidelidade de pixel
A versão anexada inicialmente foi uma ampliação suavizada; descartamos a montagem derivada dessa cópia. A fonte nativa recuperada possui apenas 26 cores RGB, inclusive fundo e texto de crédito. Nenhum RGB foi inventado ou alterado nos sprites: somente recorte, transparência exata para a cor rosa de fundo, remoção dos fragmentos duplicados e posicionamento inteiro de partes. Ampliações dos GIFs são exclusivamente nearest-neighbor em múltiplos inteiros. Não se usou a folha borrada ou qualquer pixel do treinador masculino. As três direções refletidas são derivadas opcionais e estão separadas. Nenhuma pose foi redesenhada.

## QA
Todos os seis Aseprite foram realmente reabertos/exportados pelo CLI; comparação RGBA exata de 164 quadros no total, tags/duração idênticos, transparência binária, pixels RGB pertencentes à fonte e uma só componente conectada por pose; margens mínimas verificadas. Todos os GIFs decodificam e os de ação têm mais de uma imagem distinta. QA.json detalha as verificações. A montagem não foi integrada ao jogo.

## Correção localizada e atlas de jogo
Pose 33 recuperada do recorte nativo x208–226 y260–288 (topo do cabelo preservado). O braço destacado x224–232 y260–269 foi encaixado em camada própria (13,11) relativa ao corpo. Somente os quadros 2 e 6 do GIF diagonal foram corrigidos, e os quadros 54 e 58 do Aseprite de ações (numeração humana). Os demais GIFs são byte a byte idênticos; os outros quadros e poses são RGBA idênticos. Atlas runtime 384×600, células 32×40, pivô 16,36 e retrato 24×32 sem perda de pixels. Metadados completos em Hitomi-runtime.json.

## Revisão do primeiro quadro diagonal
A primeira pose de repouso perfil usa a cabeça completa de mesmo ângulo da pose 17 (recorte nativo x192–209 y191–207) em camada original, preservando pescoço/torso/braços/pés e a pose 16 compartilhada. Somente quadro 1 do GIF, quadro 53 do Aseprite e célula runtime 148 (índice linear zero) mudaram. Todos os outros quadros e GIFs são idênticos à revisão anterior. O fechamento original permanece intacto por escopo.

## Revisão final autorizada
A repetição final da pose inicial foi corrigida com a mesma cabeça original. Somente quadro 7 do GIF, quadro 59 do Aseprite e célula runtime 154 (índice linear zero) mudaram em relação à v3. Primeiro e último quadros são idênticos agora; nada mais foi alterado.

Correção das mechas nativas ausentes: as cinco poses-base omitiam os recortes de cabelo separados na folha original; recompostos em camada editável, incluindo os três espelhos, pontos de entrada/saída das ações e retrato/lancha derivados. Nenhum quadro de corrida, duração, pivô ou quadro da sequência diagonal aprovada foi alterado.
