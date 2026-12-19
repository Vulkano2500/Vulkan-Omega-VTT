import {chatIcon} from './chat-icons.js';
import {notify} from './feedback.js';
import {sendImage} from '../shared/image-upload.mjs';
export {uploadMapParts as uploadCampaignMap} from '../shared/image-upload.mjs';
import {uploadMapParts} from '../shared/image-upload.mjs';
import {imageDrop} from './image-drop.js';
import {deleteButton,deletionDialog} from './card-actions.js';
import {IMAGE_CATEGORIES} from '../shared/npc-model.mjs';
import {revealContent} from './loading.js';
export const imageUrl=(campaignId,id)=>`/api/game/campaign-images/${campaignId}/${id}`;
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function button(text,handler){const node=el('button',text,'secondary');node.type='button';node.addEventListener('click',()=>handler(node));return node;}
function animated(buffer){
 const bytes=new Uint8Array(buffer),view=new DataView(buffer);const word=i=>String.fromCharCode(...bytes.slice(i,i+4));
 if(word(0)==='RIFF'&&word(8)==='WEBP'){for(let i=12;i+8<=bytes.length;){if(['ANIM','ANMF'].includes(word(i)))return true;const size=view.getUint32(i+4,true);i+=8+size+(size%2);}}
 if(bytes[0]===137&&word(1)==='PNG\r'){for(let i=8;i+12<=bytes.length;){if(word(i+4)==='acTL')return true;const size=view.getUint32(i);i+=12+size;}}
 return false;
}
export async function optimizeCampaignImage(file,{map=false,onProgress=()=>{}}={}){
 onProgress({percent:0,stage:'Lectura',message:'Comprobando imagen'});
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw new Error('Selecciona JPEG, PNG o WebP estático de hasta 16 MB para optimizar.');
 if(animated(await file.arrayBuffer()))throw new Error('Las imágenes animadas no están permitidas.');
 onProgress({percent:10,stage:'Lectura',message:'Decodificando imagen'});
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
 try{
  if(bitmap.width>8192||bitmap.height>8192)throw new Error('El original no puede superar 8192 píxeles por lado.');
  onProgress({percent:20,stage:'Optimización',message:'Ajustando tamaño de la imagen'});
  const scale=Math.min(1,(map?4096:2560)/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  onProgress({percent:30,stage:'Optimización',message:'Optimizando imagen a WebP'});
  for(const quality of [.88,.72,.60]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob?.type==='image/webp'&&blob.size<=(map?8000000:4000000))return blob;}
  throw new Error(`No se pudo optimizar la imagen a ${map?8:4} MB. Reduce sus dimensiones.`);
 }finally{bitmap.close();}
}
export function campaignImages(parent,{campaignId,api,onSelect,onError=()=>{},onCover,writable=true,initialCategory='other',categoryOnly=null}){
 let disposed=false,busy=false,pending=null,items=[],filter=categoryOnly||'all',uploadCategory=categoryOnly||initialCategory,selectedId=null;const root=el('section',undefined,'campaign-image-library');parent.append(root);
 const status=el('p','Imágenes privadas de campaña.','note');status.setAttribute('role','status');root.append(status);
 const filters=el('nav',undefined,'gallery-filters');filters.setAttribute('aria-label','Filtrar imágenes');root.append(filters);
 for(const [key,title]of (categoryOnly?[[categoryOnly,IMAGE_CATEGORIES[categoryOnly]]]:[['all','Todas'],...Object.entries(IMAGE_CATEGORIES)])){const control=button(title,()=>{filter=key;if(key!=='all')uploadCategory=key;renderItems();});control.dataset.category=key;control.setAttribute('aria-pressed',String(key===filter));filters.append(control);}
 const uploadHint=el('small',`Nueva imagen: ${IMAGE_CATEGORIES[uploadCategory]}`,'gallery-upload-category');uploadHint.hidden=!writable;root.append(uploadHint);
 const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.disabled=!writable;const drop=imageDrop(file),upload=drop.element;upload.hidden=!writable;root.append(upload);
 const retry=button('Reintentar la misma carga',()=>void send());retry.hidden=true;root.append(retry);
 const discard=button('Descartar reintento',()=>{if(busy)return;pending=null;drop.progress.hide();retry.hidden=true;discard.hidden=true;status.textContent='Reintento descartado. Revisa la lista para reutilizar o eliminar cualquier carga ya reservada.';});discard.hidden=true;root.append(discard);
 const remove=deletionDialog({api,onError,onComplete:()=>refresh()});
 const list=el('div',undefined,'campaign-image-grid');root.append(list);
 async function failure(error){if(disposed)return;status.textContent=error.message;await onError(error);}
 async function refresh(){try{const data=await api(`/game/campaign-images/${campaignId}`);if(disposed)return;
  items=data.items;status.textContent=`${(data.bytes/1000000).toFixed(2)} / 200 MB · global ${(data.global/1000000).toFixed(2)} / 800 MB${data.bytes/data.limit>=.8||data.global/data.globalLimit>=.8?' · Cuota próxima a llenarse':''}`;renderItems();
 }catch(error){await failure(error);}}
 function renderItems(){
  if(disposed)return;list.replaceChildren();uploadHint.textContent=`Nueva imagen: ${IMAGE_CATEGORIES[uploadCategory]}`;for(const control of filters.children)control.setAttribute('aria-pressed',String(control.dataset.category===filter));
  const visible=items.filter(item=>(!categoryOnly||item.category===categoryOnly)&&(filter==='all'||item.category===filter));
  for(const item of visible){const card=el('article',undefined,'campaign-image-item');card.classList.toggle('is-selected',item.id===selectedId);list.append(card);const label=IMAGE_CATEGORIES[item.category]||'Otras imágenes';
   if(item.state==='ready'){const image=el('img');image.src=imageUrl(campaignId,item.id);image.alt=label;image.loading='lazy';image.width=160;image.height=100;card.append(image);}
   const actions=el('div',undefined,'gallery-card-actions'),categoryArea=el('div',undefined,'gallery-category-area');
   if(item.state==='ready'&&writable){const edit=chatIcon(button('',()=>{if(busy)return;const editing=categoryArea.querySelector('select');if(editing){categoryArea.replaceChildren(el('span',label,'gallery-category-tag'));edit.setAttribute('aria-expanded','false');return;}edit.setAttribute('aria-expanded','true');const select=el('select');select.setAttribute('aria-label','Cambiar categoría');for(const [key,title]of Object.entries(IMAGE_CATEGORIES)){const option=el('option',title);option.value=key;select.append(option);}select.value=item.category;categoryArea.replaceChildren(select);select.focus();select.addEventListener('change',async()=>{if(busy)return;busy=true;select.disabled=edit.disabled=true;try{await api(`/game/campaign-images/${campaignId}/${item.id}/category`,{category:select.value},crypto.randomUUID());notify('Categoría actualizada');await refresh();}catch(error){select.value=item.category;notify('No se pudo cambiar la categoría',{error:true,detail:error.message});await failure(error);}finally{busy=false;select.disabled=edit.disabled=false;}});}), 'edit');edit.classList.add('gallery-mini-action');edit.title='Editar categoría';edit.setAttribute('aria-label','Editar categoría');edit.setAttribute('aria-expanded','false');actions.append(edit);}
   if(writable){const removeButton=deleteButton(`imagen ${item.id.slice(0,8)}`,trigger=>{if(busy)return;remove.open({name:`imagen ${item.id.slice(0,8)}`,path:`/game/campaign-images/${campaignId}/${item.id}/delete`,preview:item.state==='ready'?imageUrl(campaignId,item.id):null,trigger,hint:'Se eliminará definitivamente esta imagen sin uso. No hay papelera.'});});removeButton.classList.add('gallery-mini-action','gallery-remove-action');removeButton.disabled=Boolean(item.references.length);removeButton.title=item.references.length?`En uso: ${item.references.join(', ')}`:'Eliminar imagen';actions.append(removeButton);}if(actions.children.length)card.append(actions);
   categoryArea.append(el('span',label,'gallery-category-tag'));card.append(categoryArea,el('small',`${Math.round(item.bytes/1000)} KB · ${item.state==='ready'?'Disponible':'Carga pendiente'}`));
   if(item.references.length){const refs=el('small',`En uso: ${item.references.join(', ')}`,'gallery-image-references');refs.title=refs.textContent;card.append(refs);}
   if(item.state==='ready'&&(onSelect||onCover)){const choose=button('',trigger=>{if(busy)return;selectedId=item.id;for(const sibling of list.children)sibling.classList.toggle('is-selected',sibling===card);if(onSelect)onSelect(item.id);else onCover(item.id,trigger);});choose.className='gallery-card-choice';choose.setAttribute('aria-label',`Elegir imagen ${item.references[0]||label} · ${item.id.slice(0,8)}`);card.append(choose);}
  }
  if(!visible.length)list.append(el('p','No hay imágenes en este filtro.','note'));revealContent(list);
 }
 async function send(){if(!pending||busy||disposed)return;busy=true;file.disabled=true;retry.disabled=true;status.textContent='Subiendo imagen optimizada…';
  try{const result=pending.category==='map'?await sendMap(pending):await sendImage(api,`/game/campaign-images/${campaignId}/upload?category=${pending.category}`,pending.blob,pending.id,drop.progress.update);if(disposed)return;pending=null;retry.hidden=true;discard.hidden=true;drop.preview(imageUrl(campaignId,result.id));drop.progress.complete();onSelect?.(result.id);await refresh();}
  catch(error){drop.progress.fail(error);retry.hidden=false;discard.hidden=false;await failure(error);}finally{busy=false;file.disabled=!writable;retry.disabled=false;}
 }
 async function sendMap(item){return uploadMapParts(api,campaignId,item,value=>{if(!disposed){status.textContent=value.message;drop.progress.update(value);}},()=>disposed);}
 async function select(source){if(!source||busy||!writable)return;if(pending){status.textContent='Resuelve primero la carga pendiente con Reintentar; también puedes eliminar su reserva desde la lista.';return;}busy=true;file.disabled=true;status.textContent='Optimizando imagen…';
  try{const selectedCategory=uploadCategory,blob=await optimizeCampaignImage(source,{map:selectedCategory==='map',onProgress:drop.progress.update});if(disposed)return;pending={blob,id:crypto.randomUUID(),category:selectedCategory};}catch(error){drop.progress.fail(error);await failure(error);}finally{busy=false;file.disabled=!writable;file.value='';}
  if(pending)await send();
 }
 file.addEventListener('change',()=>void select(file.files[0]));
 const update=button('Actualizar imágenes',()=>void refresh());root.append(update);void refresh();return {refresh,destroy(){disposed=true;remove.destroy();pending=null;}};
}

