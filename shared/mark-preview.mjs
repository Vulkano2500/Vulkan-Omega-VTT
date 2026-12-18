import {DRAW_COLORS,inBounds} from './tactical-geometry.mjs';
export function markPreview(state,writer,message){
 if(!state?.scene||!state.live?.writers.includes(writer)||message?.kind!=='mark'||!['move','cancel','saved'].includes(message.phase))return null;
 if(typeof message.dragId!=='string'||!/^[a-f0-9-]{36}$/.test(message.dragId)||!Number.isSafeInteger(message.seq)||message.seq<0)return null;
 const d=message.data;if(!d||!['freehand','line','circle','cone','rectangle','square','triangle'].includes(d.type)||!Array.isArray(d.points)||d.points.length<2||d.points.length>64||!d.points.every(p=>inBounds(p,state.scene.width,state.scene.height)))return null;
 if(!DRAW_COLORS.includes(d.color)||!Number.isFinite(d.width)||d.width<1||d.width>30||!Number.isFinite(d.angle)||d.angle<15||d.angle>180)return null;
 const id=typeof message.id==='string'&&/^[a-f0-9-]{36}$/.test(message.id)?message.id:null;
 return {kind:'mark',writer,dragId:message.dragId,seq:message.seq,phase:message.phase,id,data:{type:d.type,points:d.points.map(p=>({x:p.x,y:p.y})),width:d.width,color:d.color,angle:d.angle}};
}
export function sampledMark(data){
 const points=data.points;if(points.length<=64)return {...data,points:[...points]};
 return {...data,points:Array.from({length:64},(_,i)=>points[Math.round(i*(points.length-1)/63)])};
}
