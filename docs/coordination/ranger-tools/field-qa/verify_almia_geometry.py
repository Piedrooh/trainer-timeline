#!/usr/bin/env python3
"""Geometry-only check on owner-provided Almia study ZIPs (no extraction, no output assets).
Usage: python verify_almia_geometry.py MAPS_ZIP SYSTEMS_ZIP
Reads archive members in memory, prints aggregate dimensions/counts only.
It does not establish the semantics of collision/attribute codes or priority layers.
"""
import argparse, csv, io, json, zipfile
from PIL import Image

def shape(z, member):
    rows=list(csv.reader(io.StringIO(z.read(member).decode("utf-8-sig"))))
    if not rows or not rows[0] or any(len(r)!=len(rows[0]) for r in rows):
        raise ValueError("Malformed rectangular grid: "+member)
    for row in rows:
        for value in row: int(value)
    return len(rows[0]),len(rows)

def verify(maps_zip, systems_zip):
    with zipfile.ZipFile(maps_zip) as maps, zipfile.ZipFile(systems_zip) as systems:
        catalog={x["id"]:x for x in json.loads(maps.read("Almia-Mapas/catalog.json"))}
        dims={}
        for ident, row in catalog.items():
            with Image.open(io.BytesIO(maps.read("Almia-Mapas/maps/"+ident+".png"))) as image:
                dims[ident]=image.size
            if dims[ident]!=(row["width"],row["height"]):
                raise ValueError("PNG/catalog geometry mismatch: "+ident)
        count=0; attr_count=0; attr_maps=set()
        for ident,row in catalog.items():
            if not row.get("collision"): continue
            a,b=shape(maps,f"Almia-Mapas/collision/{ident}-collision.csv")
            if (a,b)!=(row["gridWidth"],row["gridHeight"]) or (a*16,b*16)!=dims[ident]:
                raise ValueError("Collision geometry mismatch: "+ident)
            count+=1
        records=csv.DictReader(io.StringIO(systems.read("Almia-Estudo-Sistemas/mapas/attribute-grids.tsv").decode("utf-8-sig")),delimiter="\t")
        for row in records:
            ident=row["map_id"]; cell=int(row["tile_extent"])
            a,b=shape(systems,"Almia-Estudo-Sistemas/mapas/"+row["data_file"])
            if (a,b)!=(int(row["width"]),int(row["height"])) or a*b!=int(row["cell_count"]) or (a*cell,b*cell)!=dims[ident]:
                raise ValueError("Attribute geometry mismatch: "+ident)
            attr_count+=1;attr_maps.add(ident)
        return {"map_pngs_verified":len(dims),"collision_grids_matching_16px":count,"attribute_grids_matching_native_extent":attr_count,"maps_with_attribute_grid":len(attr_maps),"mismatches":0,"note":"Geometric alignment only; code semantics and in-game collision behavior remain unverified."}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("maps_zip");parser.add_argument("systems_zip")
    args=parser.parse_args()
    print(json.dumps(verify(args.maps_zip,args.systems_zip),indent=2))
