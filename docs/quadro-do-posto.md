# Hoje no rancho: o quadro de avisos do Posto

Conceito aprovado pelo Bruno em 31/12/2026 ("Construir assim"). Tocar na peça `bulletinboard_1` do Posto abre um painel com até três notas. É só leitura: nenhum botão leva a um mapa, e nada muda em simulação, save, amizade, rotina ou Diário.

## De onde vem cada nota
- **Diário** de ontem e de hoje, só por `diarioStore.entries()`.
- **Campeão** em `pokeranch-torneio-v1:<conta>`, campo `camp`: "torneio de ontem", "de hoje" ou, até 7 dias, "o último torneio".
- **Clima** do dia inteiro por `climaSorteado(c,H,h)`, o mesmo sorteio que `climaBase` usa no mapa. O sorteio não mudou, só saiu de dentro de `climaBase`.
- **Outro habitat**: `V3.snapshot().residents[id].area` diferente da origem. O companheiro não conta.
- **Visita**: "Fulano não recebe visita há N dias". Uma por dia, para quem está há mais tempo, a partir do 4º dia de calendário (já passou de 3). Empate pela semente. Quem nunca foi visitado não entra.

## Regras
- Ordem: fatos, visita, clima. Clima sempre ocupa uma vaga. Não repete tipo nem Pokémon.
- Semente: data mais conta. As notas são escolhidas na primeira abertura do dia e guardadas, porque fatos novos mudariam o sorteio. A nota de visita sai se o Pokémon for visitado; as outras ficam.
- As frases valem o dia inteiro ("Chove na Floresta das 13h às 14h", "foi visitar"). Nenhuma pede, cobra, marca prazo ou usa exclamação; a lista proibida está no teste.
- Visita é o treinador estar no mesmo mapa (`quadroVisita`, ao abrir o mapa e a cada 5 s).

## Dados
`pokeranch-visitas-v1:<V3scope>` = `{version:1, v:{id: hora}, dia, notas}`, só no aparelho. Grava no máximo uma vez por Pokémon por dia. Versão desconhecida não é sobrescrita.

## Código
- `tools/tt.js`: blocos `QUADRO_CORE` (funções puras `QuadroNotas` e `QuadroStore`) e `QUADRO_UI`. Ligações: `criaQuadro()` em `abre`, `quadroVisita()` em `atualizaMundoV3` e `painelAberto()`.
- `tools/tt.css`: `.quadro-*`, em cima do molde `.rancho-diario`.
- `tools/quadro_clima.mjs`: refaz as miniaturas de clima com recortes do próprio mapa. Rodar quando um mapa mudar, e depois `python3 tools/pwa.py`.

## Testes
- `node tools/test-ranch-quadro.cjs`
- `PLAYWRIGHT=... CHROMIUM=... node tools/test-ranch-quadro-navegador.mjs`, com o site em `localhost:8140`

## Limite conhecido
No sorteio atual, cada chuva dura uma hora e cerca de 80% das horas de chuva repetem as do dia anterior, então a nota de clima se parece de um dia para o outro. Mudar isso é mexer na simulação e depende do Bruno.
