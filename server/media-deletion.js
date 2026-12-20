const {HttpError}=require('./security');
const {locked,storage}=require('./media-storage');
async function campaignReferences(db,id){return (await db.query(`SELECT 'Portada de campaña' AS name FROM vulkan_game.campaigns WHERE cover_image_id=$1
 UNION ALL SELECT title FROM vulkan_game.narrative_scenes WHERE image_id=$1
 UNION ALL SELECT 'Fondo publicado' FROM vulkan_game.narrative_state WHERE scene_image_id=$1
 UNION ALL SELECT 'Presentación publicada' FROM vulkan_game.narrative_state WHERE presentation_image_id=$1
 UNION ALL SELECT 'Mapa táctico' FROM vulkan_game.narrative_state WHERE map_image_id=$1
 UNION ALL SELECT name FROM vulkan_game.campaign_npcs WHERE image_id=$1
 UNION ALL SELECT name FROM vulkan_game.tactical_scenes WHERE image_id=$1`,[id])).rows.map(row=>row.name);}

async function prepareDeletion(db,{kind,id,campaignId=null,ownerId=null}){
 if(!id)return {media:null,portraitKept:false};
 const table=kind==='campaign'?'campaign_images':'portraits';
 const row=(await db.query(`SELECT * FROM vulkan_game.${table} WHERE id=$1`,[id])).rows[0];
 if(!row||row.state==='deleted')return {media:null,portraitKept:false};
 if(kind==='campaign'?row.campaign_id!==campaignId:row.owner_id!==ownerId)throw new HttpError(404,'Imagen no disponible.');
 const used=kind==='campaign'?(await campaignReferences(db,id)).length:(await db.query(`SELECT 1 FROM vulkan_game.personal_npcs WHERE portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_auth.users WHERE profile_portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.characters WHERE portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.campaign_npcs WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.requests WHERE state='pending' AND kind='join' AND payload->>'portrait'=$1::text UNION ALL SELECT 1 FROM vulkan_game.narrative_scenes WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.narrative_state WHERE presentation_personal_portrait_id=$1 LIMIT 1`,[id])).rowCount;
 if(used)return {media:null,portraitKept:true};
 await db.query(`UPDATE vulkan_game.${table} SET state='deleting' WHERE id=$1`,[id]);
 return {media:{kind,id,campaignId,ownerId},portraitKept:false};
}
async function finishDeletion(req,result,campaign){
 const item=result.media;if(!item)return result;
 await locked(req,true,async db=>{
  if(item.kind==='campaign')await campaign(db,req.user,item.campaignId,true,true);
  else if(req.user.id!==item.ownerId)throw new HttpError(404,'Retrato no disponible.');
  const table=item.kind==='campaign'?'campaign_images':'portraits';
  const row=(await db.query(`SELECT * FROM vulkan_game.${table} WHERE id=$1`,[item.id])).rows[0];
  if(!row||(item.kind==='campaign'?row.campaign_id!==item.campaignId:row.owner_id!==item.ownerId))throw new HttpError(404,'Imagen no disponible.');if(row.state==='deleted')return;
  if(row.state!=='deleting')throw new HttpError(409,'La imagen no está pendiente de eliminación.');
  const used=item.kind==='campaign'?(await campaignReferences(db,item.id)).length:(await db.query(`SELECT 1 FROM vulkan_game.personal_npcs WHERE portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_auth.users WHERE profile_portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.characters WHERE portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.campaign_npcs WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.requests WHERE state='pending' AND kind='join' AND payload->>'portrait'=$1::text UNION ALL SELECT 1 FROM vulkan_game.narrative_scenes WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.narrative_state WHERE presentation_personal_portrait_id=$1 LIMIT 1`,[item.id])).rowCount;
  if(used)throw new HttpError(409,'La imagen continúa en uso y no se ha eliminado.');
  const bucket=item.kind==='campaign'?'vulkan-campaign-images':'vulkan-portraits';
  const folder=item.kind==='campaign'?row.campaign_id:row.owner_id;
  await(await storage('DELETE',bucket,JSON.stringify({prefixes:[`${folder}/${row.id}.webp`]}),'application/json')).body?.cancel();
  await db.query(`UPDATE vulkan_game.${table} SET state='deleted' WHERE id=$1`,[item.id]);
 });
 return result;
}
module.exports={campaignReferences,prepareDeletion,finishDeletion};
