"""Aggregate static plane compatibility check; reads owner ZIP, stores no images or raw data."""
from pathlib import Path
import io,json,zipfile,sys,collections
from PIL import Image
import split_mbg0_planes as s
import guardian_map as d
z=zipfile.ZipFile(sys.argv[1]);c=json.loads(z.read('Guardian-Signs-Mapas/guardian-catalog.json'))
total=0; failures=[]; distribution=collections.Counter(); native_flags=collections.Counter(); pixels_with_overlay=0; successful=0
for i,m in enumerate(c['maps']):
 ident=m['resource'].removesuffix('.acz')
 try:
  acz=s._bounded_read(z,f'Guardian-Signs-Mapas/source-map-data/{ident}.acz',d.LIMIT)
  png=s._bounded_read(z,f'Guardian-Signs-Mapas/maps/{ident}.png',d.LIMIT)
  info,entry=d.parse(acz); planes,blocks=s.split_planes(info,entry); merged=s.recompose(planes)
  with Image.open(io.BytesIO(png)) as im: ref=im.convert('RGBA')
  err=s.difference(merged,ref); n=merged.width*merged.height;total+=n
  if err: failures.append((ident,err))
  else: successful+=1
  distribution[len(planes)-1]+=1
  native_flags.update(planes.keys())
 except Exception as e: failures.append((ident,type(e).__name__,str(e)[:120]))
 if (i+1)%20==0: print(f'{i+1}/{len(c["maps"])} audited; success={successful}; failed={len(failures)}',flush=True)
print(json.dumps({'maps_total':len(c['maps']),'matches':successful,'pixels':total,'overlay_count_distribution':dict(sorted(distribution.items())),'native_flags':dict(native_flags),'failures':failures},indent=2))
z.close()
sys.exit(bool(failures))
