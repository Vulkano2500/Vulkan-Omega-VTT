const R=require('./game-rules'),E=require('./encounters');const {HttpError}=require('./security');
function install({route,campaign}){
 route('post','/campaigns/:id/companions/request',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['name','description','classification','portraitId']);
  if(!['pet','familiar'].includes(req.body.classification))throw new HttpError(400,'Solicita únicamente mascota o familiar.');
  const name=R.text(req.body.name,'Nombre',80,true),description=R.text(req.body.description??'','Descripción',4000),portrait=req.body.portraitId??null;
  if(portrait&&!(await db.query("SELECT 1 FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[R.id(portrait),actor.id])).rowCount)throw new HttpError(400,'Selecciona un retrato propio confirmado.');
  if((await db.query("SELECT 1 FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND requested_by=$2 AND approval_state='pending'",[c.id,actor.id])).rowCount>=20)throw new HttpError(409,'Resuelve tus solicitudes pendientes antes de crear más.');
  const id=(await db.query("INSERT INTO vulkan_game.campaign_npcs(campaign_id,name,description,classification,personal_portrait_id,requested_by,approval_state,visible) VALUES($1,$2,$3,$4,$5,$6,'pending',false) RETURNING id",[c.id,name,description,req.body.classification,portrait,actor.id])).rows[0].id;
  await db.query('INSERT INTO vulkan_game.campaign_npc_sheets(npc_id) VALUES($1)',[id]);await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id};
 });
 route('post','/campaigns/:id/companions/:npcId/resolve',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','approve']);
  const row=(await db.query("SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2 AND approval_state='pending'",[R.id(req.params.npcId),c.id])).rows[0];if(!row)throw new HttpError(404,'Solicitud no disponible.');R.checkVersion(row,req.body.version);
  if(typeof req.body.approve!=='boolean')throw new HttpError(400,'Decisión no válida.');
  if(!(await db.query('SELECT 1 FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2',[c.id,row.requested_by])).rowCount)throw new HttpError(409,'El solicitante ya no pertenece a la campaña.');
  if(req.body.approve)await E.assertCampaignGameplay(db,c.id);await db.query('UPDATE vulkan_game.campaign_npcs SET approval_state=$2,controller_id=$3,visible=$4,version=version+1 WHERE id=$1',[row.id,req.body.approve?'approved':'rejected',req.body.approve?row.requested_by:null,req.body.approve]);await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/companions/:npcId/control',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','controllerId']);const row=(await db.query("SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2 AND approval_state='approved' AND classification IN('pet','familiar')",[R.id(req.params.npcId),c.id])).rows[0];if(!row)throw new HttpError(404,'Criatura no disponible.');R.checkVersion(row,req.body.version);
  const controller=req.body.controllerId===null?null:R.id(req.body.controllerId);if(controller&&!(await db.query('SELECT 1 FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2',[c.id,controller])).rowCount)throw new HttpError(400,'El controlador debe ser miembro de la campaña.');if(controller)await E.assertCampaignGameplay(db,c.id);
  await db.query('UPDATE vulkan_game.campaign_npcs SET controller_id=$2,version=version+1 WHERE id=$1',[row.id,controller]);await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/companions/:npcId/cancel',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['version']);const row=(await db.query("SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2 AND requested_by=$3 AND approval_state IN('pending','rejected')",[R.id(req.params.npcId),c.id,actor.id])).rows[0];if(!row)throw new HttpError(404,'Solicitud no disponible.');R.checkVersion(row,req.body.version);await db.query('DELETE FROM vulkan_game.campaign_npcs WHERE id=$1',[row.id]);await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:row.id};
 });
}
module.exports={install};
