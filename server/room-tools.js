const {HttpError}=require('./security');
const R=require('./game-rules');
const E=require('./encounters');
const {locked}=require('./media-storage');
const {readyImage}=require('./campaign-images');
const unavailable=()=>new HttpError(404,'Contenido no disponible o sin permiso.');
async function roster(db,c,actor){
 const players=(await db.query(`SELECT ch.id,ch.owner_id,u.username,
   CASE WHEN ch.shared OR ch.owner_id=$2 OR $3 THEN ch.sheet->>'char_name' ELSE 'Personaje de '||u.username END AS name,
   CASE WHEN ch.shared OR ch.owner_id=$2 OR $3 THEN ch.portrait END AS portrait,
   (ch.owner_id=$2 OR $3) AS can_open
   FROM vulkan_game.characters ch JOIN vulkan_auth.users u ON u.id=ch.owner_id
   JOIN vulkan_game.members m ON m.user_id=ch.owner_id AND m.campaign_id=ch.campaign_id
   WHERE ch.campaign_id=$1 ORDER BY u.username,ch.id`,[c.id,actor.id,c.gm_id===actor.id])).rows;
 const npcs=(await db.query('SELECT * FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND ($2 OR visible) ORDER BY created_at,id',[c.id,c.gm_id===actor.id])).rows;
 return {players,npcs};
}
async function lobby(db,c,actor){
 const presence=await E.snapshot(db,c.id),list=await roster(db,c,actor);
 const waiting=presence.current?(await db.query(`SELECT DISTINCT l.user_id AS id,u.username FROM vulkan_game.lobby_connections l
   JOIN vulkan_auth.users u ON u.id=l.user_id JOIN vulkan_auth.access_sessions a ON a.sid_hash=l.sid_hash AND a.user_id=l.user_id
   JOIN vulkan_game.members m ON m.campaign_id=l.campaign_id AND m.user_id=l.user_id
   WHERE l.campaign_id=$1 AND l.encounter_id=$2 AND l.expires_at>clock_timestamp() AND u.active
   AND a.auth_version=u.auth_version AND a.last_activity>clock_timestamp()-interval '2 hours' ORDER BY u.username`,[c.id,presence.current.id])).rows:[];
 const people=new Map();
 for(const person of presence.people)people.set(person.id,{...person,waiting:false});
 for(const person of waiting)people.set(person.id,{...person,isGm:person.id===c.gm_id,waiting:true});
 return {campaign:{id:c.id,name:c.name,coverImageId:c.cover_image_id,isGm:c.gm_id===actor.id,archived:c.archived},session:presence.current,
  people:[...people.values()].map(person=>({...person,portrait:list.players.find(ch=>ch.owner_id===person.id&&ch.portrait)?.portrait??null})),gm:(await db.query('SELECT username FROM vulkan_auth.users WHERE id=$1',[c.gm_id])).rows[0].username};
}
function install({router,route,campaign}){
 router.get('/campaigns/:id/narrative/lobby',async(req,res)=>res.json(await locked(req,false,async db=>{
  R.query(req,[]);const c=await campaign(db,req.user,req.params.id);return lobby(db,c,req.user);
 })));
 route('post','/campaigns/:id/narrative/waiting',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['connectionId','encounterId','sequence','active']);
  const id=R.id(req.body.connectionId),session=await E.current(db,c.id);
  if(typeof req.body.active!=='boolean'||!Number.isSafeInteger(req.body.sequence)||req.body.sequence<1)throw new HttpError(400,'Presencia no válida.');
  if(!session||session.id!==R.id(req.body.encounterId))throw new HttpError(409,'La sesión cambió. Actualiza la antesala.');
  await db.query(`INSERT INTO vulkan_game.lobby_connections(campaign_id,connection_id,encounter_id,user_id,sid_hash,sequence,expires_at)
   VALUES($1,$2,$3,$4,$5,$6,clock_timestamp()+$7*interval '1 second') ON CONFLICT(campaign_id,connection_id) DO UPDATE
   SET encounter_id=EXCLUDED.encounter_id,sequence=EXCLUDED.sequence,expires_at=EXCLUDED.expires_at
   WHERE vulkan_game.lobby_connections.user_id=EXCLUDED.user_id AND vulkan_game.lobby_connections.sid_hash=EXCLUDED.sid_hash
   AND vulkan_game.lobby_connections.sequence<EXCLUDED.sequence`,[c.id,id,session.id,actor.id,actor.sessionHash,req.body.sequence,req.body.active?30:0]);
  if(req.body.sequence%100===1)await db.query("DELETE FROM vulkan_game.lobby_connections WHERE expires_at<clock_timestamp()-interval '1 day'");
  return {ok:true};
 },{idempotent:false});
 route('get','/campaigns/:id/narrative/notes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true);R.query(req,[]);
  await db.query('INSERT INTO vulkan_game.gm_notes(campaign_id,owner_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[c.id,actor.id]);
  return (await db.query('SELECT content,version FROM vulkan_game.gm_notes WHERE campaign_id=$1 AND owner_id=$2',[c.id,actor.id])).rows[0];
 });
 route('post','/campaigns/:id/narrative/notes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['content','version']);
  const content=R.text(req.body.content,'Notas privadas',30000);R.version(req.body.version);
  const row=await db.query('UPDATE vulkan_game.gm_notes SET content=$3,version=version+1 WHERE campaign_id=$1 AND owner_id=$2 AND version=$4 RETURNING version',[c.id,actor.id,content,req.body.version]);
  if(!row.rowCount)throw new HttpError(409,'Las notas cambiaron en otra pestaña. Conserva tu texto y recarga la versión guardada.');
  return {ok:true,version:row.rows[0].version};
 });
 route('post','/campaigns/:id/narrative/npcs',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['id','version','name','description','imageId','visible']);
  if(typeof req.body.visible!=='boolean')throw new HttpError(400,'Visibilidad no válida.');
  const name=R.text(req.body.name,'Nombre',80,true),description=R.text(req.body.description??'','Descripción',4000);await readyImage(db,c.id,req.body.imageId);
  if(req.body.id){
   const row=(await db.query('SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2',[R.id(req.body.id),c.id])).rows[0];if(!row)throw unavailable();R.checkVersion(row,req.body.version);
   // Cambiar un PNJ visible también publica cambios; en pausa solo se admiten borradores privados.
   if(row.visible||req.body.visible)await E.assertCampaignGameplay(db,c.id);
   await db.query('UPDATE vulkan_game.campaign_npcs SET name=$2,description=$3,image_id=$4,visible=$5,version=version+1 WHERE id=$1',[row.id,name,description,req.body.imageId,req.body.visible]);return {ok:true,id:row.id};
  }
  if(req.body.visible)await E.assertCampaignGameplay(db,c.id);
  const row=(await db.query('INSERT INTO vulkan_game.campaign_npcs(campaign_id,name,description,image_id,visible) VALUES($1,$2,$3,$4,$5) RETURNING id',[c.id,name,description,req.body.imageId,req.body.visible])).rows[0];return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/narrative/npcs/:npcId/delete',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version']);
  const row=(await db.query('SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2',[R.id(req.params.npcId),c.id])).rows[0];if(!row)throw unavailable();R.checkVersion(row,req.body.version);if(row.visible)await E.assertCampaignGameplay(db,c.id);
  await db.query('DELETE FROM vulkan_game.campaign_npcs WHERE id=$1',[row.id]);return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/narrative/board',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','mode','imageId','gridSize','gridVisible']);
  if(!['narrative','tactical'].includes(req.body.mode)||!Number.isInteger(req.body.gridSize)||req.body.gridSize<16||req.body.gridSize>200||typeof req.body.gridVisible!=='boolean')throw new HttpError(400,'Configuración de tablero no válida.');
  await readyImage(db,c.id,req.body.imageId);await db.query('INSERT INTO vulkan_game.narrative_state(campaign_id) VALUES($1) ON CONFLICT DO NOTHING',[c.id]);const row=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];R.checkVersion(row,req.body.version);
  if(!await E.current(db,c.id))throw new HttpError(409,'Inicia una sesión antes de cambiar de modo.');await E.assertCampaignGameplay(db,c.id);
  if(req.body.mode==='tactical'&&!req.body.imageId)throw new HttpError(400,'Selecciona una imagen de mapa antes de abrir Táctico.');
  await db.query('UPDATE vulkan_game.narrative_state SET mode=$2,map_image_id=$3,grid_size=$4,grid_visible=$5,version=version+1 WHERE campaign_id=$1',[c.id,req.body.mode,req.body.imageId,req.body.gridSize,req.body.gridVisible]);return {ok:true,id:c.id};
 });
}
module.exports={install,roster,lobby};
