# Ilha das Marés R5.2: pacote visual jogável

Arte e prévia da R5.2, para a revisão de arte e oclusão. O mantenedor liberou a arte pública e mandou pôr o pacote no Git em 2 de janeiro de 2027.

- `previa.html`: a versão jogável, num arquivo só. Abre sem servidor e sem internet.
- `arte/`: os atlas das três cenas e a grama alta. PNG e WebP têm os mesmos pixels. É a pasta `ARTE` dos testes e do empacotador.
- Mapas, malha e planos de cobertura: `../dados/`, iguais aos do commit `00a81c2`.

Para conferir a oclusão: no menu da prévia, "Ir para" leva a cada área e "Malha de colisão" mostra a parede que a física usa.

Com a arte à mão, os testes dos planos rodam assim, na pasta `ilha`:

```sh
ARTE="$PWD/pacote-r5.2/arte" CANVAS=/caminho/node_modules/@napi-rs/canvas/index.js node --test tests/planos.test.js
```

Isto é uma branch de trabalho: nada daqui está na `main`, no rancho ou no beta.
