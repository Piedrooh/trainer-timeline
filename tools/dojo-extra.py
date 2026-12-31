"""Minimal additional legitimate moves for full species/form coverage. Canonical power/PP/accuracy from pinned CSV.
All arena geometry/reaction windows are local adaptations. Existing V4 move entries are unchanged.
"""
from pathlib import Path
import csv,json,sys
src=Path(sys.argv[1]);root=Path(__file__).resolve().parent.parent
base=json.loads((root/'tools/dojo-v4-rules.json').read_text()); M={r['identifier']:r for r in csv.DictReader((src/'moves.csv').open())}
types={i+1:t for i,t in enumerate(['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','fire','water','grass','electric','psychic','ice','dragon','dark','fairy'])}
# stats changes, stat chance, ailment chance, flinch; non-damage mechanics explicitly implemented in engine.
extras={'round':([],0,None,0,0),'tera-blast':([],0,None,0,0),'electroweb':([('speed',-1)],100,None,0,0),'struggle-bug':([('special-attack',-1)],100,None,0,0),'hidden-power':([],0,None,0,0),'counter':([],0,None,0,0),'mirror-coat':([],0,None,0,0),'transform':([],0,None,0,0),'sketch':([],0,None,0,0),'teleport':([],0,None,0,0),'cosmic-power':([('defense',1),('special-defense',1)],0,None,0,0),'shadow-ball':([('special-defense',-1)],20,None,0,0),'psychic':([('special-defense',-1)],10,None,0,0),'air-slash':([],0,None,0,30),'dark-pulse':([],0,None,0,20),'bug-bite':([],0,None,0,0),'fairy-wind':([],0,None,0,0),'poison-sting':([],0,'poison',30,0),'peck':([],0,None,0,0),'astonish':([],0,None,0,30),'struggle':([],0,None,0,0)}
for k,(stats,sc,ail,ac,fl) in extras.items():
 r=M[k];v=lambda n:int(r[n]) if r[n] else None
 base['moves'][k]={'key':k,'id':int(r['id']),'name':k.replace('-',' ').title(),'pp':v('pp'),'power':v('power'),'accuracy':v('accuracy'),'priority':v('priority'),'type':'dark' if k=='hidden-power' else types[v('type_id')],'category':['','status','physical','special'][v('damage_class_id')],'target':'user' if k in ('teleport','cosmic-power') else 'selected-pokemon','stats':[{'stat':n,'change':x} for n,x in stats],'effect':{'ailment':ail or 'none','ailmentChance':ac,'statChance':sc,'flinch':fl}}
(root/'tools/dojo-rules.json').write_text(json.dumps(base,separators=(',',':')))
print(len(base['moves']),'implemented moves including legal PP-exhaustion Struggle')
