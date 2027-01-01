import java.nio.file.*;
import java.util.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import load.MapData;
import load.RomExtractor;
import render.*;

class AlmiaPreview {
    public static void main(String[] args) throws Exception {
        Path root=Path.of(args[0]).toAbsolutePath();
        Path out=Path.of(args[1]).toAbsolutePath();
        Path mp=root.resolve("data/field/map");
        Files.createDirectories(out);
        for (int i=2;i<args.length;i++) {
            String id=args[i];
            if (!id.matches("[A-Za-z0-9_-]+")) throw new IllegalArgumentException("bad map id");
            try {
                Path dat=mp.resolve(id+".map.dat.lz"), tex=mp.resolve(id+".map.tex.lz");
                MapData m=MapData.load(new RomExtractor.MapPair(id,dat,tex,root));
                RenderOptions opts=new RenderOptions(false,false,false,null,null,null,null,null);
                RenderResult r=MapRenderer.render(m,opts);
                if (r.image()==null) throw new IllegalStateException("No image");
                ImageIO.write(r.image(),"PNG",out.resolve(id+".png").toFile());
                CollisionEditorBackend c=new CollisionEditorBackend();
                c.load(m);
                if(c.loaded() && c.hadLayer()){
                    StringBuilder csv=new StringBuilder();
                    for(int y=0;y<c.height();y++){
                        for(int x=0;x<c.width();x++){if(x>0)csv.append(','); csv.append(c.tile(x,y));}
                        csv.append('\n');
                    }
                    Files.writeString(out.resolve(id+"-collision.csv"),csv.toString());
                }
                System.out.printf("%s\t%dx%d\t%d layers\t%d tilesets\tcollision=%dx%d\t%d items\t%s%n",id,r.image().getWidth(),r.image().getHeight(),m.layers().size(),m.tilesets().size(),c.width(),c.height(),r.drawnItems(),c.warning());
                MapRenderer.invalidate(m);
            }catch(Throwable e){System.out.printf("%s\tERROR: %s%n",id,e.toString());}
        }
    }
}
