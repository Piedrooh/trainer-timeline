import java.nio.file.*;import java.util.*;import java.io.*;import java.awt.*;import java.awt.image.*;import javax.imageio.ImageIO;import render.*;
class MakeCellSheets {
 public static void main(String[] a)throws Exception {
  Path root=Path.of(a[0]),out=Path.of(a[1]);Files.createDirectories(out);
  try(var report=new PrintWriter(Files.newBufferedWriter(out.resolve("celulas.tsv")))){
   report.println("source\taction\tdirections\tcells\tdecoded\tpath");
   for(String dir:java.util.List.of("data/poke","data/npc")){
    try(var stream=Files.list(root.resolve(dir))){for(Path p:stream.filter(Files::isRegularFile).sorted().toList()){
     var rel=root.relativize(p);
     try{
      for(String action:NpcSpriteDecoder.actions(p)){
       if(!action.matches("[A-Za-z0-9_-]+"))continue;
       var cells=NpcSpriteDecoder.enumerateCells(p,action);int w=0,h=0,n=0;
       for(var c:cells)if(c.sprite().isPresent()){var im=c.sprite().get().image();w=Math.max(w,im.getWidth());h=Math.max(h,im.getHeight());n++;}
       if(n==0||w==0||h==0||w>512||h>512||cells.size()>1024)continue;
       final int columns=Math.min(8,cells.size());int rows=(cells.size()+columns-1)/columns;
       BufferedImage sheet=new BufferedImage((w+2)*columns,(h+2)*rows,BufferedImage.TYPE_INT_ARGB);
       Graphics2D g=sheet.createGraphics();
       var log=new StringBuilder("cell\tused-in-cac\tanchor-x\tanchor-y\tsheet-x\tsheet-y\twidth\theight\n");
       for(int i=0;i<cells.size();i++){
        var c=cells.get(i);if(c.sprite().isEmpty())continue;var s=c.sprite().get(); var im=s.image();
        int x=i%columns*(w+2)+1,y=i/columns*(h+2)+1;
        g.drawImage(im,x,y,null);
        log.append(c.index()+"\t"+c.cacUsed()+"\t"+s.anchorX()+"\t"+s.anchorY()+"\t"+x+"\t"+y+"\t"+im.getWidth()+"\t"+im.getHeight()+"\n");
       }
       g.dispose();
       Path dest=out.resolve(rel.toString()).resolve(action+".png");Files.createDirectories(dest.getParent());ImageIO.write(sheet,"PNG",dest.toFile());Files.writeString(dest.resolveSibling(action+".tsv"),log.toString());
       report.println(rel+"\t"+action+"\t"+NpcSpriteDecoder.directionCount(p,action)+"\t"+cells.size()+"\t"+n+"\t"+out.relativize(dest));
      }
     }catch(Exception e){System.err.println(rel+" "+e);}
    }}
   }
  }
 }
}
