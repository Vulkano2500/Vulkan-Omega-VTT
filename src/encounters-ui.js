function node(tag,text,className) {
  const result=document.createElement(tag);if(text!==undefined)result.textContent=text;if(className)result.className=className;return result;
}
function button(text,action,className='secondary') {
  const result=node('button',text,className);result.type='button';result.addEventListener('click',()=>action(result));return result;
}
export const encounterState=encounter=>!encounter?'Sin encuentro abierto':encounter.state==='paused'?'En pausa':'En curso';
const pauseReason={manual:'Pausa del GM',absence:'El GM perdió todas sus conexiones',gm_changed:'Cambió la dirección de la campaña'};
const date=value=>new Intl.DateTimeFormat('es',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
export function encounterPanel(parent,{campaign,api,mutate,connection,onError,reload}) {
  let data=null,disposed=false,refreshing=false,before=null;let historyLoaded=false,historyLoading=false;
  const box=node('section',undefined,'encounter-panel glass');parent.append(box);
  const header=node('div',undefined,'encounter-heading');const identity=node('div');identity.append(node('p','EL FUEGO NOS REÚNE','eyebrow'),node('h3','Encuentro de campaña'));
  const capacity=node('span','','encounter-capacity numbers');header.append(identity,capacity);box.append(header);
  const state=node('span','','encounter-state');const title=node('h4');const note=node('p','','note');note.setAttribute('role','status');
  box.append(state,title,note);
  const people=node('ul',undefined,'encounter-people');people.setAttribute('aria-label','Personas conectadas al encuentro');box.append(people);
  const form=node('form',undefined,'encounter-start');const label=node('label','Título opcional');const input=node('input');input.type='text';input.maxLength=100;input.placeholder='Una nueva historia';label.append(input);
  const start=node('button','Iniciar encuentro','primary');start.type='submit';form.append(label,start);box.append(form);
  form.addEventListener('submit',event=>{event.preventDefault();void mutate(`/campaigns/${campaign.id}/encounter/start`,{title:input.value,connectionId:connection.connectionId},async result=>{
    await connection.join(campaign.id,result.encounterId,campaign.name);await reload();
  },start);});
  const actions=node('div',undefined,'encounter-actions');box.append(actions);
  const enter=button('Entrar al encuentro',()=>{if(data?.current)void connection.join(campaign.id,data.current.id,campaign.name);},'primary');
  const leave=button('Salir del encuentro',()=>connection.stop());
  const change=action=>trigger=>{
    const current=data?.current;if(!current)return;
    if(action==='end'&&!window.confirm('¿Finalizar este encuentro y liberar la plaza? Los personajes y el historial se conservarán.'))return;
    void mutate(`/campaigns/${campaign.id}/encounter/${action}`,{encounterId:current.id,version:current.version,...(action==='resume'?{connectionId:connection.connectionId}:{})},async()=>{
      if(action==='end'&&connection.current()?.encounterId===current.id)connection.stop();await reload();
    },trigger);
  };
  const pause=button('Pausar',change('pause'));const resume=button('Reanudar',change('resume'),'primary');const end=button('Finalizar encuentro',change('end'),'secondary danger');
  actions.append(enter,leave,pause,resume,end);
  const details=node('details',undefined,'encounter-history');details.append(node('summary','Historial de encuentros'));
  const list=node('ol');const older=button('Cargar anteriores',()=>void refreshHistory());older.hidden=true;details.append(list,older);box.append(details);
  async function refreshHistory() {
    if(disposed||historyLoading)return;historyLoading=true;older.disabled=true;
    try {
      const result=await api(`/game/campaigns/${campaign.id}/encounter${before?`?before=${before}`:''}`);if(disposed)return;
      if(!historyLoaded){list.replaceChildren();historyLoaded=true;}
      for(const row of result.history) {
        const item=node('li');item.append(node('strong',`#${row.number} · ${row.title||'Encuentro'}`),node('span',`${date(row.started_at)} → ${date(row.ended_at)}`));list.append(item);
      }
      if(!list.children.length)list.append(node('li','Todavía no hay encuentros finalizados.'));
      before=result.nextBefore;older.hidden=!before;
    }catch(error){if(!disposed)await onError(error);}finally{historyLoading=false;older.disabled=false;}
  }
  details.addEventListener('toggle',()=>{if(details.open&&!historyLoaded)void refreshHistory();});
  function update(value) {
    if(disposed)return;data=value;const current=value.current;
    const same=connection.current()?.encounterId===current?.id && Boolean(current);const joined=same&&connection.isJoined();
    capacity.textContent=`${value.capacity.used} / ${value.capacity.limit} plazas`;state.textContent=encounterState(current);state.dataset.state=current?.state||'idle';
    title.textContent=current?`#${current.number} · ${current.title||campaign.name}`:'Prepara la próxima sesión';
    note.textContent=campaign.archived?'Campaña archivada: solo consulta.':!current?'Iniciar reserva una plaza. Pausar o salir no la libera.':current.state==='paused'?`${pauseReason[current.reason]||'Encuentro pausado'}. Solo el GM puede reanudar.`:current.gmOnline?'El guardado es continuo. Puedes consultar tus personajes mientras participas.':current.autoPauseAt?'No queda ninguna conexión válida del GM. La partida se pausará si no vuelve dentro del margen de 60 segundos.':'Comprobando presencia del GM…';
    people.replaceChildren();for(const person of value.people){const entry=node('li');entry.append(node('span',person.username),node('small',`${person.isGm?'GM':'Jugador'}${person.connections>1?` · ${person.connections} conexiones`:''}`));people.append(entry);}
    form.hidden=!campaign.isGm||Boolean(current)||campaign.archived;start.disabled=value.capacity.used>=value.capacity.limit;
    if(!current&&start.disabled&&!campaign.archived)note.textContent='Las tres plazas están ocupadas. Puedes seguir preparando la campaña.';
    enter.hidden=!current||joined||campaign.archived;enter.textContent=same?'Reconectar':'Entrar al encuentro';leave.hidden=!same;
    pause.hidden=!campaign.isGm||current?.state!=='active';resume.hidden=!campaign.isGm||current?.state!=='paused';resume.disabled=!joined;
    end.hidden=!campaign.isGm||!current;
  }
  async function refresh() {
    if(disposed||refreshing)return;refreshing=true;
    try{const result=await api(`/game/campaigns/${campaign.id}/encounter`);if(!disposed)update(result);}catch(error){if(!disposed)await onError(error);}finally{refreshing=false;}
  }
  const interval=setInterval(()=>{if(connection.current()?.campaignId!==campaign.id)void refresh();},15000);
  void refresh();return {update,refresh,destroy(){disposed=true;clearInterval(interval);}};
}
export async function adminEncounters(parent,{api,mutate,reload,onError,isCurrent}) {
  const result=await api('/game/encounters/admin');if(!isCurrent())return;
  const box=node('section',undefined,'encounter-admin glass');box.append(node('h3','Plazas de la instalación'),node('p','Puedes finalizar un encuentro olvidado sin acceder a su contenido privado.','note'));parent.append(box);
  if(!result.items.length)box.append(node('p','Las tres plazas están libres.'));
  for(const row of result.items){
    const item=node('div',undefined,'encounter-admin-row');item.append(node('strong',`${row.campaign_name} · #${row.number}`),node('span',`${encounterState(row)} · GM: ${row.gm}`));
    item.append(button('Finalizar y liberar plaza',trigger=>{
      if(window.confirm(`¿Finalizar el encuentro #${row.number} de ${row.campaign_name}? Se conservarán sus datos.`))void mutate(`/encounters/${row.id}/emergency-end`,{version:row.version},()=>reload(),trigger);
    },'secondary danger'));box.append(item);
  }
}
