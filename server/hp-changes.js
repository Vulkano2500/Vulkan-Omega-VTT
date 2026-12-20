const R=require('./game-rules'),E=require('./encounters');const {HttpError}=require('./security');
function changeHp({hp,maxHp,tempHp=0},action,amount){
 hp=hp??maxHp;tempHp=tempHp??0;
 if(!Number.isSafeInteger(amount)||amount<1||amount>99999||!['damage','heal','temp'].includes(action))throw new HttpError(400,'Usa una cantidad entera entre 1 y 99999.');
 if(!Number.isSafeInteger(maxHp)||maxHp<=0||!Number.isSafeInteger(hp)||hp<0||hp>maxHp||!Number.isSafeInteger(tempHp)||tempHp<0)throw new HttpError(400,'Define primero los PG máximos y actuales en la ficha.');
 if(action==='damage'){const absorbed=Math.min(tempHp,amount);return {hp:Math.max(0,hp-(amount-absorbed)),tempHp:tempHp-absorbed};}
 if(action==='heal')return {hp:Math.min(maxHp,hp+amount),tempHp};
 if(tempHp+amount>99999)throw new HttpError(400,'Los PG temporales no pueden superar 99999.');return {hp,tempHp:tempHp+amount};
}
function install({route,campaign,targets}){
 route('post','/campaigns/:id/tactical/hp-change',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true),b=req.body;R.exact(b,['kind','targetId','version','action','amount','sceneId']);
  const session=await E.current(db,c.id);if(!session)throw new HttpError(409,'Inicia una sesión para modificar PG.');await E.assertCampaignGameplay(db,c.id);
  const target=(await targets(db,c,actor)).find(t=>t.kind===b.kind&&t.id===R.id(b.targetId));if(!target?.canControl)throw new HttpError(404,'Ficha no disponible.');R.checkVersion(target,b.version);
  const token=(await db.query(`SELECT t.visible FROM vulkan_game.tactical_tokens t JOIN vulkan_game.narrative_state s ON s.active_tactical_scene_id=t.scene_id AND s.campaign_id=t.campaign_id WHERE t.campaign_id=$1 AND t.scene_id=$2 AND s.mode='tactical' AND (t.character_id=$3 OR t.npc_id=$3)`,[c.id,R.id(b.sceneId),target.id])).rows[0];if(!token||!token.visible&&c.gm_id!==actor.id)throw new HttpError(404,'Ficha no disponible en el tablero activo.');
  const next=changeHp(target,b.action,b.amount),patch=JSON.stringify({hp_current:next.hp,hp_temp:next.tempHp});
  if(target.kind==='character')await db.query('UPDATE vulkan_game.characters SET sheet=sheet||$2::jsonb,version=version+1 WHERE id=$1',[target.id,patch]);
  else{await db.query('UPDATE vulkan_game.campaign_npc_sheets SET sheet=sheet||$2::jsonb WHERE npc_id=$1',[target.id,patch]);await db.query('UPDATE vulkan_game.campaign_npcs SET version=version+1 WHERE id=$1',[target.id]);}
  if(b.action!=='temp'){
   await db.query('INSERT INTO vulkan_game.narrative_state(campaign_id) VALUES($1) ON CONFLICT DO NOTHING',[c.id]);
   const revision=(await db.query('UPDATE vulkan_game.narrative_state SET activity_revision=activity_revision+1 WHERE campaign_id=$1 RETURNING activity_revision',[c.id])).rows[0].activity_revision;
   const applied=b.action==='heal'?next.hp-(target.hp??target.maxHp):b.amount,content=b.action==='damage'?`${target.name} recibió ${applied} puntos de daño.`:`${target.name} se curó ${applied} puntos.`;
   // Un token oculto no anuncia su existencia a los jugadores.
   await db.query(`INSERT INTO vulkan_game.chat_messages(campaign_id,encounter_id,author_id,audience,kind,content,revision,author_color,author_is_gm,is_system) VALUES($1,$2,$3,$4,'text',$5,$6,'#b5afa6',false,true)`,[c.id,session.id,actor.id,token.visible&&target.visible?'campaign':'self',content,revision]);
  }
  await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:target.id};
 });
}
module.exports={changeHp,install};
