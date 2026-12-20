const test=require('node:test'),assert=require('node:assert/strict');
test('progreso: espera indeterminada, check visible, fallo con X y reintento limpio',async()=>{
 const previous=Object.fromEntries(['document','MutationObserver','setTimeout','clearTimeout'].map(key=>[key,globalThis[key]]));
 class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.parentElement=null;this.hidden=false;this.textContent='';this.classes=new Set();this.classList={add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n)),contains:n=>this.classes.has(n)};}
  set className(value){this.classes=new Set(value.split(' '));}get className(){return [...this.classes].join(' ');}
  setAttribute(name,value){this.attributes[name]=String(value);}removeAttribute(name){delete this.attributes[name];}
  append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null;}
  addEventListener(){}get firstElementChild(){return this.children[0];}
 }
 const timers=new Map();let next=0;globalThis.setTimeout=fn=>{timers.set(++next,fn);return next;};globalThis.clearTimeout=id=>timers.delete(id);
 const body=new Element('body');globalThis.document={body,querySelectorAll:()=>[],createElement:tag=>new Element(tag)};globalThis.MutationObserver=class{observe(){}};
 try{
  const {imageProgress}=await import('../src/feedback.js'),area=new Element('div'),progress=imageProgress(area);
  progress.update({stage:'Guardar ficha',message:'Esperando confirmación'});const root=area.children[0],loader=root.children[0],result=root.children[1],text=root.children[2],bar=root.children[3];
  assert.equal(root.hidden,false);assert.equal(area.attributes['aria-busy'],'true');assert.equal(loader.children.length,3);assert.equal(bar.attributes.value,undefined);assert.ok(!text.textContent.includes('0%'));
  progress.complete('Importación exitosa',{persist:true,detail:'Ficha confirmada por el servidor.'});assert.equal(root.hidden,false);assert.equal(loader.hidden,true);assert.equal(result.textContent,'✓');assert.equal(result.hidden,false);assert.ok(root.classList.contains('has-success'));assert.equal(area.attributes['aria-busy'],undefined);
  const notices=body.children.find(n=>n.classList.contains('notification-stack'));assert.ok(notices.children.some(n=>n.classList.contains('is-success')));
  progress.update({percent:42,message:'Procesando'});assert.equal(result.hidden,true);assert.equal(loader.hidden,false);assert.ok(!root.classList.contains('has-success'));assert.equal(bar.value,42);
  progress.fail(new Error('Sin conexión'),'Importación fallida');assert.equal(result.textContent,'×');assert.equal(result.hidden,false);assert.equal(bar.hidden,true);assert.ok(root.classList.contains('has-error'));assert.ok(text.textContent.includes('Sin conexión'));assert.ok(notices.children.some(n=>n.classList.contains('is-error')));
  progress.update({message:'Reintentando'});assert.ok(!root.classList.contains('has-error'));assert.equal(result.hidden,true);assert.equal(bar.hidden,false);progress.complete();const autoHide=next;progress.update({message:'Nueva operación'});assert.equal(timers.has(autoHide),false,'Un resultado anterior no oculta una operación nueva.');progress.hide();assert.equal(root.hidden,true);assert.equal(area.attributes['aria-busy'],undefined);
 }finally{for(const [key,value]of Object.entries(previous))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
