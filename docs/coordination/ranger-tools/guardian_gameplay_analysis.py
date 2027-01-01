#!/usr/bin/env python3
"""Derive structured, auditable quest text, navigation graphs and spatial candidates from local exports."""
import argparse,collections,csv,json,struct,re
from pathlib import Path
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path);a=p.parse_args();d=a.directory
 def bank(i):return json.loads((d/'dialogue'/f'localize_{i:05d}.json').read_text())
 def txt(bankid,index):return dict(bank=bankid,index=index,text=bank(bankid)[index]['text'])
 # Text banks correspond by index; progression text has 5 slots for each quest, including placeholders.
 quests=[]
 for i in range(1,61):
  title=txt(259,i);request=txt(256,i);progress=[txt(258,1+5*(i-1)+j) for j in range(5)]
  quests.append(dict(questId=i,named=title['text']!='NONE',title=title,request=request,progressSlots=progress))
 (d/'quests.json').write_text(json.dumps(quests,indent=2,ensure_ascii=False)+'\n')
 with (d/'quests.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['questId','named','title','request','progress1','progress2','progress3','progress4','completionSlot'])
  for q in quests:w.writerow([q['questId'],q['named'],q['title']['text'],q['request']['text'],*[x['text'] for x in q['progressSlots']]])
 missions=[]
 for i in range(1,25):
  revealed=txt(242,i+25);boss=re.search(r'Boss:\s*(.*?)\s+Group:',revealed['text']);group=re.search(r'Group:\s*(.*?)\[E\]',revealed['text']);lv=re.search(r'Suggested level:\s*(.*)',revealed['text'])
  missions.append(dict(missionId=i,title=txt(244,i),objectiveHiddenBoss=txt(242,i),objectiveRevealedBoss=revealed,completion=txt(245,i),bossText=boss.group(1) if boss else None,groupText=group.group(1) if group else None,suggestedLevelText=lv.group(1) if lv else None))
 (d/'multiplayer-missions.json').write_text(json.dumps(missions,indent=2,ensure_ascii=False)+'\n')
 with (d/'multiplayer-missions.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['missionId','title','objective','boss','group','suggestedLevel','completion'])
  for m in missions:w.writerow([m['missionId'],m['title']['text'],m['objectiveRevealedBoss']['text'],m['bossText'],m['groupText'],m['suggestedLevelText'],m['completion']['text']])
 ranger=[dict(missionId=i,title=txt(241,i),objective=txt(240,i)) for i in range(1,7)]
 (d/'ranger-net-missions.json').write_text(json.dumps(ranger,indent=2,ensure_ascii=False)+'\n')
 (d/'attack-description-text-bank.json').write_text(json.dumps(dict(sourceBank=253,warning='Text descriptions; not executable boss AI or a mapping to individual enemy patterns.',entries=bank(253)),indent=2,ensure_ascii=False)+'\n')
 (d/'place-names.json').write_text(json.dumps(dict(sourceBank=266,warning='Native name indices only; not linked to MBG0 or ACF map IDs.',entries=bank(266)),indent=2,ensure_ascii=False)+'\n')
 rows=list(csv.DictReader((d/'placements.csv').open()));paths=collections.defaultdict(list);types=collections.Counter();bounds=collections.Counter()
 with (d/'encounter-candidates.csv').open('w',newline='') as ec,(d/'object-placement-candidates.csv').open('w',newline='') as ob,(d/'trigger-rectangle-candidates.csv').open('w',newline='') as tr,(d/'spawn-marker-candidates.csv').open('w',newline='') as sp:
  ew,ow,tw,sw=map(csv.writer,(ec,ob,tr,sp));prefix=['acfId','group','layerRecord','rowIndex'];ew.writerow(prefix+['x','y','fpKdIndexCandidate','rowHex']);ow.writerow(prefix+['x','y','objdIndexCandidate','rowHex']);tw.writerow(prefix+['x','y','width','height','regionIdCandidate','rowHex']);sw.writerow(prefix+['x','y','markerIdCandidate','rowHex'])
  for row in rows:
   t=int(row['type']);raw=bytes.fromhex(row['rowHex']);k=[row[x] for x in prefix];x,y=struct.unpack_from('<HH',raw);types[t]+=1
   if t==1:ew.writerow(k+[x,y,struct.unpack_from('<H',raw,6)[0],row['rowHex']])
   elif t==3:ow.writerow(k+[x,y,struct.unpack_from('<H',raw,6)[0],row['rowHex']])
   elif t==4:
    w,h,i=struct.unpack_from('<HHH',raw,4);bounds['rectangles']+=1;bounds['withinMap']+=x+w<=int(row['mapWidth']) and y+h<=int(row['mapHeight']);tw.writerow(k+[x,y,w,h,i,row['rowHex']])
   elif t==5:sw.writerow(k+[x,y,struct.unpack_from('<H',raw,12)[0],row['rowHex']])
   elif t==6:
    vals=struct.unpack('<11H',raw);paths[(row['acfId'],row['group'],row['layerRecord'])].append(dict(id=vals[6],x=x,y=y,neighbors=[i for i in vals[7:] if i!=65535],rowHex=row['rowHex']))
 nav=[];edgecount=0;reciprocal=0
 with (d/'navigation-nodes.csv').open('w',newline='') as nf,(d/'navigation-edges.csv').open('w',newline='') as ef:
  nw,ew=csv.writer(nf),csv.writer(ef);nw.writerow(['acfId','group','layerRecord','nodeId','x','y','neighborIds']);ew.writerow(['acfId','group','layerRecord','fromNode','toNode','reciprocal'])
  for k,nodes in paths.items():
   byid={n['id']:n for n in nodes};assert len(byid)==len(nodes)
   for n in nodes:
    nw.writerow([*k,n['id'],n['x'],n['y'],','.join(map(str,n['neighbors']))])
    for edge in n['neighbors']:
     assert edge in byid, (k,edge);rev=n['id'] in byid[edge]['neighbors'];edgecount+=1;reciprocal+=rev
     ew.writerow([*k,n['id'],edge,rev])
   nav.append(dict(acfId=int(k[0]),group=int(k[1]),layerRecord=int(k[2]),nodes=nodes))
 (d/'navigation-graphs.json').write_text(json.dumps(nav,indent=2)+'\n')
 summary=dict(namedQuests=sum(q['named'] for q in quests),questSlots=len(quests),multiplayerMissions=len(missions),rangerNetMissions=len(ranger),navigationGraphs=len(nav),navigationNodes=sum(len(x['nodes']) for x in nav),navigationDirectedEdges=edgecount,reciprocalDirectedEdges=reciprocal,triggerRectCandidates=dict(bounds),placementCounts=dict(types))
 (d/'analysis-summary.json').write_text(json.dumps(summary,indent=2)+'\n');print(summary)
if __name__=='__main__':main()
