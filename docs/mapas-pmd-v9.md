# Mapas novos do PokeRanch (Mystery Dungeon)

Os 13 mapas são recortes de um mapa-múndi único, por isso as trilhas e as bordas combinam entre vizinhos.

## tools/reserva.json
- `cenas[k]`: `w`/`h` (cada mapa tem o seu tamanho; o Lago tem 1536x560), `chao`, `mini`, `fl` (folhas de peças), `sp` (peça -> [folha, x, y]), `objs` ([nome, x, y, z]), `saidas`, `m` (máscaras em células de 4 px: `b` bloqueado, `a` água), `baias` (camas), `lava`, `fios`, `alvos`, `luz`, `rasa` (água que dá para atravessar a pé, Pântano, Usina, Campo, Floresta, Jardim, Montanha e Vale; no Lago a máscara `m.f` marca a água funda, que bloqueia, e o resto é raso; na Neve os lagos gelados continuam fechados; quem entra perde metade da perna e ganha a ondinha do Effects.png do PMD, função `vadeia`).
- `tam[nome]` = [largura, altura, quadros, ms por quadro].
- As imagens têm o hash no nome (`img/reserva/cena/`). Os PNG antigos continuam na pasta só para voltar atrás.
- `reserva_build.py` e `reserva_colisao.py` são do formato antigo e não devem ser rodados neste arquivo.

## Desenho
- Todas as peças do mapa vão para um único canvas (`.cenario`), só na parte visível e só quando um quadro muda.
- Quem anda continua em DOM; `.frente` redesenha por cima dele as peças que estão à frente.
- Leveza automática: abaixo de 26 fps por 4 s, sobe um nível (0 a 2). Forçar com `?leve=0|1|2`. Medir com `?medir`.

## Voltar atrás
O site de antes é o commit `a96f57b`. Fazer `git revert` do commit dos mapas (`1ab8556`) e rodar `redesign.py` e `pwa.py`.

Sombras: a sombra de contato acompanha o contorno da base da peça (tocos, cercas vivas, palmeiras baixas e troncos do Vulcão), para nada parecer flutuar.
