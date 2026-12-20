const R=require('./game-rules');
const {HttpError}=require('./security');
const CLASSIFICATIONS=['ally','enemy','common','pet','familiar'];
function classification(value){
 if(!CLASSIFICATIONS.includes(value))throw new HttpError(400,'Clasificación de NPC no válida.');
 return value;
}
function sheet(value){
 R.object(value);const {proficiency_bonus,...rest}=value;const result=R.sheetPatch(rest);
 if(proficiency_bonus!==undefined){if(!Number.isSafeInteger(proficiency_bonus)||proficiency_bonus<0||proficiency_bonus>20)throw new HttpError(400,'Competencia: utiliza un entero entre 0 y 20.');result.proficiency_bonus=proficiency_bonus;}
 if(Buffer.byteLength(JSON.stringify(result))>100000)throw new HttpError(400,'La ficha de NPC supera 100 KB.');
 if('hp_current' in result&&'hp_max' in result&&result.hp_current>result.hp_max)throw new HttpError(400,'Los PG actuales superan los máximos.');
 for(let level=1;level<=9;level++){
  const used=result[`slot${level}_used`],total=result[`slot${level}_total`];
  if(used!==undefined&&total!==undefined&&used>total)throw new HttpError(400,'Los espacios gastados superan los totales.');
  const names=(result[`spells${level}`]||'').split('\n');
  if([...(result[`prepared${level}`]||'')].some((flag,index)=>flag==='1'&&!names[index]?.trim()))throw new HttpError(400,'Un conjuro preparado necesita nombre.');
 }
 return result;
}
function view(row,isGm,includeSheet=false,actorId=null){
 const {id,campaign_id,name,description,image_id,visible,version,classification,personal_portrait_id,controller_id,requested_by,approval_state}=row;const controlled=controller_id===actorId&&approval_state==='approved'&&['ally','enemy','common','pet','familiar'].includes(classification);
 return {id,campaign_id,name,description,image_id,visible,version,classification,personal_portrait_id,controller_id,requested_by,approval_state,can_open:isGm||controlled,...((isGm||controlled)&&includeSheet?{sheet:row.sheet}: {})};
}
module.exports={classification,sheet,view};
