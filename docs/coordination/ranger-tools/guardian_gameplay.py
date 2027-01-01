#!/usr/bin/env python3
"""Extract recognized Guardian Signs gameplay records and text from a local NDS copy."""
import argparse,collections,csv,hashlib,json,struct
from pathlib import Path
from guardian_map import lz10
from catalog_maps import read_fs
from acf_visual import head,narc
TABLES={b'OBJD',b'FPKD',b'NPCD',b'MPPS',b'CHPT',b'PLST',b'ZKND',b'ZKNE',b'MPCP',b'EEDT',b'ETDT',b'EICE',b'ELDT',b'LPDT',b'CPDT',b'QSTD',b'CTPD',b'MPZN'}
SIZES={1:26,2:21,3:22,4:10,5:22,6:22}
def mes(data):
 nbytes,count=struct.unpack_from('<II',data)
 if nbytes!=len(data) or count>(len(data)-8)//4:raise ValueError('MES header')
 offsets=struct.unpack_from(f'<{count}I',data,8);rows=[]
 for i,off in enumerate(offsets):
  if not 8+4*count<=off<len(data):raise ValueError('MES offset')
  end=data.find(b'\0',off)
  if end<0:raise ValueError('MES null')
  raw=data[off:end];rows.append(dict(index=i,offset=off,text=raw.decode('utf-8','surrogateescape')))
 return rows
def export_table(data,archive,id,out):
 tag,recsize,count,reserved=struct.unpack_from('<4sIII',data)
 if tag not in TABLES or not recsize or len(data)<16 or (len(data)-16)%recsize:raise ValueError('unrecognized table')
 actual=(len(data)-16)//recsize
 stem=f'{archive}_{id:05d}_{tag.decode()}'
 (out/'tables'/f'{stem}.bin').write_bytes(data)
 with (out/'tables'/f'{stem}.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['recordIndex','offset','bytesHex']+[f'u16_{i*2:02x}' for i in range(recsize//2)])
  for i in range(actual):
   off=16+i*recsize;r=data[off:off+recsize]
   w.writerow([i,off,r.hex(),*struct.unpack_from(f'<{recsize//2}H',r)])
 return dict(archive=archive,id=id,tag=tag.decode(),recordSize=recsize,declaredRecords=count,actualRecords=actual,bytes=len(data),reserved=reserved,sourceSha256=hashlib.sha256(data).hexdigest())
def export_layout(data,id,out,placements,gridcatalog,gridcounts):
 kids=list(narc(data))
 if len(kids)!=2 or kids[0][1][:4]!=b'MPIF' or kids[1][1][:4]!=b'LYR\0':raise ValueError('map layout')
 w,h,tw,th=struct.unpack_from('<4I',kids[0][1],4)
 layers=kids[1][1][4:];tagcounts=collections.Counter();recordcounts=collections.Counter();groups=0
 if layers.startswith(b'NARC'):
  for group,g in narc(layers):
   groups+=1
   for rid,r in narc(g):
    typ,n=struct.unpack_from('<2I',r)
    tagcounts[typ]+=1
    if typ in SIZES:
     recsize=SIZES[typ]
     if len(r)!=8+n*recsize:raise ValueError('placement row')
     for i in range(n):
      start=8+i*recsize;row=r[start:start+recsize]
      x,y=struct.unpack_from('<HH',row)
      # For type 1, the count matches independently studied Pokemon placements.
      # Unknown fields intentionally remain raw, including any object/species references.
      a,b,c=struct.unpack_from('<HHH',row,4)
      placements.writerow([id,group,rid,typ,i,w,h,x,y,a,b,c,row.hex(),x<=w and y<=h])
      recordcounts[typ]+=1
    elif typ in (8,9,10):
     cell,sz,gw,gh=struct.unpack_from('<4I',r,4)
     if cell!=16 or sz!=gw*gh or len(r)!=20+sz*2:raise ValueError('grid')
     path=f'game_{id:05d}-{group}-{rid}-type{typ}.csv'
     vals=struct.unpack_from(f'<{sz}H',r,20)
     with (out/'grids'/path).open('w',newline='') as f:
      cw=csv.writer(f);cw.writerows(vals[j:j+gw] for j in range(0,sz,gw))
     gridcatalog.writerow([id,group,rid,typ,cell,gw,gh,path,min(vals),max(vals)])
     gridcounts[typ]+=1
    else:raise ValueError('unknown layout layer')
 elif layers and any(layers):raise ValueError('invalid layers')
 (out/'map-layouts'/f'game_{id:05d}.narc').write_bytes(data)
 return dict(id=id,width=w,height=h,cellWidth=tw,cellHeight=th,groups=groups,layerCounts=dict(tagcounts),placementCounts=dict(recordcounts),sourceSha256=hashlib.sha256(data).hexdigest())
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('rom',type=Path);p.add_argument('output',type=Path);a=p.parse_args();out=a.output
 for d in ('mes','dialogue','tables','map-layouts','grids'):(out/d).mkdir(parents=True,exist_ok=True)
 _,code,entries=read_fs(a.rom);tables=[];textfiles=[];layouts=[];allcounts=collections.Counter();gridcounts=collections.Counter();totaltexts=0
 with (out/'dialogue.csv').open('w',newline='') as textf,(out/'placements.csv').open('w',newline='') as pf,(out/'grid-catalog.csv').open('w',newline='') as gf,a.rom.open('rb') as f:
  tw=csv.writer(textf);tw.writerow(['archive','fileId','textIndex','offset','text'])
  pw=csv.writer(pf);pw.writerow(['acfId','group','layerRecord','type','rowIndex','mapWidth','mapHeight','xCandidate','yCandidate','field04_u16','field06_u16','field08_u16','rowHex','coordsInBounds'])
  gw=csv.writer(gf);gw.writerow(['acfId','group','layerRecord','type','cellSize','width','height','path','min','max'])
  for n,start,end in entries:
   if n not in ('data/data_game_us.acf','data/data_localize_us.acf'):continue
   archive='game' if 'game' in n else 'localize'
   f.seek(start);magic,table,base,count=struct.unpack_from('<4sIII',f.read(32))
   if magic!=b'acf\0' or table+count*12!=base:raise ValueError('ACF header')
   f.seek(start+table);toc=f.read(count*12)
   for i in range(count):
    off,dec,sz=struct.unpack_from('<III',toc,i*12)
    if not sz or off==0xffffffff:continue
    if start+base+off+sz>end or sz>32*1024*1024:raise ValueError('member bounds')
    f.seek(start+base+off);tag=head(f.read(min(sz,32)))
    ismes=archive=='localize' and i<275
    if not ismes and tag not in TABLES and tag!=b'NARC':continue
    f.seek(start+base+off);data=lz10(f.read(sz))
    if (len(data)+3)&~3!=dec:raise ValueError('member size')
    if ismes:
     rows=mes(data);stem=f'{archive}_{i:05d}';(out/'mes'/f'{stem}.mes').write_bytes(data)
     (out/'dialogue'/f'{stem}.json').write_text(json.dumps(rows,ensure_ascii=True,indent=2)+'\n')
     for row in rows:tw.writerow([archive,i,row['index'],row['offset'],row['text'].encode('utf-8','backslashreplace').decode('utf-8')])
     textfiles.append(dict(id=i,archive=archive,strings=len(rows),bytes=len(data),sourceSha256=hashlib.sha256(data).hexdigest()));totaltexts+=len(rows)
    elif tag in TABLES:tables.append(export_table(data,archive,i,out))
    elif tag==b'NARC':
     rec=export_layout(data,i,out,pw,gw,gridcounts);layouts.append(rec);allcounts.update(rec['placementCounts'])
 summary=dict(gameCode=code,mesFiles=len(textfiles),textEntries=totaltexts,tableFiles=len(tables),tableRecords=sum(t['actualRecords'] for t in tables),layoutFiles=len(layouts),placementsByType=dict(allcounts),gridsByType=dict(gridcounts),textFiles=textfiles,tables=tables,layouts=layouts)
 (out/'catalog.json').write_text(json.dumps(summary,indent=2)+'\n')
 print({k:v for k,v in summary.items() if k not in ('textFiles','tables','layouts')})
if __name__=='__main__':main()
