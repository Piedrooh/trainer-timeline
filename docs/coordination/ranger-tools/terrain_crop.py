#!/usr/bin/env python3
"""Crop one original native patch from a locally generated Guardian atlas."""
import argparse,json
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path);p.add_argument('size',type=int,choices=(16,32));p.add_argument('tile_id',type=int);p.add_argument('output',type=Path);a=p.parse_args()
j=json.loads((a.directory/'catalog.json').read_text());v=j['atlases'][str(a.size)]
if not 0<=a.tile_id<v['count']:raise ValueError('Unknown tile ID')
page,slot=divmod(a.tile_id,v['tilesPerPage']);grid=v['pageSize']//a.size;x=(slot%grid)*a.size;y=(slot//grid)*a.size
with Image.open(a.directory/'atlas'/v['pages'][page]) as im:im.crop((x,y,x+a.size,y+a.size)).save(a.output)
