import java.nio.file.*;import java.util.*;import java.io.*;import java.nio.*;import load.*;import render.*;
/** Exports map entity and parameter-table records using read-only PRSA methods. */
class ExportMapStudy {
 static void row(PrintWriter w,Object... v){for(int i=0;i<v.length;i++){if(i>0)w.print('\t');w.print(v[i]==null?"":v[i].toString().replace("\t"," "));}w.println();}
 static String hex(byte[] b){return HexFormat.of().formatHex(b);}
 public static void main(String[] a)throws Exception{
 Path root=Path.of(a[0]),mapdir=root.resolve("data/field/map"),out=Path.of(a[1]);Files.createDirectories(out);
 FieldDataTables tables=FieldDataTables.load(Path.of(a[2]));var pinfo=PokemonRenderer.loadInfo(null);
 try(var np=new PrintWriter(Files.newBufferedWriter(out.resolve("npc-placements.tsv")));
 var pk=new PrintWriter(Files.newBufferedWriter(out.resolve("pokemon-spawns.tsv")));
 var ob=new PrintWriter(Files.newBufferedWriter(out.resolve("interactive-objects.tsv")));
 var tr=new PrintWriter(Files.newBufferedWriter(out.resolve("triggers.tsv")));
 var at=new PrintWriter(Files.newBufferedWriter(out.resolve("attribute-grids.tsv")));
 var maps=new PrintWriter(Files.newBufferedWriter(out.resolve("maps.tsv")));
 var nd=new PrintWriter(Files.newBufferedWriter(out.resolve("npc-definitions.tsv")));
 var od=new PrintWriter(Files.newBufferedWriter(out.resolve("target-definitions.tsv")));
 var ed=new PrintWriter(Files.newBufferedWriter(out.resolve("enemy-definitions.tsv")));
 var md=new PrintWriter(Files.newBufferedWriter(out.resolve("map-definitions.tsv")));
 var stream=Files.list(mapdir)){
 row(np,"map_id","layer","index","x","y","facing_code","initial_state","enabled","source_id","script_selector","actor_source_mode","npc_archive_id_if_mode_0","dex_id_if_pokemon_actor");
 row(pk,"map_id","layer","index","x","y","behavior_code","active_code","internal_species_id","dex_id","name","flags");
 row(ob,"map_id","layer","index","x","y","initial_state","target_definition_id","normal_script_override","touch_script_id","target_id");
 row(tr,"map_id","layer","index","x_field","y_field","w_field","h_field","event_id","event_id_interpretation");
 row(at,"map_id","layer","tile_extent","width","height","cell_count","cell_values_used","data_file");
 row(maps,"map_id","canvas_width","canvas_height","layer_count","source_file","table_index");
 row(nd,"index","archive_id","offset_x","offset_y");
 row(od,"index","target_id","variant","unknown_03","unknown_04","unknown_05","default_script_id","alias_id");
 row(ed,"index","values_32_u16_unknown_meaning");row(md,"index","stem","group","number","variant","environment_mode","category");
 for(int i=0;i<tables.npcCount();i++){final int j=i;tables.npcInfo(i).ifPresent(d->row(nd,j,d.archiveId(),d.localX(),d.localY()));}
 for(int i=0;i<tables.objectCount();i++){final int j=i;tables.objectInfo(i).ifPresent(d->row(od,j,d.targetId(),d.variant(),d.unknown03(),d.unknown04(),d.unknown05(),d.defaultScriptId(),d.aliasId()));}
 for(int i=0;i<tables.enemyCount();i++){tables.enemyInfo(i).ifPresent(d->row(ed,d.index(),d.values().toString()));}
 for(int i=0;i<tables.mapCount();i++){tables.mapInfo(i).ifPresent(d->row(md,d.index(),d.stem(),d.group(),d.number(),d.variant(),d.environmentMode(),d.category()));}
 for(Path dat:stream.filter(p->p.getFileName().toString().endsWith(".map.dat.lz")).sorted().toList()){
  String id=dat.getFileName().toString().replace(".map.dat.lz","");
  MapData m=MapData.load(new RomExtractor.MapPair(id,dat,mapdir.resolve(id+".map.tex.lz"),root));
  row(maps,id,m.canvasWidth(),m.canvasHeight(),m.layers().size(),"data/field/map/"+dat.getFileName(),tables.mapIndexFor(id).orElse(-1));
  for(var l:m.layers()){
   byte[] b=l.data(); ByteBuffer bf=ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
   int type=l.type(),li=l.index();
   if(type==8){
    var xs=NpcRenderer.parse(b);for(int i=0;i<xs.size();i++){var x=xs.get(i);Integer archive=x.actorSourceMode()==0?tables.npcArchiveId(x.sourceId()).orElse(-1):null;var info=x.actorSourceMode()!=0?pinfo.get(x.sourceId()):null;row(np,id,li,i,x.x(),x.y(),x.facingCode(),x.initialState(),x.initiallyEnabled(),x.sourceId(),x.scriptSelector(),x.actorSourceMode(),archive,info==null?null:info.dexId());}
   }else if(type==9){
    var xs=PokemonRenderer.parse(b);for(int i=0;i<xs.size();i++){var x=xs.get(i);var info=pinfo.get(x.speciesId());row(pk,id,li,i,x.x(),x.y(),x.behavior(),x.active(),x.speciesId(),info==null?null:info.dexId(),info==null?null:info.name(),x.flags());}
   }else if(type==4){
    var xs=ObjectRenderer.parse(b);for(int i=0;i<xs.size();i++){var x=xs.get(i);var d=tables.objectInfo(x.targetDefinitionId()).orElse(null);row(ob,id,li,i,x.x(),x.y(),x.initialState(),x.targetDefinitionId(),x.normalScriptOverride(),x.touchScriptId(),d==null?null:d.targetId());}
   }else if(type==7&&b.length>=8){
    int n=bf.getInt(4);if(n>=0&&8L+n*10L==b.length){
    for(int i=0;i<n;i++){int p=8+i*10;row(tr,id,li,i,bf.getShort(p),bf.getShort(p+2),bf.getShort(p+4)&65535,bf.getShort(p+6)&65535,bf.getShort(p+8)&65535,"candidate_eventrect_number");}}
   }else if(type==6&&b.length>=20){
    int unit=bf.getInt(4),n=bf.getInt(8),w=bf.getInt(12),h=bf.getInt(16);
    if(w>0&&h>0&&w*h==n&&20L+n*2L==b.length){
     Path sub=out.resolve("attributes/"+id+"-"+li+".csv");Files.createDirectories(sub.getParent());TreeSet<Integer> values=new TreeSet<>();
     try(var g=new PrintWriter(Files.newBufferedWriter(sub))){for(int y=0;y<h;y++){for(int x=0;x<w;x++){int value=bf.getShort(20+(y*w+x)*2)&65535;values.add(value);if(x>0)g.print(',');g.print(value);}g.println();}}
     row(at,id,li,unit,w,h,n,values,out.relativize(sub));
    }
   }
  }
 }
 }
 }
}
