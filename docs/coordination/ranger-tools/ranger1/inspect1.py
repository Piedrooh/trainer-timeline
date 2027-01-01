import sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).resolve().parent.parent))
from catalog_maps import read_fs
from pathlib import Path
import struct
def decomp(b):
 n=int.from_bytes(b[1:4],'little');o=bytearray();i=4
 while len(o)<n:
  fl=b[i];i+=1
  for j in range(8):
   if len(o)>=n:break
   if fl&(128>>j):
    v=int.from_bytes(b[i:i+2],'big');i+=2
    for k in range((v>>12)+3):o.append(o[-(v&4095)-1])
   else:o.append(b[i]);i+=1
 return bytes(o[:n])
if __name__=='__main__':
 _,_,f=read_fs(Path('ranger1.nds'));r=open('ranger1.nds','rb')
 for n,s,e in f:
  if n in ['map/cave2_a.cat','map/cave2_b.cat','player/alia.cat','pokemon/absol.dat','pz/absol_z.dat','arrow.dat','map/cwater1.dat']:
   r.seek(s);d=r.read(e-s); d=decomp(d) if n.endswith('.cat') else d
   sz,o,c,p=struct.unpack_from('<4I',d)
   print('\n',n,len(d),'tail offset',o,'pal',p)
   print('tail',d[o:o+256].hex(' '))
   print('before',d[o-128:o].hex(' '))
