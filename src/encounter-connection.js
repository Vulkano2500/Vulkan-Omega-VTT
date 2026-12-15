const UUID='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const HASH=new RegExp(`^#(?:sesion|encuentro)=(${UUID})/(${UUID})$`,'i');
export function savedEncounter() {
  const match=location.hash.match(HASH);return match?{campaignId:match[1],encounterId:match[2]}:null;
}
export function createEncounterConnection({api,onState,onError,onStopped}) {
  const connectionId=crypto.randomUUID();let sequence=1,epoch=0,target=null,timer=null,running=null,joined=false;
  function remember(value) {
    const url=new URL(location.href);url.hash=value?`sesion=${value.campaignId}/${value.encounterId}`:'';history.replaceState(null,'',url);
  }
  async function sendHeartbeat(options) {
    const current=target,token=epoch;
    try {
      const data=await api(`/game/campaigns/${current.campaignId}/encounter/presence`,{
        encounterId:current.encounterId,connectionId,sequence:++sequence,action:'heartbeat',
      },undefined,options);
      if(token!==epoch)return false;
      if(data.ended){stop({notify:false});return false;}
      joined=true;onState(data,current);return true;
    }catch(error){
      if(token!==epoch)return false;joined=false;
      if([401,403,404].includes(error.status))stop({notify:false});
      await onError(error,current);return false;
    }
  }
  function heartbeat(options={}) {
    if(!target)return Promise.resolve(false);
    if(running)return options.foreground?running.then(()=>heartbeat(options)):running;
    running=sendHeartbeat(options).finally(()=>{running=null;});return running;
  }
  function suspend({foreground=false}={}) {
    epoch++;clearInterval(timer);timer=null;joined=false;
    if(target){const current=target;void api(`/game/campaigns/${current.campaignId}/encounter/presence`,{
      encounterId:current.encounterId,connectionId,sequence:++sequence,action:'leave',
    },undefined,{keepalive:!foreground,foreground,label:'Saliendo de la sesión…'}).catch(error=>{if(foreground)void onError(error,current);});}
  }
  function stop({notify=true,foreground=false}={}) {
    if(notify)suspend({foreground});else{epoch++;clearInterval(timer);timer=null;joined=false;}
    target=null;remember(null);onStopped();
  }
  function resume(options={}) {
    if(!target)return Promise.resolve(false);clearInterval(timer);timer=setInterval(()=>void heartbeat(),15000);return heartbeat(options);
  }
  async function join(campaignId,encounterId,name='Campaña') {
    if(target && (target.campaignId!==campaignId || target.encounterId!==encounterId))suspend();
    target={campaignId,encounterId,name};epoch++;remember(target);
    return resume({foreground:true,label:'Entrando en la sesión…'});
  }
  window.addEventListener('pagehide',suspend);
  window.addEventListener('pageshow',()=>void resume());
  window.addEventListener('online',()=>void heartbeat());
  window.addEventListener('offline',()=>{if(target){joined=false;void onError(new Error('Sin conexión. Los cambios de juego están bloqueados hasta recuperar el estado del servidor.'),target);}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void heartbeat();});
  return {connectionId,join,stop,heartbeat,current:()=>target,isJoined:()=>joined};
}
