// El canal autentica al emisor; el cuerpo nunca decide su identidad ni permisos.
export function tokenPreview(state,writer,message){
 if(!state?.scene||!state.live?.writers.includes(writer)||!message||typeof message!=='object')return null;
 const t=state.tokens.find(t=>t.id===message.id),entity=t&&state.targets.find(e=>e.id===(t.character_id||t.npc_id)&&e.kind===(t.character_id?'character':'npc'));
 if(!t?.visible||!entity?.visible||writer!==state.live.gmId&&writer!==entity.controllerId)return null;
 if(message.version!==t.version||!Number.isSafeInteger(message.seq)||message.seq<0||typeof message.dragId!=='string'||!/^[a-f0-9-]{36}$/.test(message.dragId)||!['move','cancel','saved'].includes(message.phase))return null;
 if(!Number.isFinite(message.x)||!Number.isFinite(message.y)||message.x<0||message.x>state.scene.width||message.y<0||message.y>state.scene.height)return null;
 return {id:t.id,x:message.x,y:message.y,version:t.version,seq:message.seq,dragId:message.dragId,phase:message.phase,writer};
}
