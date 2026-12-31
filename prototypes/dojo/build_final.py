from pathlib import Path
p=Path(__file__).resolve().parent
s=(p/'PokeRanch-Dojo-prototipo.html').read_text()
assert s.count('</main>')==1
s=s.replace('</main>',(p/'credits.html').read_text()+'</main>',1)
(p/'PokeRanch-Dojo-prototipo-final.html').write_text(s)
print('Final HTML com créditos:',len(s.encode()),'bytes')
