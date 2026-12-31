# Mapas de Expedições: Gruta da Nascente e dois concepts

Para revisão. Nada foi integrado, e nenhum arquivo que já existia mudou: main, motor dos habitats, aba Expedições, Dojo, Firebase e Android ficam como estão.

- **Base:** `main` em `58033a3e15a9ad53c3780a7e89f2e81102fa0cae`.
- **Branch:** `duet/expeditions-maps`. Data: 31/12/2026.
- **Arquivos:** só novos, em `previa/expedicoes-mapas/`, mais este relatório. O [README](../../../previa/expedicoes-mapas/README.md) da pasta diz como abrir, editar e exportar.

## Gruta da Nascente (Dive)

![Prancha](../../../previa/expedicoes-mapas/pranchas/1-gruta-da-nascente.png)

| Pedido | Como ficou |
| --- | --- |
| Entrada | ponta do deque do Lago, `x 1176, y 238`, raio 24, ação "Mergulhar". Igual ao catálogo da aba em `duet/expeditions-concept` (`f73171f`) |
| Habilidade | só com companheiro que aprende Dive (golpe 291) |
| Ambiente | água doce: rochas, plantas, rio com corrente, luz filtrada e cavernas. Sem corais, naufrágio ou ruína |
| Caminhos | o rio fecha a garganta. Dá para atravessar no salão do meio e ir pelo norte, ou dar a volta calma pelo sudoeste |
| Pistas | quatro para observar, mais as bolhas que saem da parede, as plantas claras e o balão do companheiro |
| Abertura escondida | três cortinas de plantas; só uma leva à nascente. As outras têm uma toca vazia e dão para sair andando |
| Descoberta | pérola de água doce, quando as bolhas da nascente acalmam. Uma vez só |
| Volta | botão "Voltar à superfície" sempre disponível, ponto de luz no poço e passagem aberta nos dois sentidos |
| Sem | cronômetro, oxigênio, dano ou tarefa obrigatória |

Vídeo curto: `previa/expedicoes-mapas/pranchas/exploracao.mp4`. Foi montado a partir do motor de verdade percorrendo o mapa, com um trajeto gravado e trechos acelerados.

## Concepts para validar

| | Galerias dos Fósseis | Bosque Escondido |
| --- | --- | --- |
| Habilidade | Dig (golpe 91) | Cut (golpe 15) |
| Entrada | Vale, ao lado do osso, `x 250, y 88` | alto da Floresta, `x 306, y 66`, onde entraria uma moita fechada |
| Desafio | as galerias não se ligam; a terra de outra cor mostra onde há outra embaixo, e a trilha de ossos aponta a última | três moitas cortáveis, três trilhas; as folhas de outono mostram a certa |
| Descoberta | amonite | folha dourada |
| Volta | o buraco de chegada fica aberto em cada galeria | as trilhas erradas dão a volta até a clareira |
| Prancha | [2](../../../previa/expedicoes-mapas/pranchas/2-galerias-dos-fosseis.png) | [3](../../../previa/expedicoes-mapas/pranchas/3-bosque-escondido.png) |

Os dois já estão em Tiled, mas são só o desenho: não têm regras, pontos de interação nem testes de caminho.

## Separação

- `expedicoes.json` guarda os metadados, com os mesmos IDs do catálogo da aba.
- `dados/*.json` segue o formato de `tools/reserva.json` (colisão em células de 4 px), mais correntes, coberturas, luz e interações.
- `motor/expedicao.js` não usa DOM, rede nem armazenamento. `registro()` devolve `{expedicao, descobertas}` para quem for salvar. O preview não grava nada.

## Testes

| Teste | Resultado |
| --- | --- |
| `node previa/expedicoes-mapas/testes/expedicao.test.cjs` | 17 de 17 |
| `testes/navegador.mjs`, Chromium com toque e teclado | passou em 1280×720, 390×780, 844×390 e 320×568, a 60 quadros por segundo no computador de teste |
| Tiled 1.8.2 | os 4 mapas abrem, desenham e exportam sem erro |
| Testes que já existiam (6 do rancho, 3 de mundo aberto e o de bundles) | 10 de 10 |

O que os 17 conferem: entrada só com Dive; 9.389 células alcançadas e nenhuma isolada; de todas elas dá para voltar andando ao ponto de subida; a garganta não sobe contra a corrente; os dois caminhos chegam; a nascente só abre pela fenda certa; "Voltar à superfície" em 254 pontos; percurso completo por toque; 10 minutos parado sem efeito; 20 minutos andando ao acaso sem atravessar parede (o companheiro ficou dentro da parede em 3 de 72.000 quadros).

**Não testado:** Android físico, PWA instalada, leitor de tela e a Gruta dentro do rancho de verdade.

## Riscos e o que falta para integrar

1. No deque, a lancha e o mergulho dividem o mesmo lugar. A plaquinha precisa mostrar "Subir" e "Mergulhar". O preview não tem a lancha.
2. Companheiro grande não cabe no deque. O preview usa quatro companheiros de tamanho parecido.
3. A corrente e as coberturas não existem no motor dos habitats. O caminho mais seguro é manter o motor da expedição à parte e só trocar de tela.
4. A carta e a cena da aba usam uma versão anterior deste mapa e devem ser refeitas depois da aprovação.

## Peças e créditos

Só peças prontas. O que o código faz é montar, recortar, trocar tons da paleta e aplicar luz. A amonite e as plantas claras são peças existentes com outra cor.

- Tiles de Pokémon Mystery Dungeon, folhas de SilverDeoxys563, já usadas no rancho.
- Bolhas, mergulho, brilho, pérola, buraco, ossos e folha: PMDCollab/RawAsset, de Explorers of Sky.
- Árvores, pedras, plantas e troncos: as peças que já estão em `img/reserva/cena`.
- Treinador, companheiros e balões: os do próprio rancho.
