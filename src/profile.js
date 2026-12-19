import {notify} from './feedback.js';
import {portraitPicker} from './portrait-picker.js';
import {usernameAvailability,passwordMatch} from './account-validation.js';
import {chatIcon} from './chat-icons.js';
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function button(text,handler,primary=false){const n=el('button',text,primary?'primary':'secondary');n.type='button';n.addEventListener('click',()=>void handler());return n;}
function field(form,label,type='text'){const l=el('label',label),n=el('input');n.type=type;n.maxLength=type==='password'?256:64;l.append(n);form.append(l);return n;}
export function profileEditor(parent,{api,onError,onDraft,onSaved,onSignOut}){
 let disposed=false,profile=null,busy=false,editing=false,avatarBusy=false,avatarOperation=null,portrait=null;const dialogs=new Set();
 const root=el('section',undefined,'glass account-profile-card');parent.append(root);
 const avatarColumn=el('div',undefined,'profile-avatar-column'),details=el('div',undefined,'profile-identity-column');root.append(avatarColumn,details);
 const avatarArea=el('div');avatarColumn.append(avatarArea);const progress=el('progress',undefined,'avatar-upload-progress');progress.max=100;progress.hidden=true;progress.setAttribute('aria-label','Subida de la imagen de perfil');const progressText=el('p','','note');progressText.setAttribute('role','status');avatarColumn.append(progress,progressText);
 details.append(el('p','Tu identidad','eyebrow'));const nameView=el('div',undefined,'profile-name-row'),nameText=el('h3','Cargando perfil…','profile-display-name');
 const edit=chatIcon(button('',()=>startEditing()),'edit');edit.classList.add('profile-edit-name');edit.setAttribute('aria-label','Cambiar nombre de usuario');edit.setAttribute('aria-expanded','false');nameView.append(nameText,edit);details.append(nameView);
 const nameForm=el('form',undefined,'profile-name-form');nameForm.hidden=true;nameForm.id=`edit-name-${crypto.randomUUID()}`;edit.setAttribute('aria-controls',nameForm.id);const name=field(nameForm,'Nuevo nombre de usuario');name.autocomplete='username';name.required=true;nameForm.append(el('p','3–32 caracteres. Admite mayúsculas, tildes, números y signos habituales.','note'));
 const availability=el('p','','validation-feedback');nameForm.append(availability);const nameActions=el('div',undefined,'profile-actions');const save=el('button','Guardar cambios','primary');save.type='submit';save.hidden=true;nameActions.append(save,button('Cancelar',()=>stopEditing()));nameForm.append(nameActions);details.append(nameForm);
 const role=el('p','','profile-role');details.append(role);const actions=el('div',undefined,'profile-actions profile-account-actions');const change=button('Cambiar contraseña',()=>passwordDialog());actions.append(change);details.append(actions);
 const feedback=el('p','','profile-feedback');feedback.setAttribute('role','status');root.append(feedback);
 function report(message,state='neutral'){feedback.textContent=message;feedback.dataset.state=state;}
 function draft(){if(disposed)return;onDraft(Boolean(avatarBusy||avatarOperation||busy||editing&&name.value!==profile?.username||dialogs.size));}
 function updateControls(){if(disposed)return;const unavailable=!profile||busy||avatarBusy;edit.disabled=change.disabled=unavailable;const check=names.state();save.hidden=!editing||!check.available||check.normalized===profile?.username;save.disabled=unavailable||!check.available;name.readOnly=busy;edit.setAttribute('aria-expanded',String(editing));draft();}
 const names=usernameAvailability(name,availability,{api,isActive:()=>editing,onChange:()=>updateControls()});
 function publish(value){profile=value;nameText.textContent=value.username;role.textContent=value.role==='admin'?'Administrador':'Jugador';onSaved(value);document.dispatchEvent(new CustomEvent('vulkan-profile-changed',{detail:{id:value.id,username:value.username,portrait:value.portrait,role:value.role}}));updateControls();}
 async function readProfile(){const value=await api('/game/profile',undefined,undefined,{background:true});if(!disposed)publish(value);return value;}
 function startEditing(){if(!profile||busy||avatarBusy)return;editing=true;nameForm.hidden=false;nameView.hidden=true;name.value=profile.username;names.refresh();name.focus();name.select();updateControls();}
 function stopEditing(){if(busy)return;editing=false;nameForm.hidden=true;nameView.hidden=false;name.value=profile?.username||'';names.refresh();updateControls();edit.focus();}
 function modal(title){
  const dialog=el('dialog',undefined,'glass profile-modal');const heading=el('h2',title);heading.id=`profile-modal-${crypto.randomUUID()}`;dialog.setAttribute('aria-labelledby',heading.id);const form=el('form'),status=el('p','','profile-feedback');status.setAttribute('role','status');dialog.append(heading,form,status);document.body.append(dialog);dialogs.add(dialog);
  dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();draft();},{once:true});draft();return {dialog,form,status};
 }
 nameForm.addEventListener('submit',async event=>{event.preventDefault();if(busy||avatarBusy)return;const checked=await names.checkNow();if(disposed||!checked.available||checked.normalized===profile.username)return;renameDialog(checked.normalized);});
 function renameDialog(desired){
  if(dialogs.size)return;const {dialog,form,status}=modal('Confirmar nuevo nombre');form.append(el('p',`Tu nombre será «${desired}».`));const current=field(form,'Contraseña actual','password');current.required=true;current.autocomplete='current-password';const controls=el('div',undefined,'profile-actions');let pending=null,requiresReview=false;
  const cancel=button('Cancelar',()=>{if(!busy&&!pending)dialog.close();else{status.textContent='Comprueba primero el guardado pendiente con Reintentar.';status.dataset.state='error';}}),confirm=el('button','Guardar cambios','primary'),retry=button('Reintentar guardado',()=>send());confirm.type='submit';retry.hidden=true;controls.append(cancel,confirm,retry);form.append(controls);
  dialog.addEventListener('cancel',event=>{if(busy||pending)event.preventDefault();});
  async function send(){
   if(busy||disposed)return;if(!pending){if(!form.reportValidity())return;pending={id:crypto.randomUUID(),body:{version:profile.version,username:desired,currentPassword:current.value}};}
   busy=true;cancel.disabled=true;confirm.disabled=retry.disabled=true;current.readOnly=true;status.textContent='Guardando nombre…';status.dataset.state='neutral';updateControls();
   try{await api('/game/profile/username',pending.body,pending.id);if(disposed)return;const updated=await readProfile();if(disposed)return;if(updated.username!==desired)throw Object.assign(new Error('No se confirmó el nombre solicitado. Vuelve a cargar el perfil.'),{status:409});pending=null;busy=false;dialog.close();stopEditing();report('Nombre de usuario actualizado.','success');notify('Nombre de usuario actualizado');}
   catch(error){if(disposed)return;notify('No se pudo guardar',{error:true,detail:error.message});status.textContent=error.message;status.dataset.state='error';if(error.status&&error.status<500){pending=null;current.readOnly=false;if(error.status===409){await readProfile().catch(()=>{});names.refresh();status.textContent=error.message+' Cierra este panel y revisa el nombre antes de continuar.';requiresReview=true;confirm.disabled=true;}}
    else{retry.hidden=false;status.textContent+=' Reintenta para comprobar la misma operación, sin duplicarla.';}await onError(error);
   }finally{busy=false;if(!disposed){confirm.disabled=Boolean(pending)||requiresReview;cancel.disabled=false;retry.disabled=false;current.readOnly=Boolean(pending);updateControls();}}
  }
  form.addEventListener('submit',event=>{event.preventDefault();void send();});dialog.showModal();current.focus();
 }
 function passwordDialog(){
  if(!profile||busy||avatarBusy||dialogs.size)return;const {dialog,form,status}=modal('Cambiar contraseña');const old=field(form,'Contraseña actual','password'),fresh=field(form,'Nueva contraseña','password'),repeat=field(form,'Repite la nueva contraseña','password');old.autocomplete='current-password';fresh.autocomplete=repeat.autocomplete='new-password';for(const n of [old,fresh,repeat])n.required=true;
  let attempted=false;const confirm=el('button','Cambiar contraseña','primary');const match=passwordMatch(form,fresh,repeat,{onChange:state=>{confirm.disabled=busy||attempted||!old.value||!state.valid;}});const controls=el('div',undefined,'profile-actions');confirm.type='submit';confirm.disabled=true;const cancel=button('Cancelar',()=>{if(!busy)dialog.close();});controls.append(cancel,confirm);form.append(controls,el('p','Al guardarla se cierran tus sesiones. Volverás a entrar con la contraseña nueva.','note'));form.addEventListener('input',()=>{confirm.disabled=busy||attempted||!old.value||!match.valid();});form.addEventListener('change',()=>match.refresh());dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});dialog.addEventListener('close',()=>match.destroy(),{once:true});
  form.addEventListener('submit',async event=>{event.preventDefault();if(busy||attempted||!match.refresh().valid)return;busy=true;cancel.disabled=true;confirm.disabled=true;for(const n of [old,fresh,repeat])n.readOnly=true;status.textContent='Cambiando contraseña…';status.dataset.state='neutral';updateControls();
   try{await api('/game/profile/password',{currentPassword:old.value,newPassword:fresh.value},crypto.randomUUID());if(disposed)return;for(const n of [old,fresh,repeat])n.value='';busy=false;dialog.close();notify('Contraseña actualizada');onDraft(false);onSignOut();}
   catch(error){if(disposed)return;notify('No se pudo guardar',{error:true,detail:error.message});status.textContent=error.message;status.dataset.state='error';if(!error.status||error.status>=500){attempted=true;status.textContent='El cambio no se confirmó. Cierra este panel e intenta entrar con la contraseña nueva antes de repetirlo.';}await onError(error);}
   finally{busy=false;if(!disposed){cancel.disabled=false;for(const n of [old,fresh,repeat])n.readOnly=attempted;confirm.disabled=attempted||!match.valid();updateControls();}}
  });match.refresh();dialog.showModal();old.focus();
 }
 async function setAvatar(id){
  if(!profile)throw new Error('Espera a que se cargue el perfil.');
  if(!avatarOperation||avatarOperation.body.portraitId!==id)avatarOperation={id:crypto.randomUUID(),body:{version:profile.version,portraitId:id}};
  try{await api('/game/profile/avatar',avatarOperation.body,avatarOperation.id);if(disposed)return;const saved=await readProfile();if(saved.portrait!==id)throw Object.assign(new Error('Otra sesión cambió la imagen. Revisa el perfil y vuelve a elegirla.'),{status:409});avatarOperation=null;}
  catch(error){if(error.status&&error.status<500){avatarOperation=null;if(error.status===409)await readProfile().catch(()=>{});}throw error;}
 }
 function avatarStatus(state,message){if(disposed)return;avatarBusy=['editing','uploading','saving'].includes(state);progress.dataset.state=state;if(state==='editing')progress.hidden=true;progressText.textContent=message;progressText.dataset.state=state;
  if(state==='uploading'){progress.hidden=false;progress.value=0;}if(state==='saving'){progress.hidden=false;progress.removeAttribute('value');}
  if(state==='success'){progress.hidden=false;progress.value=100;}if(state==='error')progress.hidden=true;
  if(state==='cancelled'){progress.hidden=true;if(avatarOperation){avatarOperation=null;void readProfile().catch(onError);}}
  updateControls();
 }
 edit.disabled=change.disabled=true;
 void readProfile().then(value=>{if(disposed)return;portrait=portraitPicker(avatarArea,{api,onError,initial:value.portrait,personalLibrary:false,profileMode:true,outputSize:256,onChange:setAvatar,onStatus:avatarStatus,onProgress:event=>{if(disposed)return;progress.hidden=false;if(event.total){progress.value=Math.min(100,event.loaded/event.total*100);progressText.textContent=progress.value>=100?'Archivo enviado. Esperando confirmación…':`Subiendo imagen: ${Math.round(progress.value)} %`;}else{progress.removeAttribute('value');progressText.textContent='Subiendo imagen…';}}});}).catch(async error=>{if(!disposed){report(error.message,'error');await onError(error);}});
 return {destroy(){disposed=true;names.destroy();portrait?.destroy();for(const dialog of dialogs){dialog.close();dialog.remove();}dialogs.clear();root.remove();avatarOperation=null;}};
}
