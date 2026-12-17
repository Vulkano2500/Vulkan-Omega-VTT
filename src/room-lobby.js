import {imageUrl} from './campaign-images.js';
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function button(text,action,cls='secondary'){const node=el('button',text,cls);node.type='button';node.addEventListener('click',action);return node;}
export function roomEntry(parent,options,createRoom){
 const {campaign,api,connection,onNavigate,onError}=options;
 const shell=el('div',undefined,'session-shell');parent.append(shell);document.body.classList.add('has-session-room');
 let disposed=false,room=null,data=null,loading=false,joining=false,sequence=0,waitingId=crypto.randomUUID(),lastWaiting=0,peopleKey='',draft=false;
 const lobby=el('section',undefined,'room-lobby');lobby.setAttribute('aria-label','Antesala de la sesión');shell.append(lobby);
 const progress=document.querySelector('.brand-bar .header-progress'),progressStatus=document.querySelector('.brand-bar > .sr-only[role=status]');if(progress)shell.append(progress);if(progressStatus)shell.append(progressStatus);
 const cover=el('div',undefined,'lobby-backdrop');lobby.append(cover);
 const back=button('← Volver a la campaña',()=>onNavigate({type:'campaign',id:campaign.id}),'room-return');lobby.append(back);
 const heading=el('header',undefined,'lobby-heading');heading.append(el('h1',campaign.name));const host=el('p','Conectando con la campaña…');heading.append(host);lobby.append(heading);
 const card=el('div',undefined,'lobby-card');card.append(el('p','EL FUEGO NOS REÚNE','eyebrow'),el('h2','Tu próxima historia está aquí'));
 const emblem=el('img',undefined,'lobby-emblem');emblem.src='/vulkan-icon.png';emblem.alt='Vulkan';card.append(emblem);
 const notice=el('p','Comprobando la sesión…','lobby-notice');notice.setAttribute('role','status');card.append(notice);
 const join=button('Unirse a la sala',()=>void enter(),'primary lobby-join');join.disabled=true;card.append(join);lobby.append(card);
 const people=el('div',undefined,'lobby-people');people.setAttribute('aria-label','Participantes de la sesión');lobby.append(people);
 const errorText=el('p','','lobby-error');errorText.setAttribute('role','status');lobby.append(errorText);
 const retry=button('Reintentar carga',()=>void refresh());retry.hidden=true;lobby.append(retry);
 async function waiting(active){if(!data?.session||data.campaign.archived)return;lastWaiting=Date.now();return api(`/game/campaigns/${campaign.id}/narrative/waiting`,{
  connectionId:waitingId,encounterId:data.session.id,sequence:++sequence,active,
 },undefined,{background:true,keepalive:!active});}
 function render(){
  host.textContent=`Dirige ${data.gm} · ${data.session?`Sesión #${data.session.number}`:'Sin sesión abierta'}`;
  const wanted=data.campaign.coverImageId?imageUrl(campaign.id,data.campaign.coverImageId):'/landing-bg.jpg';
  if(cover.firstElementChild?.getAttribute('src')!==wanted){const image=el('img');image.src=wanted;image.alt='';cover.replaceChildren(image);}
  notice.textContent=data.campaign.archived?'Campaña archivada: puedes consultar la sala.':!data.session?'El GM todavía no ha iniciado una sesión.':data.session.state==='paused'?'La sesión está pausada. Puedes entrar; el GM decide cuándo reanudar.':'La sala está lista. Entra cuando quieras.';
  const own=data.people.find(person=>person.id===options.userId&&person.portrait),emblemSrc=own?`/api/game/portraits/${own.portrait}`:'/vulkan-icon.png';if(emblem.getAttribute('src')!==emblemSrc)emblem.src=emblemSrc;emblem.classList.toggle('is-portrait',Boolean(own));
  join.textContent=data.campaign.archived||!data.session?'Consultar sala':'Unirse a la sala';join.disabled=joining;
  const key=JSON.stringify(data.people);if(key!==peopleKey){peopleKey=key;people.replaceChildren();
   for(const [waitingFlag,title] of [[true,'Esperando para entrar'],[false,'En la sala']]){
    const group=data.people.filter(p=>p.waiting===waitingFlag);const section=el('section');section.append(el('h3',title));const avatars=el('div',undefined,'lobby-avatar-list');
    for(const person of group){const item=el('figure');const avatar=el('div',person.portrait?undefined:person.username.slice(0,2).toUpperCase(),'room-avatar');if(person.portrait){const image=el('img');image.src=`/api/game/portraits/${person.portrait}`;image.alt='';avatar.append(image);}const caption=el('figcaption',`${person.username}${person.isGm?' · GM':''}`);item.append(avatar,caption);avatars.append(item);}
    if(!group.length)avatars.append(el('p',waitingFlag?'Nadie más está esperando.':'Todavía no ha entrado nadie.','note'));section.append(avatars);people.append(section);
   }
  }
 }
 async function refresh(){if(disposed)return;if(room)return room.refresh();if(loading)return;loading=true;
  try{data=await api(`/game/campaigns/${campaign.id}/narrative/lobby`,undefined,undefined,{background:Boolean(data),label:'Cargando antesala…'});if(disposed)return;
   render();retry.hidden=true;errorText.textContent='';if(data.session&&!data.campaign.archived&&Date.now()-lastWaiting>=10000)await waiting(true);
  }catch(error){if(disposed)return;errorText.textContent=error.message;retry.hidden=false;join.disabled=true;if([401,403,404].includes(error.status))await onError(error);}
  finally{loading=false;}
 }
 async function enter(){if(joining||!data||disposed)return;joining=true;join.disabled=true;join.textContent='Entrando…';errorText.textContent='';
  try{
   if(data.session&&!data.campaign.archived){const confirmed=await connection.join(campaign.id,data.session.id,campaign.name);if(!confirmed){errorText.textContent='No se pudo confirmar la conexión. Inténtalo de nuevo.';return;}}
   if(disposed)return;void waiting(false)?.catch(()=>{});lobby.hidden=true;
   room=createRoom(shell,{...options,expectedSession:data.session?.id,onDraft:value=>{draft=value;options.onDraft(value);},onLeave:()=>{if(draft&&!window.confirm('¿Salir y descartar los cambios sin guardar?'))return;connection.stop({foreground:true});}});await room.ready;
  }catch(error){if(disposed)return;room?.destroy();room=null;lobby.hidden=false;errorText.textContent=error.message;await onError(error);}
  finally{joining=false;if(!disposed&&!room)render();}
 }
 const ready=Promise.resolve();void refresh();const timer=setInterval(()=>{if(!document.hidden&&!room)void refresh();},3000);
 const visible=()=>{if(!document.hidden&&!room)void refresh();};document.addEventListener('visibilitychange',visible);
 const leave=()=>{if(!room)void waiting(false)?.catch(()=>{});};window.addEventListener('pagehide',leave);
 return {ready,refresh,connectionChanged(){if(room&&!connection.current()&&!joining){room.destroy();room=null;draft=false;options.onDraft(false);lobby.hidden=false;void refresh().then(()=>{if(!disposed&&!room)join.focus({preventScroll:true});});}else room?.connectionChanged();},destroy(){
  if(disposed)return;leave();disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',leave);room?.destroy();const header=document.querySelector('.brand-bar');if(header&&progress)header.append(progress);if(header&&progressStatus)header.append(progressStatus);shell.remove();document.body.classList.remove('has-session-room');
 }};
}
