// Cada sección conserva sus nodos y manejadores; abrirla nunca envía su formulario.
export function overlayPanel(title,{onOpen=()=>{},canClose=()=>true}={}){
 const button=document.createElement('button');button.type='button';button.className='secondary panel-launcher';button.textContent=title;button.setAttribute('aria-haspopup','dialog');
 const body=document.createElement('div');body.className='overlay-panel-body';let dialog=null,disposed=false,observer=null;
 function close(){if(!dialog?.open||!canClose())return;dialog.close();if(button.isConnected)button.focus();}
 function open(){if(disposed||button.disabled)return;if(!dialog){dialog=document.createElement('dialog');dialog.className='overlay-panel glass';const heading=document.createElement('h2');heading.id=`panel-${crypto.randomUUID()}`;heading.textContent=title;dialog.setAttribute('aria-labelledby',heading.id);const header=document.createElement('header'),exit=document.createElement('button');exit.type='button';exit.className='secondary';exit.textContent='Cerrar';exit.addEventListener('click',close);header.append(heading,exit);dialog.append(header,body);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});document.body.append(dialog);observer=new MutationObserver(()=>{if(!button.isConnected){observer.disconnect();dialog?.close();dialog?.remove();dialog=null;}});observer.observe(document.body,{childList:true,subtree:true});}if(!dialog.open)dialog.showModal();void onOpen();}
 function destroy(){disposed=true;observer?.disconnect();dialog?.close();dialog?.remove();dialog=null;}
 button.addEventListener('click',open);return {button,body,open,close,destroy,get isOpen(){return Boolean(dialog?.open);}};
}
