// Minimal fake element tree for QA when no browser/jsdom is installed.
// Deliberately not a browser: no layout, CSS, native keyboard dispatch, hit-testing or AT.
export function fakeDom(){
 let d,clock=0,n=0;const timers=new Map();
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.ownerDocument=d;this.nodeType=1;this.children=[];this.parent=null;this.className='';this.hidden=false;this.attributes={};this.dataset={};this.style={setProperty(){}};this.listeners=new Map();this._text='';this._html='';}
  get classList(){const a=this;const set=()=>new Set(a.className.split(/\s+/).filter(Boolean));const write=s=>a.className=[...s].join(' ');return {add(...x){const s=set();x.forEach(v=>s.add(v));write(s);},remove(...x){const s=set();x.forEach(v=>s.delete(v));write(s);},contains(x){return set().has(x);},toggle(x,force){const s=set(),on=force===undefined?!s.has(x):!!force;on?s.add(x):s.delete(x);write(s);return on;}};}
  set textContent(v){this._text=String(v);this.children.forEach(c=>c.parent=null);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  set innerHTML(v){this._html=v;this.textContent='';}
  get innerHTML(){return this._html;}
  get firstChild(){return this.children[0]||null;}
  get lastChild(){return this.children.at(-1)||null;}
  get isConnected(){return d.body.contains(this);}
  appendChild(e){if(e.parent)e.remove();e.parent=this;this.children.push(e);return e;}
  append(e){return this.appendChild(e);}
  replaceChildren(){this.textContent='';}
  remove(){if(this.parent){const p=this.parent;p.children=p.children.filter(x=>x!==this);this.parent=null;}}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]??null;}
  contains(e){return this===e||this.children.some(c=>c.contains(e));}
  matches(sel){return sel==='[hidden]'?this.hidden:sel.startsWith('.')?this.classList.contains(sel.slice(1)):sel===this.tagName.toLowerCase();}
  closest(sel){let e=this;while(e){if(e.matches(sel))return e;e=e.parent;}return null;}
  querySelectorAll(sel){const out=[];function walk(p){for(const c of p.children){if(c.matches(sel))out.push(c);walk(c);}}walk(this);return out;}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  focus(){d.activeElement=this;this.onfocus?.();}
  blur(){if(d.activeElement===this)d.activeElement=d.body;}
  addEventListener(t,f,o={}){if(!this.listeners.has(t))this.listeners.set(t,new Set());const s=this.listeners.get(t);s.add(f);o.signal?.addEventListener('abort',()=>s.delete(f),{once:true});}
  click(){for(const f of this.listeners.get('click')??[])f();this.onclick?.();}
 }
 const win={AbortController,setTimeout(f,ms){timers.set(++n,[clock+ms,f]);return n;},clearTimeout(id){timers.delete(id);},matchMedia(){return {matches:true};}};
 const dl=new Map();
 d={defaultView:win,createElement:t=>new Element(t),addEventListener(t,f,o={}){if(!dl.has(t))dl.set(t,new Set());const s=dl.get(t);s.add(f);o.signal?.addEventListener('abort',()=>s.delete(f),{once:true});}};d.body=new Element('body');d.activeElement=d.body;
 const root=d.createElement('main');d.body.append(root);
 const advance=ms=>{const end=clock+ms;for(;;){const tick=[...timers].filter(([,v])=>v[0]<=end).sort((a,b)=>a[1][0]-b[1][0])[0];if(!tick)break;timers.delete(tick[0]);clock=tick[1][0];tick[1][1]();}clock=end;};
 function key(code,extra={}){const e={code,target:d.activeElement,repeat:false,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...extra};for(const f of dl.get('keydown')??[])f(e);return e;}
 return {root,doc:d,advance,timers,key};
}
