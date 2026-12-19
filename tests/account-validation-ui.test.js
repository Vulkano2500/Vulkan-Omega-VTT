const test=require('node:test'),assert=require('node:assert/strict');
class Control extends EventTarget{constructor(value=''){super();this.value=value;this.dataset={};this.attributes=new Map();this.id='';}setAttribute(k,v){this.attributes.set(k,v);}getAttribute(k){return this.attributes.get(k)||null;}}
test('disponibilidad descarta respuestas viejas y conserva el botón al perder foco',async()=>{
 const {usernameAvailability}=await import('../src/account-validation.js');const input=new Control('PrimerNombre'),feedback=new Control(),waiting=[];
 const checker=usernameAvailability(input,feedback,{api:()=>new Promise(resolve=>waiting.push(resolve))});
 try{const first=checker.checkNow();input.value='SegundoNombre';input.dispatchEvent(new Event('input'));const second=checker.checkNow();waiting[0]({username:'PrimerNombre',available:false});await first;assert.equal(checker.state().status,'checking');waiting[1]({username:'SegundoNombre',available:true});await second;assert.equal(checker.state().available,true);
 input.dispatchEvent(new Event('change'));assert.equal(checker.state().available,true,'Salir del campo sin cambiarlo no oculta Guardar cambios.');assert.equal(waiting.length,2);
 }finally{checker.destroy();}
});
