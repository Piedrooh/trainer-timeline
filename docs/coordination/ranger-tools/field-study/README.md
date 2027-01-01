# FIELD-01 — Separação de planos visuais MBG0

Ferramenta original para a cópia local autorizada do proprietário, ligada ao
[CON-18](../../CON-18-MOTOR-CAMPO-RANGER.md). Não modifica a ROM, o jogo, a main,
o beta, as contas ou a branch de mapas. Não contém imagens, mapas, dados
extraídos, som nem executáveis do jogo.

## Executar em privado

Pré-requisitos: Python 3.10+, Pillow e o `guardian_map.py` já existente na pasta
`ranger-tools`. Usar somente o ZIP privado do estudo de mapas fornecido pelo
proprietário. O ZIP permanece intacto. Na pasta `field-study`:

```sh
python -B -m unittest -v test_split_mbg0_planes
python -B split_mbg0_planes.py /caminho/privado/estudo-mapas.zip /saida/privada/nova-pasta m002_00 m000_01 n001_00 m009_00 m011_05 m002_01
```

Indicar apenas IDs, sem extensão nem caminho. A pasta de saída tem que ser nova
e fora de qualquer checkout Git. A opção `--metrics-only` verifica sem exportar
os PNGs separados. Não anexar a saída a issues, PRs, commits, sites públicos ou
outros destinos: ela contém dados provenientes da cópia privada.

## Método e critérios

1. Reusar o parser existente e validado de MBG0 (Huffman-8/LZ10), recusar
   layouts de metadados não completos, validar dimensões e o limite de pixels.
2. Decodificar os quadrantes 16×16 em RGBA; seus seletores apontam para bancos
   **globais** da paleta. Não limitar artificialmente esses índices à região
   reservada ao plano-base.
3. Decodificar os overlays 32×32 em RGBA próprio, sem fundi-los; seus seletores
   são relativos às regiões de paleta específicas de cada plano. Índice de
   cor zero é transparente.
4. Manter no manifesto a ordem observada `base`, `overlay-10`,
   `overlay-20`, `overlay-40`, `overlay-80`, omitindo overlays cujos flags
   não existem no recurso. Os nomes expressam flags nativos, não classes
   semânticas, prioridade de ator ou ordenação do jogo.
5. Limitar os blocos às dimensões nativas, inclusive mapas de borda parcial.
6. Recompor por alpha em ordem de arquivo e comparar **RGBA inteiro** com
   o PNG composto de referência já guardado no ZIP e com o render do
   decoder existente. Reabrir os PNGs exportados e comparar novamente;
   código de saída diferente de zero se houver diferença ou erro.

O manifesto local documenta ordem, dimensões, blocos e contagens de
opacidade/transparência, hashes RGBA e diferenças. Ele e os PNGs são privados.
Não há exportação de áudio. Os sete testes unitários usam apenas imagens
sintéticas minúsculas e cores arbitrárias: conferem flags esparsos, bancos
globais do plano-base, overlay de banco inválido, clipping, transparência,
ordem e comparação RGBA, além de rejeição de layouts/formatos incorretos.

## Limite de interpretação

Recompor pixel-a-pixel mostra que MBG0 armazena planos visuais distintos que
podem ser compostos estaticamente, não que todos os overlays sejam desenhados
depois do treinador. O mapa composto de referência usa o mesmo formato
decodificado e não é uma captura temporal da engine nativa. Ainda não sabemos
quais áreas encobrem atores, quais ficam atrás, e em que circunstâncias mudam.
Classificação semântica, colisão, elevação, sombras, máscaras, animação, NPCs,
efeitos e prioridade dinâmica exigem estudo separado. Este helper não
implementa a engine de campo nem altera o protótipo rejeitado D02.

No futuro renderer original do PokéRanch, manter os planos separados da grade
de colisão e exigir metadados explícitos de foreground/depth e testes visuais
durante movimento. Nenhuma camada é considerada foreground automaticamente.

## Auditoria de corpus completo — Dot, 01/01 às 13h07 BRT
Rodado `python audit_native.py /caminho/privado/estudo-mapas.zip` (somente resultados em stdout e memória). Os **382/382 mapas** totalizando **187.473.664 pixels RGBA** recomposicionados foram comparados com os respectivos PNGs compostos; zero diferenças e zero falhas de parser. Distribuição por número de overlays: 188 sem overlay, 146 com 1, 46 com 2, 2 com 3. Flags: 382 base, 18 overlay-10, 183 overlay-20, 43 overlay-40. Resultados agregados somente; nenhuma imagem/arquivo extraído ou manifesto por mapa publicado. A referência é o PNG já composto do mesmo recurso, portanto a confirmação é de fidelidade de separação/recomposição estática, não de prioridade do ator/engine dinâmica.
