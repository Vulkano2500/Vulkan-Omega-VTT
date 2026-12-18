const {HttpError}=require('./security');const R=require('./game-rules');
function audience(value){if(!['campaign','gm','self','private'].includes(value))throw new HttpError(400,'Audiencia no válida.');return value;}
async function chatTarget(db,c,actor,value,recipientId){
 const group=audience(value);
 if(group!=='private'){
  if(recipientId!==undefined&&recipientId!==null)throw new HttpError(400,'Selecciona un destinatario únicamente para un mensaje privado.');
  return {group,recipient:group==='gm'?c.gm_id:null};
 }
 const id=R.id(recipientId);if(id===actor.id)throw new HttpError(400,'Para escribirte a ti mismo selecciona Solo yo.');
 const valid=await db.query('SELECT u.id FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND m.user_id=$2 AND u.active',[c.id,id]);
 if(!valid.rowCount)throw new HttpError(404,'El destinatario ya no está disponible en esta campaña.');
 return {group,recipient:id};
}
module.exports={audience,chatTarget};
