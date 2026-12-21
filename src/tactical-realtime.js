// Protocolo oficial Realtime 1.0: solo Broadcast privado; sin replicar tablas.
export function tacticalRealtime({api,campaignId,onMove,onSaved,onReset,onStatus}){
 let invalidatedAt=0;let state=null,socket=null,session=null,generation=0,stopped=false,retry=null,renew=null,heartbeat=null,watchdog=null,loading=false,ref=0,failures=0,lastSent=-Infinity;
 const joined=new Map(),ready=new Set();let heartbeatRef=null;
 function send(topic,event,payload,joinRef){if(socket?.readyState!==1)return null;const id=String(++ref);socket.send(JSON.stringify({topic,event,payload,ref:id,...(event==='phx_join'?{join_ref:id}:joinRef?{join_ref:joinRef}:{})}));return id;}
 function disconnect(){clearTimeout(renew);clearInterval(heartbeat);clearTimeout(watchdog);socket?.close();socket=null;session=null;joined.clear();ready.clear();heartbeatRef=null;lastSent=-Infinity;onReset();}
 function schedule(){if(stopped||!state?.live||retry)return;retry=setTimeout(()=>{retry=null;void connect();},Math.min(30000,2000*2**Math.min(failures++,4)));}
 function broken(ws){if(socket!==ws)return;disconnect();onStatus('Conexión en vivo interrumpida. Las posiciones finales se siguen guardando. Reconectando…');schedule();}
 async function connect(){
  if(stopped||loading||!state?.live)return;loading=true;const gen=generation,scope=state.live.scope,sceneId=state.scene.id;
  try{
   const value=await api(`/game/campaigns/${campaignId}/tactical/realtime?sceneId=${encodeURIComponent(sceneId)}`,undefined,undefined,{background:true});
   if(stopped||gen!==generation)return;
   if(!value.enabled){disconnect();onStatus(value.reason);schedule();return;}
   if(value.scope!==scope){disconnect();onSaved();schedule();return;}
   if(socket?.readyState===1&&session?.scope===scope){session=value;for(const [topic,id]of joined)send(topic,'access_token',{access_token:value.token},id);}
   else{
    disconnect();session=value;const url=new URL(value.url);url.searchParams.set('apikey',value.key);url.searchParams.set('vsn','1.0.0');const ws=new WebSocket(url);socket=ws;
    watchdog=setTimeout(()=>broken(ws),12000);
    ws.onopen=()=>{if(socket!==ws)return;for(const name of value.topics){const topic=`realtime:${name}`,id=send(topic,'phx_join',{config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false}},access_token:value.token});joined.set(topic,id);}
     heartbeat=setInterval(()=>{if(heartbeatRef){broken(ws);return;}heartbeatRef=send('phoenix','heartbeat',{});},20000);
    };
    ws.onmessage=event=>{if(socket!==ws||typeof event.data!=='string'||event.data.length>12000)return;let m;try{m=JSON.parse(event.data);}catch{return;}if(!m||typeof m!=='object'||Array.isArray(m))return;
     if(m.event==='phx_reply'&&m.topic==='phoenix'&&m.ref===heartbeatRef){heartbeatRef=null;return;}
     if(m.event==='phx_error'||m.event==='phx_close'){broken(ws);return;}
     if(!joined.has(m.topic)||m.join_ref&&m.join_ref!==joined.get(m.topic))return;
     if(m.event==='phx_reply'&&m.ref===joined.get(m.topic)){if(m.payload?.status!=='ok'){broken(ws);return;}ready.add(m.topic);if(ready.size===joined.size){clearTimeout(watchdog);failures=0;onStatus('');}return;}
     if(m.event==='broadcast'&&ready.has(m.topic)&&m.payload?.event==='move'){if(m.payload.payload?.kind==='changed'){if(Date.now()-invalidatedAt>500){invalidatedAt=Date.now();onSaved();}}else onMove(m.topic.slice(m.topic.lastIndexOf(':')+1),m.payload.payload);}
    };
    ws.onclose=ws.onerror=()=>broken(ws);
   }
   renew=setTimeout(()=>void connect(),40000);
  }catch{if(gen===generation){disconnect();onStatus('No se pudo conectar el arrastre en vivo. Reintentando…');schedule();}}
  finally{loading=false;if(!stopped&&state?.live&&gen!==generation)void connect();}
 }
 return {
  update(value,active){const next=active?value:null,scope=next?.live?.scope,changed=scope!==state?.live?.scope;state=next;if(!changed)return;generation++;clearTimeout(retry);retry=null;disconnect();onStatus('');if(scope){onStatus('Conectando movimiento en vivo…');void connect();}},
  publish(message){if(!session||!state?.live||state.live.scope!==session.scope)return;const topic=`realtime:${session.write}`;if(!ready.has(topic))return;
   // A 4 arrastres simultáneos, limita el fan-out de una mesa a ~64 eventos/s.
   const interval=Math.max(250,Math.ceil(1000*4*Math.max(1,state.live.writers.length-1)/64));
   if(message.phase==='move'&&performance.now()-lastSent<interval)return;lastSent=performance.now();send(topic,'broadcast',{type:'broadcast',event:'move',payload:message},joined.get(topic));},
  destroy(){stopped=true;generation++;clearTimeout(retry);disconnect();}
 };
}
