const UUID='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const HASH=new RegExp(`^#encuentro=(${UUID})/(${UUID})$`,'i');
export function savedEncounter() {
  const match=location.hash.match(HASH);return match?{campaignId:match[1],encounterId:match[2]}:null;
}
export function createEncounterConnection({api,onState,onError,onStopped}) {
  const connectionId=crypto.randomUUID();let sequence=1,epoch=0,target=null,timer=null,running=false,joined=false;
  function remember(value) {
    const url=new URL(location.href);url.hash=value?`encuentro=${value.campaignId}/${value.encounterId}`:'';history.replaceState(null,'',url);
  }
  async function heartbeat() {
    if(!target||running)return;running=true;const current=target,token=epoch;
    try {
      const data=await api(`/game/campaigns/${current.campaignId}/encounter/presence`,{
        encounterId:current.encounterId,connectionId,sequence:++sequence,action:'heartbeat',
      });
      if(token!==epoch)return;
      if(data.ended){stop({notify:false});return;}
      joined=true;onState(data,current);
    }catch(error){
      if(token!==epoch)return;joined=false;
      if([401,403,404].includes(error.status))stop({notify:false});
      await onError(error,current);
    }finally{running=false;if(token!==epoch && target)void heartbeat();}
  }
  function suspend() {
    epoch++;clearInterval(timer);timer=null;joined=false;
    if(target)void api(`/game/campaigns/${target.campaignId}/encounter/presence`,{
      encounterId:target.encounterId,connectionId,sequence:++sequence,action:'leave',
    },undefined,{keepalive:true}).catch(()=>{});
  }
  function stop({notify=true}={}) {
    if(notify)suspend();else{epoch++;clearInterval(timer);timer=null;joined=false;}
    target=null;remember(null);onStopped();
  }
  function resume() {
    if(!target)return;clearInterval(timer);timer=setInterval(()=>void heartbeat(),15000);void heartbeat();
  }
  async function join(campaignId,encounterId,name='Campaña') {
    if(target && (target.campaignId!==campaignId || target.encounterId!==encounterId))suspend();
    target={campaignId,encounterId,name};epoch++;remember(target);resume();
  }
  window.addEventListener('pagehide',suspend);
  window.addEventListener('pageshow',()=>resume());
  window.addEventListener('online',()=>void heartbeat());
  window.addEventListener('offline',()=>{if(target){joined=false;onError(new Error('Sin conexión. Los cambios de juego están bloqueados hasta recuperar el estado del servidor.'),target);}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void heartbeat();});
  return {connectionId,join,stop,heartbeat,current:()=>target,isJoined:()=>joined};
}
