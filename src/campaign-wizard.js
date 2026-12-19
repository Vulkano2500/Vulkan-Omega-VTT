import {sendImage} from '../shared/image-upload.mjs';
import {imageProgress,notify} from './feedback.js';
import {imageDrop} from './image-drop.js';
import options from '../shared/campaign-options.json';
import {campaignCard} from './campaign-card.js';
import {optimizeCampaignImage} from './campaign-images.js';
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function button(text,action,cls='secondary'){const node=el('button',text,cls);node.type='button';node.addEventListener('click',action);return node;}
function field(parent,title,type='text'){const label=el('label',title);const control=el(type==='textarea'?'textarea':'input');if(type!=='textarea')control.type=type;label.append(control);parent.append(label);return control;}
export function campaignWizard({api,onDraft,onComplete,onClose,onError}){
 let step=0,visited=0,disposed=false,busy=false,locked=false,changed=false,blob=null,previewUrl=null,snapshot=null,createdId=null,uploadedId=null;
 const createId=crypto.randomUUID(),uploadId=crypto.randomUUID();let coverId=crypto.randomUUID();
 const dialog=el('dialog',undefined,'campaign-wizard');dialog.setAttribute('aria-label','Crear campaña');const form=el('form');form.noValidate=true;dialog.append(form);
 const header=el('header',undefined,'campaign-wizard-header');const title=el('div');title.append(el('p','UNA NUEVA HISTORIA','eyebrow'),el('h2','Crear campaña'));const close=button('Cerrar',()=>requestClose());header.append(title,close);form.append(header);
 const stepper=el('ol',undefined,'campaign-stepper'),steps=[];for(const [index,label]of ['Reglas y título','Jugadores y diseño','Revisar y crear'].entries()){const li=el('li'),control=button(`${index+1} · ${label}`,()=>{if(!busy&&!locked&&index<=visited&&index<=step+1&&index!==step){if(index<step||validateStep(step))show(index);}});li.append(control);stepper.append(li);steps.push(control);}form.append(stepper);const progress=el('div',undefined,'campaign-wizard-progress');progress.hidden=true;progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Preparando o guardando campaña');progress.append(el('span',undefined,'header-progress-line'));form.append(progress);
 const content=el('div',undefined,'campaign-wizard-content');form.append(content);const pages=[0,1,2].map(()=>{const page=el('section',undefined,'campaign-wizard-step');content.append(page);return page;});
 pages[0].append(el('h3','Elige tus reglas'),el('p','Tus personajes y sesiones comparten las reglas de esta campaña.','note'));
 const rulesLabel=el('label','Reglas de juego'),rules=el('select');for(const item of options.rulesets){const option=el('option',item.label);option.value=item.id;rules.append(option);}rulesLabel.append(rules);pages[0].append(rulesLabel);
 const name=field(pages[0],'Título de la campaña');name.required=true;name.maxLength=100;name.autocomplete='off';pages[0].append(el('p','Por ahora está disponible D&D 5E de 2014. Los sistemas futuros aparecerán aquí.','note'));
 pages[1].append(el('h3','Reúne a tu grupo'));const columns=el('div',undefined,'campaign-wizard-columns');pages[1].append(columns);const details=el('div'),appearance=el('div');columns.append(details,appearance);
 const capacity=field(details,'Capacidad de jugadores (sin contar al GM)','number');capacity.required=true;capacity.min='1';capacity.max='8';capacity.step='1';capacity.value=String(options.defaultCapacity);details.append(el('p','Entre 1 y 8 jugadores, más quien dirige la campaña.','note'));
 const description=field(details,'Descripción de la campaña','textarea');description.maxLength=4000;description.rows=6;
 const color=field(appearance,'Color de fondo de la tarjeta','color');color.value=options.defaultColor;
 const fileLabel=el('label','Portada de la campaña (opcional)'),file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';const drop=imageDrop(file);fileLabel.append(drop.element);appearance.append(fileLabel,el('p','Solo imágenes estáticas; se optimizan a WebP, hasta 4 MB y 2560 píxeles. La portada cubrirá toda la tarjeta, con una sombra izquierda desvanecida para el texto.','note'));
 const coverPreview=el('div',undefined,'campaign-cover-preview');appearance.append(coverPreview);const clearImage=button('Quitar imagen',()=>{if(locked||busy)return;setImage(null);changed=true;onDraft(true);});clearImage.hidden=true;appearance.append(clearImage);
 pages[2].append(el('h3','Así se verá tu campaña'));const preview=el('div',undefined,'campaign-wizard-preview');pages[2].append(preview);const summary=el('p',undefined,'note');pages[2].append(summary);const coverUpload=imageProgress(preview);
 const feedback=el('p','','campaign-wizard-feedback');feedback.setAttribute('role','status');form.append(feedback);
 const footer=el('footer',undefined,'campaign-wizard-footer');const back=button('Atrás',()=>show(step-1));const finish=el('button','Siguiente','primary');finish.type='submit';footer.append(back,finish);form.append(footer);
 const continueCreated=button('Continuar con la campaña creada',()=>void complete());continueCreated.hidden=true;form.append(continueCreated);
 function updateControls(){progress.hidden=!busy;for(const page of pages)for(const control of page.querySelectorAll('input,select,textarea,button'))control.disabled=busy||locked;for(const [i,control]of steps.entries()){control.disabled=busy||locked||i>visited||i>step+1;control.setAttribute('aria-current',i===step?'step':'false');}back.disabled=busy||locked;back.hidden=step===0;close.disabled=busy;finish.disabled=busy;finish.textContent=busy?'Guardando…':locked?'Reintentar':step===2?'Crear campaña':'Siguiente';continueCreated.hidden=!createdId||busy;clearImage.hidden=!blob;}
 function setImage(next){if(previewUrl)URL.revokeObjectURL(previewUrl);blob=next;previewUrl=next?URL.createObjectURL(next):null;coverPreview.replaceChildren();if(previewUrl){const image=el('img');image.src=previewUrl;image.alt='Portada seleccionada';coverPreview.append(image);}drop.preview(previewUrl);file.value='';clearImage.hidden=!blob;}
 function renderPreview(){preview.replaceChildren();campaignCard(preview,{name:name.value.trim()||'Tu campaña',description:description.value,ruleset:rules.value,capacity:Number(capacity.value),color:color.value,cover:previewUrl});summary.textContent=`${options.rulesets.find(item=>item.id===rules.value)?.label} · Hasta ${capacity.value} jugadores + GM. Puedes volver atrás antes de crear.`;}
 function show(next){step=next;visited=Math.max(visited,step);for(const [i,page]of pages.entries())page.hidden=i!==step;if(step===2)renderPreview();feedback.textContent='';updateControls();const heading=pages[step].querySelector('h3');heading.tabIndex=-1;heading.focus({preventScroll:true});content.scrollTop=0;}
 function validateStep(index){if(index===0){if(!name.value.trim()){name.setCustomValidity('Escribe un título para tu campaña.');name.reportValidity();return false;}name.setCustomValidity('');return rules.reportValidity()&&name.reportValidity();}if(index===1)return capacity.reportValidity()&&description.reportValidity();return true;}
 form.addEventListener('input',()=>{if(!busy&&!locked){changed=true;onDraft(true);name.setCustomValidity('');}});
 file.addEventListener('change',async()=>{const selected=file.files[0];if(!selected||busy||locked)return;busy=true;updateControls();feedback.textContent='Optimizando portada…';try{const optimized=await optimizeCampaignImage(selected,{onProgress:drop.progress.update});if(disposed)return;setImage(optimized);changed=true;onDraft(true);drop.progress.hide();feedback.textContent='Portada preparada. Se subirá al confirmar la creación.';}catch(error){if(!disposed){drop.progress.fail(error);feedback.textContent=error.message;file.value='';}}finally{if(!disposed){busy=false;updateControls();}}});
 form.addEventListener('submit',event=>{event.preventDefault();if(busy)return;if(step<2){if(validateStep(step))show(step+1);return;}if(!locked&&(!validateStep(0)||!validateStep(1)))return;void create();});
 async function create(){if(busy||disposed)return;if(!snapshot)snapshot={name:name.value.trim(),description:description.value,ruleset:rules.value,playerCapacity:Number(capacity.value),cardColor:color.value};locked=true;busy=true;updateControls();onDraft(true);
  try{
   if(!createdId){feedback.textContent='Creando campaña…';const result=await api('/game/campaigns',snapshot,createId);if(disposed)return;createdId=result.id;}
   if(blob&&!uploadedId){feedback.textContent='Campaña creada. Subiendo portada…';const result=await sendImage(api,`/game/campaign-images/${createdId}/upload?category=cover`,blob,uploadId,value=>{drop.progress.update(value);coverUpload.update(value);});if(disposed)return;uploadedId=result.id;}
   if(uploadedId){coverUpload.update({percent:99,stage:'Guardar portada',message:'Aplicando portada a la campaña'});feedback.textContent='Aplicando portada…';const current=await api(`/game/campaigns/${createdId}`);if(disposed)return;
    // La misma operación de portada conserva su cuerpo para resolver una respuesta perdida.
    if(!coverBody)coverBody={version:current.campaign.version,imageId:uploadedId};
    await api(`/game/campaigns/${createdId}/cover`,coverBody,coverId);if(disposed)return;
   }
   drop.progress.hide();coverUpload.hide();notify(blob?'Carga de imagen y campaña creada correctamente':'Campaña creada correctamente');await complete();
  }catch(error){if(disposed)return;coverUpload.fail(error,'No se pudo completar la campaña');drop.progress.hide();
   if(!createdId&&error.status&&error.status<500){snapshot=null;locked=false;}
   if(createdId&&uploadedId&&error.status===409){coverBody=null;coverId=crypto.randomUUID();}
   feedback.textContent=`${createdId?'La campaña ya está creada. Reintentar completará la misma campaña. ':''}${error.message||'No se pudo confirmar. Reintenta para comprobarlo sin duplicar.'}`;
   if(error.status===401)await onError(error);
  }finally{if(!disposed){busy=false;updateControls();}}
 }
 let coverBody=null;
 async function complete(){if(!createdId||disposed)return;const id=createdId;destroy();onDraft(false);await onComplete(id);}
 function requestClose(){if(busy)return;if(locked&&!createdId){feedback.textContent='El resultado de creación no está confirmado. Pulsa Reintentar para comprobarlo sin duplicar.';return;}if((changed||locked)&&!window.confirm(createdId?'La campaña ya existe. ¿Cerrar sin terminar la portada? Podrás revisarla desde la campaña.':'¿Descartar esta campaña sin crearla?'))return;destroy();onDraft(false);onClose(createdId);}
 dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
 function destroy(){if(disposed)return;disposed=true;if(previewUrl)URL.revokeObjectURL(previewUrl);dialog.close();dialog.remove();}
 document.body.append(dialog);dialog.showModal();show(0);return {destroy};
}
