import {styledSelects} from './styled-selects.js';
import {plainRecordActions} from './plain-record-actions.js';
import {overlayPanel} from './overlay-panel.js';
import {usernameAvailability,passwordMatch} from './account-validation.js';
import {enhanceCheckboxes} from './checkboxes.js';
import './styles/variables.css';
import './styles/access.css';
import './styles/workspace.css';
import './styles/desktop.css';
import './styles/creator.css';
import './styles/encounters.css';
import './styles/loading.css';
import './styles/narrative.css';
import './styles/immersive.css';
import './styles/campaigns.css';
import './styles/npcs.css';
import './styles/cards-and-controls.css';
import './styles/tactical.css';
import './styles/portability.css';
import './styles/feedback.css';
import './styles/panels.css';
import './styles/refinements.css';
import {beginLoading} from './loading.js';
import {foregroundRequest} from '../shared/loading-model.mjs';
import { createWorkspace } from './game.js';
enhanceCheckboxes(document);
plainRecordActions(document.body);styledSelects(document.body);
const accessHelp=overlayPanel('¿Necesitas acceso o una nueva contraseña?');document.getElementById('access-help-text').hidden=false;accessHelp.body.append(document.getElementById('access-help-text'));
document.getElementById('help-access').replaceWith(Object.assign(accessHelp.button,{id:'help-access'}));
const $ = id => document.getElementById(id);
const fragment = new URLSearchParams(location.hash.slice(1));
let mode = fragment.has('register') ? 'register' : fragment.has('recover') ? 'recover' : 'login';
let linkToken = fragment.get(mode);
// El secreto no llega al servidor en la URL ni permanece en el historial visible.
if (fragment.has('register') || fragment.has('recover')) history.replaceState(null, '', location.pathname);
let csrf;let accessSubmitting=false;
let user;
let deadline = 0;
let epoch = 0;
let polling = false;
let syncAgain = false;
let activityPending = false;
let activityTimer;
let lastActivitySent = 0;
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('vulkan-access') : null;
const formatter = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });
const date = value => formatter.format(new Date(value));
const workspace = createWorkspace({ api, expired: refreshAfterExpiry });

async function api(path, body, operationId, options = {}) {
  const finish=foregroundRequest(path,body,options)?beginLoading(options.label || (body===undefined?'Cargando contenido…':'Procesando…')):()=>{};
  try {
    if(body instanceof Blob&&options.onUploadProgress)return await uploadWithProgress(path,body,operationId,options);
    const response = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: Boolean(options.keepalive),
      headers: body === undefined ? {} : { 'Content-Type': body instanceof Blob ? body.type : 'application/json', 'X-CSRF-Token': csrf || '', ...(operationId ? { 'X-Operation-Id': operationId } : {}) },
      ...(body === undefined ? {} : { body: body instanceof Blob ? body : JSON.stringify(body) }),
      signal: AbortSignal.timeout(options.timeout??(body instanceof Blob ? 25000 : 15000)),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(result.error || 'No se pudo completar la operación.');
      error.status = response.status;
      throw error;
    }
    return result;
  } finally { finish(); }
}
function uploadWithProgress(path,body,operationId,options){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open('POST',`/api${path}`);xhr.withCredentials=true;xhr.responseType='json';xhr.timeout=options.timeout??25000;
    xhr.setRequestHeader('Content-Type',body.type);xhr.setRequestHeader('X-CSRF-Token',csrf||'');if(operationId)xhr.setRequestHeader('X-Operation-Id',operationId);
    xhr.upload.addEventListener('progress',event=>options.onUploadProgress({loaded:event.loaded,total:event.lengthComputable?event.total:null}));
    xhr.addEventListener('load',()=>{if(xhr.status>=200&&xhr.status<300)resolve(xhr.response||{});else reject(Object.assign(new Error(xhr.response?.error||'No se pudo subir la imagen.'),{status:xhr.status}));});
    xhr.addEventListener('error',()=>reject(new Error('No se pudo conectar para subir la imagen.')));xhr.addEventListener('timeout',()=>reject(new Error('La subida no se confirmó a tiempo. Puedes reintentar el mismo recorte.')));xhr.addEventListener('abort',()=>reject(new Error('Subida cancelada.')));xhr.send(body);
  });
}
function message(target, error) {
  $(target).textContent = error instanceof Error && error.name !== 'TimeoutError' && error.name !== 'TypeError'
    ? error.message : 'No hay conexión con Vulkan. Comprueba tu conexión e inténtalo de nuevo.';
}
function configureForm() {
  const login = mode === 'login';
  const registering = mode === 'register';
  $('form-eyebrow').textContent = login ? 'Bienvenido de vuelta' : registering ? 'Hay un lugar para ti' : 'Vuelve a tu historia';
  $('form-title').textContent = login ? 'Entra en Vulkan' : registering ? 'Crea tu cuenta' : 'Nueva contraseña';
  $('form-description').textContent = login ? 'La próxima historia te espera.' : 'Tu enlace es privado, dura una hora y se utiliza una sola vez.';
  $('username-field').hidden = mode === 'recover';
  $('username').required = mode !== 'recover';
  $('confirmation-field').hidden = login;
  $('confirmation').required = !login;
  $('password').autocomplete = login ? 'current-password' : 'new-password';
  $('password-hint').hidden = login;
  $('back-login').hidden = login;
  $('help-access').hidden = !login;
  $('submit-access').textContent = login ? 'Entrar en Vulkan' : registering ? 'Crear cuenta' : 'Guardar nueva contraseña';
  registrationNames.refresh();registrationPasswords.refresh();updateAccessGate();
}
function closeWarning() { if ($('idle-dialog').open) $('idle-dialog').close(); }
function clearPrivateUI() {
  workspace.reset();
  $('link-output').value = '';
  $('created-link').hidden = true;
  $('links-list').replaceChildren();
  $('recover-user').replaceChildren();
  $('welcome-user').textContent = '';
}
function guest(text = '') {
  epoch++;
  user = null;
  deadline = 0;
  clearTimeout(activityTimer);
  activityPending = false;
  closeWarning();
  clearPrivateUI();
  $('account-view').hidden = true;
  $('access-view').hidden = false;
  $('admin-panel').hidden = true;
  $('access-message').textContent = text;
  configureForm();
}
function paintAccount(account){
  $('welcome-user').textContent=account.username;
  const toggle=$('user-menu-toggle'),icon=toggle.querySelector('svg');let avatar=toggle.querySelector('.header-avatar');
  if(account.portrait){if(!avatar){avatar=document.createElement('img');avatar.className='header-avatar';avatar.alt='';toggle.prepend(avatar);}const src=`/api/game/portraits/${account.portrait}`;if(avatar.getAttribute('src')!==src)avatar.src=src;}else avatar?.remove();
  if(icon)icon.style.display=account.portrait?'none':'';
}
function applySession(data) {
  csrf = data.csrf;
  user = data.user;
  if (!user) { guest(); return; }
  deadline = performance.now() + Math.max(0, Date.parse(data.expiresAt) - Date.parse(data.serverNow));
  if (deadline - performance.now() > 300000) closeWarning();
  if (mode !== 'login') return;
  $('access-view').hidden = true;
  $('account-view').hidden = false;
  paintAccount(user);
  workspace.connect(user);
}
async function syncSession() {
  if (polling) { syncAgain = true; return; }
  polling = true;
  const currentEpoch = epoch;
  try {
    let data;
    try { data = await api('/auth/session'); }
    catch (error) {
      if (error.status !== 401) throw error;
      if (currentEpoch !== epoch) return;
      guest('Tu sesión terminó. Vuelve a entrar.');
      data = await api('/auth/session');
      csrf = data.csrf;
      updateAccessGate();
      return;
    }
    if (currentEpoch !== epoch) return;
    const previousId = user?.id;
    applySession(data);
    updateAccessGate();
    $('retry').hidden = true;
    if(mode==='register'&&registrationNames.state().status==='idle')registrationNames.refresh();
    if (user?.role === 'admin' && previousId !== user.id && mode === 'login') await loadAdmin();
  } catch (error) {
    message(user ? 'account-message' : 'access-message', error);
    if (!user) $('retry').hidden = false;
  } finally {
    polling = false;
    if (syncAgain) { syncAgain = false; queueMicrotask(() => void syncSession()); }
  }
}
async function refreshAfterExpiry(error) {
  if (error.status !== 401) return false;
  guest('Tu sesión terminó. Vuelve a entrar.');
  await syncSession();
  $('access-message').textContent = error.message.startsWith('Contraseña actualizada.')?error.message:'Tu sesión terminó. Vuelve a entrar.';
  return true;
}

$('access-form').addEventListener('submit', async event => {
  event.preventDefault();if(accessSubmitting)return;
  if(mode!=='login'&&!registrationPasswords.refresh().valid){$('access-message').textContent='Revisa la contraseña y su confirmación.';$('confirmation').focus();return;}
  accessSubmitting=true;updateAccessGate();const button=$('submit-access');$('access-message').textContent='';
  try{
    if(mode==='register'){const check=await registrationNames.checkNow();if(!check.available){$('access-message').textContent=check.message||'Comprueba la disponibilidad del nombre.';return;}}
    button.textContent='Guardando…';const result=await api(`/auth/${mode}`,{username:$('username').value,password:$('password').value,...(mode!=='login'?{token:linkToken}:{})});
    $('password').value='';$('confirmation').value='';
    if(mode==='login'){epoch++;applySession(result);channel?.postMessage('changed');if(user.role==='admin')await loadAdmin();$('account-title').setAttribute('tabindex','-1');$('account-title').focus();}
    else{mode='login';linkToken=null;guest(result.message);await syncSession();$('access-message').textContent=result.message;channel?.postMessage('changed');}
  }catch(error){message('access-message',error);if(error.status===403)$('retry').hidden=false;}
  finally{accessSubmitting=false;configureForm();}
});
$('show-password').addEventListener('change', event => {
  $('password').type = $('confirmation').type = event.target.checked ? 'text' : 'password';
});
$('back-login').addEventListener('click', () => {
  mode = 'login'; linkToken = null;
  $('access-form').reset();
  $('password').type = $('confirmation').type = 'password';
  configureForm();
  void syncSession();
});
$('retry').addEventListener('click', () => void syncSession());

async function logout() {
  try {
    await api('/auth/logout', {});
    mode = 'login'; linkToken = null;
    guest('Has salido de Vulkan.');
    channel?.postMessage('changed');
    await syncSession();
  } catch (error) { message($('idle-dialog').open ? 'idle-message' : 'account-message', error); }
}
$('logout').addEventListener('click', logout);
$('idle-logout').addEventListener('click', logout);

async function sendActivity(explicit = false) {
  if (!user || activityPending) return;
  activityPending = true;
  const currentEpoch = epoch;
  lastActivitySent = performance.now();
  try {
    const data = await api('/auth/activity', {});
    if (currentEpoch !== epoch) return;
    applySession(data);
    if (explicit) closeWarning();
    channel?.postMessage('activity');
  } catch (error) {
    if (!await refreshAfterExpiry(error)) message(explicit ? 'idle-message' : 'account-message', error);
  } finally { activityPending = false; }
}
function genuineInteraction(event) {
  if (!event.isTrusted || !user || document.hidden || $('idle-dialog').open) return;
  clearTimeout(activityTimer);
  // Como máximo una actualización cada 15 s y una final tras la interacción.
  // No existe un temporizador que renueve la sesión sin actividad previa.
  const wait = Math.max(0, 15000 - (performance.now() - lastActivitySent));
  activityTimer = setTimeout(() => void sendActivity(), wait);
}
for (const event of ['pointerdown', 'keydown', 'input', 'wheel']) {
  document.addEventListener(event, genuineInteraction, { passive: true });
}
$('keep-alive').addEventListener('click', () => void sendActivity(true));
$('idle-dialog').addEventListener('cancel', event => event.preventDefault());
setInterval(() => {
  if (!user || !deadline || mode !== 'login') return;
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    guest('Tu tiempo de acceso terminó. Vuelve a entrar.');
    void syncSession();
    return;
  }
  if (remaining <= 300000 && !$('idle-dialog').open) {
    $('idle-message').textContent = '';
    $('idle-dialog').showModal();
  }
  if ($('idle-dialog').open) {
    const seconds = Math.ceil(remaining / 1000);
    $('idle-countdown').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
}, 1000);
setInterval(() => { if (user && !document.hidden) void syncSession(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncSession(); });
window.addEventListener('online', () => void syncSession());
channel?.addEventListener('message', () => void syncSession());

async function loadAdmin() {
  const currentEpoch = epoch;
  try {
    const data = await api('/admin/overview');
    if (currentEpoch !== epoch || user?.role !== 'admin') return;
    $('recover-user').replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = ''; placeholder.textContent = 'Selecciona una cuenta';
    $('recover-user').append(placeholder);
    for (const account of data.users) {
      const option = document.createElement('option');
      option.value = account.id; option.textContent = account.username;
      $('recover-user').append(option);
    }
    $('links-list').replaceChildren();
    $('links-empty').hidden = data.links.length > 0;
    for (const link of data.links) {
      const item = document.createElement('li');
      const info = document.createElement('div');
      const title = document.createElement('strong');
      const detail = document.createElement('small');
      const status = link.used_at ? 'Utilizado' : link.revoked_at ? 'Cancelado' : link.expired ? 'Vencido' : 'Disponible';
      title.textContent = link.label;
      detail.textContent = `${link.kind === 'register' ? 'Registro' : 'Recuperación'} · ${status} · Vence ${date(link.expires_at)}`;
      info.append(title, detail); item.append(info);
      if (status === 'Disponible') {
        const cancel = document.createElement('button');
        cancel.className = 'secondary'; cancel.textContent = 'Cancelar';
        cancel.setAttribute('aria-label', `Cancelar enlace de ${link.label}`);
        cancel.addEventListener('click', async () => {
          cancel.disabled = true;
          try { await api(`/admin/links/${link.id}/cancel`, {}); await loadAdmin(); }
          catch (error) { if (!await refreshAfterExpiry(error)) message('account-message', error); }
          finally { cancel.disabled = false; }
        });
        item.append(cancel);
      }
      $('links-list').append(item);
    }
  } catch (error) {
    if (!await refreshAfterExpiry(error)) message('account-message', error);
  }
}
async function issueLink(form, body) {
  const currentEpoch = epoch;
  const button = form.querySelector('button');
  button.disabled = true;
  $('account-message').textContent = '';
  try {
    const result = await api('/admin/links', body);
    if (currentEpoch !== epoch || user?.role !== 'admin') return;
    $('created-link').hidden = false;
    $('link-output').value = result.url;
    $('link-expiry').textContent = `Disponible hasta ${date(result.expiresAt)}. Un solo uso.`;
    $('link-output').focus();
    form.reset();
    await loadAdmin();
  } catch (error) {
    if (!await refreshAfterExpiry(error)) message('account-message', error);
  } finally { button.disabled = false; }
}
$('invite-form').addEventListener('submit', event => {
  event.preventDefault();
  void issueLink(event.currentTarget, { kind: 'register', label: $('invite-label').value });
});
$('recover-form').addEventListener('submit', event => {
  event.preventDefault();
  const select = $('recover-user');
  void issueLink(event.currentTarget, { kind: 'recover', targetUserId: select.value, label: `Recuperación: ${select.selectedOptions[0].textContent}` });
});
$('refresh-admin').addEventListener('click', () => void loadAdmin());
$('hide-link').addEventListener('click', () => { $('link-output').value = ''; $('created-link').hidden = true; });
$('copy-link').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('link-output').value); $('account-message').textContent = 'Enlace copiado. Envíalo en privado.'; }
  catch { $('link-output').focus(); $('link-output').select(); $('account-message').textContent = 'Copia el enlace seleccionado con el teclado.'; }
});
const registrationName=document.createElement('p');registrationName.className='validation-feedback';$('username-field').append(registrationName);
const registrationNames=usernameAvailability($('username'),registrationName,{api,token:()=>mode==='register'?linkToken:null,isActive:()=>mode==='register'&&Boolean(csrf),onChange:()=>updateAccessGate()});
const registrationPasswords=passwordMatch($('confirmation-field'),$('password'),$('confirmation'),{isActive:()=>mode!=='login',onChange:()=>updateAccessGate()});
function updateAccessGate(){const name=registrationNames.state();$('submit-access').disabled=!csrf||accessSubmitting||(mode!=='login'&&!registrationPasswords.valid())||(mode==='register'&&(!name.available||name.normalized!==$('username').value.normalize('NFKC').trim()));}
configureForm();
void syncSession();

document.addEventListener('vulkan-profile-changed',event=>{if(event.detail?.id===user?.id){Object.assign(user,event.detail);paintAccount(user);workspace.connect(user);}void syncSession();});
