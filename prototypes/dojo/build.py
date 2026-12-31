from pathlib import Path
p=Path(__file__).resolve().parent
s=(p/'index.template.html').read_text()
for token,file,prefix in [('/*__DATA__*/','data.json','window.DOJO_DATA='),('/*__ASSETS__*/','assets.json','window.DOJO_ASSETS='),('/*__ENGINE__*/','engine.js',''),('/*__UI__*/','ui.js','')]:
    assert s.count(token)==1
    data=(p/file).read_text()
    if prefix:data=prefix+data+';'
    s=s.replace(token,data.replace('</script','<\\/script'))
(p/'PokeRanch-Dojo-prototipo.html').write_text(s)
print('Bundled',len(s.encode()),'bytes.')
