/* Frases do Diário (e das lembranças da ficha): preposição certa em cada área. Roda com: node tools/test-ranch-diary-frases.cjs */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'tt.js'),'utf8');
const pega=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j);};
const ctx=vm.createContext({});
vm.runInContext(pega('  var QUADRO_ART=','  function QuadroNotas(')+pega('  var NOMES={centro','\n')+'\n'+pega('    function localName(','\n')+'\n'+pega('    function area(a){','    var filters='),ctx);
const p=n=>({id:n,name:n+' · Eevee'}),f=(type,area,o={})=>ctx.titleFor({type,area,people:[p('Duna'),p('Eco')],...o})[1];
const certo={centro:['pelo Posto','ao Posto','no Posto'],floresta:['pela Floresta','à Floresta','na Floresta'],campo:['pelo Campo','ao Campo','no Campo'],neve:['pela Neve','à Neve','na Neve'],jardim:['pelo Jardim','ao Jardim','no Jardim'],
 dojo:['pelo Dojo','ao Dojo','no Dojo'],usina:['pela Usina','à Usina','na Usina'],montanha:['pela Montanha','à Montanha','na Montanha'],escura:['pelo Pântano','ao Pântano','no Pântano'],lago:['pelo Lago','ao Lago','no Lago'],
 vale:['pelo Vale dos Dragões','ao Vale dos Dragões','no Vale dos Dragões'],vulcao:['pelo Vulcão','ao Vulcão','no Vulcão'],celeiro:['pelo Celeiro','ao Celeiro','no Celeiro'],
 /* nomes de áreas antigas, que ainda podem estar em lembranças guardadas */
 ninhos:['pelos Ninhos','aos Ninhos','nos Ninhos'],tocas:['pelas Tocas','às Tocas','nas Tocas'],caverna:['pela Caverna','à Caverna','na Caverna'],beira:['pela Beira do Lago','à Beira do Lago','na Beira do Lago'],
 'area-que-saiu':['pelo Rancho','ao Rancho','no Rancho'],'':['pelo Rancho','ao Rancho','no Rancho']};
for(const a of Object.keys(ctx.NOMES))assert(certo[a],'área nova sem frase conferida: '+a);
for(const [a,[por,ao,no]] of Object.entries(certo)){
 assert.equal(f('walk',a),'Duna caminhou com você '+por+'.');assert.equal(f('visit',a),'Duna chegou '+ao+'.');
 assert.equal(f('encounter',a),'Duna e Eco se encontraram '+no+'.');assert.equal(f('team',a),'Duna e Eco ganharam gomas de você '+no+'.');}
console.log('ok frases do Diário em',Object.keys(certo).length,'lugares');
