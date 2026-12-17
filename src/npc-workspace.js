import {createCharacterWizard} from './character-creator.js';
import {imageUrl} from './campaign-images.js';
import {NPC_TYPES} from '../shared/npc-model.mjs';
import {revealContent} from './loading.js';
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function button(text,action,kind='secondary'){const node=el('button',text,kind);node.type='button';node.addEventListener('click',()=>action(node));return node;}
export function npcPresentation(parent,{title,description,imageId,npcClassification},campaignId){
 const type=NPC_TYPES[npcClassification]||NPC_TYPES.ally;
 const card=el('article',undefined,'npc-presentation');card.style.setProperty('--npc-color',type.color);
 if(imageId){const image=el('img');image.src=imageUrl(campaignId,imageId);image.alt='';card.append(image);}
 const text=el('div',undefined,'npc-presentation-text');text.tabIndex=0;text.setAttribute('aria-label',`Presentación de ${title}`);text.append(el('small',type.label),el('h3',title),el('p',description||'Sin descripción.'));card.append(text);parent.append(card);return card;
}
export function npcWorkspace({campaignId,api,isGm,writable,onError=()=>{},onDraft=()=>{},onSaved=()=>{}}){
 let disposed=false,dialog=null,wizard=null,busy=false,operation=null,loading=false,currentId=null,controller=null;
 function cleanup(){wizard?.destroy();wizard=null;dialog?.remove();dialog=null;operation=null;busy=false;currentId=null;onDraft(false);}
 function close(force=false){if(!force&&(busy||operation)){info.textContent='Resuelve primero la operación pendiente con Reintentar.';return;}if(!force&&changed&&!window.confirm('¿Descartar el NPC sin guardar? Los recortes subidos permanecen en la Galería.'))return;dialog?.close();cleanup();}
 let changed=false,info;
 async function open(id=null,edit=false){
  if(disposed||dialog||loading)return;loading=true;
  try{
   const item=id?await api(`/game/campaigns/${campaignId}/narrative/npcs/${id}`):{name:'',description:'',classification:'ally',visible:false,sheet:{}};
   if(disposed)return;const canEdit=isGm&&writable&&(!id||edit);
   dialog=el('dialog',undefined,'npc-dialog glass');dialog.setAttribute('aria-label',id?(canEdit?'Editar NPC':'Ficha del NPC'):'Agregar NPC');
   const header=el('header');header.append(el('h2',id?(canEdit?'Editar NPC':'Ficha del NPC'):'Agregar NPC'),button('Cerrar',()=>close()));dialog.append(header);
   const body=el('div',undefined,'npc-dialog-body workspace-content');dialog.append(body);info=el('p','','npc-dialog-status');info.setAttribute('role','status');dialog.append(info);
   const retry=button('Reintentar la misma operación',()=>void send());retry.hidden=true;dialog.append(retry);
   const reload=button('Recargar ficha guardada',()=>{if(!busy&&!operation&&window.confirm('¿Descartar este borrador y abrir la ficha guardada?')){changed=false;close(true);void open(id,true);}});reload.hidden=true;dialog.append(reload);
   const submit=async(value)=>{if(busy||operation)return;operation={body:{...value,...(id?{id,version:item.version}:{})},id:crypto.randomUUID()};onDraft(true);await send();};
   async function send(){
    if(!operation||busy||disposed)return;busy=true;wizard?.setBusy(true);retry.hidden=true;retry.disabled=true;info.textContent='Guardando NPC…';
    try{await api(`/game/campaigns/${campaignId}/narrative/npcs`,operation.body,operation.id);if(disposed)return;operation=null;busy=false;changed=false;close(true);await onSaved();}
    catch(error){if(disposed)return;if(error.status&&error.status<500){operation=null;wizard?.setBusy(false);}else retry.hidden=false;reload.hidden=!id||error.status!==409;info.textContent=operation?'Resultado sin confirmar. Reintenta para comprobar el guardado sin duplicarlo.':error.message;await onError(error);}
    finally{busy=false;retry.disabled=false;}
   }
   if(canEdit){
    wizard=createCharacterWizard(body,{user:{username:''},api,onError,npc:item,campaignId,onCreate:submit});
    body.addEventListener('input',()=>{changed=true;onDraft(true);});
   }else{
    if(!isGm&&item.image_id){const image=el('img',undefined,'npc-sheet-portrait');image.src=imageUrl(campaignId,item.image_id);image.alt=item.name;body.append(image);}
    if(!isGm)body.append(el('h3',item.name),el('span',NPC_TYPES[item.classification]?.label||'NPC'),el('p',item.description));
    if(isGm){
     // Reuse the sheet layout in consultation mode; no implicit defaults or writes.
     wizard=createCharacterWizard(body,{user:{username:''},api,onError,npc:item,campaignId,readOnly:true,onCreate:async()=>{}});
     for(const control of body.querySelectorAll('.creator-page input,.creator-page textarea,.creator-page select,.creator-page button'))control.disabled=true;
     for(const control of body.querySelectorAll('.creator-actions button[type=submit]'))control.hidden=true;
     const actions=body.querySelector('.creator-actions');if(writable)actions?.append(button('Editar NPC',()=>{close(true);void open(id,true);}));
     body.classList.add('npc-consultation');
    }else body.append(el('p','El GM conserva las estadísticas privadas de este NPC.','note'));
   }
   currentId=id;changed=false;dialog.addEventListener('cancel',event=>{event.preventDefault();close();});document.body.append(dialog);dialog.showModal();revealContent(body);
  }catch(error){cleanup();await onError(error);}finally{loading=false;}
 }
 controller={open,reconcile(rows){if(currentId&&!rows.some(row=>row.id===currentId))close(true);},destroy(){disposed=true;close(true);}};return controller;
}
export function npcCollection(parent,{campaign,api,onError,onDraft}){
 let disposed=false,loading=false;const root=el('section',undefined,'campaign-npcs glass');parent.append(root);
 const header=el('header');header.append(el('h3','NPC de la campaña'));root.append(header);
 const status=el('p','Cargando NPC…','note');status.setAttribute('role','status');root.append(status);
 const list=el('div',undefined,'npc-carousel');list.setAttribute('aria-label','NPC de la campaña');list.tabIndex=0;root.append(list);
 const workspace=npcWorkspace({campaignId:campaign.id,api,isGm:campaign.isGm,writable:!campaign.archived,onError,onDraft,onSaved:refresh});
 if(campaign.isGm&&!campaign.archived)header.append(button('Agregar NPC',()=>workspace.open(),'primary'));
 header.append(button('←',()=>list.scrollBy({left:-260,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})),button('→',()=>list.scrollBy({left:260,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})),button('Actualizar NPC',()=>void refresh()));
 header.children[header.children.length-3].setAttribute('aria-label','NPC anteriores');header.children[header.children.length-2].setAttribute('aria-label','NPC siguientes');
 async function refresh(){if(disposed||loading)return;loading=true;status.textContent='Cargando NPC…';try{
  const result=await api(`/game/campaigns/${campaign.id}/narrative/npcs`);if(disposed)return;workspace.reconcile(result.items);list.replaceChildren();
  for(const row of result.items){const card=button('',()=>workspace.open(row.id),'npc-card');card.setAttribute('aria-label',`Abrir ficha de ${row.name}`);const type=NPC_TYPES[row.classification]||NPC_TYPES.ally;card.style.setProperty('--npc-color',type.color);
   if(row.image_id){const image=el('img');image.src=imageUrl(campaign.id,row.image_id);image.alt='';image.loading='lazy';image.width=240;image.height=240;card.append(image);}else card.append(el('div',row.name.slice(0,2).toUpperCase(),'npc-card-placeholder'));
   card.append(el('small',`${type.label}${campaign.isGm&&!row.visible?' · Privado':''}`),el('strong',row.name),el('p',row.description||'Sin descripción.'));list.append(card);
  }status.textContent=result.items.length?`${result.items.length} NPC · desplázate para ver más`:'No hay NPC disponibles en esta campaña.';revealContent(list);
 }catch(error){if(!disposed){status.textContent=error.message;await onError(error);}}finally{loading=false;}}
 void refresh();return {refresh,destroy(){disposed=true;workspace.destroy();root.remove();}};
}
