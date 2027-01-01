#!/usr/bin/env python3
"""Read-only, map-only MBG0 decoder from user-provided Guardian Signs NDS files.

No game executables, music, ROM downloading, or other resource types.
"""
import argparse, json, re, struct
from pathlib import Path
from collections import Counter
from PIL import Image
LIMIT=32*1024*1024
NAME=re.compile(r'data/mapz/[mn][A-Za-z0-9_-]+\.acz$')

def u24(data, off):return int.from_bytes(data[off:off+3], 'little')
def huffman8(data):
    if len(data)<8 or data[0]!=0x28:raise ValueError('Not Nintendo DS Huffman-8')
    n=u24(data,1); end=4+(data[4]+1)*2
    if not 0<n<=LIMIT or end>=len(data):raise ValueError('Invalid Huffman header')
    out=bytearray(); pos=5
    for i in range(end,len(data)-3,4):
        word=int.from_bytes(data[i:i+4],'little')
        for bit in range(31,-1,-1):
            side=(word>>bit)&1; node=data[pos]
            pos=(pos&~1)+((node&63)+1)*2+side
            if pos>=end:raise ValueError('Huffman tree out of bounds')
            if node&(128>>side):
                out.append(data[pos]);pos=5
                if len(out)==n:return bytes(out)
    raise ValueError('Truncated Huffman stream')

def lz10(data):
    if len(data)<4 or data[0]!=0x10:raise ValueError('Not LZ10')
    n=u24(data,1);p=4;o=bytearray()
    if n>LIMIT:raise ValueError('LZ10 limit')
    while len(o)<n:
        if p>=len(data):raise ValueError('Truncated LZ10')
        flag=data[p];p+=1
        for k in range(8):
            if flag&(128>>k):
                if p+2>len(data):raise ValueError('Truncated LZ10 pair')
                a,b=data[p:p+2];p+=2;count=(a>>4)+3;distance=((a&15)<<8)+b+1
                if distance>len(o) or len(o)+count>n:raise ValueError('Invalid LZ10 reference')
                for _ in range(count):o.append(o[-distance])
            else:
                if p>=len(data):raise ValueError('Truncated LZ10 literal')
                o.append(data[p]);p+=1
            if len(o)==n:break
    return bytes(o)

def parse(data):
    b=huffman8(data)
    if b[:4]!=b'MBG0' or len(b)<32:raise ValueError('Not MBG0')
    table,base,count=struct.unpack_from('<3I',b,4)
    if table<32 or count<2 or table+count*12!=base or base>len(b):raise ValueError('Invalid MBG0 table')
    entries=[struct.unpack_from('<3I',b,table+12*i) for i in range(count)]
    for off,n,size in entries:
        if size<4 or base+off+size>len(b) or u24(b,base+off+1)!=n or b[base+off]!=0x10:raise ValueError('Invalid MBG0 resource')
    def entry(i):
        off,n,size=entries[i];o=lz10(b[base+off:base+off+size])
        if len(o)!=n:raise ValueError('Size mismatch')
        return o
    meta=entry(0)
    w,h=struct.unpack_from('<HH',meta)
    counts=Counter(n for _,n,_ in entries[2:])
    dimensions_valid=(w>0 and h>0 and count-2==((w+31)//32)*((h+31)//32) and (entries[1][1]-16)%512==0 and 528<=entries[1][1]<=16+8192)
    complete=dimensions_valid and all(16<=v<=2576 and (v-16)%128==0 for v in counts) and sum(meta[14:19])*32+16==entries[1][1]
    base_renderable=dimensions_valid and all(16<=v<=2576 and (v-16)%128==0 for v in counts)
    return {'width':w,'height':h,'blocks':count-2,'blockLengths':dict(counts),'supported':complete,'baseRenderable':base_renderable,'paletteBanksByLayer':list(meta[14:19])},entry

def render(info,entry,base_only=False):
    if not (info['supported'] or (base_only and info['baseRenderable'])):raise ValueError('Unsupported block layout; no misleading preview produced')
    raw=entry(1)[16:]; palette=[((v&31)*255//31,((v>>5)&31)*255//31,((v>>10)&31)*255//31,255) for v in struct.unpack(f'<{len(raw)//2}H',raw)]
    w=info['width'];h=info['height']
    if w*h>16*1024*1024:raise ValueError('Image too large')
    im=Image.new('RGBA',(w,h));pix=im.load()
    for i in range(info['blocks']):
        x=entry(i+2);data=x[16:]; blocks_w=(w+31)//32;ox=i%blocks_w*32;oy=i//blocks_w*32
        quads=[q for q in range(4) if x[0]&(1<<q)]
        layers=[k for k in range(4) if x[0]&(16<<k)]
        base_size=len(quads)*128
        if len(data)!=base_size+len(layers)*512:raise ValueError('Unexpected extended plane size')
        for qi,q in enumerate(quads):
            bank=x[4+q]
            if bank*16+15>=len(palette):raise ValueError('Palette bank out of range')
            qx=(q%2)*16+ox;qy=(q//2)*16+oy
            for n in range(256):
                val=(data[qi*128+n//2]>>(4*(n%2)))&15
                if qx+n%16<w and qy+n//16<h:pix[qx+n%16,qy+n//16]=palette[bank*16+val] if val else (0,0,0,0)
        if not base_only:
            for k,layer in enumerate(layers):
                counts=info['paletteBanksByLayer']
                bank=x[8+layer];offset=sum(counts[:layer+1])
                if bank>=counts[layer+1] or (offset+bank)*16+15>=len(palette):raise ValueError('Overlay palette bank out of range')
                for n in range(1024):
                    val=(data[base_size+k*512+n//2]>>(4*(n%2)))&15
                    if val and ox+n%32<w and oy+n//32<h:pix[ox+n%32,oy+n//32]=palette[(offset+bank)*16+val]
    return im

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('input',type=Path,help='One locally extracted .acz map resource or directory of such map resources')
    ap.add_argument('output',type=Path,help='Private output directory')
    ap.add_argument('--render',action='store_true',help='Render fully supported basic MBG0 backgrounds only')
    ap.add_argument('--base-only',action='store_true',help='Also render the first graphics plane of extended blocks as explicitly incomplete terrain previews')
    a=ap.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    candidates=sorted(a.input.rglob('[mn]*.acz')) if a.input.is_dir() else [a.input]
    rows=[]
    for path in candidates:
        row={'resource':path.name}
        try:
            if not re.fullmatch(r'[mn][A-Za-z0-9_-]+\.acz',path.name) or path.stat().st_size>LIMIT:raise ValueError('Invalid map filename/size')
            info,entry=parse(path.read_bytes());row.update(info)
            if a.render and (info['supported'] or (a.base_only and info['baseRenderable'])):
                image=render(info,entry,a.base_only and not info['supported']);output=a.output/(path.stem+('' if info['supported'] else '-base-incomplete')+'.png')
                if output.exists():raise FileExistsError(output)
                image.save(output);row['rendered']=output.name
        except (ValueError,OSError,struct.error,IndexError) as e:row['error']=str(e)
        rows.append(row)
    catalog={'total':len(rows),'supported':sum(bool(x.get('supported')) and 'error' not in x for x in rows),'rendered':sum('rendered' in x for x in rows),'renderedIncomplete':sum('rendered' in x and not x['supported'] for x in rows),'maps':rows}
    (a.output/'guardian-catalog.json').write_text(json.dumps(catalog,indent=2))
    print({k:v for k,v in catalog.items() if k!='maps'})
if __name__=='__main__':main()
