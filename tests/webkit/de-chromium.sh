#!/usr/bin/env bash
# Roda no WebKit os testes que já existem para o Chromium: copia o teste ao lado, troca o motor, deixa as imagens blob: passarem (só o WebKit as intercepta), espera a entrada dos painéis acabar antes de medir e apaga a cópia no fim.
# Uso: bash tests/webkit/de-chromium.sh tests/open-world/touch-browser.cjs ...
falhas=0
for f in "$@"; do
  c="$(dirname "$f")/.safari-$(basename "$f")"
  sed -E "s/\bchromium\b/webkit/g; s/,?args:\[[^]]*\]//g; s#route\('\*\*/\*',#route(u=>u.protocol!=='blob:',#g; s#(const mede=async\([^)]*\)=>\{)#\1await p.waitForTimeout(700);#; s#const r=await p\.evaluate\(\(\[(d,min|sel),toque\]\)=>\{#&document.getAnimations().forEach(a=>{if(a.effect.getComputedTiming().iterations<99)a.finish();});#; s#addInitScript\((\(?[^()=]*\)?)=>\{#addInitScript(\1=>{if(location.protocol==='about:')return;#" "$f" > "$c"
  echo "== $f"; timeout ${LIMITE:-240} node "$c" 2>&1 | cut -c1-700; [ "${PIPESTATUS[0]}" = 0 ] && echo "PASSOU $f" || { echo "NAOPASSOU $f"; falhas=1; }
  rm -f "$c"
done
exit $falhas
