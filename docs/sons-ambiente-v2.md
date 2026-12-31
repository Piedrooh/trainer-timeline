# PokeRanch: sons de ambiente em trechos (31/12)

- Pedido do Bruno: "vê a música agora... os sons. Vamos otimizar isso". O rancho não tem música, só ambiente, gritos, passos, golpes, água e lancha.
- As gravações são as mesmas. `python3 tools/som_trechos.py` copia os quadros dos mp3 de `img/reserva/som/amb/` para `amb/trechos/<nome>-<versão>-<n>.mp3` (uns 12 s cada), sem regravar, e escreve `TRECHOS` em `tools/tt.js`. Rodar de novo se um mp3 de ambiente mudar, e depois `python3 tools/pwa.py`.
- O jogo (`tocaAmb`) baixa e abre só o trecho que toca e o próximo. Os cortes caem a cada 1,28 s, que é um número inteiro de amostras em 44,1 e 48 kHz, e os dois trechos têm a mesma gravação na emenda, no mesmo ponto: a troca não aparece no som.
- Medido numa noite de chuva na Floresta, rede de 400 KB/s: 65 → 12 MB de memória, 3,4 MB → 0,6 MB baixados até o primeiro som, 11,5 → 6,4 s para começar.
- Se um trecho não baixa, falha ou passa de 15 s, tenta de novo em 1,5 s; depois de três falhas seguidas, toca a gravação inteira em loop, como antes. `rancho.html?som` mostra o estado do som na tela.
- O som não dorme com a aba escondida: no Windows, uma janela coberta por outra conta como escondida, e em 31/12 o rancho ficou mudo no navegador do Bruno. Som desligado solta tudo. Sons curtos: ficam abertos os 40 usados por último.
- Os mp3 inteiros continuam na pasta para páginas antigas. No service worker, os trechos são fixos por nome.
- Teste: `node tools/test-ranch-audio.cjs`.
