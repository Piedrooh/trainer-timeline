# Ferramentas locais — Pokémon Ranger / PokéRanch
## Origem e fronteira de acesso
O mantenedor forneceu as ROMs das três versões no Drive e declarou tratar-se de suas cópias pessoais. Os conversores abaixo foram escritos para ler somente arquivos locais fornecidos pelo mantenedor. Esta nota registra a origem informada; **não significa que os direitos autorais dos jogos, mapas, sprites ou músicas foram transferidos**, não é licença de distribuição, nem autorização para contornar verificações de segurança.

**No GitHub:** ferramentas originais, documentação técnica, IDs e metadados de catálogo. **No Drive restrito (conta do mantenedor):** pacotes de estudo contendo renders, recursos visuais e conversões de áudio das próprias ROMs. Não commitar ROMs, código de jogo, NDS/ZIP de assets, fontes extraídas, imagens ou áudio do pacote, nem o link privado do Drive no repositório. A pasta do Drive foi compartilhada diretamente com o mantenedor; acesso somente na própria conta. Não buscar ROMs ou músicas fora das cópias fornecidas. Nenhuma mudança de runtime, main ou publicação do PokéRanch está autorizada por este documento.
 
## Estado verificado (01/01/2027)
| Jogo | Mapas | Visuais | Áudio proveniente exclusivamente das ROMs fornecidas |
|---|---:|---|---|
| Shadows of Almia (YP2E) | 441 PNGs de mapas/variantes, 439 CSVs de colisão (16×16 pixels/célula), 441 pares DAT/TEX | 2.501 recursos visuais de origem, 1.857 prévias PNG não vazias, 1.529 folhas de células com 31.348 células decodificadas | 1.073 recursos FAT SDAT, 1.739 WAVs (amostras + streams) |
| Guardian Signs (B3RE) | 382 imagens estáticas de fundo MBG0, todas validáveis no formato nativo | 5.193 recursos Nitro gráficos, 493 registros COLL, 790 NARCs de layout MPIF/LYR; 1.614 PNGs de texturas para inspeção | 1.322 recursos FAT SDAT; 2.362 WAVs; 1 stream inválido mantido somente em formato original |
| Ranger (ARGE) | 265 PNGs (inclui suplemento), 200 grades de colisão | 2.282 folhas, 24.929 células; 1.879 contêineres de origem | 639 recursos nativos e 624 WAVs, zero falhas; arquivos tycho/waza separados |

Os números acima contam arquivos e variantes, não regiões distintas. **Os PNGs MBG0 de Guardian Signs são fundos estáticos**, com elementos/colisões ainda em registros separados; não são mapas jogáveis prontos. Shadows of Almia também contém sprites/objetos dinâmicos separados, sem renderização deles nos mapas-base. Códigos de colisão não são booleanos; preservamos os valores originais. Almia `m029_010` e `m001_018` não têm camada de colisão. Algumas folhas são células de animações (não ciclos completos montados em GIF). Texturas pré-visualizadas não equivalem a sprites montados com animações. SDAT é o arquivo de áudio original; WAVs são decodificações de amostras e streams presentes na ROM, sem renderização/reconstrução de músicas sequenciadas externas. Amostras podem ser instrumentos/vozes; não são necessariamente SFX completos.

## 1. Extrair mapa e índice local
Use Python 3 + Pillow para galerias. Trabalhe em uma pasta local privada fora do checkout, com a ROM pessoal acessível. O parser NitroFS valida intervalos e filtra caminhos reconhecidos antes de escrever. 

```sh
python catalog_maps.py /private/almia.nds /private/almia-maps --extract
python catalog_maps.py /private/guardian.nds /private/guardian-maps --extract
```
O catálogo sai como JSON local. Para um único mapa, use `--only m001_002`, por exemplo. O extrator geral só cobre caminhos Almia/Guardian; não é decompilador do jogo. Não utilizar a opção extract para outra ROM até confirmar formato e avaliar ferramenta correta.

## 2. Almia, renderização e sprites
Referência: [PRSA Map Editor](https://github.com/etienerodri/PRSA-MapEditor) (MIT para o programa; código de terceiros não incluído aqui). Versão examinada: commit `68fe39ce25b26ba370160fca772cf414c00244df`, JAR SHA-256 `e132335b59d97ed2a02edce09b28f6d56da2a46326176d271d81c4e38704e324`. Revisar binário e procedência antes de executar. Usar Java 21, headless, em ambiente isolado. O wrapper chama apenas leitura/render de arquivos de mapa selecionados e escreve PNG/CSV locais, não executa a ROM nem altera os mapas originais.

```sh
java -Djava.awt.headless=true -cp /private/AlmiaMapEditor.jar AlmiaPreview.java /private/almia-maps /private/almia-preview m001_001 m001_002 m001_005
python make_gallery.py /private/almia-preview /private/gallery
```
Para renderizar tudo, passar os 441 IDs de `.map.dat.lz`; verificar o log. Consulte [índice Almia](almia-map-index.csv). A galeria `index.html` usa arquivos locais; manter pasta descompactada.

Visual staging e validação (candidatos passam por classificação de visual antes de empacotar):
```sh
python extract_almia_visuals.py /private/almia.nds /private/almia-visual-stage
java -Djava.awt.headless=true -cp /private/AlmiaMapEditor.jar ExtractVisuals.java /private/almia-visual-stage /private/almia-visual-reviewed
java -Djava.awt.headless=true -cp /private/AlmiaMapEditor.jar MakeCellSheets.java /private/almia-visual-stage /private/almia-cells
```
As três etapas não devem incluir conteúdo não visual. A pasta de staging não é versão distribuível. Conferir manifesto, arquivos rejeitados, pivôs e pixels das células antes de integrar qualquer asset.

## 3. Guardian Signs
```sh
python guardian_map.py /private/guardian-maps/data/mapz /private/guardian-preview --render
```
Ver [formato Guardian/MGB0](GUARDIAN-FORMAT.md). Decodificação Huffman-8/LZ10, paletas BGR555, blocos e overlays de fundo estático testados nas 382 entradas. Não transformar registros COLL em colisão jogável sem interpretação. O pack de recursos visuais complementar possui seu próprio catálogo de arquivos e ferramentas de leitura.

## 4. Terreno e recursos adicionais

Os três pacotes de terreno estão no acervo privado, com índices de procedência e atlas em resolução nativa. Foram verificados CRCs dos ZIPs, dimensões e contagem dos atlas; seis mapas Guardian foram reconstruídos pixel por pixel a partir do atlas. Os números representam recortes únicos por pixels, não objetos semânticos distintos.

| Jogo | Terreno |
|---|---|
| Ranger | 265 bancos, 115.782 tiles 8×8 RGB únicos, 38.894 patches 16×16 RGB únicos |
| Almia | 26.995 patches PNG, 52.743 tiles 16×16, 75.403 referências de origem; 1.927/2.054 instâncias de textura com placements estáticos |
| Guardian Signs | 481.944 patches 16×16, 12.034 patches 32×32 RGBA únicos, 744.513 ocorrências, 130 atlas |

```sh
python ranger1/build_package.py /private/ranger1.nds /private/Ranger1-Visuais
python ranger1/tilesets.py /private/Ranger1-Visuais
java -Djava.awt.headless=true -cp /private/AlmiaMapEditor.jar ExtractTerrain.java /private/almia-maps /private/Almia-Terreno
python organize_terrain.py /private/Almia-Terreno /private/almia-preview
python guardian_terrain.py /private/guardian-maps/data/mapz /private/Guardian-Terreno
python terrain_crop.py /private/Guardian-Terreno 16 0 /private/tile.png
python acf_visual.py /private/guardian.nds /private/Guardian-Visuais
python map_layouts.py /private/guardian.nds /private/Guardian-Visuais
python render_nitro.py /private/Guardian-Visuais
python extra_gallery.py /private/Guardian-Visuais
```

Dependências Python: Pillow e NumPy. Os formatos não reconhecidos permaneceram identificados como originais, sem falsa conversão. As folhas de células precisam de verificação de animação e origem. A taxonomia visual de terreno é baseada no contexto do mapa, não classificação de cada tile individual. 

## 5. Áudio da cópia fornecida (estudo privado)
```sh
python extract_audio.py /private/almia.nds /private/Almia-Audio
python extract_audio.py /private/guardian.nds /private/Guardian-Audio
python extract_audio.py /private/ranger1.nds /private/Ranger1-Audio
```
Produz ZIP original (SDAT e seus componentes) e conversão WAV de amostras/streams, com CSVs de metadados e loops. Não renderiza sequências completas nem reconstrói trilhas que não foram fornecidas. Não commitar, incorporar ou publicar áudio protegido; qualquer uso posterior no jogo depende dos direitos. Música original futura tem fluxo separado.

## 6. Coordenação
O próximo passo de design continua [expedições regionais](../CON-07-EXPEDICOES-DESTINOS.md). Dot/Codex e Duet usam os mesmos IDs e catálogos para selecionar mapa, região/estrutura, camada, tileset, sprite e variação. Validar adaptação a resolução de pixels, colisões e escala do PokéRanch antes de escolher um mapa. Não reescrever a main ou o rancho atual nem importar lotes de assets automaticamente. Recompensas, missões, bosses e demais concepts seguem no roadmap.

## 7. Próxima investigação: navegação e NPCs
Estudar em ambiente privado os dados de mapa, colisões, pontos de spawn, rotas, gatilhos e registros de eventos ou diálogos que forem identificados. Não presumir que o algoritmo de pathfinding esteja nos dados: pode existir apenas no executável. Criar especificações de comportamento e implementações próprias no PokéRanch, usando testes de rotas e obstáculos; sem publicar código extraído do jogo. Planejar separadamente, sem alterar a main. 

Primeira remessa privada confirmada: 19 ZIPs e 1 índice de consulta (20 arquivos). 1.088 imagens de mapa/variantes, 3.034 recursos de áudio originais e 4.725 WAVs de amostras e streams. A coleção não representa uma decompilação completa do jogo nem a conversão de todos os formatos proprietários.

## 8. Estudo de gameplay entregue
[GAMEPLAY-STUDY.md](GAMEPLAY-STUDY.md): estudo dos três títulos com 32.231 registros de texto, 135 grafos de fuga de Pokémon Guardian (RunawayPoint, nomenclatura corrigida pela revisão Fable), 24 missões multiplayer com boss confirmado e referências de campo, quests e combate. Quatro ZIPs adicionais e índice de sistemas confirmados no Drive restrito: **25 arquivos ao todo**. Relatório interno registra máquina de estados, dispatcher e acesso a tabela espacial, sem afirmar fórmula, algoritmo de busca ou protocolo online. [Briefing Fable](FABLE-BRIEF.md) para revisão independente.

**Revisão Fable F01:** [relatório e evidências](https://github.com/Piedrooh/trainer-timeline/blob/35b4fd3913320ee380eb9da48d9f4a5291bbce6a/docs/coordination/ranger-tools/FABLE-REVIEW.md). 1.695 contêineres de script Guardian catalogados pela revisão; funções nativas, tick, hitboxes, fórmula e rede ainda em investigação. As contagens Ranger de conexões/spawns excluem uma sentinela NONE por cada um dos 200 mapas. Os números de mapas/atores/objetos de Almia não foram reexecutados independentemente por falta dos arquivos intermediários do JAR. O relatório original de extração e as ferramentas permanecem separados do acervo privado. [Sprint em paralelo](../SPRINT-ILHA-PARALELO-01.md).

**F02 revisado:** [relatório](https://github.com/Piedrooh/trainer-timeline/blob/660fad4cada2382ec6546394e02d1a61b3fa0774/docs/coordination/ranger-tools/FABLE-REVIEW-02.md), commit 660fad4cada2382ec6546394e02d1a61b3fa0774. Fable relatou medição dinâmica em Almia (título e batalha de abertura), conforme autorização específica do mantenedor nesta rodada: execução local privada, silenciosa, para observar cadência/estado. Esta é uma exceção delimitada à F02; o fluxo geral das ferramentas de extração continua análise estática e não executa ROM. Não publicar savestate, capturas de tela, dados extraídos, código proprietário ou gravações, nem usar a exceção como autorização permanente. Dot conferiu relatório/diffs, não executou as ferramentas externas. Ver limitações e aplicações em GAMEPLAY-STUDY.md.


**F03 revisado:** [relatório de campo](https://github.com/Piedrooh/trainer-timeline/blob/7850300e0791a7c8175c2963cffe10fadab7134d/docs/coordination/ranger-tools/FABLE-REVIEW-03.md). Dot reproduziu todos os censos estáticos das camadas e grades de Almia (441 mapas, 447 Collision, 443 Attribute, 420 marcadores) e Guardian (1.135 grades), sem execução de ROM. Fable observou movimento/colisão/ordem em emulador privado e silencioso de Almia em dois mapas internos, exceção específica da F03 reportada pelo mantenedor; não autorização permanente. Guardian só estudo estático, posição de atores em relação aos planos não confirmada. Ver [CON-18](../CON-18-MOTOR-CAMPO-RANGER.md) para aplicação, limites e próximos experimentos. F04 pesquisa eventos/quests/flags estática, F05 campo exterior/Guardian apenas com autorização específica para eventual emulação.
