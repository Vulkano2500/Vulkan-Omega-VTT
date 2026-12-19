import {sessionTitle,sessionDuration,sessionPlayers} from '../shared/session-history.mjs';
import {overlayPanel} from './overlay-panel.js';
import {revealContent} from './loading.js';
function node(tag,text,className) {
  const result=document.createElement(tag);if(text!==undefined)result.textContent=text;if(className)result.className=className;return result;
}
function button(text,action,className='secondary') {
  const result=node('button',text,className);result.type='button';result.addEventListener('click',()=>action(result));return result;
}
export const encounterState=encounter=>!encounter?'Sin sesión abierta':encounter.state==='paused'?'En pausa':'En curso';
const pauseReason={manual:'Pausa del GM',absence:'El GM perdió todas sus conexiones',gm_changed:'Cambió la dirección de la campaña'};
const date=value=>new Intl.DateTimeFormat('es',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
export function encounterPanel(parent,{campaign,participantCount,api,mutate,connection,onError,reload,onEnter=()=>{}}) {
  let data=null,disposed=false,refreshing=false,before=null;let historyLoaded=false,historyLoading=false;
  const box=node('section',undefined,'encounter-panel glass');box.setAttribute('aria-busy','true');parent.append(box);
  const header=node('div',undefined,'encounter-heading');const identity=node('div');identity.append(node('p','EL FUEGO NOS REÚNE','eyebrow'),node('h3','Sesión de campaña'));
  const capacity=node('span','Cargando…','encounter-capacity numbers');capacity.title='Máximo de tres campañas con sesión abierta en esta instalación; no es un límite de personas.';header.append(identity,capacity);box.append(header);
  const state=node('span','','encounter-state');const title=node('h4');const note=node('p','','note');note.setAttribute('role','status');
  box.append(state,title,note);
  const people=node('ul',undefined,'encounter-people');people.setAttribute('aria-label','Personas conectadas a la sesión');box.append(people);
  const attendance=node('p','','note encounter-attendance');box.append(attendance);
  const form=node('form',undefined,'encounter-start');const label=node('label','Título opcional');const input=node('input');input.type='text';input.maxLength=100;input.placeholder='Una nueva historia';label.append(input);
  const start=node('button','Iniciar sesión','primary');start.type='submit';form.append(label,start);box.append(form);
  form.addEventListener('submit',event=>{event.preventDefault();void mutate(`/campaigns/${campaign.id}/encounter/start`,{title:input.value,connectionId:connection.connectionId},async result=>{
    await connection.join(campaign.id,result.encounterId,campaign.name);if(connection.isJoined())onEnter();else await reload();
  },start);});
  const actions=node('div',undefined,'encounter-actions');box.append(actions);
  const enter=button('Entrar a la sesión',()=>{if(data?.current)onEnter();},'primary');
  const leave=button('Salir de la sesión',()=>connection.stop({foreground:true}));
  const change=action=>trigger=>{
    const current=data?.current;if(!current)return;
    if(action==='end'&&!window.confirm('¿Finalizar esta sesión y liberar su reserva? Los personajes y el historial se conservarán.'))return;
    void mutate(`/campaigns/${campaign.id}/encounter/${action}`,{encounterId:current.id,version:current.version,...(action==='resume'?{connectionId:connection.connectionId}:{})},async()=>{
      if(action==='end'&&connection.current()?.encounterId===current.id)connection.stop();await reload();
    },trigger);
  };
  const pause=button('Pausar',change('pause'));const resume=button('Reanudar',change('resume'),'primary');const end=button('Finalizar sesión',change('end'),'secondary danger');
  actions.append(enter,leave,pause,resume,end);
  const historyPanel=overlayPanel('Historial de sesiones',{onOpen:()=>{if(!historyLoaded)return refreshHistory();}});const details=historyPanel.button;
  const table=node('table',undefined,'session-history-table'),head=node('thead'),headers=node('tr');for(const label of ['Sesión','Fecha y hora','Duración','Jugadores']){const th=node('th',label);th.scope='col';headers.append(th);}head.append(headers);const list=node('tbody');table.append(head,list);const tableWrap=node('div',undefined,'session-history-scroll');tableWrap.append(table);const older=button('Cargar anteriores',()=>void refreshHistory());older.hidden=true;historyPanel.body.append(tableWrap,older);box.append(details);
  const localLoading=node('div',undefined,'encounter-local-loading');localLoading.setAttribute('aria-hidden','true');
  for(let i=0;i<3;i++)localLoading.append(node('span',undefined,'skeleton-line'));box.insertBefore(localLoading,form);
  const retry=button('Reintentar carga de sesión',()=>void refresh({foreground:true}));retry.hidden=true;box.append(retry);
  for(const target of [form,actions,state,title,people,attendance,details])target.hidden=true;
  note.textContent='Cargando el estado de la sesión…';
  async function refreshHistory() {
    if(disposed||historyLoading)return;historyLoading=true;older.disabled=true;older.hidden=false;older.textContent='Cargando historial…';
    try {
      const result=await api(`/game/campaigns/${campaign.id}/encounter${before?`?before=${before}`:''}`);if(disposed)return;
      if(!historyLoaded){list.replaceChildren();historyLoaded=true;}
      for(const row of result.history) {
        const item=node('tr');for(const text of [sessionTitle(row),date(row.started_at),sessionDuration(row),sessionPlayers(row)]){const cell=node('td'),value=node('span',text);value.title=text;cell.append(value);item.append(cell);}if(!row.attendance_complete)item.lastElementChild.firstElementChild.title='Registro anterior a esta actualización: la asistencia completa no está disponible.';list.append(item);
      }
      if(!list.children.length){const empty=node('tr'),cell=node('td','Todavía no hay sesiones finalizadas.');cell.colSpan=4;empty.append(cell);list.append(empty);}
      before=result.nextBefore;older.hidden=!before;
    }catch(error){if(!disposed){older.hidden=false;older.textContent='Reintentar historial';await onError(error);}}finally{historyLoading=false;older.disabled=false;if(older.textContent==='Cargando historial…')older.textContent='Cargar anteriores';}
  }
  function update(value) {
    if(disposed || (data && Date.parse(value.serverNow)<Date.parse(data.serverNow)))return;const first=!data;data=value;const current=value.current;
    box.setAttribute('aria-busy','false');localLoading.hidden=true;retry.hidden=true;
    for(const target of [actions,state,title,people,attendance,details])target.hidden=false;
    attendance.textContent=`${participantCount} integrantes (incluye GM) · ${value.people.length} conectados a esta sesión`;
    const same=connection.current()?.encounterId===current?.id && Boolean(current);const joined=same&&connection.isJoined();
    capacity.textContent=`Sesiones abiertas · ${value.capacity.used} / ${value.capacity.limit}`;state.textContent=encounterState(current);state.dataset.state=current?.state||'idle';
    title.textContent=current?`#${current.number} · ${current.title||campaign.name}`:'Prepara la próxima sesión';
    note.textContent=campaign.archived?'Campaña archivada: solo consulta.':!current?'Cada campaña ocupa una reserva, con todos sus integrantes. Pausar o salir no la libera.':current.state==='paused'?`${pauseReason[current.reason]||'Sesión pausada'}. Solo el GM puede reanudar.`:current.gmOnline?'El guardado es continuo. Puedes consultar tus personajes mientras participas.':current.autoPauseAt?'No queda ninguna conexión válida del GM. La partida se pausará si no vuelve dentro del margen de 60 segundos.':'Comprobando presencia del GM…';
    people.replaceChildren();for(const person of value.people){const entry=node('li');entry.append(node('span',person.username),node('small',`${person.isGm?'GM':'Jugador'}${person.connections>1?` · ${person.connections} conexiones`:''}`));people.append(entry);}
    form.hidden=!campaign.isGm||Boolean(current)||campaign.archived;start.disabled=value.capacity.used>=value.capacity.limit;
    if(!current&&start.disabled&&!campaign.archived)note.textContent='Hay tres campañas con sesión abierta. Puedes seguir preparando esta campaña.';
    enter.hidden=!current||joined||campaign.archived;enter.textContent=same?'Reconectar':'Entrar a la sesión';leave.hidden=!same;
    pause.hidden=!campaign.isGm||current?.state!=='active';resume.hidden=!campaign.isGm||current?.state!=='paused';resume.disabled=!joined;
    end.hidden=!campaign.isGm||!current;actions.hidden=!current;
    if(first)revealContent(box);
  }
  async function refresh({foreground=false}={}) {
    if(disposed||refreshing)return;refreshing=true;retry.disabled=true;
    try {
      const result=await api(`/game/campaigns/${campaign.id}/encounter`,undefined,undefined,{background:!foreground,label:'Cargando sesión…'});
      if(!disposed)update(result);
    }catch(error){if(!disposed){
      box.setAttribute('aria-busy','false');localLoading.hidden=true;retry.hidden=false;
      note.textContent='No se pudo comprobar el estado de la sesión. Reintenta la carga.';
      if(!data)capacity.textContent='Estado sin confirmar';await onError(error);
    }}finally{refreshing=false;retry.disabled=false;}
  }
  const interval=setInterval(()=>{if(connection.current()?.campaignId!==campaign.id)void refresh();},15000);
  void refresh({foreground:true});return {update,refresh,destroy(){historyPanel.destroy();disposed=true;clearInterval(interval);}};
}
export async function adminEncounters(parent,{api,mutate,reload,onError,isCurrent}) {
  const result=await api('/game/encounters/admin');if(!isCurrent())return;
  const box=node('section',undefined,'encounter-admin glass');box.append(node('h3','Sesiones abiertas de la instalación'),node('p','Puedes finalizar una sesión olvidada sin acceder a su contenido privado.','note'));parent.append(box);
  if(!result.items.length)box.append(node('p','No hay campañas con sesión abierta.'));
  for(const row of result.items){
    const item=node('div',undefined,'encounter-admin-row');item.append(node('strong',`${row.campaign_name} · #${row.number}`),node('span',`${encounterState(row)} · GM: ${row.gm}`));
    item.append(button('Finalizar sesión',trigger=>{
      if(window.confirm(`¿Finalizar la sesión #${row.number} de ${row.campaign_name}? Se conservarán sus datos.`))void mutate(`/encounters/${row.id}/emergency-end`,{version:row.version},()=>reload(),trigger);
    },'secondary danger'));box.append(item);
  }
}
