const R=require('./game-rules');const {HttpError}=require('./security');
function number(value,min,max,label){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new HttpError(400,`${label}: valor fuera de límites.`);return value;}
function point(value,width,height){R.exact(value,['x','y']);return {x:number(value.x,0,width,'X'),y:number(value.y,0,height,'Y')};}
function mark(value,scene,isGm){
 R.exact(value,['type','points','color','width','angle']);const types=['freehand','line','circle','cone','rectangle','square','triangle','reveal','cover'];
 if(!types.includes(value.type)||!Array.isArray(value.points)||value.points.length<2||value.points.length>512)throw new HttpError(400,'Trazo no válido.');
 if(['reveal','cover'].includes(value.type)&&!isGm)throw new HttpError(404,'Herramienta no disponible.');
 if(!['#ef6547','#f4cf86','#70b4fa','#75dca6','#bc92ff','#f4eee6'].includes(value.color))throw new HttpError(400,'Color no válido.');
 return {type:value.type,points:value.points.map(p=>point(p,scene.width,scene.height)),color:value.color,width:number(value.width,1,['reveal','cover'].includes(value.type)?512:30,'Grosor'),angle:number(value.angle,15,180,'Ángulo')};
}
function controlsTarget(row,actor,isGm){return isGm||row.kind==='character'&&row.owner_id===actor.id||row.kind==='npc'&&row.controller_id===actor.id&&row.approval_state==='approved'&&['ally','enemy','common','pet','familiar'].includes(row.classification);}
function canPrepareScene(isGm,mode,activeId,sceneId,hasSession){return isGm&&(!hasSession||mode!=='tactical'||activeId!==sceneId);}
module.exports={number,point,mark,controlsTarget,canPrepareScene};
