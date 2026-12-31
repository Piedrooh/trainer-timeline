# Progresso do rancho na conta

Pedido do Bruno em 31/12: "Ué, pq no aparelho? Temos que fazer isso por conta". A amizade, o Diário, o torneio, os encontros, as expedições, as visitas e o treinador escolhido vão junto com o login.

- **Onde:** `ranchSaves/{uid}`, um documento por pessoa, com o mesmo conteúdo do backup do Diário, compactado (gzip). Regras em `docs/beta-firestore-rules.txt`; sem elas publicadas o jogo segue salvando só no aparelho.
- **Quem:** cada conta no beta e a conta vinculada. Visitante sem login e quem abre o rancho do Bruno com outra conta continuam só no aparelho.
- **Quando sobe:** a cada 30 segundos, se algo que vale mudou, e ao sair da página. Energia, humor e posição vão de carona e não disparam gravação.
- **Quando desce:** ao abrir o rancho, ao voltar para a página, ao abrir o Diário e a cada 2 minutos com a página à vista. A conta tem 6 segundos para responder; depois disso o rancho abre com o que está no aparelho e junta quando ela chegar.
- **Dois aparelhos:** `updateTime` impede um de escrever por cima do outro. Se só a conta mudou, vale a dela. Se os dois mudaram, `RanchNuvemCore.junta` une: contadores ficam com o maior, lembranças e descobertas se somam, e o resto vem de quem mexeu por último. Lembrança arquivada num aparelho pode voltar pelo outro.
- **Travas:** save de versão mais nova ou ilegível nunca é sobrescrito, na conta nem no aparelho, e o rancho em branco que abre no lugar de um save estragado não sobe. No meio de uma brincadeira a junção espera a próxima rodada. Sem permissão, tenta de novo em 10 minutos.
- **Com o rancho aberto:** a junção soma na memória, sem reabrir o mapa nem fechar painel. O mapa só reabre ao entrar e ao voltar para a página. Outra janela do mesmo navegador é avisada quando esta grava.
- **Na tela:** a linha do backup, no Diário, diz "Salvo na sua conta às 17:40" ou "Salvo só neste aparelho por enquanto".
- **Testes:** `tools/test-ranch-nuvem.cjs` (contas puras), `tests/beta/data.cjs` (adaptador), `tests/beta/nuvem-browser.cjs` (aparelhos e janelas, no Chromium) e `tests/beta/regras-emulador.cjs` (as regras, no emulador oficial do Firestore).
