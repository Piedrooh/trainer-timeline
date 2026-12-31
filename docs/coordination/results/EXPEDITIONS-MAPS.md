# Mapas de Expedições: Gruta da Nascente, Galerias dos Fósseis e Bosque Escondido

As três expedições dão para andar numa página à parte. Bruno aprovou os três mapas em 31/12/2026 e pediu para subir todos, com a entrada da Gruta na outra ponta do Lago e sem mapa na tela.

O rancho publicado ainda não entra nas expedições: isso depende da aba, em `duet/expeditions-concept`. Nenhum arquivo que já existia mudou.

- **Branch:** `duet/expeditions-maps`. A primeira versão saiu da `main` em `58033a3`.
- **Arquivos:** só em `previa/expedicoes-mapas/`, mais este relatório. O [README](../../../previa/expedicoes-mapas/README.md) diz como abrir, editar no Tiled, exportar e usar o motor.
- **Página:** `/previa/expedicoes-mapas/preview/expedicoes.html`

## Onde cada uma começa

| Expedição | Habilidade | Entrada | Retorno | Descoberta |
| --- | --- | --- | --- | --- |
| `gruta-da-nascente` | Dive, 291 | `lago` 100, 236, na beirada rasa da ponta esquerda. Bolhas em 128, 238 | `lago` 84, 236 | `perola-de-agua-doce` |
| `galerias-dos-fosseis` | Dig, 91 | `vale` 268, 88, na terra vermelha ao lado do osso | `vale` 268, 108 | `amonite` |
| `bosque-escondido` | Cut, 15 | `floresta` 312, 66, numa moita entre as árvores do alto | `floresta` 312, 80 | `folha-dourada` |

O raio das três entradas é 24. Pela máscara do jogo, a entrada do Lago fica a uns 15 segundos a pé do deque e 20 da saída da Montanha. As chegadas, as pistas e os textos estão em `expedicoes.json`.

## Como se explora

- **Gruta:** o rio fecha o caminho direto. Há duas voltas possíveis e três cortinas de plantas, e as pistas mostram qual delas esconde a nascente.
- **Galerias:** seis galerias que não se ligam. O companheiro cava, e a terra de outra cor mostra onde há outra galeria embaixo. Na camada mais antiga quem aponta é a trilha de ossos. O buraco da chegada fica sempre aberto.
- **Bosque:** seis moitas fecham as passagens. Duas trilhas dão a volta até a clareira, e as folhas de outono marcam a certa. No fim, só o monte de folhas mais claro tem a folha dourada.

Nas três: "voltar" vale em qualquer ponto, e não há cronômetro, dano, tarefa obrigatória, mapa nem minimapa.

## Testes

| Teste | Resultado |
| --- | --- |
| `testes/expedicao.test.cjs` (Gruta) | 17 de 17 |
| `testes/cavar-e-cortar.test.cjs` (Galerias e Bosque) | 15 de 15 |
| `testes/navegador.mjs`, Chromium com toque e teclado | passou em 1280×720, 390×780, 844×390 e 320×568 |
| Tiled 1.8.2 | os 4 mapas abrem e exportam |

Conferem: entrada só com quem aprende o golpe; colisão; todos os pontos alcançáveis; volta de qualquer lugar (254 pontos na Gruta e 340 nas outras duas); percurso completo por toque, errando antes de acertar; cada moita e cada buraco sem atalho; e 10 a 20 minutos andando ao acaso sem atravessar parede nem travar.

**Não testado:** Android físico, PWA instalada, leitor de tela e as expedições dentro do rancho de verdade.

## Para integrar no rancho

1. O motor da expedição fica à parte e só troca de tela. Corrente, coberturas e terra cavada não existem no motor dos habitats.
2. O preview usa dez companheiros. No rancho entra a folha de quem estiver seguindo, com `dive`, `dig` ou `cut` pelo learnset da forma exata.
3. Terra cavada e moita cortada valem só durante a visita. O que se guarda é a descoberta.
4. A terra do Vale, as bolhas do Lago e a moita da Floresta precisam aparecer no habitat. A moita tem colisão e fica entre os troncos, fora do caminho.

## Peças e créditos

Só peças prontas. O código monta, recorta, troca tons da paleta e aplica luz. A amonite, as plantas claras, os montes de terra e os montes de folhas são peças existentes com outra cor.

- Tiles de Pokémon Mystery Dungeon, folhas de SilverDeoxys563, já usadas no rancho.
- Bolhas, mergulho, terra cavada, corte, folhas, brilho, pérola, buraco e folha dourada: PMDCollab/RawAsset, de Explorers of Sky.
- Árvores, pedras, plantas, moitas e troncos: as peças de `img/reserva/cena`.
- Treinador, companheiros e balões: os do próprio rancho.
- Quem aprende cada golpe: PokeAPI.
