#!/usr/bin/env python3
"""Local extractor for user-supplied Nintendo DS SDAT resources; no game content embedded."""
import argparse, csv, hashlib, io, re, struct, wave, zipfile
from pathlib import Path
from collections import Counter, defaultdict
from array import array
import sys

def u32(b,p): return struct.unpack_from('<I',b,p)[0]
def u16(b,p): return struct.unpack_from('<H',b,p)[0]
def extract_nds_sdat(rom):
    with open(rom,'rb') as f:
        h=f.read(512);fo,fl,ao,al=struct.unpack_from('<4I',h,0x40)
        f.seek(fo); fnt=f.read(fl); f.seek(ao);fat=f.read(al)
        def walk(d,base=''):
            p,i,_=struct.unpack_from('<IHH',fnt,(d&0xfff)*8)
            while fnt[p]:
                n=fnt[p];p+=1;name=fnt[p:p+(n&127)].decode('ascii','replace');p+=n&127
                if n&128:
                    yield from walk(u16(fnt,p),base+name+'/');p+=2
                else:
                    if name.lower().endswith(('.sdat','.sad')):
                        s,e=struct.unpack_from('<II',fat,i*8);f.seek(s)
                        if f.read(4)==b'SDAT':
                            f.seek(s);yield base+name,f.read(e-s)
                    i+=1
        yield from walk(0xf000)

def cstr(d,p):
    return d[p:d.index(0,p)].decode('ascii','replace')
def safe(s): return re.sub('[^A-Za-z0-9_.-]+','_',s)[:100]
def records(d,base,t):
    p=base+u32(d,base+8+4*t)
    return [base+v if v else 0 for v in struct.unpack_from('<'+'I'*u32(d,p),d,p+4)]
def csv_bytes(rows):
    s=io.StringIO();csv.writer(s).writerows(rows);return s.getvalue().encode('utf-8')
def wav_bytes(samples,rate,channels=1):
    a=array('h',samples)
    if sys.byteorder!='little':a.byteswap()
    o=io.BytesIO()
    with wave.open(o,'wb') as w:
        w.setnchannels(channels);w.setsampwidth(2);w.setframerate(rate);w.writeframes(a.tobytes())
    return o.getvalue()

# IMA ADPCM decoder for the exact encoded audio bytes, not a music renderer.
STEPS=(7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767)
IND=(-1,-1,-1,-1,2,4,6,8)
def adpcm(data,n):
    if n==0:return []
    assert len(data)>=4 and (len(data)-4)*2>=n
    pred,idx=struct.unpack_from('<hH',data,0);idx&=127;assert idx<=88
    out=[]
    for b in data[4:]:
        for nib in (b&15,b>>4):
            st=STEPS[idx];delta=st>>3
            if nib&1:delta+=st>>2
            if nib&2:delta+=st>>1
            if nib&4:delta+=st
            pred=max(-32768,min(32767,pred-delta if nib&8 else pred+delta));idx=max(0,min(88,idx+IND[nib&7]));out.append(pred)
            if len(out)==n:return out
    assert len(out)==n
    return out
def decode(data,fmt,n):
    if fmt==2:return adpcm(data,n)
    if fmt==0:return [v*256 for v in struct.unpack_from('<'+'b'*n,data)]
    if fmt==1:return list(struct.unpack_from('<'+'h'*n,data))
    raise ValueError(fmt)
def stream(d):
    assert d[:4]==b'STRM' and d[16:20]==b'HEAD'
    fmt,loop,ch,_=struct.unpack_from('<4B',d,24);rate=u16(d,28)
    lp,n,off,blocks,blen,bsamp,last,lsamp=struct.unpack_from('<8I',d,32)
    assert blocks>0 and n==(blocks-1)*bsamp+lsamp and ch in (1,2)
    dataoff=off
    assert d[dataoff-8:dataoff-4]==b'DATA'
    out=[]
    for b in range(blocks):
        length,ns=(last,lsamp) if b==blocks-1 else (blen,bsamp)
        stride=(length+3)&~3 if b==blocks-1 else length
        if b==blocks-1 and dataoff+stride*ch>len(d): stride=length
        channels=[decode(d[dataoff+c*stride:dataoff+c*stride+length],fmt,ns) for c in range(ch)]
        out.extend(channels[0] if ch==1 else list(v for frame in zip(*channels) for v in frame))
        dataoff+=ch*stride
    assert len(out)==n*ch and dataoff<=len(d)+3
    return wav_bytes(out,rate,ch),(rate,ch,n,loop,lp)
def sw_samples(d):
    assert d[:4]==b'SWAR'
    n=u32(d,56)
    for i in range(n):
        p=u32(d,60+4*i);fmt,loop,rate,t,lp,length=struct.unpack_from('<BBHHHI',d,p)
        size=(lp+length)*4;raw=d[p+12:p+12+size]
        assert len(raw)==size
        count=(size-4)*2 if fmt==2 else size//(2 if fmt==1 else 1)
        pcm=decode(raw,fmt,count)
        loop_sample=max(0,(lp*4-4)*2) if fmt==2 else lp*(2 if fmt==1 else 4)
        # Preserve original wave data exactly with a standalone SWAV container.
        block=b'DATA'+struct.pack('<I',20+size)+d[p:p+12]+raw
        swav=b'SWAV'+struct.pack('<HHIHH',0xfeff,0x0100,16+len(block),16,1)+block
        yield i,swav,wav_bytes(pcm,rate),(rate,1,count,loop,loop_sample)

def main():
    a=argparse.ArgumentParser();a.add_argument('rom');a.add_argument('out');args=a.parse_args()
    for source,d in extract_nds_sdat(args.rom):
        output=args.out if source.lower().endswith('.sdat') else args.out+'-'+Path(source).stem
        assert d[:4]==b'SDAT' and len(d)==u32(d,8)
        sym,inf,fat=map(lambda x:u32(d,x),(16,24,32))
        names=defaultdict(list); catalog=[['kind','index','symbol','file_id','note']]
        for t,kind in enumerate(('SSEQ','SSAR','SBNK','SWAR','PLAYER','GROUP','PLAYER_STRM','STRM')):
            sr=records(d,sym,t);ir=records(d,inf,t)
            for i,p in enumerate(ir):
                name=cstr(d,sr[i]) if i<len(sr) and sr[i] else ''
                if t not in (0,1,2,3,7):continue
                if not p:continue
                fid=u16(d,p)
                names[fid].append(name)
                catalog.append([kind,i,name,fid,''])
                if t==1 and sr[i]:
                    # Name list is parsed separately when available; raw SSAR remains intact.
                    pass
        count=u32(d,fat+8);files=[]
        raw_z=Path(output+'-originals.zip');wav_z=Path(output+'-wav.zip')
        wave_rows=[['kind','file_id','name','sample_index','sample_rate','channels','samples_per_channel','loop','loop_start_sample','wav_file']]
        fat_rows=[['file_id','type','symbol','bytes','sha256','raw_file']]
        errors=[];stats=Counter()
        with zipfile.ZipFile(raw_z,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as rz,zipfile.ZipFile(wav_z,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as wz:
            rz.writestr('sound_data.sdat',d)
            for i in range(count):
                off,size=struct.unpack_from('<II',d,fat+12+i*16)
                data=d[off:off+size];kind=data[:4].decode('ascii','replace')
                assert len(data)==size and kind in ('SSEQ','SSAR','SWAR','SBNK','STRM')
                name=next((s for s in names[i] if s),'unnamed')
                fn=f'{i:04d}_{safe(name)}';raw_path=f'resources/{kind}/{fn}.{kind.lower()}'
                rz.writestr(raw_path,data);stats[kind]+=1
                fat_rows.append([i,kind,' | '.join(names[i]),size,hashlib.sha256(data).hexdigest(),raw_path])
                try:
                    if kind=='STRM':
                        w,meta=stream(data);p=f'streams/{fn}.wav';wz.writestr(p,w)
                        wave_rows.append([kind,i,name,'',*meta,p]);stats['STRM_WAV']+=1
                    elif kind=='SWAR':
                        for j,rv,w,meta in sw_samples(data):
                            p=f'samples/{fn}/{j:04d}.wav';wz.writestr(p,w)
                            rz.writestr(f'wave_samples/{fn}/{j:04d}.swav',rv)
                            wave_rows.append([kind,i,name,j,*meta,p]);stats['SWAV_WAV']+=1
                except (ValueError,AssertionError,struct.error,IndexError) as ex:
                    errors.append((kind,i,name,str(ex)))
            desc=('Private study: exact ROM-supplied audio, no outside sources. SDAT is unchanged. '
                  'Raw resources retain original formats including sequence/bank dependencies. WAVs decode the supplied '
                  'streams and sound samples; sequence music is NOT rendered or reconstructed. '
                  'Sample WAVs may be instrument snippets; they are not necessarily standalone sound effects. '
                  'Loop metadata is in wav_inventory.csv, not embedded into WAV.\n'
                  f'Source NitroFS: {source}\nSDAT SHA256: {hashlib.sha256(d).hexdigest()}\nCounts: {dict(stats)}\nConversion errors: {errors}\n')
            for z in (rz,wz):
                z.writestr('README.txt',desc)
                z.writestr('symbol_inventory.csv',csv_bytes(catalog))
                z.writestr('resource_inventory.csv',csv_bytes(fat_rows))
                z.writestr('wav_inventory.csv',csv_bytes(wave_rows))
            print(desc)
        for p in (raw_z,wav_z):
            with zipfile.ZipFile(p) as z:
                assert z.testzip() is None
                print(p,p.stat().st_size,len(z.namelist()))
if __name__=='__main__': main()
