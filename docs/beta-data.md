# Isolamento de contas do beta PokéRanch

- A entrada do beta é `beta/`; a área autenticada abre `rancho.html?beta=1`.
- O beta não toca nas coleções públicas do legado (`time`, `edicoes`), não usa a equipe histórica e não grava o save do rancho legado. A página antiga e `rancho.html` sem parâmetro continuam iguais.
- `beta-data.js` reutiliza o Firebase Auth já configurado pelo site e envia o token do usuário atual para o Firestore REST. Cada caminho contém o UID autenticado; nunca recebe UID livre da interface. Não existe fallback silencioso, cache local privado compartilhado ou leitura pública do beta.
- Cards e Pokémon: `betaUsers/{uid}/cards/{cardId}`; cada versão é um marcador `versions/{revision}` com documentos `pokemon/{pokemonId}`. A versão é escrita em lotes de 200, e a troca atômica do cabeçalho só ocorre depois da versão inteira. Sem limite artificial de seis Pokémon. O cabeçalho é protegido por precondição de versão para evitar desfazer edições concorrentes.
- Rancho: o beta inicia com apenas NPCs, usa exclusivamente as espécies dos cards do UID atual e mantém o save em `pokeranch-v3:beta:<uid>`, que também vai para a conta (docs/save-na-conta.md). A troca de conta ou logout fecha a tela antiga e volta à entrada; falha de acesso privado bloqueia a área e não escreve o save anterior. A interface de Pokémon e o motor original continuam iguais.

## Conta vinculada

Pedido do Bruno em 31/12: "Só vincula as contas mesmo". Quem já tinha rancho antes do beta entra nele com o mesmo Google e encontra o que é seu, sem cópia.

- `linked()` em `beta-data.js` compara o resumo SHA-256 do e-mail verificado com a lista `LINKED`. Isso só decide o que a tela mostra; quem protege a gravação continua sendo a regra do Firestore.
- Em `beta/`, "Meus cards" mostra os cards de sempre com a cara da página inicial: `loadChapters()` lê os capítulos do `index.html` e a folha `tt.*.css` dele, sem cópia (se falhar, aparecem as capas dos jogos). Embaixo ficam os criados no beta.
- Os cards de sempre abrem `regiao/<card>.html?beta=1`. Com essa marca, `app.js` faz a seta voltar para `beta/` e a mantém nos outros capítulos; vindo do rancho aberto pelo beta, também. Sem ela, a página segue como sempre.
- O voltar do aparelho fecha o card em edição, em vez de sair do beta.
- "Meu rancho" abre `rancho.html?conta=beta`: o mesmo rancho e o mesmo save (`pokeranch-v3:<uid>`). `?beta=1` leva para lá quando a conta é vinculada.
- Os Pokémon dos cards criados no beta por essa conta também moram no rancho de sempre. A marca `pokeranch-vinculada`, no aparelho, diz ao rancho para procurá-los; ela só vale com a conta certa conectada.
- As outras contas não mudam: começam vazias, em `pokeranch-v3:beta:<uid>`.
- Teste: `tests/beta/vinculada-browser.cjs` (Playwright, dados sintéticos).

## Uma conta, um rancho

Pedido do Bruno em 31/12: "Estão cruzando infos". O login da página inicial e o do beta são a mesma sessão do Google no navegador, então a conta conectada decide o que aparece, por qualquer endereço.

- `rancho.html` e `rancho.html?conta=beta` só abrem o rancho de sempre para a conta vinculada. Outra conta conectada vai para `?beta=1`, o rancho dela. Quem visita sem login continua vendo `rancho.html`; em `?conta=beta`, sem login, volta para `beta/`. Quem decide é `porta()` em `tools/tt.js`, antes de abrir qualquer save.
- Trocar de conta ou sair com o rancho aberto grava o que é da conta anterior no aparelho e tira o rancho dela da tela.
- O [+] e o lápis dos 17 cards só aparecem para a dona (`ttDona`, mesma lista `LINKED`); as regras do Firestore já recusavam a gravação das outras.
- Excluir em "Meus cards" um card criado no beta apaga só ele e os Pokémon dele. Os 17 cards e o progresso ficam; lembranças do Diário com aqueles Pokémon continuam lá.
- Teste: `tests/beta/contas-browser.cjs` (`RAIZ=<outra cópia>` roda em outra versão do site; `SO=excluir` roda uma parte).

## Regras do Firestore (necessárias antes de abrir o beta a testadores)

O repositório não contém o arquivo de regras ativo do Firebase, e não se deve substituir as regras existentes por este fragmento. A leitura REST **anônima** de um caminho de sonda não existente em `betaUsers` retornou 403; isso não comprova permissão do próprio UID.

1. Um administrador do projeto Firebase abre [Console do Firestore](https://console.firebase.google.com/project/pokeranch-521a1/firestore/rules). Guardar uma cópia das regras atuais antes de editar.
2. Adicionar somente o bloco de `docs/beta-firestore-rules.txt` dentro de `match /databases/{database}/documents`; não alterar regras do legado. Revisar **todas as regras que podem casar simultaneamente**, especialmente curingas recursivos: nenhuma pode conceder leitura ou escrita a `betaUsers` sem verificar UID. As condições de `allow` sobrepostas operam como OU.
3. No simulador de regras ou Firebase Emulator Suite: testar visitante anônimo (get/list/create/update/delete negados), UID A (CRUD dos cards e versões próprios permitido), UID B (qualquer acesso à árvore de A negado), e verificar que o legado tem exatamente as permissões anteriores. Verificar formas e lotes, em especial exclusão e substituição de card.
4. Publicar as regras só após essa revisão e teste. Depois, duas contas Google de teste devem validar ponta a ponta (criar/editar/excluir cards, acessar seus ranchos, alternar conta e dispositivo). Não usar a conta de Bruno para teste destrutivo.
5. Se o Firestore negar acesso, a aplicação mostra erro explícito e não declara que salvou. Só abrir o beta público depois da prova de isolamento no ambiente ativo.

31/12/2026: o bloco foi publicado pelo administrador no Firebase Console, preservando literalmente as permissões legadas. O simulador do Firebase confirmou leitura e criação pelo proprietário, bloqueio de leitura e gravação cruzadas, acesso anônimo negado no beta e leitura legada preservada. O teste automatizado de duas contas usa transporte Firestore simulado; a validação ponta a ponta de duas contas Google reais é parte do beta.

## App do beta

"Baixar o app" (abertura e menu da conta) instala o PokéRanch por `beta/manifest.webmanifest`: abre em `beta/`, com escopo no site inteiro para o rancho e os cards ficarem dentro do app. É outro app, diferente do Trainer Timeline (`manifest.webmanifest`). Páginas abertas pelo beta trocam o manifesto em `app.js`. O botão usa a janela do navegador quando ela existe e, nos outros casos, mostra os passos (`beta/app-install.js`). Ícones montados com a placa do rancho e o mapa do Campo.
