# PokéRanch UI · UI-01 (v0.2)

Um design system só para todos os menus, com **Pokémon HOME como modelo**. Briefing: CON-20, na branch `coordination/pokeranch`.

**Situação:** concept aprovado pelo Midas em 1/1/2027, com a Roda no menu do Pokémon. Nesta pasta nada está ligado ao rancho, ao beta ou à main; a migração anda em branches próprias, uma por onda.

| Arquivo | O que é |
|---|---|
| `pr-ui.css` | tokens `--pr-*` e componentes, tudo dentro de `.pr` |
| `pr-ui.js` | abas, foco preso em folha e diálogo, aviso curto, chave |
| `pr-roda.js` | o lugar de cada ação em volta do Pokémon; só o rancho usa |
| `pr-icones.js` | ícones de traço, desenhados para este kit |
| `CONTRATO.md` | as regras que todo menu segue, tokens, componentes e exceções |
| `AUDITORIA.md` | o inventário do que existe hoje e onde diverge |
| `MIGRACAO.md` | consumidores e proposta de migração em ondas |
| `previa/` | 32 telas de exemplo com dados inventados (a aba Meus cards lê os 17 cards da página inicial); não é produto |
| `tests/` | `*.test.mjs` sem navegador; `navegador.html` confere foco, Esc, painéis empilhados, aviso e remontagem dos cards |

## Usar

```html
<link rel="stylesheet" href="pr-ui.css">
<div class="pr pr-tela"> … </div>
```

O host declara a família `Round` (M PLUS Rounded 1c, já no repositório, pesos 500, 700 e 800) e dá tamanho a `.pr-tela`. O layout mede esse contêiner, não a janela.

## Ver a prévia

Sirva a raiz do repositório por HTTP e abra `prototypes/ui-system/previa/index.html`. À esquerda ficam as telas; `?em=cel`, `?em=deitado` e `?em=pc` trocam o aparelho. Mapas, sprites e retratos são lidos dos arquivos que o rancho já usa; nenhum foi copiado para cá.

## Testar

`node --test tests/*.test.mjs` (Node 22, sem instalar nada).

## O que não foi testado

Em conferência.