export const DICE_FACES=Object.freeze([4,6,8,10,12,20,100]);
export function dieFormula(faces){
 if(!DICE_FACES.includes(faces))throw new Error('Dado no disponible.');
 return `1d${faces}`;
}
export function roomActivity({loaded=false,archived=false,session=null,joined=false,online=true,pending=false,isGm=false}={}){
 const blocked=(message,action=null)=>({canChat:false,canRoll:false,message,action});
 if(!loaded)return blocked('Comprobando el estado de la sesión…');
 if(archived)return blocked('Campaña archivada: el chat está en modo consulta.');
 if(pending)return blocked('Hay una operación sin confirmar. Espera o usa Reintentar; conservamos tu borrador.');
 if(!online)return blocked('Sin conexión. Conservamos tu mensaje hasta que puedas reconectarte.');
 if(!session)return blocked(isGm?'No hay sesión abierta. Inicia una sesión para enviar mensajes y lanzar dados.':'El GM debe iniciar una sesión para poder enviar mensajes y lanzar dados.',isGm?'start':null);
 if(!joined)return blocked('Entra o reconecta a esta sesión para enviar mensajes y lanzar dados.','join');
 return {canChat:true,canRoll:session.state!=='paused',message:session.state==='paused'?'Sesión en pausa: puedes enviar texto; las tiradas esperan a que el GM reanude.':'Enter para enviar · Shift+Enter para un salto de línea.',action:null};
}
export function sendsChat(event){return event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&event.keyCode!==229;}

export function isRoomChatVisible({minimized=false,minimizedChat=false,chatHidden=false,compact=false,panelCollapsed=false}={}){
 if(minimized)return minimizedChat;
 return !chatHidden&&(!compact||panelCollapsed);
}

export function roomPanelAction({current,requested,collapsed=false,minimized=false}){
 return current===requested&&!collapsed&&!minimized?'close':'open';
}
