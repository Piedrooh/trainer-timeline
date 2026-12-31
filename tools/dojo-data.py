"""Build compact, verifiable battle data from PokeAPI/pokeapi CSV commit acf7a9d3a061c6865648e8dc6ce970ae664962fc.
Inputs: CSV directory and the previously reviewed 26-move V4 fixture. No guesses for unrecognized forms.
"""
import csv,json,sys,re,hashlib
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parent.parent; source=Path(sys.argv[1]); fixture=json.loads(Path(sys.argv[2]).read_text())
def read(name):return list(csv.DictReader((source/(name+'.csv')).open()))
P={r['id']:r for r in read('pokemon')}; byname={p['identifier']:pid for pid,p in P.items()}; default={p['species_id']:pid for pid,p in P.items() if p['is_default']=='1'}
types=defaultdict(dict); typeNames={i+1:t for i,t in enumerate(['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','fire','water','grass','electric','psychic','ice','dragon','dark','fairy'])}
for r in read('pokemon_types'):types[r['pokemon_id']][int(r['slot'])]=typeNames.get(int(r['type_id']))
stats=defaultdict(dict)
for r in read('pokemon_stats'):stats[r['pokemon_id']][int(r['stat_id'])]=int(r['base_stat'])
moves=fixture['moves']; bymid={str(m['id']):k for k,m in moves.items()}
vg={r['id']:r['identifier'] for r in read('version_groups')}
# Prefer SV and compatible older main-series groups. No cross-game mixing of moves.
priority=['25','27','26','20','22','21','23','18','17','16','15','14','11','10','9','8','7','6','5','4','3','2','1']
legal=defaultdict(lambda:defaultdict(set))
with (source/'pokemon_moves.csv').open() as f:
 for r in csv.DictReader(f):
  if r['move_id'] in bymid and bymid[r['move_id']]!='struggle' and r['version_group_id'] in priority and r['pokemon_move_method_id'] in ('1','2','3','4','10','11'):legal[r['pokemon_id']][r['version_group_id']].add(bymid[r['move_id']])
entries=json.loads((root/'especies.json').read_text()); universe={}; unavailable={}
alias={'tauros-paldeacombat':'tauros-paldea-combat-breed','darmanitan-galar':'darmanitan-galar-standard','mrmime-galar':'mr-mime-galar'}
key=lambda e:str(e[0])+('/'+str(e[6]) if len(e)>6 and e[6] else '')
def resolve(e):
 dex=str(e[0]);slug=e[4];fm=e[6] if len(e)>6 else ''
 if not fm:return default.get(dex)
 if fm=='femea':return default.get(dex) # visual sex variant for Frillish (same stats & learnset)
 if fm in ('armored','cloaked'):return default.get(dex) # visual-only non-main-series variants normalize to canonical Mewtwo; explicitly labeled below
 pid=byname.get(alias.get(slug,slug))
 if pid and P[pid]['species_id']==dex:return pid
 base=P[default[dex]]['identifier'].removesuffix('-standard')
 if '-' in slug:
  pid=byname.get(base+'-'+slug.split('-',1)[1])
  if pid and P[pid]['species_id']==dex:return pid
 return None
def data(pid,label,expected=None):
 if not pid:return None,'forma não identificada'
 s=stats[pid];t=[v for _,v in sorted(types[pid].items())]
 if len(s)!=6 or not t or any(x is None for x in t) or (expected and list(expected)!=t):return None,'atributos/tipo da forma não confirmados'
 avail=None;version=None
 for g in priority:
  l=legal[pid].get(g,set())
  if any(moves[k]['category']!='status' or k in ('transform','sketch') for k in l):
   avail=l;version=vg[g];break
 if not avail:
  for g in priority:
   l=legal[pid].get(g,set())
   if l:avail=l;version=vg[g];break
  if not avail:return None,'repertório não confirmado'
 limited=not any(moves[k]['category']!='status' or k in ('transform','sketch') for k in avail)
 # prioritize STAB, relevant attacking stat, then moves with variety; always include offensive option(s).
 bs=[s[i] for i in range(1,7)]
 def score(k):
  m=moves[k];p=m['power'] or 40;att=bs[1 if m['category']=='physical' else 3]
  return p*(1.5 if m['type'] in t else 1)*(.65+att/180)
 offense=sorted((k for k in avail if moves[k]['category']!='status'),key=lambda k:(-score(k),k))
 status=sorted((k for k in avail if moves[k]['category']=='status'),key=lambda x:(['protect','nasty-plot','swords-dance','dragon-dance','thunder-wave','charm','splash'].index(x) if x in ['protect','nasty-plot','swords-dance','dragon-dance','thunder-wave','charm','splash'] else 99,x))
 ordered=[]
 for k in offense:
  if moves[k]['type'] not in [moves[z]['type'] for z in ordered]:ordered.append(k)
 ordered=ordered[:2]+[k for k in offense if k not in ordered[:2]]
 defaults=ordered[:3]+status[:1]
 defaults+= [k for k in ordered+status if k not in defaults][:4-len(defaults)]
 # preserve reviewed prototype presets if all legal in selected version.
 previous=fixture['species'].get(P[pid]['identifier'])
 if previous and set(previous['defaultMoves'])<=avail:defaults=previous['defaultMoves']
 return {'id':int(pid),'name':label,'base':bs,'types':t,'weight':int(P[pid]['weight'] or 0),'bst':sum(bs),'version':version,'limited':limited,'learnset':[{'id':k} for k in sorted(avail)],'defaultMoves':defaults},None
for e in entries:
 r,err=data(resolve(e),e[1],e[2]);k=key(e)
 if r:
  if len(e)>6 and e[6] in ('armored','cloaked'):r['visualVariant']=True
  universe[k]=r
 else:unavailable[k]=err
# Explicit form overrides for the fixed residents' artwork; no generic fallback for absent variant.
D=json.loads(re.search(r'id="reserva-dados">(.*?)</script>',(root/'rancho.html').read_text(),re.S)[1]);bySlug={e[4]:key(e) for e in entries}
fixed={};special={'floette-eternal':'floette-eternal','gimmighoul-roaming':'gimmighoul-roaming','lycanroc-dusk':'lycanroc-dusk','meowstic-f':'meowstic-female','zygarde-10':'zygarde-10','wishiwashi':'wishiwashi-school','porygonz':'porygon-z'}
for m in D['mons']:
 if m.get('npc'):continue
 mid=m['id'];slug=re.sub(r'-s(-[a-z]+)?$','',mid)
 if slug in special:
  k='fix:'+slug;r,err=data(byname.get(special[slug]),m['r'].split(' · ')[-1])
  if r:universe[k]=r
  else:unavailable[k]=err
  fixed[mid]=k
 elif slug in bySlug:fixed[mid]=bySlug[slug]
 else:fixed[mid]='unknown:'+mid;unavailable[fixed[mid]]='forma não identificada'
out={'source':'PokeAPI/pokeapi CSV acf7a9d3a061c6865648e8dc6ce970ae664962fc (BSD-3-Clause); reviewed 26 V4 + minimal legal extensions','species':universe,'unavailable':unavailable,'fixed':fixed,'moves':moves,'typechart':fixture['typechart'],'sourceHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in source.glob('*.csv')}}
(root/'dojo/data.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print(len(universe),'eligible formes',len(unavailable),'unavailable',len(fixed),'fixed',[(k,unavailable.get(v)) for k,v in fixed.items() if v in unavailable]);print('output', (root/'dojo/data.json').stat().st_size)
