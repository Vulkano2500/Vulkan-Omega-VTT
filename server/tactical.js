const R=require('./game-rules'),E=require('./encounters'),T=require('./tactical-rules');
const {HttpError}=require('./security');const {storage}=require('./media-storage');const {readyImage}=require('./campaign-images');
const realtime=require('./tactical-realtime');
const {healthInfo}=require('./token-health');
const missing=()=>new HttpError(404,'Escena o elemento no disponible.');
async function geometry(db,campaignId,imageId){
 await readyImage(db,campaignId,imageId);const row=(await db.query('SELECT * FROM vulkan_game.campaign_images WHERE id=$1',[imageId])).rows[0];
 if(row.width&&row.height)return row;
 const bytes=Buffer.from(await(await storage('GET',`authenticated/vulkan-campaign-images/${campaignId}/${imageId}.webp`)).arrayBuffer());
 const metadata=await require('sharp')(bytes,{limitInputPixels:4096*4096}).metadata();
 if(!metadata.width||!metadata.height||metadata.width>4096||metadata.height>4096)throw new HttpError(400,'Mapa fuera de límites.');
 await db.query('UPDATE vulkan_game.campaign_images SET width=$2,height=$3 WHERE id=$1',[imageId,metadata.width,metadata.height]);return {...row,width:metadata.width,height:metadata.height};
}
async function scene(db,c,actor,id){
 const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
 if(!id)id=ns?.active_tactical_scene_id;if(!id)return null;
 if(c.gm_id!==actor.id&&(ns?.mode!=='tactical'||id!==ns?.active_tactical_scene_id))throw missing();
 const row=(await db.query('SELECT * FROM vulkan_game.tactical_scenes WHERE id=$1 AND campaign_id=$2',[R.id(id),c.id])).rows[0];if(!row)throw missing();
 if(!row.width||!row.height){const image=await geometry(db,c.id,row.image_id);row.width=image.width;row.height=image.height;await db.query('UPDATE vulkan_game.tactical_scenes SET width=$2,height=$3 WHERE id=$1',[row.id,row.width,row.height]);}return row;
}
async function editable(db,c,actor,s){
 if(c.archived)throw new HttpError(409,'La campaña está archivada.');if(!s)throw missing();
 const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
 const live=await E.current(db,c.id);if(T.canPrepareScene(c.gm_id===actor.id,ns?.mode,ns?.active_tactical_scene_id,s.id,Boolean(live)))return;
 if(!live)throw new HttpError(409,'Inicia una sesión antes de modificar el tablero activo.');await E.assertCampaignGameplay(db,c.id);
}
async function touch(db,id){return (await db.query('UPDATE vulkan_game.tactical_scenes SET version=version+1 WHERE id=$1 RETURNING version',[id])).rows[0].version;}
async function targets(db,c,actor){
 const gm=c.gm_id===actor.id;
 const pcs=(await db.query(`SELECT ch.id,ch.owner_id,ch.version,ch.shared,ch.portrait,u.username,
 jsonb_build_object('char_name',ch.sheet->>'char_name','class_level',ch.sheet->>'class_level','hp_current',ch.sheet->'hp_current','hp_max',ch.sheet->'hp_max','hp_temp',ch.sheet->'hp_temp') AS sheet
 FROM vulkan_game.characters ch JOIN vulkan_game.members m ON m.campaign_id=ch.campaign_id AND m.user_id=ch.owner_id JOIN vulkan_auth.users u ON u.id=ch.owner_id WHERE ch.campaign_id=$1`,[c.id])).rows;
 const npcs=(await db.query(`SELECT n.id,n.name,n.image_id,n.personal_portrait_id,n.controller_id,n.approval_state,n.classification,n.visible,n.version,
 jsonb_build_object('class_level',s.sheet->>'class_level','hp_current',s.sheet->'hp_current','hp_max',s.sheet->'hp_max','hp_temp',s.sheet->'hp_temp') AS sheet
 FROM vulkan_game.campaign_npcs n LEFT JOIN vulkan_game.campaign_npc_sheets s ON s.npc_id=n.id WHERE n.campaign_id=$1 AND n.approval_state='approved' AND ($2 OR n.visible OR n.controller_id=$3)`,[c.id,gm,actor.id])).rows;
 return [...pcs.map(row=>({...row,kind:'character',classification:'character'})),...npcs.map(row=>({...row,kind:'npc'}))].map(row=>{
  const control=T.controlsTarget(row,actor,gm),known=true;
  return {id:row.id,kind:row.kind,classification:row.classification,version:row.version,name:row.kind==='character'?(known?row.sheet.char_name:`Personaje de ${row.username}`):row.name,
   portrait:known?(row.kind==='character'?(row.portrait?{scope:'personal',id:row.portrait}:null):row.image_id?{scope:'campaign',id:row.image_id}:row.personal_portrait_id?{scope:'personal',id:row.personal_portrait_id}:null):null,
   controllerId:row.kind==='character'?row.owner_id:row.controller_id,canControl:control,isOwner:row.kind==='character'?row.owner_id===actor.id:row.controller_id===actor.id,visible:row.kind==='character'||row.visible,
   ...healthInfo(row.sheet,control),...(control?{classLevel:row.sheet.class_level||''}: {})};
 });
}
async function compatibleBoard(db,c,body){
 if(!body.imageId)return;let s=(await db.query('SELECT * FROM vulkan_game.tactical_scenes WHERE campaign_id=$1 AND image_id=$2 AND id=(SELECT active_tactical_scene_id FROM vulkan_game.narrative_state WHERE campaign_id=$1)',[c.id,body.imageId])).rows[0];
 if(!s)s=(await db.query('SELECT * FROM vulkan_game.tactical_scenes WHERE campaign_id=$1 AND image_id=$2 ORDER BY created_at,id LIMIT 1',[c.id,body.imageId])).rows[0];
 if(!s)s=(await db.query('INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,grid_size,grid_visible) VALUES($1,$2,$3,$4,$5) RETURNING *',[c.id,'Mapa',body.imageId,body.gridSize,body.gridVisible])).rows[0];
 else await db.query('UPDATE vulkan_game.tactical_scenes SET grid_size=$2,grid_visible=$3,version=version+1 WHERE id=$1',[s.id,body.gridSize,body.gridVisible]);
 await db.query('UPDATE vulkan_game.narrative_state SET active_tactical_scene_id=$2 WHERE campaign_id=$1',[c.id,s.id]);
}
function install({route,campaign}){
 require('./hp-changes').install({route,campaign,targets});
 require('./eraser').install({route,campaign,scene,editable,touch});
 require('./scene-preparation').install({route,campaign,scene,geometry,targets});
 route('get','/campaigns/:id/tactical/realtime',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id),query=R.query(req,['sceneId']);
  const s=await scene(db,c,actor,query.sceneId);
  return realtime.credentials(await realtime.descriptor(db,c,s),actor);
 });
 route('get','/campaigns/:id/tactical',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id),query=R.query(req,['sceneId','stamp']),gm=c.gm_id===actor.id;
  const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
  if(!gm&&ns?.mode!=='tactical')return {scene:null,scenes:[],targets:[],tokens:[],marks:[],isGm:false};
  const s=await scene(db,c,actor,query.sceneId);const list=gm?(await db.query('SELECT id,name,image_id,version,next_scene_id FROM vulkan_game.tactical_scenes WHERE campaign_id=$1 ORDER BY created_at,id',[c.id])).rows:[];
  const entities=await targets(db,c,actor),allowed=new Map(entities.map(t=>[`${t.kind}:${t.id}`,t]));
  const members=gm?(await db.query('SELECT m.user_id AS id,u.username FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 ORDER BY u.username',[c.id])).rows:[];
  const live=await realtime.descriptor(db,c,s);
  const base={live,members,isGm:gm,archived:c.archived,activeSceneId:ns?.active_tactical_scene_id??null,scene:s,scenes:list,targets:entities};
  const stamp=require('node:crypto').createHash('sha256').update(JSON.stringify(base)).digest('hex');
  if(query.stamp===stamp)return {unchanged:true};
  const tokens=s?(await db.query('SELECT * FROM vulkan_game.tactical_tokens WHERE scene_id=$1 AND ($2 OR visible)',[s.id,gm])).rows.filter(row=>allowed.has(`${row.character_id?'character':'npc'}:${row.character_id||row.npc_id}`)):[];
  const marks=s?(await db.query('SELECT * FROM vulkan_game.tactical_marks WHERE scene_id=$1 ORDER BY revision,id',[s.id])).rows:[];
  return {...base,stamp,tokens,marks:marks.map(m=>({id:m.id,kind:m.kind,data:m.data,revision:m.revision,canDelete:gm||m.owner_id===actor.id}))};
 });
 route('post','/campaigns/:id/tactical/scenes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['id','version','name','imageId','gridSize','gridType','gridVisible','snap','metersPerCell','gridLineWidth','gridColor']);
  const body=req.body;body.gridColor??='#ffffff';if(typeof body.gridColor!=='string'||!/^#[0-9a-f]{6}$/i.test(body.gridColor))throw new HttpError(400,'Color de cuadrícula no válido.');body.gridLineWidth??=1;T.number(body.gridLineWidth,.5,6,'Grosor de cuadrícula');R.text(body.name,'Nombre de escena',100,true);T.number(body.gridSize,16,200,'Casilla');T.number(body.metersPerCell,.1,1000,'Metros por casilla');
  if(!Number.isInteger(body.gridSize)||!['square','hex'].includes(body.gridType)||typeof body.gridVisible!=='boolean'||typeof body.snap!=='boolean')throw new HttpError(400,'Cuadrícula no válida.');
  const image=await geometry(db,c.id,R.id(body.imageId));let id;
  if(body.id){const old=await scene(db,c,actor,body.id);R.checkVersion(old,body.version);await editable(db,c,actor,old);if(old.image_id!==body.imageId)throw new HttpError(400,'Crea otra escena para cambiar el mapa y conservar sus elementos.');id=old.id;
   await db.query('UPDATE vulkan_game.tactical_scenes SET name=$2,grid_size=$3,grid_type=$4,grid_visible=$5,snap=$6,meters_per_cell=$7,grid_line_width=$8,grid_color=$9,version=version+1 WHERE id=$1',[id,body.name,body.gridSize,body.gridType,body.gridVisible,body.snap,body.metersPerCell,body.gridLineWidth,body.gridColor]);
  }else{if(Number((await db.query('SELECT count(*) FROM vulkan_game.tactical_scenes WHERE campaign_id=$1',[c.id])).rows[0].count)>=50)throw new HttpError(409,'Máximo 50 escenas por campaña.');
   id=(await db.query('INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,width,height,grid_size,grid_type,grid_visible,snap,meters_per_cell,grid_line_width,grid_color) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id',[c.id,body.name,body.imageId,image.width,image.height,body.gridSize,body.gridType,body.gridVisible,body.snap,body.metersPerCell,body.gridLineWidth,body.gridColor])).rows[0].id;
  }
  const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
  if(ns?.active_tactical_scene_id===id)await db.query('UPDATE vulkan_game.narrative_state SET grid_size=$2,grid_visible=$3,version=version+1 WHERE campaign_id=$1',[c.id,body.gridSize,body.gridVisible]);return {ok:true,id};
 });
 route('post','/campaigns/:id/tactical/activate',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['sceneId','version']);const s=await scene(db,c,actor,req.body.sceneId);const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];if(!ns||!s)throw new HttpError(409,'Carga la sala y prepara una escena primero.');R.checkVersion(ns,req.body.version);
  if(!await E.current(db,c.id))throw new HttpError(409,'Inicia una sesión antes de mostrar una escena.');await E.assertCampaignGameplay(db,c.id);
  await require('./scene-preparation').revealPlacedNpcs(db,c.id,s.id);
  await db.query("UPDATE vulkan_game.narrative_state SET active_tactical_scene_id=$2,map_image_id=$3,grid_size=$4,grid_visible=$5,mode='tactical',version=version+1 WHERE campaign_id=$1",[c.id,s.id,s.image_id,s.grid_size,s.grid_visible]);return {ok:true,id:s.id};
 });
 route('post','/campaigns/:id/tactical/duplicate',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['sceneId','version']);const old=await scene(db,c,actor,req.body.sceneId);if(!old)throw missing();R.checkVersion(old,req.body.version);
  if(Number((await db.query('SELECT count(*) FROM vulkan_game.tactical_scenes WHERE campaign_id=$1',[c.id])).rows[0].count)>=50)throw new HttpError(409,'Máximo 50 escenas por campaña.');
  const id=(await db.query(`INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,width,height,grid_size,grid_type,grid_visible,snap,meters_per_cell,fog_full,grid_line_width,grid_color)
   SELECT campaign_id,left(name,90)||' (copia)',image_id,width,height,grid_size,grid_type,grid_visible,snap,meters_per_cell,fog_full,grid_line_width,grid_color FROM vulkan_game.tactical_scenes WHERE id=$1 RETURNING id`,[old.id])).rows[0].id;
  await db.query(`INSERT INTO vulkan_game.tactical_tokens(scene_id,campaign_id,character_id,npc_id,x,y,size,visible)
   SELECT $2,campaign_id,character_id,npc_id,x,y,size,visible FROM vulkan_game.tactical_tokens WHERE scene_id=$1`,[old.id,id]);
  await db.query(`INSERT INTO vulkan_game.tactical_marks(scene_id,campaign_id,owner_id,kind,data,revision)
   SELECT $2,campaign_id,owner_id,kind,data,revision FROM vulkan_game.tactical_marks WHERE scene_id=$1 ORDER BY revision,id`,[old.id,id]);
  await db.query('UPDATE vulkan_game.tactical_scenes SET version=(SELECT version FROM vulkan_game.tactical_scenes WHERE id=$1) WHERE id=$2',[old.id,id]);return {ok:true,id};
 });
 route('post','/campaigns/:id/tactical/scene-delete',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['sceneId','version']);const s=await scene(db,c,actor,req.body.sceneId);if(!s)throw missing();R.checkVersion(s,req.body.version);
  if((await db.query('SELECT 1 FROM vulkan_game.narrative_state WHERE campaign_id=$1 AND active_tactical_scene_id=$2',[c.id,s.id])).rowCount)throw new HttpError(409,'Muestra otra escena antes de eliminar esta.');
  await db.query('UPDATE vulkan_game.tactical_scenes SET next_scene_id=NULL,version=version+1 WHERE next_scene_id=$1 AND campaign_id=$2',[s.id,c.id]);
  await db.query('DELETE FROM vulkan_game.tactical_scenes WHERE id=$1',[s.id]);return {ok:true,id:s.id};
 });
 route('post','/campaigns/:id/tactical/tokens',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['sceneId','id','version','targetId','kind','x','y','size','visible']);const b=req.body,s=await scene(db,c,actor,b.sceneId);await editable(db,c,actor,s);const gm=c.gm_id===actor.id;
  let old=null;if(b.id){old=(await db.query('SELECT * FROM vulkan_game.tactical_tokens WHERE id=$1 AND scene_id=$2',[R.id(b.id),s.id])).rows[0];if(!old)throw missing();R.checkVersion(old,b.version);if(old.character_id&&b.kind!=='character'||old.npc_id&&b.kind!=='npc'||(old.character_id||old.npc_id)!==b.targetId)throw missing();}
  const target=(await targets(db,c,actor)).find(t=>t.kind===b.kind&&t.id===b.targetId);if(!target||!target.canControl)throw missing();
  if(!gm&&(b.visible!==true||old?.visible===false))throw missing();if(b.visible&&!target.visible){if(!gm||b.kind!=='npc')throw missing();await db.query('UPDATE vulkan_game.campaign_npcs SET visible=true,version=version+1 WHERE id=$1 AND campaign_id=$2',[target.id,c.id]);}
  const xy=T.point({x:b.x,y:b.y},s.width,s.height);T.number(b.size,.25,8,'Tamaño');if(typeof b.visible!=='boolean')throw new HttpError(400,'Visibilidad no válida.');
  const snapped=s.snap?(await import('../shared/tactical-geometry.mjs')).snapPoint(xy,s.grid_size,s.grid_type):xy;snapped.x=Math.max(0,Math.min(s.width,snapped.x));snapped.y=Math.max(0,Math.min(s.height,snapped.y));let id;
  if(old){id=old.id;await db.query('UPDATE vulkan_game.tactical_tokens SET x=$2,y=$3,size=$4,visible=$5,version=version+1 WHERE id=$1',[id,snapped.x,snapped.y,b.size,b.visible]);}
  else{if((await db.query('SELECT 1 FROM vulkan_game.tactical_tokens WHERE scene_id=$1 AND (character_id=$2 OR npc_id=$2)',[s.id,R.id(b.targetId)])).rowCount)throw new HttpError(409,'Esta ficha ya tiene un token en la escena. Actualiza el tablero.');if((await db.query('SELECT 1 FROM vulkan_game.tactical_tokens WHERE scene_id=$1',[s.id])).rowCount>=200)throw new HttpError(409,'Máximo 200 tokens por escena.');id=(await db.query('INSERT INTO vulkan_game.tactical_tokens(scene_id,campaign_id,character_id,npc_id,x,y,size,visible) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',[s.id,c.id,b.kind==='character'?R.id(b.targetId):null,b.kind==='npc'?R.id(b.targetId):null,snapped.x,snapped.y,b.size,b.visible])).rows[0].id;}
  await touch(db,s.id);return {ok:true,id};
 });
 route('post','/campaigns/:id/tactical/tokens/:tokenId/delete',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['sceneId','version']);const s=await scene(db,c,actor,req.body.sceneId);await editable(db,c,actor,s);
  const row=(await db.query('SELECT * FROM vulkan_game.tactical_tokens WHERE id=$1 AND scene_id=$2',[R.id(req.params.tokenId),s.id])).rows[0];if(!row)throw missing();R.checkVersion(row,req.body.version);
  const t=(await targets(db,c,actor)).find(t=>t.id===(row.character_id||row.npc_id)&&t.kind===(row.character_id?'character':'npc'));if(!t?.canControl||!row.visible&&c.gm_id!==actor.id)throw missing();await db.query('DELETE FROM vulkan_game.tactical_tokens WHERE id=$1',[row.id]);await touch(db,s.id);return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/tactical/marks',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['sceneId','data']);const s=await scene(db,c,actor,req.body.sceneId);await editable(db,c,actor,s);const data=T.mark(req.body.data,s,c.gm_id===actor.id),kind=['cover','reveal'].includes(data.type)?'fog':'draw';
  if((await db.query('SELECT 1 FROM vulkan_game.tactical_marks WHERE scene_id=$1 AND kind=$2',[s.id,kind])).rowCount>=500)throw new HttpError(409,'Máximo 500 trazos de cada tipo por escena. Elimina trazos antiguos.');
  const used=Number((await db.query('SELECT COALESCE(sum(octet_length(data::text)),0) AS bytes FROM vulkan_game.tactical_marks WHERE scene_id=$1',[s.id])).rows[0].bytes);if(used+Buffer.byteLength(JSON.stringify(data))*2>2000000)throw new HttpError(409,'La escena alcanzó su límite de trazos. Elimina algunos antes de dibujar más.');
  const rev=await touch(db,s.id),id=(await db.query('INSERT INTO vulkan_game.tactical_marks(scene_id,campaign_id,owner_id,kind,data,revision) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[s.id,c.id,actor.id,kind,JSON.stringify(data),rev])).rows[0].id;return {ok:true,id};
 });
 route('post','/campaigns/:id/tactical/marks/:markId/delete',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['sceneId']);const s=await scene(db,c,actor,req.body.sceneId);await editable(db,c,actor,s);const row=(await db.query('SELECT * FROM vulkan_game.tactical_marks WHERE id=$1 AND scene_id=$2',[R.id(req.params.markId),s.id])).rows[0];if(!row||c.gm_id!==actor.id&&(row.owner_id!==actor.id||row.kind==='fog'))throw missing();await db.query('DELETE FROM vulkan_game.tactical_marks WHERE id=$1',[row.id]);await touch(db,s.id);return {ok:true,id:row.id};
 });
 route('post','/campaigns/:id/tactical/fog',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['sceneId','version','full']);const s=await scene(db,c,actor,req.body.sceneId);R.checkVersion(s,req.body.version);await editable(db,c,actor,s);if(typeof req.body.full!=='boolean')throw new HttpError(400,'Niebla no válida.');await db.query("DELETE FROM vulkan_game.tactical_marks WHERE scene_id=$1 AND kind='fog'",[s.id]);await db.query('UPDATE vulkan_game.tactical_scenes SET fog_full=$2,version=version+1 WHERE id=$1',[s.id,req.body.full]);return {ok:true,id:s.id};
 });
 route('post','/campaigns/:id/tactical/hp',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['kind','targetId','version','current','temp']);if(!await E.current(db,c.id))throw new HttpError(409,'Inicia una sesión para ajustar PG.');await E.assertCampaignGameplay(db,c.id);
  const t=(await targets(db,c,actor)).find(t=>t.kind===req.body.kind&&t.id===req.body.targetId);if(!t?.canControl)throw missing();R.checkVersion(t,req.body.version);T.number(req.body.current,0,t.maxHp??0,'PG');T.number(req.body.temp,0,99999,'PG temporales');if(!Number.isInteger(req.body.current)||!Number.isInteger(req.body.temp)||t.maxHp===null)throw new HttpError(400,'Define primero los PG máximos en la ficha.');
  const patch=JSON.stringify({hp_current:req.body.current,hp_temp:req.body.temp});
  if(t.kind==='character')await db.query('UPDATE vulkan_game.characters SET sheet=sheet||$2::jsonb,version=version+1 WHERE id=$1',[t.id,patch]);
  else{await db.query('UPDATE vulkan_game.campaign_npc_sheets SET sheet=sheet||$2::jsonb WHERE npc_id=$1',[t.id,patch]);await db.query('UPDATE vulkan_game.campaign_npcs SET version=version+1 WHERE id=$1',[t.id]);}
  await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:t.id};
 });
}
module.exports={install,geometry,compatibleBoard,targets};
