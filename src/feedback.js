function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
let stack=null,observer=null;
function host(){return [...document.querySelectorAll('dialog[open]')].at(-1)||document.body;}
function mount(){if(stack&&stack.parentElement!==host())host().append(stack);}
export function notify(title,{error=false,detail=''}={}){
 if(!stack){stack=el('section','notification-stack');stack.setAttribute('aria-label','Notificaciones');observer=new MutationObserver(mount);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});}mount();
 const card=el('article',`notification ${error?'is-error':'is-success'}`);card.setAttribute('role',error?'alert':'status');const text=el('div');text.append(el('strong',null,title));if(detail)text.append(el('p',null,detail));const close=el('button','notification-close','×');close.type='button';close.setAttribute('aria-label','Cerrar notificación');const remaining=el('span','notification-lifetime');remaining.setAttribute('aria-hidden','true');card.append(text,close,remaining);stack.append(card);while(stack.children.length>4)stack.firstElementChild.remove();const timeout=setTimeout(()=>card.remove(),3000);close.addEventListener('click',()=>{clearTimeout(timeout);card.remove();});
}
export function buttonBusy(button,label='Guardando…'){
 if(!button)return ()=>{};const nodes=[...button.childNodes],wasDisabled=button.disabled;button.disabled=true;button.setAttribute('aria-busy','true');
 if(button.matches('.scene-icon-action,.message-action,.room-tool,.chat-icon,.card-delete')||button.querySelector('svg')&&!button.textContent.trim()){const ring=el('span','button-spinner');ring.setAttribute('aria-hidden','true');button.replaceChildren(ring);}else button.textContent=label;
 return ()=>{button.replaceChildren(...nodes);button.disabled=wasDisabled;button.removeAttribute('aria-busy');};
}
export function imageProgress(area){
 const root=el('div','image-operation');root.hidden=true;const loader=el('div','ember-loader');loader.setAttribute('aria-hidden','true');for(let i=0;i<3;i++){const circle=el('span','ember-circle');circle.append(el('span','ember-dot'),el('span','ember-outline'));loader.append(circle);}const text=el('p','image-operation-text');text.setAttribute('role','status');const bar=el('progress');bar.max=100;bar.setAttribute('aria-label','Progreso de imagen');root.append(loader,text,bar);
 let stage='Preparación';
 function update(value,message){if(typeof value==='number')value={percent:value,message};stage=value.stage||value.message||stage;if(root.parentElement!==area)area.append(root);root.hidden=false;root.classList.remove('has-error');loader.hidden=false;area.setAttribute('aria-busy','true');const percent=Math.max(0,Math.min(99,Math.round(value.percent??0)));bar.value=percent;text.textContent=`${percent}% · ${value.message||stage}`;}
 return {update,hide(){root.hidden=true;area.removeAttribute('aria-busy');},complete(title='Carga de imagen exitosa'){root.hidden=true;area.removeAttribute('aria-busy');notify(title,{detail:'100% · Imagen confirmada.'});},fail(error,title='Falla al subir la imagen'){if(root.parentElement!==area)area.append(root);root.hidden=false;loader.hidden=true;root.classList.add('has-error');area.removeAttribute('aria-busy');const detail=`${error.stage||stage}${error.status?` · HTTP ${error.status}`:''}: ${error.message||'No se pudo confirmar la operación.'}`;text.textContent=detail;notify(title,{error:true,detail});}};
}
