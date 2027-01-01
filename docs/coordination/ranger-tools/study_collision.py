#!/usr/bin/env python3
"""Study conservative zero-code connectivity, not the original pathfinding engine."""
import argparse, csv, collections,json
from pathlib import Path
def components(g):
    cells={(x,y) for y,r in enumerate(g) for x,v in enumerate(r) if v==0}
    groups=[]
    while cells:
        first=cells.pop();stack=[first];group={first}
        while stack:
            x,y=stack.pop()
            for p in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if p in cells:cells.remove(p);stack.append(p);group.add(p)
        groups.append(group)
    return groups
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('grids',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    totals=collections.Counter();rows=[]
    for f in sorted(a.grids.glob('*-collision.csv')):
        with f.open() as inp:g=[[int(v) for v in r] for r in csv.reader(inp)]
        if not g or any(len(r)!=len(g[0]) for r in g):raise ValueError(f)
        h=collections.Counter(v for row in g for v in row);totals.update(h)
        cs=components(g)
        rows.append([f.name.removesuffix('-collision.csv'),len(g[0]),len(g),h[0],len(cs),max((len(c) for c in cs),default=0),h[1],h[26],sum(h.values())-h[0]-h[1]-h[26]])
    with (a.output/'collision-connectivity.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['map_id','grid_width','grid_height','code0_cells','code0_four_neighbor_components','largest_component','code1_cells','code26_cells','other_code_cells']);w.writerows(rows)
    meta={'maps':len(rows),'counts_by_code':dict(sorted(totals.items())),'maps_with_code0':sum(1 for r in rows if r[3]),'total_code0':totals[0],'codes':len(totals),'caveats':['Code 0 visually corresponds to traversable ground in inspected maps only; code 1 and 26 coincide with blocked interiors and edges in samples.','Connectivity uses code 0 only and treats all other codes as unknown/blocked. No diagonal movement, dynamic actors, jumps, warps or abilities modelled.','This is an independently designed conservative reference, not original game algorithm or verified exhaustive collision semantics.']}
    (a.output/'collision-study.json').write_text(json.dumps(meta,indent=2))
    print(json.dumps(meta,indent=2))
if __name__=='__main__': main()
