# Ilha das Marés no rancho (EXP-MAP-01)

No ar desde 2 de janeiro de 2027, com o "Pôr no ar" do Bruno, no rancho e no beta (mesma página).

A lancha do Lago leva à ilha: perto dela, a plaquinha mostra **Subir** e **Ilha das Marés**. Vai o treinador escolhido e o Pokémon que o segue, ou ele sozinho. Aprovações do Bruno em 2 de janeiro de 2027: acabamento ("Aprovado") e arte pública ("Pode ficar pública").

- **Dentro:** as 13 áreas, a estação de pesquisa e a toca. Setas, WASD, joystick do celular, toque ou controle. A tela é a das outras Expedições.
- **Volta:** pela lancha no fim do píer, pelo botão Voltar ao rancho ou com Esc. O rancho espera parado, e o treinador volta ao mesmo lugar.
- **Não tem:** história, missão, prêmio nem save. Nada é gravado. A saída norte fica fechada, e os lugares reservados para a história não mostram botão.
- **Tamanho dos Pokémon:** cada pixel da folha vale um pixel da ilha, como na prévia aprovada com o Greninja. A régua do rancho (`k`) não entra, para não misturar pixels de tamanhos diferentes.

| Arquivo | O que é |
| --- | --- |
| `previa/ilha-das-mares/` | fonte: motor, elenco, toque, tela, mapas e testes |
| `previa/ilha-das-mares/ferramentas/publica.mjs` | gera os dois de baixo |
| `expedicoes/ilha.js` | código pronto (120 KB, 49 KB comprimido). Não editar |
| `img/expedicoes/ilha/` | mapas e atlas (3,7 MB) |
| `tools/tt.js`, bloco `ILHA_V1` | ligação com a lancha, o treinador e o companheiro |

Os desenhos só são baixados quando alguém escolhe ir, e ficam guardados no aparelho. Sem internet na primeira vez, o rancho avisa e nada muda.

Pedidos do Dot na revisão da R1, atendidos aqui: a interação a partir da célula ao lado vale só para o píer (teste em `tests/toque.test.js`); a tela é um `dialog` modal, com foco preso e fundo bloqueado; malha, âncoras, passeio automático e a chave da saída norte não vão ao ar.

Testes: `node --test previa/ilha-das-mares/tests/*.test.js` (os de planos pedem `ARTE` e `CANVAS`) e `tools/test-ranch-ilha-navegador.mjs` (ida, interiores e volta, num Chromium).

Não testado: celular físico.
