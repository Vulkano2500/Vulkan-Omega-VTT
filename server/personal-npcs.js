const R=require('./game-rules'),NPC=require('./npc-rules');
const {HttpError}=require('./security');
const missing=()=>new HttpError(404,'NPC personal no disponible.');
async function own(db,actor,id){const row=(await db.query('SELECT * FROM vulkan_game.personal_npcs WHERE id=$1 AND owner_id=$2',[R.id(id),actor.id])).rows[0];if(!row)throw missing();return row;}
async function links(db,actor,id){return (await db.query(`SELECT n.id,n.campaign_id,c.name AS campaign_name,n.approval_state,n.controller_id,n.version,c.archived
 FROM vulkan_game.campaign_npcs n JOIN vulkan_game.campaigns c ON c.id=n.campaign_id JOIN vulkan_game.members m ON m.campaign_id=c.id AND m.user_id=$2 WHERE n.personal_npc_id=$1 ORDER BY c.name`,[id,actor.id])).rows;}
async function request(db,actor,npc,campaignId,campaign){
 const c=await campaign(db,actor,campaignId,false,true);
 if((await db.query('SELECT 1 FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND personal_npc_id=$2',[c.id,npc.id])).rowCount)throw new HttpError(409,'Este NPC ya fue enviado a esa campaña. Cancela la solicitud pendiente o rechazada antes de volver a enviarlo.');
 if((await db.query("SELECT 1 FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND requested_by=$2 AND approval_state='pending'",[c.id,actor.id])).rowCount>=20)throw new HttpError(409,'Resuelve tus solicitudes pendientes antes de enviar más.');
 const id=(await db.query(`INSERT INTO vulkan_game.campaign_npcs(campaign_id,name,description,classification,personal_portrait_id,requested_by,approval_state,visible,personal_npc_id)
 VALUES($1,$2,$3,$4,$5,$6,'pending',false,$7) RETURNING id`,[c.id,npc.name,npc.description,npc.classification,npc.portrait_id,actor.id,npc.id])).rows[0].id;
 await db.query('INSERT INTO vulkan_game.campaign_npc_sheets(npc_id,sheet) VALUES($1,$2)',[id,JSON.stringify(npc.sheet)]);
 await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return id;
}
function install({route,campaign}){
 route('get','/personal-npcs',async(db,actor,req)=>{R.query(req,[]);const rows=(await db.query(`SELECT p.id,p.name,p.description,p.classification,p.portrait_id,p.version,
 EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs n WHERE n.personal_npc_id=p.id) AS attached FROM vulkan_game.personal_npcs p WHERE p.owner_id=$1 ORDER BY lower(p.name),p.id`,[actor.id])).rows;
  const attached=(await db.query(`SELECT n.personal_npc_id,n.id,n.campaign_id,c.name AS campaign_name,n.approval_state,n.controller_id,n.version,c.archived FROM vulkan_game.campaign_npcs n JOIN vulkan_game.personal_npcs p ON p.id=n.personal_npc_id JOIN vulkan_game.campaigns c ON c.id=n.campaign_id JOIN vulkan_game.members m ON m.campaign_id=c.id AND m.user_id=$1 WHERE p.owner_id=$1`,[actor.id])).rows;
  return {items:rows.map(n=>({...n,links:attached.filter(a=>a.personal_npc_id===n.id)}))};
 });
 route('get','/personal-npcs/:npcId',async(db,actor,req)=>{R.query(req,[]);const row=await own(db,actor,req.params.npcId);return {...row,links:await links(db,actor,row.id)};});
 route('post','/personal-npcs',async(db,actor,req)=>{
  const b=req.body;R.exact(b,['id','version','name','description','classification','portraitId','sheet','joinCampaignId']);
  if(!['pet','familiar'].includes(b.classification))throw new HttpError(400,'Solo puedes crear mascotas o familiares en tu biblioteca.');
  const name=R.text(b.name,'Nombre',80,true),description=R.text(b.description??'','Descripción',4000),sheet=NPC.sheet(b.sheet??{}),portrait=b.portraitId??null;
  if(portrait&&!(await db.query("SELECT 1 FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[R.id(portrait),actor.id])).rowCount)throw new HttpError(400,'Selecciona un retrato propio confirmado.');
  let row;if(b.id){const previous=await own(db,actor,b.id);R.checkVersion(previous,b.version);row=(await db.query('UPDATE vulkan_game.personal_npcs SET name=$2,description=$3,classification=$4,portrait_id=$5,sheet=$6,version=version+1 WHERE id=$1 RETURNING *',[previous.id,name,description,b.classification,portrait,JSON.stringify(sheet)])).rows[0];}
  else{if((await db.query('SELECT 1 FROM vulkan_game.personal_npcs WHERE owner_id=$1',[actor.id])).rowCount>=100)throw new HttpError(409,'Máximo 100 NPC personales por cuenta.');row=(await db.query('INSERT INTO vulkan_game.personal_npcs(owner_id,name,description,classification,portrait_id,sheet) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[actor.id,name,description,b.classification,portrait,JSON.stringify(sheet)])).rows[0];}
  const requested=b.joinCampaignId!==undefined&&b.joinCampaignId!==null?await request(db,actor,row,R.id(b.joinCampaignId),campaign):null;return {ok:true,id:row.id,...(requested?{requestId:requested}:{})};
 });
 route('post','/personal-npcs/:npcId/request',async(db,actor,req)=>{R.exact(req.body,['version','campaignId']);const row=await own(db,actor,req.params.npcId);R.checkVersion(row,req.body.version);return {ok:true,id:row.id,requestId:await request(db,actor,row,R.id(req.body.campaignId),campaign)};});
 route('post','/personal-npcs/:npcId/cancel-request',async(db,actor,req)=>{
  R.exact(req.body,['campaignId','version']);const row=await own(db,actor,req.params.npcId),c=await campaign(db,actor,req.body.campaignId,false,true);
  const n=(await db.query("SELECT * FROM vulkan_game.campaign_npcs WHERE personal_npc_id=$1 AND campaign_id=$2 AND requested_by=$3 AND approval_state IN('pending','rejected')",[row.id,c.id,actor.id])).rows[0];if(!n)throw missing();R.checkVersion(n,req.body.version);await db.query('DELETE FROM vulkan_game.campaign_npcs WHERE id=$1',[n.id]);await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:row.id};
 });
 route('post','/personal-npcs/:npcId/delete',async(db,actor,req)=>{
  R.exact(req.body,['version']);const row=await own(db,actor,req.params.npcId);R.checkVersion(row,req.body.version);
  if((await db.query('SELECT 1 FROM vulkan_game.campaign_npcs WHERE personal_npc_id=$1',[row.id])).rowCount)throw new HttpError(409,'El NPC conserva solicitudes o versiones de campaña. Cancela las pendientes o pide al GM retirar las versiones aprobadas antes de eliminarlo.');
  await db.query('DELETE FROM vulkan_game.personal_npcs WHERE id=$1',[row.id]);return {ok:true,id:row.id};
 });
}
module.exports={install};
