// Build one LOCAL HTML file from the pinned study checkout. Never publishes or fetches assets.
// Usage: node integration/build-field-bench.mjs /tmp/field03-bench.html
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=process.argv[2];
if(!output)throw Error('Usage: node integration/build-field-bench.mjs /tmp/field03-bench.html');
const read=p=>readFileSync(resolve(root,p),'utf8');
const entry='integration/field-bench.mjs',modules=new Map();
const allowed=new Set(['integration','render','motion','host','d01','ui']);
function collect(path){
 if(modules.has(path))return;
 if(!allowed.has(path.split('/')[0]))throw Error('Unexpected path '+path);
 let source=read(path);
 if(path===entry){
  const line="const definition=await fetch(new URL('../d01/fixtures/ilha-farol.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('D01 fixture '+r.status);return r.json();});";
  if(!source.includes(line))throw Error('Bench definition fetch changed; review build helper');
  source=source.replace(line,'const definition='+JSON.stringify(JSON.parse(read('d01/fixtures/ilha-farol.json')))+';');
 }
 modules.set(path,'');
 source=source.replace(/\b(from\s*|import\s*)(['"])(\.\.?\/[^'"]+)\2/g,(match,prefix,quote,spec)=>{
  const target=relative(root,resolve(root,dirname(path),spec)).split(sep).join('/');
  if(target.startsWith('../')||target===path)throw Error('Unexpected dependency '+target);
  collect(target);
  return prefix+quote+'field03/'+target+quote;
 });
 if(/\b(?:from|import)\s*['"](?:\.\.?\/|https?:|node:)/.test(source))throw Error('Unresolved dependency in '+path);
 modules.set(path,source);
}
collect(entry);
const imports=Object.fromEntries([...modules].map(([path,src])=>['field03/'+path,'data:text/javascript;base64,'+Buffer.from(src).toString('base64')]));
let html=read('integration/field-bench.html');
for(const [tag,path] of [['<link rel="stylesheet" href="../ui/quest-ui.css">','ui/quest-ui.css'],['<link rel="stylesheet" href="./field-bench.css">','integration/field-bench.css']]){
 if(!html.includes(tag))throw Error('Stylesheet tag changed: '+path);
 html=html.replace(tag,'<style>'+read(path).replaceAll('</style','<\\/style')+'</style>');
}
const tag='<script type="module" src="./field-bench.mjs"></script>';
if(!html.includes(tag))throw Error('Module entry changed');
html=html.replace(tag,'<script type="importmap">'+JSON.stringify({imports}).replaceAll('<','\\u003c')+'</script>\n<script type="module">import "field03/'+entry+'";</script>');
writeFileSync(resolve(output),html);
console.log(JSON.stringify({modules:modules.size,bytes:Buffer.byteLength(html),output:resolve(output)}));
