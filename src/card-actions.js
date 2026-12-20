function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
export function frameCard(card){
 const frame=el('div',undefined,'ember-card');card.classList.add('ember-card-surface');if(card.parentNode)card.replaceWith(frame);frame.append(card);return frame;
}
export function deleteButton(name,action){
 const button=el('button',undefined,'card-delete');button.type='button';button.title=`Eliminar ${name}`;button.setAttribute('aria-label',button.title);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7');svg.append(path);button.append(svg);
 button.addEventListener('click',event=>{event.stopPropagation();action(button);});return button;
}
export function portraitCard(parent,{title,description='',badge='',detail='',portrait=null,onOpen,onDelete,color=null,ownerName=null}){
 const card=el('article',undefined,'portrait-card');if(color)card.style.setProperty('--npc-color',color);
 const open=el(onOpen?'button':'div',undefined,'portrait-card-open');if(onOpen){open.type='button';open.setAttribute('aria-label',`Abrir ficha de ${title}`);open.addEventListener('click',onOpen);}
 if(portrait){const image=el('img');image.src=portrait;image.alt='';image.loading='lazy';image.width=240;image.height=240;open.append(image);}else open.append(el('div',title.slice(0,2).toUpperCase(),'portrait-card-placeholder'));
 open.append(el('small',badge),el('h3',title));if(ownerName)open.append(el('span',ownerName,'owner-chip'));open.append(el('p',description||'Sin descripción.'),el('small',detail));card.append(open);if(onDelete)card.append(deleteButton(title,onDelete));
 const frame=frameCard(card);frame.classList.add('portrait-card-frame');parent.append(frame);return card;
}
export function deletionDialog({api,onError=()=>{},onComplete=()=>{},onPendingChange=()=>{}}){
 let dialog=null,disposed=false,busy=false,operation=null,opener=null;
 function close(){if(dialog){dialog.close();dialog.remove();dialog=null;}operation=null;onPendingChange(false);if(opener?.isConnected)opener.focus();}
 function open({name,path,body={},preview=null,hint='Se eliminará definitivamente. No hay papelera.',trigger=null}){
  if(disposed||dialog)return;opener=trigger;dialog=el('dialog',undefined,'delete-dialog');const title=el('h2',`¿Eliminar «${name}»?`);title.id=`delete-${crypto.randomUUID()}`;dialog.setAttribute('aria-labelledby',title.id);dialog.append(title);
  if(preview){const image=el('img');image.src=preview;image.alt=name;dialog.append(image);}const detail=el('p',hint);detail.id=`delete-detail-${crypto.randomUUID()}`;dialog.setAttribute('aria-describedby',detail.id);dialog.append(detail);
  const status=el('p','','delete-status');status.setAttribute('role','status');dialog.append(status);const actions=el('div',undefined,'delete-dialog-actions');dialog.append(actions);
  const cancel=el('button','Cancelar','secondary'),confirm=el('button','Eliminar','primary');cancel.type=confirm.type='button';actions.append(cancel,confirm);cancel.addEventListener('click',()=>{if(!busy&&!operation)close();});
  confirm.addEventListener('click',async()=>{
   if(busy||disposed)return;if(!operation)operation={id:crypto.randomUUID(),body:structuredClone(body)};busy=true;confirm.disabled=cancel.disabled=true;confirm.textContent='Eliminando…';status.textContent='Esperando confirmación del servidor…';
   let result;
   try{result=await api(path,operation.body,operation.id);if(disposed)return;operation=null;busy=false;close();}
   catch(error){if(disposed)return;if(error.status&&error.status<500){operation=null;status.textContent=error.message;}else status.textContent='El resultado está sin confirmar. La ficha puede haberse eliminado y su imagen seguir pendiente. Reintenta la misma eliminación.';confirm.textContent=operation?'Reintentar eliminación':'Eliminar';cancel.disabled=Boolean(operation);await onError(error);}
   finally{busy=false;confirm.disabled=false;}
   if(result&&!disposed)try{await onComplete(result);}catch(error){await onError(error);}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(!busy&&!operation)close();});document.body.append(dialog);onPendingChange(true);dialog.showModal();cancel.focus();
 }
 return {open,reset:close,destroy(){disposed=true;close();}};
}
