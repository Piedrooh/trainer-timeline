#!/usr/bin/env python3
"""Verified joins among local Guardian mission, field Pokémon and language data."""
import argparse,csv,json,struct,collections
from pathlib import Path
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path);a=p.parse_args();d=a.directory
 def bank(i):return json.loads((d/'dialogue'/f'localize_{i:05d}.json').read_text())
 species,field,assist=bank(268),bank(264),bank(262)
 f=(d/'tables/game_02480_FPKD.bin').read_bytes();q=(d/'tables/game_09447_QSTD.bin').read_bytes();z=(d/'tables/game_02485_ZKND.bin').read_bytes();ct=(d/'tables/game_09448_CTPD.bin').read_bytes()
 def row(data,size,i):return data[16+size*i:16+size*(i+1)]
 def fieldmon(i):
  r=row(f,88,i)
  if len(r)!=88:raise ValueError('invalid FPKD index')
  s=struct.unpack_from('<H',r,46)[0]
  return dict(fpKdId=i,speciesNameIndex=s,species=species[s]['text'] if s<len(species) else None,
   fieldMoveCode=r[48],fieldMoveText=field[r[48]+1]['text'] if r[48]+1<len(field) else None,fieldMoveLevel=r[49],
   assistCode=r[50],assistText=assist[r[50]+1]['text'] if r[50]+1<len(assist) else None,assistLevel=r[51],rawRecordHex=r.hex())
 mons=[fieldmon(i) for i in range(770)]
 (d/'field-pokemon.json').write_text(json.dumps(mons,ensure_ascii=False,indent=2)+'\n')
 with (d/'field-pokemon.csv').open('w',newline='') as fp:
  w=csv.DictWriter(fp,fieldnames=list(mons[0]));w.writeheader();w.writerows(mons)
 browser=[]
 for i in range(307):
  r=row(z,16,i);browserId,fieldId=struct.unpack_from('<HH',r);m=fieldmon(fieldId)
  browser.append(dict(browserRow=i,browserId=browserId,fpKdId=fieldId,speciesIndex=m['speciesNameIndex'],species=m['species'],fieldMove=m['fieldMoveText'],fieldMoveLevel=m['fieldMoveLevel'],assist=m['assistText'],assistLevel=m['assistLevel'],rowHex=r.hex()))
 (d/'browser-index.json').write_text(json.dumps(browser,indent=2,ensure_ascii=False)+'\n')
 with (d/'browser-index.csv').open('w',newline='') as o:
  w=csv.DictWriter(o,fieldnames=list(browser[0]));w.writeheader();w.writerows(browser)
 found=0;unresolved=0
 with (d/'encounter-candidates.csv').open() as inp,(d/'encounters.csv').open('w',newline='') as out:
  rdr=csv.DictReader(inp);fields=[*rdr.fieldnames,'speciesNameIndex','species','nameResolved','fieldMove','fieldMoveLevel','assist','assistLevel'];w=csv.DictWriter(out,fieldnames=fields);w.writeheader()
  for r in rdr:
   m=fieldmon(int(r['fpKdIndexCandidate']));resolved=m['species'] is not None;found+=resolved;unresolved+=not resolved
   w.writerow({**r,'speciesNameIndex':m['speciesNameIndex'],'species':m['species'],'nameResolved':resolved,'fieldMove':m['fieldMoveText'],'fieldMoveLevel':m['fieldMoveLevel'],'assist':m['assistText'],'assistLevel':m['assistLevel']})
 missions=json.loads((d/'multiplayer-missions.json').read_text())
 for m in missions:
  i=m['missionId'];r=row(q,108,i);v=struct.unpack('<54H',r);boss=fieldmon(v[2])
  assert v[6]>>8==i,(i,v[6]);assert boss['species']==m['bossText'],(i,boss,m['bossText'])
  target=fieldmon(v[4]) if v[4] else None
  m['qstdJoin']={'source':'data_game_us.acf/9447','rowIndex':i,'missionIdHighByteAt0x0c':v[6]>>8,'bossFpKdIdAt0x04':v[2],'targetFpKdIdAt0x08':v[4] or None,'targetName':target['species'] if target else None,'targetCountAt0x0a':v[5],'targetMentionedInObjective':target['species'] in m['objectiveRevealedBoss']['text'] if target and target['species'] else None,'timerCandidateAt0x06_unitsUnknown':v[3],'rawQstdRecordHex':r.hex()}
  m['bossFieldRecord']=boss
  m['capturePartyCandidate']={'source':'data_game_us.acf/9448','rowIndex':v[2],'rawCTPDRecordHex':row(ct,16,v[2]).hex(),'u16Values':list(struct.unpack('<8H',row(ct,16,v[2])))}
 (d/'multiplayer-missions.json').write_text(json.dumps(missions,indent=2,ensure_ascii=False)+'\n')
 with (d/'multiplayer-missions.csv').open('w',newline='') as o:
  w=csv.writer(o);w.writerow(['missionId','title','objectiveHiddenBoss','objectiveRevealedBoss','boss','group','suggestedLevel','completion','qstdRow','bossFpKdId','bossSpeciesNameIndex','targetFpKdId','targetName','targetCount','timerCandidateUnitsUnknown','bossFieldMove','bossFieldMoveLevel','bossAssist','bossAssistLevel','rawQstdRecordHex','rawBossFpKdRecordHex','rawCTPDRecordHex'])
  for m in missions:
   j=m['qstdJoin'];b=m['bossFieldRecord'];w.writerow([m['missionId'],m['title']['text'],m['objectiveHiddenBoss']['text'],m['objectiveRevealedBoss']['text'],m['bossText'],m['groupText'],m['suggestedLevelText'],m['completion']['text'],j['rowIndex'],j['bossFpKdIdAt0x04'],b['speciesNameIndex'],j['targetFpKdIdAt0x08'],j['targetName'],j['targetCountAt0x0a'],j['timerCandidateAt0x06_unitsUnknown'],b['fieldMoveText'],b['fieldMoveLevel'],b['assistText'],b['assistLevel'],j['rawQstdRecordHex'],b['rawRecordHex'],m['capturePartyCandidate']['rawCTPDRecordHex']])
 summary=dict(fieldRecords=len(mons),browserRecords=len(browser),resolvedEncounterRows=found,unresolvedEncounterRows=unresolved,verifiedMissionBossJoins=len(missions),targetNameMatchedInText=sum(m['qstdJoin']['targetMentionedInObjective'] is True for m in missions),targetNameNonSpecific=sum(m['qstdJoin']['targetFpKdIdAt0x08'] is None for m in missions),fieldNameBank=268,fieldMoveBank=264,assistBank=262)
 (d/'battle-join-summary.json').write_text(json.dumps(summary,indent=2)+'\n');print(summary)
if __name__=='__main__':main()
