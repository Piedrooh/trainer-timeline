# Verificação — 30/12/2026

## Publicação BHV3
- Base original V2: 3144728e4cbf7356a3349a1c0ea976981d7c58d5.
- V3 publicada: e54547e257647497938d4c66288c674749fff52f.
- A URL GitHub Pages retornou HTTP 200 e referenciou tt.b914fe03.js.
- O bundle servido pelo GitHub Pages coincidiu byte a byte com o bundle local validado.
- Cards, mapas, sprites, controle e backend original não alterados na publicação.

## Fundação multiusuário
- 8 testes do Node: aprovados.
- 6 testes do Firestore Emulator (Java 21, Firebase CLI 14.26.0, Rules Unit Testing): aprovados.
- 325 combinações Nature × habitat validadas.
- Usuário A e B em contextos autenticados distintos do emulador; IDs iguais não misturam dados.
- Regras rejeitaram leitura, listagem, gravação e exclusão por outro UID; acesso anônimo; coleções desconhecidas; edição do histórico do Dojo; Nature, estado, timestamps e revisões inválidos.
- Concorrência real no emulador: duas transações tentaram atualizar a mesma revisão, apenas uma gravou; a outra reportou conflito.
- 305 documentos paginados, sem corte artificial.
- Fila offline, troca de conta, reenvio idempotente, exclusão lógica e dry-run de migração testados localmente.
- Primeiro acesso de duas contas simuladas começa vazio, perfil/card/morador de uma não aparecem na outra; restauração da estrutura V3.

## Revisão de 31/12/2026
- Posição aceita até o tamanho de cada mapa (Lago, Celeiro e Montanha eram recusados), nas regras, no esquema e na migração.
- Estado com os seis campos novos do motor (`target`, `visitUntil`, `legReady`, `routine`, `plays`, `lastPlay`) e registro `ranch/main` para o companheiro.
- Rivalidades abaixo de -15 e companheiro preservados na ida e na volta entre motor e nuvem.
- 12 testes do Node e 7 do emulador: aprovados. Os do Node também com o motor e os mapas da main `025c693`.
- `schemaVersion` continua 1: nenhuma conta usa a fundação ainda, então não há registro antigo a converter.

## Limites
Nenhum login Google real, sincronização entre dispositivos reais, regra de produção ou migração foi executado. O serviço ainda não está ligado ao frontend principal. O modelo não implementa anti-cheat, transação de grupo do Dojo, apagamento completo de conta ou fluxo visual de resolução de conflito. O emulador não representa a latência/custos de produção. A CLI é dependência exclusiva de teste; atualizar a toolchain antes de deploy. Não há teste de FPS de grande população nesta fase.
