const {authorStyle,chooseColor}=require('./chat-colors');
const {audience,chatTarget}=require('./chat-audience');
const {HttpError}=require('./security');const R=require('./game-rules');const E=require('./encounters');
const {roster}=require('./room-tools');const {locked}=require('./media-storage');const {readyImage}=require('./campaign-images');const {rollDice}=require('./dice');
function thread(value='campaign'){if(!['campaign','offrole'].includes(value))throw new HttpError(400,'Hilo de chat no válido.');return value;}
const unavailable=()=>new HttpError(404,'Contenido no disponible o sin permiso.');
const visible="(m.audience='campaign' OR m.author_id=$2 OR (m.audience IN('gm','private') AND m.recipient_id=$2))";
function cursor(value,zero=false){if(typeof value!=='string'||!/^\d{1,19}$/.test(value)||BigInt(value)>9223372036854775807n||(!zero&&BigInt(value)<1n))throw new HttpError(400,'Cursor de historial no válido.');return value;}
async function state(db,id){let row=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[id])).rows[0];if(!row){await db.query('INSERT INTO vulkan_game.narrative_state(campaign_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);row=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[id])).rows[0];}return row;}
async function revision(db,id){return (await db.query('UPDATE vulkan_game.narrative_state SET activity_revision=activity_revision+1 WHERE campaign_id=$1 RETURNING activity_revision',[id])).rows[0].activity_revision;}
async function playing(db,campaignId){const session=await E.current(db,campaignId);if(!session)throw new HttpError(409,'Inicia una sesión antes de publicar o enviar actividad.');return session;}
async function scene(db,campaignId,id){const row=(await db.query('SELECT * FROM vulkan_game.narrative_scenes WHERE id=$1 AND campaign_id=$2',[R.id(id),campaignId])).rows[0];if(!row)throw unavailable();return row;}
function install({router,route,campaign}) {
 router.get('/campaigns/:id/narrative',async(req,res)=>res.json(await locked(req,false,async db=>{
  const c=await campaign(db,req.user,req.params.id),query=R.query(req,['after','before','stateVersion','stateRole','thread']);
  if(query.after!==undefined&&query.before!==undefined)throw new HttpError(400,'Utiliza un único cursor de actividad.');
  if(query.stateVersion!==undefined)R.version(Number(query.stateVersion));
  if(query.stateRole!==undefined&&!['gm','member'].includes(query.stateRole))throw new HttpError(400,'Ámbito de estado no válido.');
  const s=await state(db,c.id),after=query.after===undefined?null:cursor(query.after,true),before=query.before===undefined?null:cursor(query.before);
  const channel=thread(query.thread),values=[c.id,req.user.id,channel];let suffix='ORDER BY m.id DESC LIMIT 50';
  if(after!==null){values.push(after);suffix='AND m.revision>$4::bigint ORDER BY m.revision ASC LIMIT 100';}
  else if(before!==null){values.push(before);suffix='AND m.id<$4::bigint ORDER BY m.id DESC LIMIT 50';}
  const messages=(await db.query(`SELECT m.*,u.username,u.profile_portrait,e.number AS session_number,recipient.username AS recipient_name FROM vulkan_game.chat_messages m JOIN vulkan_auth.users u ON u.id=m.author_id JOIN vulkan_game.encounters e ON e.id=m.encounter_id LEFT JOIN vulkan_auth.users recipient ON recipient.id=m.recipient_id
   WHERE m.campaign_id=$1 AND m.thread=$3 AND ${visible} ${suffix}`,values)).rows;
  const oldest=after===null?messages.at(-1)?.id:null;const hasOlder=oldest?Boolean((await db.query(`SELECT 1 FROM vulkan_game.chat_messages m WHERE m.campaign_id=$1 AND ${visible} AND m.thread=$3 AND m.id<$4::bigint LIMIT 1`,[c.id,req.user.id,channel,oldest])).rowCount):false;
  const next=after!==null&&messages.length===100?messages.at(-1).revision:s.activity_revision;
  const typing=(await db.query(`SELECT DISTINCT t.user_id,u.username FROM vulkan_game.chat_typing t JOIN vulkan_auth.users u ON u.id=t.user_id
   JOIN vulkan_auth.access_sessions a ON a.sid_hash=t.sid_hash AND a.user_id=u.id JOIN vulkan_game.members cm ON cm.user_id=u.id AND cm.campaign_id=t.campaign_id
   WHERE t.campaign_id=$1 AND t.thread=$3 AND t.user_id<>$2 AND t.expires_at>clock_timestamp() AND u.active AND a.auth_version=u.auth_version
   AND a.last_activity>clock_timestamp()-interval '2 hours' AND (t.audience='campaign' OR (t.audience IN('gm','private') AND t.recipient_id=$2))`,[c.id,req.user.id,channel])).rows;
  const session=await E.current(db,c.id);const colorMembers=(await db.query('SELECT u.id,u.username,u.active,u.profile_portrait AS portrait,m.chat_color AS "chatColor" FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 ORDER BY u.username',[c.id])).rows;const members=colorMembers.filter(member=>member.active).map(({id,username,chatColor,portrait})=>({id,username,chatColor,portrait}));
  return {campaign:{id:c.id,name:c.name,archived:c.archived,isGm:c.gm_id===req.user.id,coverImageId:c.cover_image_id,version:c.version,gmId:c.gm_id},
   state:Number(query.stateVersion)===s.version&&query.stateRole===(c.gm_id===req.user.id?'gm':'member')?null:{version:s.version,scene:s.scene,presentation:s.presentation,presentationRevision:s.presentation_revision,mode:s.mode,mapImageId:c.gm_id===req.user.id||s.mode==='tactical'?s.map_image_id:null,gridSize:s.grid_size,gridVisible:s.grid_visible},session:session?{id:session.id,number:session.number,state:session.state,version:session.version}:null,
   takenColors:colorMembers.map(member=>member.chatColor).filter(Boolean),members,messages:messages.map(m=>({id:m.id,system:m.is_system,authorId:m.is_system?null:m.author_id,username:m.is_system?'Sistema':m.username,authorPortrait:m.is_system?null:m.profile_portrait,character:m.character_name,audience:m.audience,recipientId:m.recipient_id,recipientName:m.recipient_name,
    authorColor:m.author_color,authorIsGm:m.author_is_gm,initiative:m.is_initiative,thread:m.thread,kind:m.kind,content:m.content,roll:m.roll,deleted:m.deleted,editedAt:m.edited_at,createdAt:m.created_at,version:m.version,revision:m.revision,sessionId:m.encounter_id,sessionNumber:m.session_number})),
   roster:await roster(db,c,req.user),cursor:next,older:hasOlder?oldest:null,typing};
 })));
 route('post','/campaigns/:id/narrative/color',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['color']);
  await chooseColor(db,c,actor,req.body.color);return {ok:true,id:c.id};
 });
 route('post','/campaigns/:id/narrative/mode',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','mode']);if(!['narrative','tactical'].includes(req.body.mode))throw new HttpError(400,'Modo no válido.');const s=await state(db,c.id);R.checkVersion(s,req.body.version);
  if(req.body.mode==='tactical'){if(await E.current(db,c.id))await E.assertCampaignGameplay(db,c.id);if(!s.map_image_id)throw new HttpError(409,'Prepara un mapa y muéstralo a la mesa primero.');await readyImage(db,c.id,s.map_image_id);}
  await db.query('UPDATE vulkan_game.narrative_state SET mode=$2,version=version+1 WHERE campaign_id=$1',[c.id,req.body.mode]);return {ok:true,id:c.id};
 });
 route('post','/campaigns/:id/cover',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','imageId']);R.checkVersion(c,req.body.version);
  await readyImage(db,c.id,req.body.imageId);await db.query('UPDATE vulkan_game.campaigns SET cover_image_id=$2,version=version+1 WHERE id=$1',[c.id,req.body.imageId]);return {ok:true,id:c.id};
 });
 route('get','/campaigns/:id/narrative/scenes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true);const query=R.query(req,['before','kind']);if(query.kind!==undefined&&!['scene','presentation'].includes(query.kind))throw new HttpError(400,'Tipo de preparación no válido.');const before=query.before===undefined?null:R.id(query.before);
  const rows=(await db.query(`SELECT * FROM vulkan_game.narrative_scenes WHERE campaign_id=$1 AND ($3::text IS NULL OR kind=$3)
   AND ($2::uuid IS NULL OR (created_at,id)<(SELECT created_at,id FROM vulkan_game.narrative_scenes WHERE id=$2 AND campaign_id=$1))
   ORDER BY created_at DESC,id DESC LIMIT 20`,[c.id,before,query.kind??null])).rows;
  return {items:rows,nextBefore:rows.length===20?rows.at(-1).id:null};
 });
 route('post','/campaigns/:id/narrative/scenes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['id','version','kind','title','description','imageId','npcId']);
  if(!['scene','presentation'].includes(req.body.kind))throw new HttpError(400,'Tipo de escena no válido.');
  let title=req.body.title,description=req.body.description??'',imageId=req.body.imageId,npcClassification=null,personalPortraitId=null;
  if(req.body.npcId){
   if(req.body.kind!=='presentation')throw new HttpError(400,'Un NPC se presenta como handout.');
   const npc=(await db.query("SELECT name,description,image_id,personal_portrait_id,classification FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2 AND approval_state='approved'",[R.id(req.body.npcId),c.id])).rows[0];if(!npc)throw unavailable();
   title=npc.name;description=npc.description;imageId=npc.image_id;npcClassification=npc.classification;personalPortraitId=npc.personal_portrait_id;
  }
  R.text(title,'Título',120,true);R.text(description,'Descripción',4000);await readyImage(db,c.id,imageId);
  let id;
  if(req.body.id){const old=await scene(db,c.id,req.body.id);R.checkVersion(old,req.body.version);id=old.id;if(req.body.npcId===undefined){npcClassification=old.npc_classification;personalPortraitId=old.personal_portrait_id;}
   await db.query('UPDATE vulkan_game.narrative_scenes SET title=$2,description=$3,image_id=$4,kind=$5,npc_classification=$6,personal_portrait_id=$7,version=version+1 WHERE id=$1',[id,title,description,imageId,req.body.kind,npcClassification,personalPortraitId]);
  }else id=(await db.query('INSERT INTO vulkan_game.narrative_scenes(campaign_id,kind,title,description,image_id,npc_classification,personal_portrait_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[c.id,req.body.kind,title,description,imageId,npcClassification,personalPortraitId])).rows[0].id;
  return {ok:true,id};
 });
 route('post','/campaigns/:id/narrative/publish',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version','sceneId','target']);const s=await state(db,c.id);R.checkVersion(s,req.body.version);
  const session=await playing(db,c.id);await E.assertCampaignGameplay(db,c.id);
  if(!['scene','presentation'].includes(req.body.target))throw new HttpError(400,'Destino no válido.');
  let row=null;if(req.body.sceneId!==null){row=await scene(db,c.id,req.body.sceneId);if(row.kind!==req.body.target)throw new HttpError(400,'El tipo de escena no coincide con el destino.');await readyImage(db,c.id,row.image_id);}
  const snapshot=row?JSON.stringify({id:row.id,title:row.title,description:row.description,imageId:row.image_id,personalPortraitId:row.personal_portrait_id,...(row.npc_classification?{npcClassification:row.npc_classification}: {})}):null;
  if(req.body.target==='scene')await db.query('UPDATE vulkan_game.narrative_state SET scene_id=$2,scene_image_id=$3,scene=$4,version=version+1 WHERE campaign_id=$1',[c.id,row?.id??null,row?.image_id??null,snapshot]);
  else await db.query('UPDATE vulkan_game.narrative_state SET presentation_id=$2,presentation_image_id=$3,presentation=$4,presentation_personal_portrait_id=$5,presentation_revision=presentation_revision+1,version=version+1 WHERE campaign_id=$1',[c.id,row?.id??null,row?.image_id??null,snapshot,row?.personal_portrait_id??null]);
  return {ok:true,id:c.id,encounterId:session.id};
 });
 route('post','/campaigns/:id/narrative/scenes/:sceneId/delete',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['version']);const row=await scene(db,c.id,req.params.sceneId);R.checkVersion(row,req.body.version);
  const s=await state(db,c.id);if(s.scene_id===row.id||s.presentation_id===row.id)throw new HttpError(409,'Retira la escena publicada antes de eliminarla.');
  await db.query('DELETE FROM vulkan_game.narrative_scenes WHERE id=$1',[row.id]);return {ok:true,id:row.id};
 });
 for(const kind of ['text','roll'])route('post',`/campaigns/:id/narrative/${kind}`,async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,kind==='text'?['content','audience','recipientId','characterId','npcId','thread']:['formula','audience','recipientId','characterId','npcId','thread']);
  const channel=thread(req.body.thread);if(kind==='roll'&&channel!=='campaign')throw new HttpError(400,'Los dados solo se publican en Campaña.');const session=await playing(db,c.id);if(kind==='roll')await E.assertCampaignGameplay(db,c.id);await state(db,c.id);
  const count=(await db.query("SELECT count(*)::int AS n FROM vulkan_game.chat_messages WHERE author_id=$1 AND created_at>clock_timestamp()-interval '10 seconds'",[actor.id])).rows[0].n;
  if(count>=20)throw new HttpError(429,'Espera unos segundos antes de enviar más actividad.');
  const {group,recipient}=await chatTarget(db,c,actor,req.body.audience,req.body.recipientId);let name='';if(req.body.npcId&&req.body.characterId)throw new HttpError(400,'Selecciona una sola identidad para el mensaje.');
  if(req.body.npcId){const npc=(await db.query("SELECT *, 'npc' AS kind FROM vulkan_game.campaign_npcs WHERE id=$1 AND campaign_id=$2 AND approval_state='approved'",[R.id(req.body.npcId),c.id])).rows[0];if(!npc||!require('./tactical-rules').controlsTarget(npc,actor,c.gm_id===actor.id))throw unavailable();name=npc.name;}
  if(req.body.characterId){const ch=(await db.query("SELECT sheet->>'char_name' AS name FROM vulkan_game.characters WHERE id=$1 AND (owner_id=$2 OR $4) AND campaign_id=$3",[R.id(req.body.characterId),actor.id,c.id,c.gm_id===actor.id])).rows[0];if(!ch)throw unavailable();name=ch.name;}
  const content=kind==='text'?R.text(req.body.content,'Mensaje',4000,true):'';const roll=kind==='roll'?rollDice(req.body.formula):null;
  const style=await authorStyle(db,c,actor);const rev=await revision(db,c.id);const id=(await db.query(`INSERT INTO vulkan_game.chat_messages(campaign_id,encounter_id,author_id,character_name,audience,recipient_id,kind,content,roll,revision,author_color,author_is_gm,thread)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,[c.id,session.id,actor.id,name,group,recipient,kind,content,roll?JSON.stringify(roll):null,rev,style.color,style.isGm,channel])).rows[0].id;
  return {ok:true,id};
 });
 for(const action of ['edit','delete'])route('post',`/campaigns/:id/narrative/messages/:messageId/${action}`,async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,action==='edit'?['version','content']:['version']);
  const row=(await db.query(`SELECT m.* FROM vulkan_game.chat_messages m WHERE m.campaign_id=$1 AND ${visible} AND m.id=$3::bigint`,[c.id,actor.id,cursor(req.params.messageId)])).rows[0];if(!row)throw unavailable();
  if(row.is_system||row.kind!=='text'||row.deleted)throw new HttpError(409,'Esta entrada no se puede editar ni eliminar.');
  if(row.author_id!==actor.id && (action==='edit'||c.gm_id!==actor.id))throw unavailable();R.checkVersion(row,req.body.version);await state(db,c.id);const rev=await revision(db,c.id);
  if(action==='edit')await db.query('UPDATE vulkan_game.chat_messages SET content=$2,edited_at=clock_timestamp(),version=version+1,revision=$3 WHERE id=$1',[row.id,R.text(req.body.content,'Mensaje',4000,true),rev]);
  else await db.query("UPDATE vulkan_game.chat_messages SET content='',deleted=true,version=version+1,revision=$2 WHERE id=$1",[row.id,rev]);
  return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/narrative/typing',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['connectionId','sequence','active','audience','recipientId','thread']);R.id(req.body.connectionId);
  if(!Number.isSafeInteger(req.body.sequence)||req.body.sequence<1||typeof req.body.active!=='boolean')throw new HttpError(400,'Señal de escritura no válida.');
  const channel=thread(req.body.thread),{group,recipient}=await chatTarget(db,c,actor,req.body.audience,req.body.recipientId);await playing(db,c.id);
  await db.query(`INSERT INTO vulkan_game.chat_typing(campaign_id,connection_id,user_id,sid_hash,audience,recipient_id,sequence,thread,expires_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,$10,clock_timestamp()+$8*interval '1 second') ON CONFLICT(campaign_id,connection_id) DO UPDATE
   SET thread=EXCLUDED.thread,audience=EXCLUDED.audience,recipient_id=EXCLUDED.recipient_id,sequence=EXCLUDED.sequence,expires_at=EXCLUDED.expires_at,updated_at=clock_timestamp()
   WHERE vulkan_game.chat_typing.user_id=EXCLUDED.user_id AND vulkan_game.chat_typing.sid_hash=EXCLUDED.sid_hash
   AND vulkan_game.chat_typing.sequence<EXCLUDED.sequence AND (NOT $9 OR vulkan_game.chat_typing.expires_at<=clock_timestamp() OR vulkan_game.chat_typing.updated_at<clock_timestamp()-interval '2 seconds')`,
  [c.id,req.body.connectionId,actor.id,actor.sessionHash,group,recipient,req.body.sequence,req.body.active?8:0,req.body.active,channel]);
  if(req.body.sequence%100===1)await db.query("DELETE FROM vulkan_game.chat_typing WHERE expires_at<clock_timestamp()-interval '1 day'");
  return {ok:true};
 },{idempotent:false});
}
module.exports={install,cursor,audience};
