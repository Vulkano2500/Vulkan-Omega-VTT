const palette=require('../shared/chat-colors.json');
const {HttpError}=require('./security');
const playerColors=new Set(palette.players.map(color=>color.value));
async function authorStyle(db,campaign,actor){
 if(campaign.gm_id===actor.id)return {color:palette.gm,isGm:true};
 const member=(await db.query('SELECT chat_color FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2',[campaign.id,actor.id])).rows[0];
 if(!playerColors.has(member?.chat_color))throw new HttpError(409,'Elige tu color de la campaña antes de enviar mensajes o tirar dados.');
 return {color:member.chat_color,isGm:false};
}
async function chooseColor(db,campaign,actor,color){
 if(campaign.gm_id===actor.id)throw new HttpError(400,'El GM utiliza carmesí exclusivo.');
 if(!playerColors.has(color))throw new HttpError(400,'Selecciona uno de los ocho colores disponibles.');
 const member=(await db.query('SELECT chat_color FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2',[campaign.id,actor.id])).rows[0];
 if(!member)throw new HttpError(404,'No perteneces a esta campaña.');
 if(member.chat_color===color)return;
 if(member.chat_color)throw new HttpError(409,'Ya elegiste un color para esta campaña.');
 const occupied=await db.query('SELECT 1 FROM vulkan_game.members WHERE campaign_id=$1 AND chat_color=$2',[campaign.id,color]);
 if(occupied.rowCount)throw new HttpError(409,'Otro jugador acaba de reservar ese color. Elige otro.');
 await db.query('UPDATE vulkan_game.members SET chat_color=$3 WHERE campaign_id=$1 AND user_id=$2',[campaign.id,actor.id,color]);
}
module.exports={authorStyle,chooseColor};
