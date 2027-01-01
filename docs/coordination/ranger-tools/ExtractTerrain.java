import java.nio.file.*;import java.util.*;import java.awt.image.*;import javax.imageio.ImageIO;import java.io.*;import java.security.*;import java.nio.*;import render.*;import load.*;
/** Extract actual placed source rectangles from reviewed map-layer formats. No game code is executed. */
class ExtractTerrain{
 static Path out;static PrintWriter catalog,tilesCatalog,errors,coverage;
 static Map<String,String> patches=new LinkedHashMap<>(), tiles=new LinkedHashMap<>();
 static Set<String> placements=new HashSet<>(), tileLinks=new HashSet<>(),usedBank=new HashSet<>();
 static long visits=0;
 static int i32(byte[] b,int p){return (b[p]&255)|((b[p+1]&255)<<8)|((b[p+2]&255)<<16)|((b[p+3]&255)<<24);}
 static int i16(byte[] b,int p){return (short)((b[p]&255)|((b[p+1]&255)<<8));}
 static byte[] slice(byte[] a,int i,int n){return Arrays.copyOfRange(a,i,i+n);}
 static String hash(BufferedImage im)throws Exception{
  int w=im.getWidth(),h=im.getHeight(); ByteBuffer b=ByteBuffer.allocate(8+w*h*4);b.putInt(w);b.putInt(h);
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){int p=im.getRGB(x,y);b.putInt((p>>>24)==0?0:p);}
  return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(b.array()));
 }
 static boolean visible(BufferedImage im){for(int y=0;y<im.getHeight();y++)for(int x=0;x<im.getWidth();x++)if((im.getRGB(x,y)>>>24)!=0)return true;return false;}
 static String save(BufferedImage im,Map<String,String> dictionary,String type)throws Exception{
  if(im==null||!visible(im))return "";
  String h=hash(im);String known=dictionary.get(h);if(known!=null)return known;
  String id=type+"-"+String.format("%05d",dictionary.size()+1);
  Path p=out.resolve(type).resolve(id+".png");Files.createDirectories(p.getParent());ImageIO.write(im,"PNG",p.toFile());dictionary.put(h,id);return id;
 }
 static void handle(String map,int layer,int kind,Map<Integer,TileSet> sets,int tid,int tindex,int w,int h,int p,int bank,int flags)throws Exception{
   visits++;
   TileSet ts=sets.get(tid);if(ts==null||tindex<0||w<1||h<1||w>64||h>64||p>=ts.paletteResourceCount()||bank>=32)return;
   String k=map+"\t"+layer+"\t"+kind+"\t"+tid+"\t"+tindex+"\t"+w+"\t"+h+"\t"+p+"\t"+bank+"\t"+flags;
   if(!placements.add(k))return;
   usedBank.add(map+"\t"+tid+"\t"+p+"\t"+bank);
   // Normalize orientation to the source; record placed flip flags separately.
   BufferedImage im=ts.getStaticRectImage(tindex,w,h,p,bank,false,false,32767,31);
   if(im==null)return;
   String patch=save(im,patches,"patches");
   if(!patch.isEmpty()) {
     catalog.println(patch+"\t"+k+"\t"+im.getWidth()+"\t"+im.getHeight());
     for(int y=0;y+16<=im.getHeight();y+=16)for(int x=0;x+16<=im.getWidth();x+=16){
       String tile=save(im.getSubimage(x,y,16,16),tiles,"tiles16");
       if(tile.isEmpty())continue;
       String link=tile+"\t"+patch+"\t"+x+"\t"+y;
       if(tileLinks.add(link)) tilesCatalog.println(link);
     }
   }
 }
 static void staticLayer(String map,int layer,int kind,Map<Integer,TileSet> sets,byte[] b)throws Exception{
  if(b.length<28)return;
  int n=i32(b,24), unit=i32(b,4),height=i32(b,8);
  if(n<0||n>10000||unit<=0||height<=0)return;
  int q=28;
  for(int i=0;i<n&&q+12<=b.length;i++){
   int group=i32(b,q+8);q+=12;if(group<0||group>50000)return;
   for(int g=0;g<group&&q+8<=b.length;g++){
    int id=i32(b,q), count=i32(b,q+4);q+=8;if(count<0||count>50000)return;
    for(int j=0;j<count&&q+13<=b.length;j++,q+=13){
      handle(map,layer,kind,sets,id,i16(b,q+8),i16(b,q+4),i16(b,q+6),b[q+10]&255,b[q+11]&255,b[q+12]&255);
    }
   }
  }
 }
 static void pair(String map,int layer,int kind,Map<Integer,TileSet> sets,byte[] b,int pos)throws Exception{
  if(pos+8>b.length)return;int len=i32(b,pos),start=pos+8;
  if(len>=4&&len<=b.length-start&&i32(b,start)==13)staticLayer(map,layer,kind,sets,slice(b,start,len));
 }
 static void parse(String map,Map<Integer,TileSet> sets,MapData.Layer layer)throws Exception{
  byte[] b=layer.data();int kind=layer.type();if(b.length<4)return;
  switch(kind){
   case 5,13 -> staticLayer(map,layer.index(),kind,sets,b);
   case 2 -> pair(map,layer.index(),kind,sets,b,4);
   case 10 -> pair(map,layer.index(),kind,sets,b,28);
   case 11 -> {if(b.length>=40){byte[] d=new byte[b.length-8];d[0]=13;System.arraycopy(b,12,d,4,b.length-12);staticLayer(map,layer.index(),kind,sets,d);}}
   case 12 -> {if(b.length>=16){int span=i32(b,4); if(span>=0&&span<=b.length-8)pair(map,layer.index(),kind,sets,b,8+span);}}
  }
 }
 public static void main(String[] a)throws Exception{
   Path root=Path.of(a[0]);out=Path.of(a[1]);Files.createDirectories(out);Path mapdir=root.resolve("data/field/map");
   try(var c=new PrintWriter(Files.newBufferedWriter(out.resolve("patches-source.tsv")));var t=new PrintWriter(Files.newBufferedWriter(out.resolve("tiles-source.tsv")));var e=new PrintWriter(Files.newBufferedWriter(out.resolve("errors.tsv")));var v=new PrintWriter(Files.newBufferedWriter(out.resolve("tileset-coverage.tsv")));var stream=Files.list(mapdir)){
    catalog=c;tilesCatalog=t;errors=e;coverage=v;
    c.println("patch_id\tmap_id\tlayer_id\tlayer_type\ttexture_id\tstart_tile\ttiles_w\ttiles_h\tpalette_resource\tpalette_bank\tplacement_flags\twidth_px\theight_px");
    t.println("tile_id\tpatch_id\tx\ty");
    v.println("map_id\ttexture_id\tgraphics_count\tpalette_count\twidth\theight\tmax_tiles\tplaced_banks");
    for(Path dat:stream.filter(p->p.getFileName().toString().endsWith(".map.dat.lz")).sorted().toList()){
      String id=dat.getFileName().toString().replace(".map.dat.lz","");
      try{
       MapData m=MapData.load(new RomExtractor.MapPair(id,dat,mapdir.resolve(id+".map.tex.lz"),root));
       Map<Integer,TileSet> sets=TileDecoder.buildCache(m.tilesets(),new TxifManager(m.txif()),new StringBuilder());
       for(var l:m.layers())try{parse(id,sets,l);}catch(Exception x){e.println(id+"\t"+l.index()+"\t"+x);}
       for(var entry:sets.entrySet()){
        TileSet ts=entry.getValue();var banks=new ArrayList<String>();
        for(int p=0;p<ts.paletteResourceCount();p++)for(int bank=0;bank<32;bank++)if(usedBank.contains(id+"\t"+entry.getKey()+"\t"+p+"\t"+bank))banks.add(p+":"+bank);
        v.println(id+"\t"+entry.getKey()+"\t"+ts.graphicsCount()+"\t"+ts.paletteResourceCount()+"\t"+ts.width+"\t"+ts.height+"\t"+ts.maxTiles()+"\t"+String.join(",",banks));
       }
      }catch(Exception x){e.println(id+"\tMAP\t"+x);}
    }
   }
   System.out.printf("visits=%d unique_patches=%d unique_tiles=%d placement_records=%d tile_links=%d%n",visits,patches.size(),tiles.size(),placements.size(),tileLinks.size());
 }
}
