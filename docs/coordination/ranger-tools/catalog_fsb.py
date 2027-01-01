#!/usr/bin/env python3
"""Read-only FSB structural catalog; never writes original bytecode or ROM data."""
import argparse,collections,csv,hashlib,json,re,struct,sys
from pathlib import Path
from catalog_maps import read_fs

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('rom',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    _,code,files=read_fs(a.rom)
    if code!='YP2E':raise ValueError('Expected Shadows of Almia YP2E')
    scripts=[(n,s,e) for n,s,e in files if n.startswith('data/Script/') and n.endswith('.fsb')]
    known={Path(n).stem:n for n,s,e in scripts if n.split('/')[2] in ('quest','chapter','area')}
    out=a.output;out.mkdir(parents=True,exist_ok=True)
    totals=collections.Counter();cats=collections.Counter();labels=collections.Counter()
    with a.rom.open('rb') as f,(out/'fsb-structure.csv').open('w',newline='') as sf,(out/'fsb-symbols.csv').open('w',newline='') as lf:
        sw=csv.writer(sf);lw=csv.writer(lf)
        sw.writerow(['path','bytes','sha256','section1_start','section2_start','section3_start','string_start','section1_bytes','section2_12byte_record_count','section3_16byte_record_count','suffix_bytes','symbol_occurrences','other_nonempty_strings'])
        lw.writerow(['source_script','suffix_relative_offset','symbol','candidate_type','candidate_file','confidence'])
        for n,s,e in scripts:
            f.seek(s);b=f.read(e-s)
            q,r,t,u,*rest=struct.unpack_from('<8I',b)
            if not (q==32<=r<=t<=u<=len(b) and all(x%4==0 for x in (q,r,t,u)) and (t-r)%12==0 and (u-t)%16==0):raise ValueError(n)
            totals['script_files']+=1;cats[n.split('/')[2]]+=1
            totals['section2_records']+=(t-r)//12;totals['section3_records']+=(u-t)//16
            totals['nonempty_suffix_files']+=int(u<len(b))
            pos=0;syms=other=0
            for raw in b[u:].split(b'\0'):
                if raw:
                    if re.fullmatch(rb'[A-Za-z_][A-Za-z_0-9]{1,63}',raw):
                        symbol=raw.decode();syms+=1;labels[symbol]+=1
                        candidate='';kind='unclassified'
                        m=re.match(r'^([qcam])(\d{3})(?:_|[A-Za-z]|$)',symbol)
                        if m:
                            prefix={'q':'quest','c':'chapter','a':'area','m':'area'}[m[1]]
                            key=('m' if m[1]=='a' else m[1])+m[2]
                            if key in known:
                                candidate=known[key];kind=prefix;totals['candidate_prefix_links']+=1
                        if 'boss' in symbol.lower():kind+='|boss-name' if candidate else 'boss-name'
                        lw.writerow([n,pos,symbol,kind,candidate,'name prefix only; execution unverified'])
                    else:other+=1
                pos+=len(raw)+1
            totals['symbol_occurrences']+=syms;totals['other_nonempty_strings']+=other
            sw.writerow([n,len(b),hashlib.sha256(b).hexdigest(),q,r,t,u,r-q,(t-r)//12,(u-t)//16,len(b)-u,syms,other])
    totals['unique_symbols']=len(labels)
    totals['quest_like_unique_symbols']=sum(1 for s in labels if re.match(r'q\d{3}_',s))
    totals['boss_named_unique_symbols']=sum(1 for s in labels if 'boss' in s.lower())
    m={'title':'Almia FSB structural study','counts':dict(totals),'categories':dict(cats),'limitations':['Only header/table sizes and ASCII identifier-like suffix strings are verified.','Candidate links are based on identifier prefixes matching filenames, not confirmed calls.','No bytecode, script body, executable, or audio is exported.','Opcode semantics, branches, AI, and full logical flow are not interpreted.']}
    (out/'fsb-summary.json').write_text(json.dumps(m,ensure_ascii=False,indent=2))
    print(json.dumps(m,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
