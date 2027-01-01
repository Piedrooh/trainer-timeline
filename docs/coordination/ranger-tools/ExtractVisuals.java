import java.nio.file.*;
import java.util.*;
import java.io.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import render.*;
class ExtractVisuals {
 static final Set<String> types=Set.of("ncbr","ncgr","nclr","ncer","nanr","nscr","cac","ntfp","ntft","nbfs","nftr");
 static final Map<String,String> magic=Map.of("ncbr","RGCN","ncgr","RGCN","nclr","RLCN","ncer","RECN","nanr","RNAN","nscr","RCSN","nftr","RTFN");
 static String suffix(String name){int i=name.lastIndexOf('.');return i<0?"":name.substring(i+1).toLowerCase(Locale.ROOT);}
 static boolean safe(String name){return name.matches("[A-Za-z0-9_.-]+")&&!name.equals(".")&&!name.equals("..");}
 static String head(byte[] a){return new String(a,0,Math.min(4,a.length),java.nio.charset.StandardCharsets.US_ASCII);}
 static boolean pureEntries(List<NarcArchive.Entry> entries,int depth){
  if(depth>4||entries.isEmpty())return false;
  for(var e:entries) {
   if(!safe(e.name()))return false;
   String ext=suffix(e.name()); byte[] d=e.data();
   if(ext.equals("narc")) {if(!head(d).equals("NARC")||!pureEntries(NarcArchive.parseEntries(d),depth+1))return false;}
   else if(!verified(e))return false;
  }
  return true;
 }
 static boolean verified(NarcArchive.Entry e){
  String ext=suffix(e.name()); byte[] d=e.data();
  if(magic.containsKey(ext))return head(d).equals(magic.get(ext));
  if(ext.equals("cac"))return d.length>=12 && java.nio.ByteBuffer.wrap(d).order(java.nio.ByteOrder.LITTLE_ENDIAN).getInt()==d.length;
  if(ext.equals("nbfs"))return d.length==98304; // 256x192 RGB555 framebuffer
  if(ext.equals("ntfp"))return d.length>0&&d.length<=512&&d.length%2==0;
  if(ext.equals("ntft"))return d.length>0;
  if(ext.equals("bin")&&e.name().matches("BGFontNC(?:GR|LR)LZ\\.bin|BGFontNSCRLZ\\.bin"))return true;
  if(ext.equals("bin")&&e.name().matches("um[a-zA-Z0-9_]+_LZ\\.bin"))return head(d).equals("RCSN");
  return false;
 }
 static int extractMembers(List<NarcArchive.Entry> list,Path dest,int depth)throws IOException{
  if(depth>4)return 0;int n=0;for(var e:list){
   if(!safe(e.name()))continue;
   if(suffix(e.name()).equals("narc")&&head(e.data()).equals("NARC"))
    n+=extractMembers(NarcArchive.parseEntries(e.data()),dest.resolve(e.name()+"-entries"),depth+1);
   else if(verified(e)){
    Files.createDirectories(dest);Files.write(dest.resolve(String.format("%03d-",e.index())+e.name()),e.data());n++;
   }
  }
  return n;
 }
 public static void main(String[] a)throws Exception {
  Path root=Path.of(a[0]), out=Path.of(a[1]); Files.createDirectories(out);
  try(var log=new PrintWriter(Files.newBufferedWriter(out.resolve("manifest.tsv")));var stream=Files.walk(root)){
    log.println("source\tstatus\tmembers\tpreview");
    for(Path p:stream.filter(Files::isRegularFile).sorted().toList()){
     Path rel=root.relativize(p);String name=p.getFileName().toString(); String ext=suffix(name);
     try{
      byte[] raw=Files.readAllBytes(p);
      if(!ext.equals("bin")){
        if(!verified(new NarcArchive.Entry(0,name,raw))) {log.println(rel+"\tskipped\t0\t");continue;}
        Path dest=out.resolve("originais").resolve(rel);Files.createDirectories(dest.getParent());Files.write(dest,raw);
        log.println(rel+"\toriginal\t1\t");continue;
      }
      var entries=SpriteArchive.loadEntries(p);
      boolean pure=pureEntries(entries,0);
      Path dest=out.resolve("originais").resolve(rel);
      int count=0;if(pure){Files.createDirectories(dest.getParent());Files.write(dest,raw);count=entries.size();}
      else{count=extractMembers(entries,out.resolve("membros-visuais").resolve(rel+"-entries"),0);}
      if(count==0){log.println(rel+"\tskipped\t0\t");continue;}
      Optional<Sprite> sprite=Optional.empty();
      String group=rel.toString();
      if(group.startsWith("data/npc/")||group.startsWith("data/player/")||group.startsWith("data/field/character/")){
       sprite=NpcSpriteDecoder.decodeStill(p,0);
      } else if(group.startsWith("data/target")) {
       sprite=TargetDecoder.decodeStill(p);
      }
      if(sprite.isEmpty())sprite=SpriteDecoder.decodeStill(p);
      String preview="";
      if(sprite.isPresent()){
       BufferedImage image=sprite.get().image();
       if(image.getWidth()>0&&image.getHeight()>0&&image.getWidth()<=4096&&image.getHeight()<=4096) {
        Path prev=out.resolve("previews").resolve(rel+".png");Files.createDirectories(prev.getParent());ImageIO.write(image,"PNG",prev.toFile());preview=out.relativize(prev).toString();
       }
      }
      log.println(rel+"\t"+(pure?"original":"visual-members-only")+"\t"+count+"\t"+preview);
     }catch(Exception x){log.println(rel+"\terror\t0\t");System.err.println(rel+": "+x);}
    }
  }
 }
}
