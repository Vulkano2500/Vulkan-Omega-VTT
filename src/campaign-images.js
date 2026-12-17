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
export async function optimizeCampaignImage(file,{map=false}={}){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw new Error('Selecciona JPEG, PNG o WebP estático de hasta 16 MB para optimizar.');
 if(animated(await file.arrayBuffer()))throw new Error('Las imágenes animadas no están permitidas.');
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
 try{
  if(bitmap.width>8192||bitmap.height>8192)throw new Error('El original no puede superar 8192 píxeles por lado.');
  const scale=Math.min(1,(map?4096:2560)/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.88,.72,.60]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob?.type==='image/webp'&&blob.size<=(map?8000000:4000000))return blob;}
  throw new Error(`No se pudo optimizar la imagen a ${map?8:4} MB. Reduce sus dimensiones.`);
 }finally{bitmap.close();}
}
export function campaignImages(parent,{campaignId,api,onSelect,onError=()=>{},onCover,writable=true,initialCategory='other'}){
 let disposed=false,busy=false,pending=null,items=[],filter='all';const root=el('section',undefined,'campaign-image-library');parent.append(root);
 const status=el('p','Imágenes privadas de campaña.','note');status.setAttribute('role','status');root.append(status);
 const filters=el('nav',undefined,'gallery-filters');filters.setAttribute('aria-label','Filtrar imágenes');root.append(filters);
 for(const [key,title]of [['all','Todas'],...Object.entries(IMAGE_CATEGORIES)]){const control=button(title,()=>{filter=key;if(key!=='all')category.value=key;renderItems();});control.dataset.category=key;control.setAttribute('aria-pressed',String(key==='all'));filters.append(control);}
 const categoryLabel=el('label','Categoría de la nueva imagen');const category=el('select');for(const [key,title]of Object.entries(IMAGE_CATEGORIES)){const option=el('option',title);option.value=key;category.append(option);}category.value=initialCategory;category.disabled=!writable;categoryLabel.append(category);root.append(categoryLabel);
 const upload=el('div',undefined,'campaign-image-drop');const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const choose=button('Subir imagen',()=>file.click());choose.disabled=!writable;upload.append(choose,el('span','o arrástrala aquí · mapas 8 MB / 4096 px; otras imágenes 4 MB / 2560 px'),file);root.append(upload);
 const retry=button('Reintentar la misma carga',()=>void send());retry.hidden=true;root.append(retry);
 const discard=button('Descartar reintento',()=>{if(busy)return;pending=null;retry.hidden=true;discard.hidden=true;status.textContent='Reintento descartado. Revisa la lista para reutilizar o eliminar cualquier carga ya reservada.';});discard.hidden=true;root.append(discard);
 const remove=deletionDialog({api,onError,onComplete:()=>refresh()});
 const list=el('div',undefined,'campaign-image-grid');root.append(list);
 async function failure(error){if(disposed)return;status.textContent=error.message;await onError(error);}
 async function refresh(){try{const data=await api(`/game/campaign-images/${campaignId}`);if(disposed)return;
  items=data.items;status.textContent=`${(data.bytes/1000000).toFixed(2)} / 200 MB · global ${(data.global/1000000).toFixed(2)} / 800 MB${data.bytes/data.limit>=.8||data.global/data.globalLimit>=.8?' · Cuota próxima a llenarse':''}`;renderItems();
 }catch(error){await failure(error);}}
 function renderItems(){
  if(disposed)return;list.replaceChildren();for(const control of filters.children)control.setAttribute('aria-pressed',String(control.dataset.category===filter));
  const visible=items.filter(item=>filter==='all'||(filter==='other'?(item.categories||[item.category]).every(key=>key==='other'):(item.categories||[item.category]).includes(filter)));
  for(const item of visible){const card=el('article',undefined,'campaign-image-item');list.append(card);
   if(item.state==='ready'){const image=el('img');image.src=imageUrl(campaignId,item.id);image.alt=(item.categories||[item.category]).map(key=>IMAGE_CATEGORIES[key]).join(' · ');image.loading='lazy';image.width=160;image.height=100;card.append(image);}
   card.append(el('small',`${(item.bytes/1000).toFixed(0)} KB · ${item.state==='ready'?'Disponible':'Carga pendiente'}`));
   card.append(el('small',(item.categories||[item.category]).filter(key=>key!=='other'||item.categories?.length===1).map(key=>IMAGE_CATEGORIES[key]).join(' · ')));
   if(item.state==='ready'&&writable){const label=el('label','Categoría');const select=el('select');for(const [key,title]of Object.entries(IMAGE_CATEGORIES)){const option=el('option',title);option.value=key;select.append(option);}select.value=item.category;label.append(select);card.append(label);
    select.addEventListener('change',async()=>{if(busy){select.value=item.category;return;}busy=true;select.disabled=true;try{await api(`/game/campaign-images/${campaignId}/${item.id}/category`,{category:select.value},crypto.randomUUID());await refresh();}catch(error){select.value=item.category;await failure(error);}finally{busy=false;select.disabled=false;}});
   }
   if(item.state==='ready'&&onSelect)card.append(button('Seleccionar',()=>onSelect(item.id)));
   if(onCover&&item.state==='ready'&&writable)card.append(button('Usar como portada',trigger=>onCover(item.id,trigger)));
   if(item.references.length){card.append(el('small',`En uso: ${item.references.join(', ')}`));if(writable){const blocked=deleteButton('imagen en uso',()=>{});blocked.disabled=true;blocked.title=`En uso: ${item.references.join(', ')}`;card.append(blocked);}}
   else if(writable)card.append(deleteButton(`imagen ${item.id.slice(0,8)}`,trigger=>{if(busy)return;remove.open({name:`imagen ${item.id.slice(0,8)}`,path:`/game/campaign-images/${campaignId}/${item.id}/delete`,preview:item.state==='ready'?imageUrl(campaignId,item.id):null,trigger,hint:`Se eliminará de Storage esta imagen de ${(item.bytes/1000).toFixed(0)} KB y se liberará su cuota después de confirmar el borrado. No hay papelera.`});}));
  }
  if(!visible.length)list.append(el('p','No hay imágenes en este filtro.','note'));revealContent(list);
 }
 async function send(){if(!pending||busy||disposed)return;busy=true;choose.disabled=true;retry.disabled=true;status.textContent='Subiendo imagen optimizada…';
  try{const result=pending.category==='map'?await sendMap(pending):await api(`/game/campaign-images/${campaignId}/upload?category=${pending.category}`,pending.blob,pending.id);if(disposed)return;pending=null;retry.hidden=true;discard.hidden=true;onSelect?.(result.id);await refresh();}
  catch(error){retry.hidden=false;discard.hidden=false;await failure(error);}finally{busy=false;choose.disabled=!writable;retry.disabled=false;}
 }
 async function sendMap(item){
  if(!item.hash){const hash=await crypto.subtle.digest('SHA-256',await item.blob.arrayBuffer());item.hash=[...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');}
  const upload=await api(`/game/map-uploads/${campaignId}/init`,{bytes:item.blob.size,hash:item.hash},item.id);
  if(upload.ready)return {id:upload.id};
  if(!upload.assembled)for(let index=0;index<Math.ceil(item.blob.size/1000000);index++){if(disposed)throw new Error('Carga interrumpida. Puedes eliminar la reserva pendiente desde Galería.');status.textContent=`Subiendo mapa · fragmento ${index+1} de ${Math.ceil(item.blob.size/1000000)}`;await api(`/game/map-uploads/${campaignId}/${upload.id}/parts/${index}`,item.blob.slice(index*1000000,(index+1)*1000000,'image/webp'),item.id);}
  status.textContent='Validando mapa y liberando fragmentos temporales…';return api(`/game/map-uploads/${campaignId}/${upload.id}/finish`,{},item.id,{timeout:29000});
 }
 async function select(source){if(!source||busy||!writable)return;if(pending){status.textContent='Resuelve primero la carga pendiente con Reintentar; también puedes eliminar su reserva desde la lista.';return;}busy=true;choose.disabled=true;status.textContent='Optimizando imagen…';
  try{const selectedCategory=category.value,blob=await optimizeCampaignImage(source,{map:selectedCategory==='map'});if(disposed)return;pending={blob,id:crypto.randomUUID(),category:selectedCategory};}catch(error){await failure(error);}finally{busy=false;choose.disabled=!writable;file.value='';}
  if(pending)await send();
 }
 file.addEventListener('change',()=>void select(file.files[0]));upload.addEventListener('dragover',event=>event.preventDefault());upload.addEventListener('drop',event=>{event.preventDefault();void select(event.dataTransfer.files[0]);});
 const update=button('Actualizar imágenes',()=>void refresh());root.append(update);void refresh();return {refresh,destroy(){disposed=true;remove.destroy();pending=null;}};
}
