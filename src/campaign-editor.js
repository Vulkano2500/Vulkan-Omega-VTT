import {overlayPanel} from './overlay-panel.js';
import {sendImage} from '../shared/image-upload.mjs';
import {notify} from './feedback.js';
import {imageDrop} from './image-drop.js';
import {campaignCard} from './campaign-card.js';
import {campaignImages,imageUrl,optimizeCampaignImage} from './campaign-images.js';
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function button(text,action){const node=el('button',text,'secondary');node.type='button';node.addEventListener('click',action);return node;}
function field(parent,title,type='text'){const label=el('label',title),node=el(type==='textarea'?'textarea':'input');if(type!=='textarea')node.type=type;label.append(node);parent.append(label);return node;}
export function campaignEditor({campaign,playerCount,api,onDraft,onComplete,onClose,onError,beforeApply=()=>true}){
 let current={...campaign},disposed=false,busy=false,changed=false,locked=false,request=null,blob=null,localUrl=null,selectedId=campaign.coverImageId,library=null;
 const dialog=el('dialog',undefined,'campaign-editor');dialog.setAttribute('aria-label','Editar campaña');const form=el('form');form.noValidate=true;dialog.append(form);
 const header=el('header');const heading=el('h2','Editar campaña');header.append(heading);form.append(header);
 const body=el('div',undefined,'campaign-editor-body');form.append(body);const fields=el('fieldset');body.append(fields);
 const name=field(fields,'Título');name.required=true;name.maxLength=100;const capacity=field(fields,'Capacidad de jugadores (sin contar al GM)','number');capacity.required=true;capacity.min='1';capacity.max='8';capacity.step='1';
 const description=field(fields,'Descripción','textarea');description.maxLength=4000;description.rows=4;const color=field(fields,'Color de fondo (visible si no hay portada)','color');
 const fileLabel=el('label','Cambiar imagen de portada'),file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';const drop=imageDrop(file);fileLabel.append(drop.element);fields.append(fileLabel,el('p','La imagen se prepara aquí y se sube al aplicar. Máximo final: 4 MB y 2560 píxeles.','note'));
 fields.append(button('Quitar portada',()=>{if(busy||locked)return;clearLocal();selectedId=null;markChanged();renderPreview();}));
 const coverGallery=overlayPanel('Elegir una imagen ya subida',{onOpen:openCoverGallery});const imageArea=coverGallery.body;fields.append(coverGallery.button);
 function openCoverGallery(){if(!library&&!disposed)library=campaignImages(imageArea,{campaignId:campaign.id,api,writable:false,initialCategory:'cover',categoryOnly:'cover',onSelect:id=>{if(busy||locked)return;clearLocal();selectedId=id;markChanged();renderPreview();},onError:async error=>{if(disposed)return;feedback.textContent=error.message;if([401,403,404].includes(error.status))await onError(error);}});}
 const preview=el('div',undefined,'campaign-editor-preview');body.append(preview);
 const progress=el('div',undefined,'campaign-wizard-progress');progress.hidden=true;progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Aplicando cambios');progress.append(el('span',undefined,'header-progress-line'));form.append(progress);
 const feedback=el('p','','campaign-editor-feedback');feedback.setAttribute('role','status');form.append(feedback);
 const reload=button('Cargar datos guardados',()=>void reloadSaved());reload.hidden=true;form.append(reload);
 const footer=el('footer');const cancel=button('Cancelar',()=>requestClose()),apply=el('button','Aplicar cambios','primary');apply.type='submit';footer.append(cancel,apply);form.append(footer);
 function markChanged(){changed=true;onDraft(true);updateControls();}
 function clearLocal(){if(localUrl)URL.revokeObjectURL(localUrl);localUrl=null;blob=null;file.value='';}
 function renderPreview(){drop.preview(localUrl||(selectedId?imageUrl(campaign.id,selectedId):null));const coverNode=preview.querySelector('.campaign-tile-cover');preview.replaceChildren();campaignCard(preview,{coverNode,name:name.value.trim()||'Título de la campaña',description:description.value,ruleset:current.ruleset,capacity:Number(capacity.value)||current.playerCapacity,count:playerCount,color:color.value,gradient:color.value===current.cardColor?current.cardGradient:null,cover:localUrl||(selectedId?imageUrl(campaign.id,selectedId):null)});}
 function updateControls(){fields.disabled=busy||locked;cancel.disabled=busy;apply.disabled=busy||(!changed&&!locked);apply.textContent=busy?'Aplicando…':locked?'Reintentar aplicación':'Aplicar cambios';reload.disabled=busy||locked;progress.hidden=!busy;}
 function fill(value){current={...value};name.value=value.name;capacity.value=String(value.playerCapacity);description.value=value.description;color.value=value.cardColor;clearLocal();selectedId=value.coverImageId;name.setCustomValidity('');renderPreview();updateControls();}
 form.addEventListener('input',()=>{if(busy||locked)return;name.setCustomValidity('');markChanged();renderPreview();updateControls();});
 file.addEventListener('change',async()=>{const source=file.files[0];if(!source||busy||locked)return;busy=true;updateControls();feedback.textContent='Preparando imagen…';try{const optimized=await optimizeCampaignImage(source,{onProgress:drop.progress.update});if(disposed)return;clearLocal();blob=optimized;localUrl=URL.createObjectURL(optimized);markChanged();renderPreview();drop.progress.hide();feedback.textContent='Portada preparada, todavía sin aplicar.';}catch(error){if(!disposed){drop.progress.fail(error);feedback.textContent=error.message;file.value='';}}finally{if(!disposed){busy=false;updateControls();}}});
 form.addEventListener('submit',event=>{event.preventDefault();if(busy||disposed)return;if(!locked){if(!name.value.trim()){name.setCustomValidity('Escribe un título para la campaña.');name.reportValidity();return;}if(!name.reportValidity()||!capacity.reportValidity()||!description.reportValidity()||!beforeApply())return;
   request={id:crypto.randomUUID(),uploadId:crypto.randomUUID(),blob,uploadedId:null,sent:false,body:{version:current.version,name:name.value.trim(),description:description.value,playerCapacity:Number(capacity.value),cardColor:color.value,cardGradient:color.value===current.cardColor?(current.cardGradient??null):null,archived:false,imageId:selectedId}};
  }void save();});
 async function save(){if(!request||busy||disposed)return;busy=true;locked=true;reload.hidden=true;updateControls();feedback.textContent='Aplicando cambios…';
  try{
   if(request.blob&&!request.uploadedId){const result=await sendImage(api,`/game/campaign-images/${campaign.id}/upload?category=cover`,request.blob,request.uploadId,drop.progress.update);if(disposed)return;request.uploadedId=result.id;request.body.imageId=result.id;}
   if(request.blob)drop.progress.update({percent:99,stage:'Guardar portada',message:'Aplicando portada a la campaña'});request.sent=true;await api(`/game/campaigns/${campaign.id}/update`,request.body,request.id);if(disposed)return;drop.progress.hide();destroy();notify(request.blob?'Carga de imagen y guardado exitosos':'Guardado exitoso');onDraft(false);await onComplete();
  }catch(error){if(disposed)return;drop.progress.fail(error,'No se pudo aplicar la campaña');
   if(error.status&&error.status<500){if(request.uploadedId){selectedId=request.uploadedId;blob=null;}locked=false;request=null;}
   const failure=(!error.status||error.status>=500)?`No se pudo confirmar el resultado. ${error.message||''} Reintenta la misma aplicación para comprobarlo sin duplicarla.`:error.message;
   feedback.textContent=error.status===409?'La campaña cambió en otra pestaña o la capacidad no admite ese cambio. Tu borrador sigue aquí. Carga los datos guardados para revisar la versión actual.':failure;
   reload.hidden=error.status!==409;
   if([401,403,404].includes(error.status))await onError(error);
  }finally{if(!disposed){busy=false;updateControls();}}
 }
 async function reloadSaved(){if(busy||locked||!window.confirm('¿Descartar este borrador y cargar la campaña guardada?'))return;busy=true;updateControls();try{const result=await api(`/game/campaigns/${campaign.id}`);if(disposed)return;if(!result.campaign.isGm||result.campaign.archived)throw Object.assign(new Error('Ya no puedes editar esta campaña.'),{status:403});changed=false;request=null;fill(result.campaign);onDraft(false);feedback.textContent='Datos guardados cargados.';reload.hidden=true;}catch(error){if(!disposed){feedback.textContent=error.message;if([401,403,404].includes(error.status))await onError(error);}}finally{if(!disposed){busy=false;updateControls();}}}
 function requestClose(){if(busy)return;if(locked&&request?.sent){feedback.textContent='El resultado todavía no está confirmado. Reintenta la aplicación antes de cerrar; Cancelar no deshace un guardado que ya pudiera haberse confirmado.';return;}if(changed&&!window.confirm('¿Cancelar y descartar los cambios sin aplicar?'))return;destroy();onDraft(false);onClose();}
 dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
 function destroy(){if(disposed)return;disposed=true;coverGallery.destroy();library?.destroy();clearLocal();dialog.close();dialog.remove();}
 fill(campaign);document.body.append(dialog);dialog.showModal();name.focus();return {destroy};
}
