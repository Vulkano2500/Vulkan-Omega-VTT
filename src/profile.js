import {portraitPicker} from './portrait-picker.js';
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function field(form,label,type='text'){const l=el('label',label),n=el('input');n.type=type;l.append(n);form.append(l);return n;}
export function profileEditor(parent,{api,onError,onDraft,onSaved,onSignOut}){
 let disposed=false,profile=null,busy=false,pending=null,portrait=null;
 const root=el('div',undefined,'profile-editor-grid');parent.append(root);
 const identity=el('form',undefined,'glass profile-editor'),security=el('form',undefined,'glass profile-editor');root.append(identity,security);
 identity.append(el('h3','Tu identidad'));const portraitArea=el('div');identity.append(portraitArea);
 const name=field(identity,'Nombre de usuario');name.maxLength=64;name.required=true;name.autocomplete='username';
 identity.append(el('p','3–32 caracteres. Conservamos mayúsculas y tildes. Puedes usar números y signos _ . - @ ! # $ % & * +. El acceso no distingue mayúsculas.','note'));
 const current=field(identity,'Contraseña actual (si cambias tu nombre)','password');current.autocomplete='current-password';
 const save=el('button','Guardar cambios','primary');save.type='submit';identity.append(save);
 security.append(el('h3','Cambiar contraseña'),el('p','Usa tu contraseña actual. Al guardarla se cierran tus sesiones y se cancelan enlaces de recuperación pendientes.','note'));
 const old=field(security,'Contraseña actual','password'),fresh=field(security,'Nueva contraseña','password'),repeat=field(security,'Repite la nueva contraseña','password');old.autocomplete='current-password';fresh.autocomplete=repeat.autocomplete='new-password';fresh.minLength=repeat.minLength=12;for(const n of [old,fresh,repeat])n.required=true;
 const change=el('button','Cambiar contraseña','primary');change.type='submit';security.append(change);
 const feedback=el('p','','note');feedback.setAttribute('role','status');root.append(feedback);
 const retry=el('button','Reintentar guardado','secondary');retry.type='button';retry.hidden=true;root.append(retry);
 const draft=()=>onDraft(Boolean(pending||current.value||old.value||fresh.value||repeat.value||profile&&name.value!==profile.username||portrait&&portrait.value()!==profile?.portrait));
 for(const form of [identity,security])form.addEventListener('input',draft);
 async function load(){const value=await api('/game/profile');if(disposed)return;profile=value;name.value=value.username;portrait?.destroy();portrait=portraitPicker(portraitArea,{api,onError,initial:value.portrait,outputSize:256,onChange:()=>{queueMicrotask(draft);}});save.disabled=false;onSaved(value);}
 async function send(){if(busy||!pending)return;busy=true;save.disabled=change.disabled=true;feedback.textContent='Guardando perfil…';
  try{await api('/game/profile',pending.body,pending.id);if(disposed)return;pending=null;retry.hidden=true;current.value='';portrait.destroy();portraitArea.replaceChildren();await load();onDraft(false);feedback.textContent='Perfil actualizado. Tus personajes y campañas conservan sus vínculos.';document.dispatchEvent(new Event('vulkan-profile-changed'));}
  catch(error){if(disposed)return;feedback.textContent=error.message;if(!error.status||error.status>=500){retry.hidden=false;feedback.textContent+=' Reintenta la misma operación.';}else pending=null;await onError(error);}
  finally{busy=false;if(!disposed){save.disabled=change.disabled=Boolean(pending);draft();}}
 }
 retry.addEventListener('click',()=>void send());
 identity.addEventListener('submit',event=>{event.preventDefault();if(busy||pending||!profile||portrait?.busy())return;pending={id:crypto.randomUUID(),body:{version:profile.version,username:name.value,portraitId:portrait.value(),currentPassword:current.value}};draft();void send();});
 security.addEventListener('submit',async event=>{event.preventDefault();if(busy||pending)return;if(fresh.value!==repeat.value){feedback.textContent='Las contraseñas no coinciden.';return;}busy=true;save.disabled=change.disabled=true;feedback.textContent='Actualizando contraseña…';
  try{await api('/game/profile/password',{currentPassword:old.value,newPassword:fresh.value},crypto.randomUUID());if(disposed)return;for(const n of [old,fresh,repeat])n.value='';onDraft(false);onSignOut();}
  catch(error){feedback.textContent=error.status?error.message:'No se confirmó el cambio. Prueba iniciar sesión con la contraseña nueva antes de repetirlo.';await onError(error);}
  finally{busy=false;if(!disposed)save.disabled=change.disabled=false;}
 });
 save.disabled=true;void load().catch(onError);
 return {destroy(){disposed=true;portrait?.destroy();root.remove();pending=null;}};
}
