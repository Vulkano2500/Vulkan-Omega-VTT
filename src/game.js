import {recordAction} from './record-icons.js';
import {preparedScenes} from './prepared-scenes.js';
import {personalCompanions} from './personal-companions.js';
import {buttonBusy,notify} from './feedback.js';
import {sceneWizard} from './scene-wizard.js';
import {profileEditor} from './profile.js';
import {importDialog,exportCharacter,exportTable} from './portability.js';
import {requestSummary} from './request-summary.js';
import {portraitCard,deletionDialog} from './card-actions.js';
import {enhanceCheckboxes} from './checkboxes.js';
import fields from '../shared/sheet.json';
import { SHEET_PAGES, searchEntries, modifier, proficiency, skillBonus } from '../shared/workspace-ui.mjs';
import { createCharacterWizard } from './character-creator.js';
import { attachSpellRows } from './spell-rows.js';
import { attackRows,formatAttacks } from './attack-rows.js';
import { portraitPicker,portraitImage } from './portrait-picker.js';
import { createEncounterConnection } from './encounter-connection.js';
import { encounterPanel,adminEncounters,encounterState } from './encounters-ui.js';
import {beginLoading,pageSkeleton,revealContent} from './loading.js';
import {narrativeRoom} from './narrative-room.js';
import {campaignImages,imageUrl} from './campaign-images.js';
import {campaignCard} from './campaign-card.js';
import {campaignWizard} from './campaign-wizard.js';
import {npcCollection} from './npc-workspace.js';
import {campaignEditor} from './campaign-editor.js';

const STRUCTURAL = ['race', 'class_level', 'level'];
const labels = Object.fromEntries(fields.map(([, key, label]) => [key, label]));
const stateNames = { pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada', cancelled: 'Cancelada' };
const requestNames = { join: 'Incorporación', structure: 'Raza, clase o nivel', withdraw: 'Retirada' };
const date = value => new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}
function button(text, action, className = 'secondary') {
  const result = node('button', text, className);
  result.type = 'button';
  result.addEventListener('click', () => action(result));
  return result;
}
function paragraph(parent, text, className = 'muted') { parent.append(node('p', text, className)); }
function card(parent, title) { const box = node('section', undefined, 'glass'); if (title) box.append(node('h3', title)); parent.append(box); return box; }
function actions(parent) { const group = node('div', undefined, 'actions'); parent.append(group); return group; }
function input(parent, label, { type = 'text', value = '', max = 100, required = false, disabled = false } = {}) {
  const box = node('div', undefined, 'sheet-field');
  box.classList.toggle('is-check', type === 'checkbox');
  box.classList.toggle('is-textarea', type === 'textarea');
  const wrapper = node('label', label);
  const control = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') control.type = type;
  if (type === 'checkbox') { control.checked = Boolean(value); wrapper.className = 'check'; }
  else { control.value = value; control.maxLength = max; }
  control.required = required; control.disabled = disabled;
  if (type === 'checkbox') wrapper.prepend(control); else wrapper.append(control);
  box.append(wrapper); parent.append(box);enhanceCheckboxes(box);
  return control;
}
function select(parent, label, options) {
  const wrapper = node('label', label); const control = node('select');
  for (const [value, title] of options) { const option = node('option', title); option.value = value; control.append(option); }
  wrapper.append(control); parent.append(wrapper); return control;
}
function submit(form, text) { const result = node('button', text, 'primary'); result.type = 'submit'; actions(form).append(result); return result; }
function diffTable(parent, rows) {
  const wrap = node('div', undefined, 'review-scroll'); const table = node('table', undefined, 'review-diff');
  const head = node('tr'); for (const name of ['Campo', 'Actual', 'Propuesto']) head.append(node('th', name));
  const header = node('thead'); header.append(head); table.append(header);
  const body = node('tbody');
  for (const [label, current, proposed] of rows) { const tr = node('tr'); for (const value of [label, current, proposed]) tr.append(node('td', String(value ?? '—'))); body.append(tr); }
  table.append(body); wrap.append(table); parent.append(wrap);
}

export function createWorkspace({ api, expired }) {
  const requestSummaries=new Set();function destroyRequestSummaries(){for(const review of requestSummaries)review.destroy();requestSummaries.clear();}
  const root = document.getElementById('workspace');
  let profileView=null,importView=null,exportView=null;let user; let generation = 0; let view = { type: 'home' }; let home;
  let dirty = false; let loading = false; let pending = null; let checking = false; let focusView = false; let creator = null; let portraitEditor = null;
  let encounterView=null,liveBar=null,liveText=null,room=null,coverLibrary=null,campaignCreator=null,campaignEdit=null,sceneCreator=null,preparedSceneGallery=null,campaignNpcs=null,ownNpcCollection=null,characterRemoval=null;
  const connection=createEncounterConnection({api,onState(data,target){
    if(!user)return;
    liveBar.hidden=false;liveBar.dataset.state=data.current?.state || 'idle';
    liveText.textContent=`${target.name} · Sesión #${data.current.number} · ${encounterState(data.current)}`;
    if(activeCharacter?.campaignId===target.campaignId){activeCharacter.encounter=data.current;setGameplayGate(data.current);}
    if(view.type==='campaign' && view.id===target.campaignId)encounterView?.update(data);
    if(view.type==='narrative')room?.connectionChanged();
  },async onError(error,target){
    if(user && connection.current()?.campaignId===target.campaignId){
      liveBar.hidden=false;liveBar.dataset.state='offline';liveText.textContent='Conexión sin confirmar · recuperando el estado de la sesión…';
      if(activeCharacter?.campaignId===target.campaignId)setGameplayGate(activeCharacter.encounter,true);
    }
    if(view.type==='narrative')room?.connectionChanged();
    if(error.status===401)await fail(error);
    else if([403,404].includes(error.status))void checkAccess();
  },onStopped(){if(liveBar)liveBar.hidden=true;room?.connectionChanged();void room?.refresh();void encounterView?.refresh();void checkAccess();}});
  function setGameplayGate(encounter,offline=false) {
    if(!content)return;
    const unavailable=offline || !navigator.onLine || (connection.current()?.campaignId===activeCharacter?.campaignId && !connection.isJoined());
    const blocked=encounter?.state==='paused' || Boolean(encounter && unavailable);
    for(const fields of content.querySelectorAll('.encounter-game-fields'))fields.disabled=blocked;
    for(const notice of content.querySelectorAll('[data-game-gate]')) {
      notice.hidden=!blocked;notice.textContent=unavailable?'Conexión sin confirmar. Conservamos tus campos; los cambios de juego esperan al servidor.':
        'Sesión pausada. Puedes consultar la ficha y usar Notas privadas. El GM debe reanudar antes de guardar cambios de juego.';
    }
  }
  const dirtyForms = new Set();
  let nav; let skeletonArea; let content; let feedback; let retry; let activeCampaign; let activeCharacter;
  let sheetLocation = { id: null, tab: 'overview' }; let searchHome; let searchScope = 'all'; let searchGeneration = 0;
  const menu = document.getElementById('user-menu');
  const menuToggle = document.getElementById('user-menu-toggle');
  const searchDialog = document.getElementById('workspace-search');
  const searchInput = document.getElementById('workspace-search-input');
  const searchResults = document.getElementById('search-results');
  const searchStatus = document.getElementById('search-status');
  function closeMenu(returnFocus = false) {
    menu.hidden = true; menuToggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) menuToggle.focus();
  }
  function closeSearch(returnFocus = false) {
    searchGeneration++; searchHome = null; searchResults.replaceChildren(); searchInput.value = '';
    if (searchDialog.open) searchDialog.close();
    if (returnFocus && user) document.getElementById('open-search').focus();
  }
  function renderSearch() {
    searchResults.replaceChildren();
    if (!searchHome) return;
    const entries = searchEntries(searchHome, searchInput.value, searchScope);
    searchStatus.textContent = entries.length ? `${entries.length} resultado${entries.length === 1 ? '' : 's'}${entries.length === 24 ? ' · afina la búsqueda para ver otros' : ''}` : 'No hay coincidencias entre tus recursos autorizados.';
    for (const entry of entries) {
      const item = node('li');
      const target = button('', () => { closeSearch(); navigate({ type: entry.type, id: entry.id }); }, 'search-result');
      target.append(node('span', entry.type === 'campaign' ? 'CAMPAÑA' : 'PERSONAJE', 'result-kind'), node('strong', entry.name), node('small', entry.detail));
      item.append(target); searchResults.append(item);
    }
  }
  async function openSearch(scope = 'all') {
    closeMenu();
    if (!user || pending) { tell('Comprueba primero la operación pendiente.'); return; }
    if (searchDialog.open) { searchInput.focus(); return; }
    searchScope = scope; searchHome = null; searchResults.replaceChildren();
    document.getElementById('search-title').textContent = scope === 'characters' ? 'Buscar mis personajes' : scope === 'campaigns' ? 'Buscar mis campañas' : 'Buscar en tu Vulkan';
    searchStatus.textContent = 'Consultando tus recursos autorizados…';
    searchDialog.showModal(); searchInput.focus();
    const currentUser = user.id; const request = ++searchGeneration;
    try {
      const data = await api('/game/home');
      if (user?.id !== currentUser || request !== searchGeneration || !searchDialog.open) return;
      searchHome = data; renderSearch();
    } catch (error) {
      if (user?.id !== currentUser || request !== searchGeneration) return;
      if (error.status === 401) { closeSearch(); await fail(error); }
      else searchStatus.textContent = 'No se pudo cargar la búsqueda. Ciérrala y vuelve a intentarlo.';
    }
  }
  menuToggle.addEventListener('click', () => {
    const open = menu.hidden; menu.hidden = !open; menuToggle.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('button').focus();
  });
  menu.parentElement.addEventListener('focusout', event => { if (event.relatedTarget && !menu.parentElement.contains(event.relatedTarget)) closeMenu(); });
  document.addEventListener('pointerdown', event => { if (!event.target.closest('.user-menu-anchor')) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); closeMenu(true); } });
  for (const target of document.querySelectorAll('[data-nav]')) target.addEventListener('click', () => { closeMenu(menu.contains(target)); navigate({ type: target.dataset.nav }); });
  for (const target of document.querySelectorAll('[data-search]')) target.addEventListener('click', () => void openSearch(target.dataset.search));
  document.getElementById('open-search').addEventListener('click', () => void openSearch());
  document.getElementById('close-search').addEventListener('click', () => closeSearch(true));
  document.getElementById('logout').addEventListener('click', () => closeMenu());
  searchDialog.addEventListener('cancel', event => { event.preventDefault(); closeSearch(true); });
  searchInput.addEventListener('input', renderSearch);
  function tell(text) { if (feedback) feedback.textContent = text; }
  function reset() {
    characterRemoval?.destroy();characterRemoval=null;destroyRequestSummaries();campaignNpcs?.destroy();campaignNpcs=null;preparedSceneGallery?.destroy();preparedSceneGallery=null;ownNpcCollection?.destroy();ownNpcCollection=null;room?.destroy();room=null;coverLibrary?.destroy();coverLibrary=null;campaignCreator?.destroy();campaignCreator=null;campaignEdit?.destroy();campaignEdit=null;sceneCreator?.destroy();sceneCreator=null;
    connection.stop();encounterView?.destroy();encounterView=null;
    generation++; user = null; home = null; pending = null; dirty = false; loading = false; focusView = false;
    exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy(); portraitEditor?.destroy(); portraitEditor=null; creator = null;
    dirtyForms.clear();
    activeCampaign = null; activeCharacter = null;
    closeMenu(); closeSearch(); sheetLocation = { id: null, tab: 'overview' };
    document.title = 'Vulkan · El comienzo de tu historia';
    document.body.classList.remove('is-authenticated');
    document.getElementById('primary-navigation').hidden = true;
    document.getElementById('header-controls').hidden = true;
    root.replaceChildren();
  }
  async function fail(error) {
    if (error.status === 401) { await expired(error); return; }
    tell(error.name === 'TypeError' || error.name === 'TimeoutError' ? 'Sin conexión. El contenido no está confirmado.' : error.message);
  }
  function unsaved() { return !dirty || window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos y abrir otra vista?'); }
  function navigate(next) {
    if (pending) { tell('Primero comprueba la operación pendiente con Reintentar.'); return; }
    if (!unsaved()) return;
    dirty = false; view = next; focusView = true; void load();
  }
  async function mutate(path, body, done, trigger) {
    if (pending) { tell('Comprueba primero la operación pendiente.'); return; }
    const sourceForm = trigger?.closest('form');
    if ([...dirtyForms].some(form => form !== sourceForm) && !window.confirm('Otros formularios tienen cambios sin guardar. ¿Descartarlos al continuar con esta acción?')) return;
    pending = { path, body, id: crypto.randomUUID(), done, trigger };
    creator?.setBusy(true);
    await runMutation();
  }
  async function runMutation() {
    if (!pending || pending.running) return;
    const operation = pending; const current = generation;
    operation.running = true;
    const labels={start:'Iniciando sesión…',pause:'Pausando…',resume:'Reanudando…',end:'Finalizando sesión…'};
    const restoreButton=buttonBusy(operation.trigger,labels[operation.path.split('/').at(-1)]||'Guardando…');let confirmed=false;
    retry.hidden = true; tell('Guardando…');
    try {
      const result = await api(`/game${operation.path}`, operation.body, operation.id);
      if (current !== generation) return;
      confirmed=true;pending = null; dirty = false; dirtyForms.clear(); tell('Guardado.');notify('Guardado exitoso');
      await operation.done(result);
    } catch (error) {
      if (current !== generation) return;
      notify(confirmed?'Guardado; no se pudo actualizar la vista':'No se pudo guardar',{error:true,detail:error.message});
      if (error.status && error.status < 500) {
        pending = null;
        await fail(error);
      } else {
        tell('No se pudo confirmar el resultado. Conserva esta vista y pulsa Reintentar; no se repetirá el cambio si ya fue guardado.');
        retry.hidden = false;
      }
    } finally {
      operation.running = false;
      restoreButton();
      creator?.setBusy(Boolean(pending));
    }
  }
  function bind(form, path, values, done = () => load()) {
    const trigger = form.querySelector('button[type=submit]');
    form.addEventListener('submit', event => {
      event.preventDefault();
      try { void mutate(typeof path === 'function' ? path() : path, values(), done, trigger); }
      catch (error) { tell(error.message); }
    });
  }
  function confirmation(text, path, body, done = () => load()) {
    return trigger => { if (window.confirm(text)) void mutate(path, body, done, trigger); };
  }
  function heading(title, subtitle) {
    document.title = `${title} · Vulkan`;
    const header = node('div', undefined, 'section-heading'); const text = node('div');
    text.append(node('p', view.type === 'character' ? 'FICHA DE PERSONAJE' : view.type === 'campaign' ? 'MESA DE CAMPAÑA' : 'TU ESPACIO EN VULKAN', 'eyebrow'), node('h2', title)); if (subtitle) paragraph(text, subtitle);
    header.append(text, button('Actualizar', () => { if (pending) return tell('Reintenta la operación pendiente antes de actualizar.'); if (unsaved()) { dirty = false; void load(); } }));
    content.append(header);return header;
  }
  function empty(parent, text) { paragraph(parent, text, 'empty'); }
  function build() {
    root.replaceChildren();
    nav = document.getElementById('primary-navigation');
    feedback = node('p', '', 'workspace-message'); feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite');
    retry = button('Reintentar la misma operación', () => void runMutation()); retry.hidden = true;
    content = node('div', undefined, 'workspace-content');
    content.addEventListener('input', event => { if(view.type==='narrative')return;dirty = true; const form = event.target.closest('form'); if (form) dirtyForms.add(form); tell('Cambios sin guardar.'); });
    liveBar=node('aside',undefined,'encounter-live-bar');liveBar.hidden=true;liveBar.setAttribute('aria-label','Sesión conectada');
    liveText=node('span');const controls=actions(liveBar);
    controls.append(button('Abrir campaña',()=>{const target=connection.current();if(target)navigate({type:'campaign',id:target.campaignId});}),button('Salir de la sesión',()=>connection.stop({foreground:true})));
    liveBar.prepend(liveText);skeletonArea=node('div');skeletonArea.hidden=true;root.append(liveBar,feedback, retry,skeletonArea, content);
  }
  async function load() {
    const current = ++generation;
    if (!user) return;
    const finishLoading=beginLoading('Cargando página…');
    loading=true;content.setAttribute('aria-busy','true');content.hidden=true;
    encounterView?.destroy();encounterView=null;exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy();creator=null;portraitEditor?.destroy();portraitEditor=null;
    characterRemoval?.destroy();characterRemoval=null;destroyRequestSummaries();campaignNpcs?.destroy();campaignNpcs=null;preparedSceneGallery?.destroy();preparedSceneGallery=null;ownNpcCollection?.destroy();ownNpcCollection=null;room?.destroy();room=null;coverLibrary?.destroy();coverLibrary=null;campaignCreator?.destroy();campaignCreator=null;campaignEdit?.destroy();campaignEdit=null;sceneCreator?.destroy();sceneCreator=null;
    activeCampaign=null;activeCharacter=null;dirtyForms.clear();content.replaceChildren();
    skeletonArea.hidden=false;pageSkeleton(skeletonArea,view.type);
    content.inert = true;
    for (const item of nav.children) {
      const tab = ['campaign','narrative'].includes(view.type) ? 'campaigns' : ['character','creator'].includes(view.type) ? 'characters' : view.type;
      if (item.dataset.nav === tab) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    }
    document.getElementById('admin-panel').hidden = !(view.type === 'account' && user.role === 'admin');
    tell('Cargando…');
    try {
      const latest = await api('/game/home');
      if (current !== generation) return;
      home = latest;
      let data;
      if (['campaign','narrative'].includes(view.type)) data = await api(`/game/campaigns/${view.id}`);
      if(view.type==='npc')data=await api(`/game/campaigns/${view.campaignId}/narrative/npcs/${view.id}`);
      if (view.type === 'character') data = await api(`/game/characters/${view.id}`);
      if (current !== generation) return;
      preparedSceneGallery?.destroy();preparedSceneGallery=null;ownNpcCollection?.destroy();ownNpcCollection=null;encounterView?.destroy();encounterView=null; exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy(); portraitEditor?.destroy(); portraitEditor=null; content.replaceChildren(); creator = null; content.className = `workspace-content view-${view.type}`; dirtyForms.clear(); activeCampaign = null; activeCharacter = null;
      if (view.type === 'home') renderHome();
      else if (view.type === 'campaigns') renderCampaigns();
      else if (view.type === 'characters') renderCharacters();
      else if (view.type === 'campaign') { activeCampaign = data.campaign; renderCampaign(data); }
      else if(view.type==='narrative'){
        activeCampaign=data.campaign;
        room=narrativeRoom(content,{campaign:data.campaign,userId:user.id,username:user.username,characters:home.characters.filter(ch=>ch.campaign_id===view.id),api,connection,expectedSession:view.encounterId,onNavigate:navigate,
          onDraft:value=>{if(current===generation)dirty=value;},onCampaign:c=>{if(current===generation&&activeCampaign?.id===c.id)Object.assign(activeCampaign,c);},onError:async error=>{
            if(current!==generation)return;
            if([403,404].includes(error.status)){room?.destroy();room=null;content.replaceChildren();activeCampaign=null;dirty=false;generation++;loading=false;content.hidden=false;content.inert=false;skeletonArea.hidden=true;content.removeAttribute('aria-busy');if(connection.current()?.campaignId===view.id)connection.stop({notify:false});}await fail(error);
          }});await room.ready;
      }
      else if(view.type==='npc'){heading(data.name,'Ficha de criatura · solo lectura');creator=createCharacterWizard(content,{user,api,onError:fail,character:{sheet:{...Object.fromEntries(fields.map(([,key,,type])=>[key,type==='boolean'?false:type==='attacks'?[]:''])),...data.sheet,char_name:data.name},description:data.description,portraitSource:data.image_id?imageUrl(view.campaignId,data.image_id):data.personal_portrait_id?`/api/game/portraits/${data.personal_portrait_id}`:null},readOnly:true,onCreate:async()=>{}});}
      else if (view.type === 'character') { activeCharacter = data; await renderCharacter(data, current); }
      else if (view.type === 'creator') {
        heading('Crear personaje','Tres hojas, una revisión final y una nueva historia. Tus datos se conservan al avanzar o retroceder.');
        creator = createCharacterWizard(content,{ user,api,onError:fail,onCreate: (body,trigger) => mutate('/characters',body,result => {view={type:'character',id:result.id};sheetLocation={id:null,tab:'overview'};return load();},trigger) });
      }
      else {
        heading('Configuración de cuenta', 'Tu identidad y las opciones de acceso de tu grupo.');
        profileView=profileEditor(content,{api,onError:fail,onDraft:value=>{dirty=value;},onSaved:value=>{Object.assign(user,value);},onSignOut:()=>{dirty=false;expired(Object.assign(new Error('Contraseña actualizada. Vuelve a entrar con la nueva contraseña.'),{status:401}));}});
        if(user.role==='admin')await adminEncounters(content,{api,mutate,reload:load,onError:fail,isCurrent:()=>current===generation});
      }
      if (current === generation) {
        revealContent(content);tell('Actualizado.');if(view.type!=='narrative')dirty=false;
        content.inert = false;
      }
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 404 || error.status === 403) {
        encounterView?.destroy();encounterView=null;exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy();portraitEditor?.destroy();
        content.replaceChildren(); activeCampaign = null; activeCharacter = null;
        tell('El contenido ya no está disponible para tu cuenta.');
      } else {
        encounterView?.destroy();encounterView=null;exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy();creator=null;portraitEditor?.destroy();portraitEditor=null;
        content.replaceChildren();const errorBox=card(content,'No se pudo cargar esta página');
        paragraph(errorBox,'Comprueba la conexión y vuelve a intentarlo.');actions(errorBox).append(button('Reintentar',()=>void load()));
        await fail(error);
      }
    } finally {
      finishLoading();
      if (current === generation) {loading=false;content.inert=false;content.hidden=false;content.removeAttribute('aria-busy');skeletonArea.hidden=true;
        if(focusView){const title=content.querySelector('.section-heading h2');if(title){title.tabIndex=-1;title.focus();}focusView=false;}
      }
    }
  }
  function renderHome(){
    heading('Inicio','Tus personajes y las campañas donde continúa la historia.');
    const characters=card(content,'Mis personajes'),grid=node('div',undefined,'home-character-grid');characters.append(grid);
    for(let i=0;i<3;i++){const ch=home.characters[i];if(ch)portraitCard(grid,{title:ch.name,description:ch.description,badge:`${ch.class_level||'Clase por definir'} · Nivel ${ch.level}`,portrait:ch.portrait?`/api/game/portraits/${ch.portrait}`:null,onOpen:()=>navigate({type:'character',id:ch.id})});else{const slot=button('',()=>openImport(), 'home-character-slot');slot.setAttribute('aria-label','Agregar personaje: importar JSON o crear');slot.append(node('span','+','home-slot-add'));grid.append(slot);}}
    actions(characters).append(button('Ver todos mis personajes',()=>navigate({type:'characters'})));
    const campaigns=card(content,'Campañas activas'),tiles=node('div',undefined,'campaign-tiles');campaigns.append(tiles);
    for(const c of home.campaigns.filter(c=>!c.archived))campaignCard(tiles,{name:c.name,description:c.description,ruleset:c.ruleset,capacity:c.player_capacity,count:c.player_count,color:c.card_color,gradient:c.card_gradient,sessionState:c.session_state,sessionMode:c.session_mode,cover:c.cover_image_id?imageUrl(c.id,c.cover_image_id):null,role:c.is_gm?'GM':'Jugador',onOpen:()=>navigate({type:'campaign',id:c.id})});
    if(!tiles.children.length)paragraph(campaigns,'Todavía no perteneces a ninguna campaña activa.');
    actions(campaigns).append(button('Ver todas las campañas e invitaciones',()=>navigate({type:'campaigns'})));
  }
  function renderCampaigns() {
    const title=heading('Campañas','Tu grupo, tus mundos y las historias que siguen encendidas.');const refreshButton=title.lastElementChild;const controls=actions(title);controls.append(refreshButton);
    const create=button('Nueva campaña',()=>{
      if(campaignCreator)return;const current=generation;
      campaignCreator=campaignWizard({api,onDraft:value=>{if(current===generation)dirty=value;},onError:fail,onClose:id=>{campaignCreator=null;if(current!==generation)return;dirty=false;if(id)void load();else create.focus();},onComplete:async id=>{campaignCreator=null;if(current!==generation)return;dirty=false;view={type:'campaign',id};await load();}});
    },'primary');controls.append(create);
    if(home.invitations.length){const box=card(content,'Invitaciones recibidas');for(const i of home.invitations){const entry=card(box,i.name);paragraph(entry,`GM: ${i.gm} · Vence ${date(i.expires_at)}`);paragraph(entry,i.description,'description');const group=actions(entry);if(!i.archived)group.append(button('Aceptar',trigger=>void mutate(`/invitations/${i.id}/respond`,{accept:true},()=>load(),trigger),'primary'));group.append(button('Rechazar',trigger=>void mutate(`/invitations/${i.id}/respond`,{accept:false},()=>load(),trigger)));}}
    const grid=node('div',undefined,'campaign-tiles');content.append(grid);
    for(const c of home.campaigns)campaignCard(grid,{name:c.name,description:c.description,ruleset:c.ruleset,capacity:c.player_capacity,count:c.player_count,color:c.card_color,gradient:c.card_gradient,sessionState:c.session_state,sessionMode:c.session_mode,cover:c.cover_image_id?imageUrl(c.id,c.cover_image_id):null,role:c.is_gm?'GM':'Jugador',archived:c.archived,onOpen:()=>navigate({type:'campaign',id:c.id})});
    if(!home.campaigns.length)empty(grid,'Todavía no tienes campañas. Crea una o acepta la invitación de tu GM.');
  }
  function openCharacterDeletion(ch,trigger){
    if(pending)return;
    if(!characterRemoval)characterRemoval=deletionDialog({api,onError:fail,onPendingChange:value=>{dirty=value||dirtyForms.size>0;},onComplete:async result=>{dirty=false;await load();tell(result.portraitKept?'Personaje eliminado. Su retrato se conserva porque lo usa otra ficha.':result.media?'Personaje y retrato sin uso eliminados.':'Personaje eliminado.');}});
    characterRemoval.open({name:ch.name,path:`/game/characters/${ch.id}/delete`,body:{version:ch.version},preview:ch.portrait?`/api/game/portraits/${ch.portrait}`:null,trigger,hint:'Se eliminarán definitivamente el personaje, su ficha, notas y solicitudes. Su retrato también se eliminará si ninguna otra ficha lo utiliza. No hay papelera.'});
  }
  function openImport(campaignId=null){if(importView)return;importView=importDialog({api,campaignId,onCreateCharacter:()=>navigate({type:'creator'}),onError:fail,onDraft:value=>{dirty=value;},onClose:()=>{importView=null;dirty=false;},onComplete:async()=>{importView=null;dirty=false;await load();}});}
  function renderCharacters() {
    heading('Mis personajes', 'Tus fichas permanecen contigo, incluso al abandonar una mesa.');
    const layout = overviewLayout();
    const grid = node('div', undefined, 'card-grid'); layout.main.append(grid);
    grid.classList.add('portrait-cards-grid');
    for (const ch of home.characters)portraitCard(grid,{title:ch.name,description:ch.description,badge:`${ch.class_level||'Clase por definir'} · Nivel ${ch.level}`,detail:ch.campaign_name?`${ch.campaign_name}${ch.archived?' · Archivada':''}`:'Sin campaña',portrait:ch.portrait?`/api/game/portraits/${ch.portrait}`:null,onOpen:()=>navigate({type:'character',id:ch.id}),onDelete:!ch.archived?trigger=>openCharacterDeletion(ch,trigger):null});
    if (!home.characters.length) empty(grid, 'Tu próxima historia empieza con un personaje.');
    ownNpcCollection=personalCompanions(layout.main,{api,onError:fail,onDraft:value=>{dirty=value||dirtyForms.size>0;}});
    const box = card(layout.aside, 'Forjar un personaje');
    paragraph(box,'Completa identidad y aventura, apariencia e historia y conjuros. Revisa las tres hojas antes de crear tu personaje.');
    actions(box).append(button('Comenzar creación',()=>navigate({type:'creator'}),'primary'),button('Importar ficha JSON',()=>openImport()));
  }
  function renderCampaign(data) {
    const c = data.campaign;
    if(connection.current()?.campaignId===c.id)connection.current().name=c.name;
    const campaignHeading=heading(c.name, `${c.isGm ? 'Diriges esta campaña' : 'Participas como jugador'} · ${c.archived ? 'Archivada: solo consulta' : 'Preparación'}`);
    if(c.isGm){const refreshButton=campaignHeading.lastElementChild;const group=actions(campaignHeading);group.append(refreshButton);const edit=button('Editar',()=>{
      if(campaignEdit||pending)return;const current=generation,previousDirty=dirty;
      campaignEdit=campaignEditor({campaign:c,playerCount:data.members.filter(member=>!member.is_gm).length,api,onDraft:value=>{if(current===generation)dirty=previousDirty||value;},beforeApply:()=>!dirtyForms.size||window.confirm('Aplicar recargará la campaña y descartará otros formularios sin guardar. ¿Continuar?'),onClose:()=>{campaignEdit=null;if(current===generation){dirty=previousDirty;edit.focus();}},onComplete:async()=>{campaignEdit=null;if(current!==generation)return;dirty=false;dirtyForms.clear();await load();},onError:fail});
    });edit.disabled=c.archived;if(c.archived)edit.title='Reactiva la campaña para editarla.';group.append(edit);}
    if(!c.isGm)actions(campaignHeading).append(button('Abandonar campaña',confirmation('¿Abandonar la campaña? Tus personajes conservarán sus datos y quedarán sin vínculo.',`/campaigns/${c.id}/leave`,{},()=>{view={type:'campaigns'};return load();}),'secondary danger'));
    paragraph(content, c.description, 'description');
    actions(content).append(button('Abrir sala narrativa',()=>navigate({type:'narrative',id:c.id}),'primary'));
    if (c.pendingGmId === user.id) {
      const box = card(content, 'Te han propuesto dirigir esta campaña');
      const group = actions(box);
      for (const accept of [true, false]) group.append(button(accept ? 'Aceptar dirección' : 'Rechazar', trigger => void mutate(`/campaigns/${c.id}/transfer/respond`, { version: c.version, accept }, () => load(), trigger)));
    }
    const layout = overviewLayout();if(!c.isGm){layout.aside.hidden=true;layout.aside.parentElement.classList.add('campaign-player-layout');}
    encounterView=encounterPanel(layout.main,{campaign:c,participantCount:data.members.length,api,mutate,connection,onError:fail,reload:load,onEnter:()=>navigate({type:'narrative',id:c.id})});
    if(c.isGm){
    const participants = card(layout.aside, 'Participantes'); const list = node('ul', undefined, 'compact-list'); participants.append(list);
    for (const member of data.members) {
      const li=node('li',undefined,'participant-row');li.append(node('span',`${member.username} · ${member.is_gm?'GM':'Jugador'}`));
      if (c.isGm && !c.archived && !member.is_gm) li.append(recordAction(`Retirar a ${member.username} de la campaña`,'delete',confirmation(`¿Retirar a ${member.username}? Conservará sus personajes y perderá el acceso a esta mesa.`, `/campaigns/${c.id}/remove`, {userId:member.id})));
      list.append(li);
    }
    }
    const roster = card(layout.main,'Fichas incorporadas');
    if (!data.roster.length) paragraph(roster, 'No hay fichas incorporadas que puedas consultar.');
    const rosterGrid=node('div',undefined,'portrait-cards-grid');roster.append(rosterGrid);
    for(const ch of data.roster)portraitCard(rosterGrid,{title:ch.name,description:ch.description,ownerName:ch.owner_name,badge:`${ch.class_level||'Clase por definir'} · Nivel ${ch.level}`,portrait:ch.portrait?`/api/game/portraits/${ch.portrait}`:null,onOpen:()=>{if(c.isGm||ch.owner_id===user.id)navigate({type:'character',id:ch.id});else notify('Esta ficha pertenece a otro jugador',{error:true,detail:'Solo su propietario y el DM pueden abrir sus datos privados.'});},onDelete:ch.owner_id===user.id&&!c.archived?trigger=>openCharacterDeletion(ch,trigger):null});
    if(c.isGm){
    const shared = card(layout.main, 'Personajes compartidos');
    shared.dataset.shared = '';
    paragraph(shared, 'Cada propietario decide compartir su retrato y descripción. La consulta no da acceso a su ficha ni permite copiarla.');
    const grid = node('div', undefined, 'portrait-cards-grid'); shared.append(grid);
    for(const ch of data.shared){const own=home.characters.find(item=>item.id===ch.id);portraitCard(grid,{title:own?.name||`Compartido por ${ch.owner}`,description:ch.description,badge:`Compartido por ${ch.owner}`,portrait:ch.portrait?`/api/game/portraits/${ch.portrait}`:null,onOpen:own?()=>navigate({type:'character',id:ch.id}):null,onDelete:own&&!c.archived?trigger=>openCharacterDeletion(own,trigger):null});}
    if (!data.shared.length) empty(grid, 'Nadie ha compartido todavía su personaje.');
    renderRequests(data.requests, c, layout.main);
    }
    if(c.isGm){const preparation=card(layout.main,'Preparación de escenas');paragraph(preparation,'Prepara mapas, llegadas, niebla y criaturas en privado. Cada escena puede enlazarse como la siguiente de otra.');const createScene=button('Crear escena',()=>{if(sceneCreator||pending)return;sceneCreator=sceneWizard({campaignId:c.id,api,onDraft:value=>{dirty=value||dirtyForms.size>0;},onClose:()=>{sceneCreator=null;createScene.focus();},onComplete:async()=>{sceneCreator=null;dirty=false;await load();}});});createScene.disabled=c.archived;actions(preparation).append(createScene);preparedSceneGallery=preparedScenes(preparation,{api,campaignId:c.id,onDraft:value=>{dirty=value||dirtyForms.size>0;},onError:fail});}
    if(c.isGm){const portable=card(layout.main,'Trasladar una mesa');paragraph(portable,'Importa una escena nueva sin sustituir la activa, o exporta una copia portátil.');actions(portable).append(button('Importar mesa JSON',()=>openImport(c.id)),button('Exportar mesa',()=>{const current=generation;void exportTable(api,c.id,fail,{isCurrent:()=>current===generation,onDialog:value=>{exportView=value;}});}));}
    if (c.isGm) renderCampaignManagement(data, layout.aside);
    if(c.isGm)campaignNpcs=npcCollection(content,{campaign:c,api,onError:fail,onDraft:value=>{dirty=value||dirtyForms.size>0;}});
    if(c.isGm){const gallery=card(content,'Galería');gallery.classList.add('campaign-gallery');paragraph(gallery,'Mapas, retratos, escenas y portadas. Selecciona una categoría para filtrar; cada imagen pertenece a una sola categoría.','note');
      coverLibrary=campaignImages(gallery,{campaignId:c.id,api,writable:!c.archived,onDraft:value=>{dirty=value||dirtyForms.size>0;},onError:fail});
    }
  }
  function overviewLayout() {
    const layout = node('div', undefined, 'overview-layout'); const main = node('div', undefined, 'overview-main');
    const aside = node('aside', undefined, 'overview-aside'); layout.append(main, aside); content.append(layout); return { main, aside };
  }
  function renderCampaignManagement({ campaign: c, members, invitations }, parent = content) {
    if (!c.archived) {
      const box = card(parent, 'Invitar a una cuenta de Vulkan'); const form = node('form');
      const name = input(form, 'Usuario exacto de tu amigo', { required: true, max: 32 });
      paragraph(form, 'La invitación aparecerá en sus Mesas y tendrá siete días de vigencia. Aceptarla no incorpora personajes.', 'note');
      submit(form, 'Enviar invitación de campaña'); box.append(form); bind(form, `/campaigns/${c.id}/invite`, () => ({ username: name.value }));
    }
    const invitationBox = card(parent, 'Invitaciones de campaña');
    for (const i of invitations) {
      const item = node('p', `${i.username} · ${i.state === 'pending' ? i.expired ? 'Vencida' : 'Pendiente' : i.state === 'accepted' ? 'Aceptada' : i.state === 'declined' ? 'Rechazada' : 'Cancelada'} · ${date(i.expires_at)}`);
      invitationBox.append(item);
      if (i.state === 'pending' && !i.expired) actions(invitationBox).append(button(`Cancelar invitación de ${i.username}`, trigger => void mutate(`/campaigns/${c.id}/invitations/${i.id}/cancel`, {}, () => load(), trigger)));
    }
    if (!invitations.length) paragraph(invitationBox, 'No hay invitaciones.');
    const manage = card(parent, 'Administración de campaña');
    actions(manage).append(button(c.archived ? 'Reactivar campaña' : 'Archivar campaña', confirmation(c.archived ? '¿Reactivar la campaña?' : '¿Archivar la campaña? Se conservarán los datos y solo se permitirá consulta.', `/campaigns/${c.id}/update`, { version: c.version, name: c.name, description: c.description, archived: !c.archived })));
    if (!c.archived) {
      const transfer = node('form'); const eligible = members.filter(m => !m.is_gm);
      const target = select(transfer, 'Proponer nuevo GM', [['','Selecciona un participante'], ...eligible.map(m => [m.id, m.username])]); target.required = true;
      submit(transfer, 'Proponer transferencia'); manage.append(transfer);
      bind(transfer, `/campaigns/${c.id}/transfer`, () => ({ version: c.version, userId: target.value }));
      paragraph(manage, 'Seguirás siendo GM hasta que acepte. Después podrás abandonar como jugador.', 'note');
      if (c.pendingGmId) actions(manage).append(button('Cancelar propuesta de dirección', trigger => void mutate(`/campaigns/${c.id}/transfer`, { version: c.version, userId: null }, () => load(), trigger)));
    }
  }
  function renderRequests(requests, c, parent = content) {
    const box = card(parent, 'Solicitudes y decisiones');
    if (!requests.length) paragraph(box, 'No hay revisiones.');
    for (const request of requests) {
      const entry = card(box, `${requestNames[request.kind]} · ${request.owner_name}`);
      paragraph(entry, `${stateNames[request.state]} · ${date(request.created_at)}`);
      if (request.reason) paragraph(entry, request.reason, 'description');
      if (request.state !== 'pending' || !c.isGm) continue;
      if (request.kind === 'join') {
        requestSummaries.add(requestSummary(entry,request,{api,onError:fail}));
      } else if (request.kind === 'structure') {
        // Se obtiene la ficha vigente solo por una consulta autorizada y expresa.
        actions(entry).append(button('Comparar con la ficha actual', async trigger => {
          trigger.disabled = true; const current = generation;
          try {
            const ch = await api(`/game/characters/${request.character_id}`);
            if (current !== generation) return;
            diffTable(entry, Object.entries(request.payload).map(([key,value]) => [labels[key], ch.sheet[key], value]));
          } catch (error) { await fail(error); trigger.disabled = false; }
        }));
      }
      if (c.archived && request.kind !== 'withdraw') { paragraph(entry, 'Reactiva la campaña antes de resolver esta revisión.'); continue; }
      const form = node('form'); const reason = input(form, 'Motivo de la decisión (obligatorio al rechazar)', { type: 'textarea', max: 1000 });
      const group = actions(form);
      group.append(button('Aprobar', trigger => { if (window.confirm('¿Aprobar esta solicitud? Se conservarán los recursos actuales de la ficha.')) void mutate(`/requests/${request.id}/resolve`, { approve: true, reason: reason.value }, () => load(), trigger); }, 'primary'));
      group.append(button('Rechazar', trigger => { if (!reason.value.trim()) return tell('Escribe el motivo del rechazo.'); void mutate(`/requests/${request.id}/resolve`, { approve: false, reason: reason.value }, () => load(), trigger); }));
      entry.append(form);
    }
  }
  async function renderCharacter(ch, currentGeneration) {
    heading(ch.sheet.char_name, `${ch.isOwner ? 'Tu personaje' : 'Ficha de campaña · acceso del GM'}${ch.campaign ? ' · ' + ch.campaign.name : ' · Sin campaña'}`);
    if(ch.isOwner)actions(content).append(button('Exportar ficha JSON',()=>void exportCharacter(api,ch.id,fail,()=>currentGeneration===generation)));
    if (ch.readOnly) paragraph(content, ch.pending?.kind === 'join' ? 'Incorporación pendiente: cancélala antes de editar y volver a presentar la ficha.' : 'Campaña archivada: consulta de ficha y notas.', 'conflict');
    const ownerNeedsReview = ch.isOwner && ch.campaignId && !ch.campaign?.isGm;
    if (sheetLocation.id !== ch.id) sheetLocation = { id: ch.id, tab: 'overview' };
    const desiredTab = sheetLocation.tab;
    const shell = node('section', undefined, 'sheet-shell glass'); content.append(shell);
    const hero = node('div', undefined, 'sheet-hero');
    const identity = node('div', undefined, 'sheet-identity');
    const mark=ch.portrait ? portraitImage(ch.portrait,ch.sheet.char_name,'character-mark portrait-mark') : node('div', ch.sheet.char_name.slice(0,1).toUpperCase(), 'character-mark');
    identity.append(mark);
    const title = node('div'); title.append(node('strong', ch.sheet.char_name), node('small', `${ch.sheet.class_level || 'Clase por definir'} · Nivel ${ch.sheet.level}`)); identity.append(title); hero.append(identity);
    const quickStats = node('div', undefined, 'sheet-quick-stats'); const quickValues = {};
    for (const [key,label] of [['hp','Puntos de golpe'],['ac','Armadura'],['initiative','Iniciativa'],['proficiency','Competencia']]) {
      const stat = node('div'); const value = node('strong', '', 'numbers'); stat.append(node('span', label), value); quickValues[key] = value; quickStats.append(stat);
    }
    hero.append(quickStats); shell.append(hero);
    const gateNotice=node('p','','encounter-game-gate');gateNotice.dataset.gameGate='';gateNotice.setAttribute('role','status');gateNotice.hidden=true;shell.append(gateNotice);
    const tabList = node('div', undefined, 'sheet-tabs'); tabList.setAttribute('role','tablist'); tabList.setAttribute('aria-label','Secciones de la ficha'); shell.append(tabList);
    const form = node('form', undefined, 'sheet-form'); shell.append(form);
    const gameFields=node('fieldset',undefined,'encounter-game-fields');gameFields.setAttribute('aria-label','Datos de la ficha');form.append(gameFields);
    const panels = new Map(); const tabs = new Map(); const controls = new Map(); const bonuses = new Map();
    function page(id, label, parent) {
      const panel = node('section', undefined, 'sheet-panel'); panel.id = `sheet-${id}`; panel.dataset.page = id;
      panel.hidden = true;
      panel.setAttribute('role','tabpanel'); panel.setAttribute('aria-labelledby',`sheet-tab-${id}`); panel.tabIndex = 0;
      const tab = button(label, () => chooseTab(id), 'sheet-tab'); tab.id = `sheet-tab-${id}`; tab.setAttribute('role','tab'); tab.setAttribute('aria-controls',panel.id);
      tab.setAttribute('aria-selected','false'); tab.tabIndex = -1;
      tabList.append(tab); tabs.set(id,tab); panels.set(id,panel); parent.append(panel); return panel;
    }
    function chooseTab(id, focus = false) {
      if (!panels.has(id)) id = 'overview';
      sheetLocation = { id: ch.id, tab: id };
      for (const [key,panel] of panels) {
        panel.hidden = key !== id; tabs.get(key).setAttribute('aria-selected',String(key === id)); tabs.get(key).tabIndex = key === id ? 0 : -1;
      }
      form.hidden = !SHEET_PAGES.some(p => p.id === id);
      if (focus) tabs.get(id).focus();
    }
    tabList.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault(); const keys = [...tabs.keys()]; const current = keys.indexOf(sheetLocation.tab);
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? keys.length-1 : (current+(event.key === 'ArrowRight' ? 1 : -1)+keys.length)%keys.length;
      chooseTab(keys[index],true);
    });
    function renderFields(parent, entries, className = '') {
      const grid = node('div',undefined,`field-grid ${className}`); parent.append(grid);
      for (const [,key,label,type,min,max] of entries) {
        if(/^atk[123]_/.test(key)) continue;
        if(type==='attacks') {
          const wrapper=node('section',undefined,'sheet-field wide');wrapper.append(node('h4',label));grid.append(wrapper);
          controls.set(key,{control:attackRows(wrapper,ch.sheet.attacks,ch.readOnly),type});continue;
        }
        const locked = ch.readOnly || (ownerNeedsReview && STRUCTURAL.includes(key));
        const control = input(grid, label.replace(/^Salvación: /,''), { type: type === 'boolean' ? 'checkbox' : type, value: ch.sheet[key], max: type === 'number' ? undefined : min, required: key === 'char_name' || type === 'number', disabled: locked });
        control.dataset.field = key;
        const field = control.closest('.sheet-field');
        if (type === 'number') { control.min = min; control.max = max; control.step = 1; }
        if (type === 'textarea') field.classList.add('wide');
        if (key.startsWith('score_')) field.classList.add('ability-field');
        if (key.startsWith('score_')) control.setAttribute('aria-label',`Valor base de ${label}`);
        if (key.startsWith('score_') || key.startsWith('skill_prof_') || key.startsWith('save_prof_')) {
          const bonus = node('span','',key.startsWith('score_') ? 'ability-modifier numbers' : 'skill-value numbers');
          control.parentElement.append(bonus); bonuses.set(key,bonus);
        }
        controls.set(key,{ control,type });
      }
    }
    for (const definition of SHEET_PAGES) {
      const panel = page(definition.id, definition.label, gameFields);
      for (const section of definition.sections) {
        const box = node('section',undefined,`sheet-section section-${section === 'Atributos' ? 'abilities' : definition.id}`); box.append(node('h3',section)); panel.append(box);
        const entries = fields.filter(f => f[0] === section);
        if (section === 'Competencias') {
          box.append(node('h4','Tiradas de salvación')); renderFields(box,entries.filter(f => f[1].startsWith('save_prof_')),'checks-grid');
          box.append(node('h4','Habilidades')); renderFields(box,entries.filter(f => f[1].startsWith('skill_prof_')),'checks-grid');
          renderFields(box,entries.filter(f => !f[1].startsWith('save_prof_') && !f[1].startsWith('skill_prof_')));
        } else {
          renderFields(box,entries);
          if(section==='Conjuros') {
            const levels=node('div',undefined,'editor-spell-levels');box.append(levels);
            for(let level=1;level<=9;level++) {
              const card=node('section',undefined,'editor-spell-level');card.append(node('h4',`Nivel ${level}`));levels.append(card);
              const slots=node('div',undefined,'paper-two');card.append(slots);
              for(const key of [`slot${level}_total`,`slot${level}_used`]) slots.append(controls.get(key).control.closest('.sheet-field'));
              const names=controls.get(`spells${level}`).control;const flags=controls.get(`prepared${level}`).control;
              card.append(names.closest('.sheet-field'),flags.closest('.sheet-field'));
              attachSpellRows(card,names,flags,{level,rows:6});
            }
          }
        }
      }
    }
    if(ch.isOwner && !ch.readOnly) {
      const portraitBox=node('section',undefined,'sheet-section');portraitBox.append(node('h3','Retrato del personaje'));panels.get('story').prepend(portraitBox);
      let portraitOperation=null;
      portraitEditor=portraitPicker(portraitBox,{api,onError:fail,initial:ch.portrait,onChange:async id=>{
        if(pending) throw new Error('Resuelve primero la operación pendiente de la ficha.');
        if(!portraitOperation || portraitOperation.id!==id) portraitOperation={id,operation:crypto.randomUUID(),version:ch.version};
        await api(`/game/characters/${ch.id}/portrait`,{version:portraitOperation.version,portraitId:id},portraitOperation.operation);
        if(currentGeneration!==generation)return;
        ch.version=portraitOperation.version+1;activeCharacter.version=ch.version;ch.portrait=id;portraitOperation=null;
        const old=identity.querySelector('.character-mark');old.replaceWith(id?portraitImage(id,ch.sheet.char_name,'character-mark portrait-mark'):node('div',ch.sheet.char_name.slice(0,1).toUpperCase(),'character-mark'));
      }});
    }
    const descriptionBox = node('section',undefined,'sheet-section'); descriptionBox.append(node('h3','Descripción compartible'));
    const description = input(descriptionBox, 'Cómo se presenta tu personaje a los demás', { type: 'textarea', value: ch.description, max: 4000, disabled: ch.readOnly });
    panels.get('overview').append(descriptionBox);
    if (ownerNeedsReview) {
      const notice = node('div',undefined,'sheet-approval-notice'); paragraph(notice,'Raza, clase y nivel requieren aprobación del GM.');
      notice.append(button('Proponer cambios en Gestión',()=>chooseTab('management'))); panels.get('overview').prepend(notice);
    }
    function currentSheet() {
      return Object.fromEntries([...controls].map(([key,{control,type}]) => [key,type === 'boolean' ? control.checked : type === 'number' ? control.valueAsNumber : type === 'attacks' ? JSON.parse(control.value) : control.value]));
    }
    function updateBonuses() {
      const values = currentSheet(); const signed = value => Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${value}` : '—';
      quickValues.hp.textContent = `${Number.isFinite(values.hp_current) ? values.hp_current : '—'} / ${Number.isFinite(values.hp_max) ? values.hp_max : '—'}`;
      quickValues.ac.textContent = Number.isFinite(values.ac) ? values.ac : '—';
      quickValues.initiative.textContent = values.initiative || signed(modifier(values.score_dex)); quickValues.proficiency.textContent = signed(proficiency(values.level));
      for (const [key,element] of bonuses) element.textContent = signed(key.startsWith('score_') ? modifier(values[key]) : skillBonus(values,key));
    }
    form.addEventListener('input',updateBonuses); updateBonuses();
    form.addEventListener('invalid', () => {
      const first = form.querySelector('input:invalid, textarea:invalid, select:invalid');
      if (first) chooseTab(first.closest('.sheet-panel').dataset.page);
    },true);
    if (!ch.readOnly) {
      const save = submit(form, 'Guardar ficha'); save.parentElement.classList.add('sheet-save-bar');gameFields.append(save.parentElement);
      save.parentElement.prepend(node('span','Los cambios de todas las pestañas se guardan juntos.','note'));
      bind(form, `/characters/${ch.id}/update`, () => {
        const patch = {};
        for (const [key,{control,type}] of controls) {
          if (control.disabled) continue;
          const value = type === 'boolean' ? control.checked : type === 'number' ? control.valueAsNumber : type === 'attacks' ? JSON.parse(control.value) : control.value;
          if (JSON.stringify(value) !== JSON.stringify(ch.sheet[key])) patch[key] = value;
        }
        return { version: ch.version, patch, ...(description.value !== ch.description ? { description: description.value } : {}) };
      });
    }
    setGameplayGate(ch.encounter);
    chooseTab(SHEET_PAGES.some(p => p.id === desiredTab) ? desiredTab : 'overview');
    if (ch.isOwner) {
      const notes = await api(`/game/characters/${ch.id}/notes`);
      if (currentGeneration !== generation) return;
      activeCharacter.notesVersion = notes.version;
      const privatePanel = page('notes','Notas privadas',shell);
      const privateBox = card(privatePanel, 'Notas privadas'); paragraph(privateBox, 'Solo tú puedes leerlas. No se incluyen en la ficha del GM ni en las revisiones.');
      const noteForm = node('form'); const value = input(noteForm, 'Tus notas', { type: 'textarea', value: notes.content, max: 16000, disabled: ch.campaign?.archived });
      if (!ch.campaign?.archived) { submit(noteForm, 'Guardar notas privadas'); bind(noteForm, `/characters/${ch.id}/notes`, () => ({ version: notes.version, content: value.value })); }
      privateBox.append(noteForm);
    }
    const management = page('management','Gestión y revisiones',shell); management.classList.add('management-panel');
    if (ch.isOwner) renderOwnerActions(ch, ownerNeedsReview, management);
    else if (ch.campaignId) actions(management).append(button('Abrir revisiones de campaña',()=>navigate({ type:'campaign',id:ch.campaignId })));
    const history = card(management, 'Historial de revisiones');
    if (!ch.history.length) paragraph(history, 'Sin revisiones todavía.');
    for (const r of ch.history) paragraph(history, `${requestNames[r.kind]} · ${stateNames[r.state]}${r.reason ? ' · ' + r.reason : ''}`);
    chooseTab(desiredTab);
  }
  function renderOwnerActions(ch, needsReview, parent = content) {
    if (ch.pending) {
      const box = card(parent, 'Solicitud pendiente'); paragraph(box, requestNames[ch.pending.kind]);
      if (ch.pending.kind === 'structure') diffTable(box, Object.entries(ch.pending.payload).map(([key,value]) => [labels[key], ch.sheet[key], value]));
      actions(box).append(button('Cancelar solicitud', trigger => void mutate(`/requests/${ch.pending.id}/cancel`, {}, () => load(), trigger)));
    } else if (!ch.campaignId) {
      const eligible = home.campaigns.filter(c => !c.archived);
      const box = card(parent, 'Presentar a una campaña'); const form = node('form');
      const target = select(form, 'Campaña', [['','Selecciona tu campaña'], ...eligible.map(c => [c.id,c.name])]); target.required = true;
      paragraph(form, 'Se presentará la versión guardada. El GM debe aprobarla antes de incorporarla.', 'note');
      submit(form, 'Solicitar incorporación'); box.append(form);
      bind(form, `/characters/${ch.id}/request`, () => ({ version: ch.version, kind: 'join', campaignId: target.value }));
    } else {
      if (needsReview && !ch.campaign?.archived) {
        const box = card(parent, 'Proponer cambios al GM'); const form = node('form'); const values = {};
        for (const key of STRUCTURAL) {
          values[key] = input(form, labels[key], { type: key === 'level' ? 'number' : 'text', value: ch.sheet[key], max: key === 'class_level' ? 120 : 100 });
          if (key === 'level') { values[key].min = 1; values[key].max = 20; values[key].step = 1; }
        }
        submit(form, 'Presentar propuesta'); box.append(form);
        bind(form, `/characters/${ch.id}/request`, () => {
          const patch = {};
          for (const key of STRUCTURAL) { const value = key === 'level' ? values[key].valueAsNumber : values[key].value; if (JSON.stringify(value) !== JSON.stringify(ch.sheet[key])) patch[key] = value; }
          if (!Object.keys(patch).length) throw new Error('Modifica al menos un campo para presentar la propuesta.');
          return { version: ch.version, kind: 'structure', patch };
        });
      }
      const box = card(parent, 'Vínculo de campaña');
      actions(box).append(button('Solicitar retirada del personaje', confirmation('¿Solicitar al GM retirar este personaje? Seguirás en la campaña.', `/characters/${ch.id}/request`, { version: ch.version, kind: 'withdraw' })));
    }
    if (ch.campaignId) {
      const box = card(parent, 'Compartir con mi campaña');
      paragraph(box, ch.shared ? 'Tu descripción está disponible para los miembros de esta campaña.' : 'Tu personaje todavía no está publicado en Compartidos.');
      if (ch.shared || !ch.campaign?.archived) actions(box).append(button(ch.shared ? 'Retirar de compartidos' : 'Compartir retrato y descripción', trigger => void mutate(`/characters/${ch.id}/share`, { version: ch.version, shared: !ch.shared }, () => load(), trigger)));
    }
    const duplicateBox = card(parent, 'Otra historia, otro personaje'); const duplicate = node('form');
    const name = input(duplicate, 'Nombre de la copia independiente', { value: `${ch.sheet.char_name} (copia)`.slice(0,80), max: 80, required: true });
    paragraph(duplicate, 'La copia conservará tus datos y notas, con identidad nueva, sin campaña ni compartición.', 'note');
    submit(duplicate, 'Duplicar mi personaje'); duplicateBox.append(duplicate);
    bind(duplicate, `/characters/${ch.id}/duplicate`, () => ({ version: ch.version, name: name.value }), result => { view = { type: 'character', id: result.id }; return load(); });
  }
  async function checkAccess() {
    if (!user || document.hidden || checking || loading || (!activeCampaign && !activeCharacter)) return;
    checking = true; const current = generation;
    const query = new URLSearchParams();
    if (activeCampaign) query.set('campaignId', activeCampaign.id);
    if (activeCharacter) query.set('characterId', activeCharacter.id);
    try {
      const result = await api(`/game/access?${query}`);
      if (current !== generation) return;
      if(activeCharacter && result.character){activeCharacter.encounter=result.character.encounter;setGameplayGate(result.character.encounter);}
      if(view.type==='narrative'){if(activeCampaign&&result.campaign){activeCampaign.version=result.campaign.version;activeCampaign.gmId=result.campaign.gmId;}await room?.refresh();return;}
      if (activeCampaign?.isGm && result.campaign.gmId !== user.id) {
        characterRemoval?.destroy();characterRemoval=null;destroyRequestSummaries();campaignNpcs?.destroy();campaignNpcs=null;preparedSceneGallery?.destroy();preparedSceneGallery=null;ownNpcCollection?.destroy();ownNpcCollection=null;campaignEdit?.destroy();campaignEdit=null;sceneCreator?.destroy();sceneCreator=null;
        encounterView?.destroy();encounterView=null;exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy();portraitEditor?.destroy();
        closeSearch();
        content.replaceChildren(); dirty = false;
        if (!pending) await load();
        else tell('La dirección de la campaña cambió. Comprueba la operación pendiente antes de actualizar.');
        return;
      }
      const changedCampaign = activeCampaign && (result.campaign.version !== activeCampaign.version || result.campaign.gmId !== activeCampaign.gmId);
      const changedCharacter = activeCharacter && (result.character.version !== activeCharacter.version || result.character.archived !== Boolean(activeCharacter.campaign?.archived)
        || result.character.campaignId !== activeCharacter.campaignId || (activeCharacter.isOwner && result.character.notesVersion !== activeCharacter.notesVersion)
        || (!result.character.isOwner && result.character.gmId !== user.id));
      if(changedCampaign)void campaignNpcs?.refresh();
      if (changedCampaign || changedCharacter) {
        if (activeCampaign) {
          // La descripción compartida retirada no permanece visible por tener
          // un borrador de otro formulario. Reconstruir campañas no toca fichas.
          if (!dirty && !pending && !campaignEdit && !sceneCreator) await load();
          else {
            const sharedBox = content.querySelector('[data-shared]');
            if (sharedBox) sharedBox.replaceChildren(node('p', 'La biblioteca cambió. Actualiza para consultar el contenido autorizado.'));
            tell('La campaña cambió. Conserva tu borrador y actualiza antes de enviar.');
          }
        } else if (dirty || pending) tell('Hay cambios confirmados en otra sesión. Tu borrador se conserva; Actualizar pide confirmación antes de descartarlo.');
        else await load();
      }
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 403 || error.status === 404) {
        closeSearch();
        encounterView?.destroy();encounterView=null;exportView?.destroy();exportView=null;profileView?.destroy();profileView=null;importView?.destroy();importView=null;creator?.destroy();portraitEditor?.destroy();
        characterRemoval?.destroy();characterRemoval=null;destroyRequestSummaries();campaignNpcs?.destroy();campaignNpcs=null;preparedSceneGallery?.destroy();preparedSceneGallery=null;ownNpcCollection?.destroy();ownNpcCollection=null;room?.destroy();room=null;coverLibrary?.destroy();coverLibrary=null;campaignCreator?.destroy();campaignCreator=null;campaignEdit?.destroy();campaignEdit=null;sceneCreator?.destroy();sceneCreator=null;
        generation++; content.replaceChildren(); activeCharacter = null; activeCampaign = null; dirty = false;
        pending = null; retry.hidden = true;
        tell('El permiso de consulta terminó. El contenido privado se retiró de esta vista.');
      } else await fail(error);
    } finally { checking = false; }
  }
  setInterval(() => void checkAccess(), 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkAccess(); });
  window.addEventListener('online', () => void checkAccess());
  window.addEventListener('offline',()=>setGameplayGate(activeCharacter?.encounter,true));
  window.addEventListener('beforeunload', event => { if (dirty || pending) { event.preventDefault(); event.returnValue = ''; } });
  return { reset, connect(account) {
    if (user?.id === account.id){Object.assign(user,account);return;}
    reset(); user = account; view = {type:'home'};const target=new URLSearchParams(location.search);if(/^[0-9a-f-]{36}$/i.test(target.get('character')||''))view={type:'character',id:target.get('character')};if(/^[0-9a-f-]{36}$/i.test(target.get('npc')||'')&&/^[0-9a-f-]{36}$/i.test(target.get('campaign')||''))view={type:'npc',id:target.get('npc'),campaignId:target.get('campaign')}; document.body.classList.add('is-authenticated');
    document.getElementById('primary-navigation').hidden = false;
    document.getElementById('header-controls').hidden = false;
    build();void load();
  } };
}
