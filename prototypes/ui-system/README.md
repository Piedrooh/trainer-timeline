# PokéRanch UI · UI-01 (v0.1, concept)

Um design system só para todos os menus, com **Pokémon HOME como modelo**. Briefing: CON-20, na branch `coordination/pokeranch`.

**Situação:** concept e kit isolado. Aguarda a aprovação visual do Midas. Nada aqui está ligado ao rancho, ao beta ou à main, e nenhum menu foi migrado.

| Arquivo | O que é |
|---|---|
| `pr-ui.css` | tokens `--pr-*` e componentes, tudo dentro de `.pr` |
| `pr-ui.js` | abas, foco preso em folha e diálogo, aviso curto, chave |
| `pr-icones.js` | ícones de traço, desenhados para este kit |
| `CONTRATO.md` | as regras que todo menu segue, tokens, componentes e exceções |
| `AUDITORIA.md` | o inventário do que existe hoje e onde diverge |
| `MIGRACAO.md` | consumidores e proposta de migração em ondas |
| `previa/` | 24 telas de exemplo com dados inventados (a aba Meus cards lê os 17 cards da página inicial); não é produto |
| `tests/` | o que dá para conferir sem navegador |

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

Celular e tablet reais, leitor de tela, zoom de texto do sistema, medição de CPU da animação, textos muito longos e listas muito grandes. Teclado, foco e Esc estão escritos em `pr-ui.js`, mas ainda não foram exercitados num navegador.

As telas foram vistas só num Chromium de computador, em molduras de 320×568, 390×844, 800×360 e 1280×760. Faltam 360×800, 412×915, tablet e 1440×900.
