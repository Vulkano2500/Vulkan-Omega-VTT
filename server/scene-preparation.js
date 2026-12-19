const R=require('./game-rules'),T=require('./tactical-rules'),E=require('./encounters');
const {HttpError}=require('./security');
const key=t=>`${t.kind}:${t.targetId}`;
async function revealPlacedNpcs(db,campaignId,sceneId){
 await db.query(`UPDATE vulkan_game.campaign_npcs SET visible=true,version=version+1
 WHERE campaign_id=$1 AND NOT visible AND id IN(SELECT npc_id FROM vulkan_game.tactical_tokens WHERE scene_id=$2 AND visible)`,[campaignId,sceneId]);
}
function install({route,campaign,scene,geometry,targets}){
 route('post','/campaigns/:id/tactical/prepare',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true),b=req.body;
  R.exact(b,['name','imageId','gridSize','gridType','gridVisible','gridLineWidth','snap','metersPerCell','predecessorId','predecessorVersion','replaceNext','tokens','fogFull','marks']);
  const name=R.text(b.name,'Nombre de escena',100,true),image=await geometry(db,c.id,R.id(b.imageId));
  T.number(b.gridSize,16,200,'Casilla');T.number(b.gridLineWidth,.5,6,'Grosor de cuadrícula');T.number(b.metersPerCell,.1,1000,'Metros por casilla');
  if(!Number.isInteger(b.gridSize)||!['square','hex'].includes(b.gridType)||[b.gridVisible,b.snap,b.fogFull,b.replaceNext].some(v=>typeof v!=='boolean'))throw new HttpError(400,'Configuración de escena no válida.');
  if(!Array.isArray(b.tokens)||b.tokens.length>200||!Array.isArray(b.marks)||b.marks.length>500||Buffer.byteLength(JSON.stringify(b))>180000)throw new HttpError(400,'Preparación demasiado grande. Reduce fichas o pinceladas.');
  if(Number((await db.query('SELECT count(*) FROM vulkan_game.tactical_scenes WHERE campaign_id=$1',[c.id])).rows[0].count)>=50)throw new HttpError(409,'Máximo 50 escenas por campaña.');
  let previous=null;
  if(b.predecessorId!==null){previous=await scene(db,c,actor,b.predecessorId);R.checkVersion(previous,b.predecessorVersion);if(previous.next_scene_id&&!b.replaceNext)throw new HttpError(409,'La escena anterior ya tiene una siguiente. Confirma su sustitución; se conservará la escena desvinculada.');}
  else if(b.predecessorVersion!==null)throw new HttpError(400,'Escena anterior no válida.');
  const allowed=new Map((await targets(db,c,actor)).map(t=>[`${t.kind}:${t.id}`,t])),seen=new Set();
  const positions=b.tokens.map(t=>{
   R.exact(t,['kind','targetId','x','y','size','visible']);R.id(t.targetId);const k=key(t);
   if(!['character','npc'].includes(t.kind)||!allowed.has(k)||seen.has(k))throw new HttpError(400,'Ficha repetida o no disponible en esta campaña.');seen.add(k);
   T.point({x:t.x,y:t.y},image.width,image.height);T.number(t.size,.25,8,'Tamaño');if(typeof t.visible!=='boolean')throw new HttpError(400,'Visibilidad no válida.');return t;
  });
  // No se reutilizan posiciones del mapa anterior: cada ficha de origen requiere una llegada explícita.
  if(previous){const old=(await db.query('SELECT character_id,npc_id FROM vulkan_game.tactical_tokens WHERE scene_id=$1',[previous.id])).rows;
   if(old.some(t=>!seen.has(`${t.character_id?'character':'npc'}:${t.character_id||t.npc_id}`)))throw new HttpError(409,'Faltan posiciones de llegada para las fichas del origen. Revisa el paso 3.');}
  const shape={width:image.width,height:image.height},marks=b.marks.map(m=>{const value=T.mark(m,shape,true);if(!['cover','reveal'].includes(value.type))throw new HttpError(400,'Solo pinceladas de niebla en la preparación.');return value;});
  const id=(await db.query(`INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,width,height,grid_size,grid_type,grid_visible,grid_line_width,snap,meters_per_cell,fog_full,version)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,[c.id,name,image.id,image.width,image.height,b.gridSize,b.gridType,b.gridVisible,b.gridLineWidth,b.snap,b.metersPerCell,b.fogFull,marks.length+1])).rows[0].id;
  // Las coordenadas ya son la previsualización final; no se vuelven a ajustar en el servidor.
  if(positions.length)await db.query(`INSERT INTO vulkan_game.tactical_tokens(scene_id,campaign_id,character_id,npc_id,x,y,size,visible)
   SELECT $1,$2,CASE WHEN v.kind='character' THEN v."targetId" END,CASE WHEN v.kind='npc' THEN v."targetId" END,v.x,v.y,v.size,v.visible
   FROM jsonb_to_recordset($3::jsonb) AS v(kind text,"targetId" uuid,x double precision,y double precision,size numeric,visible boolean)`,[id,c.id,JSON.stringify(positions)]);
  if(marks.length)await db.query(`INSERT INTO vulkan_game.tactical_marks(scene_id,campaign_id,owner_id,kind,data,revision)
   SELECT $1,$2,$3,'fog',v.data,v.ordinality::int+1 FROM jsonb_array_elements($4::jsonb) WITH ORDINALITY AS v(data,ordinality)`,[id,c.id,actor.id,JSON.stringify(marks)]);
  if(previous)await db.query('UPDATE vulkan_game.tactical_scenes SET next_scene_id=$2,version=version+1 WHERE id=$1',[previous.id,id]);
  return {ok:true,id};
 });
 route('post','/campaigns/:id/tactical/next',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true),b=req.body;R.exact(b,['sceneId','version','sceneVersion']);
  const ns=(await db.query('SELECT * FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
  if(!ns||ns.active_tactical_scene_id!==b.sceneId)throw new HttpError(409,'La escena compartida cambió. Actualiza antes de continuar.');R.checkVersion(ns,b.version);
  const current=await scene(db,c,actor,b.sceneId);R.checkVersion(current,b.sceneVersion);
  if(!current.next_scene_id)throw new HttpError(409,'Prepara una siguiente escena antes de continuar.');
  const next=await scene(db,c,actor,current.next_scene_id);
  if(!await E.current(db,c.id))throw new HttpError(409,'Inicia una sesión antes de cambiar de escena.');await E.assertCampaignGameplay(db,c.id);
  await revealPlacedNpcs(db,c.id,next.id);
  await db.query(`UPDATE vulkan_game.narrative_state SET active_tactical_scene_id=$2,map_image_id=$3,grid_size=$4,grid_visible=$5,mode='tactical',version=version+1 WHERE campaign_id=$1`,[c.id,next.id,next.image_id,next.grid_size,next.grid_visible]);
  return {ok:true,id:next.id};
 });
}
module.exports={install,revealPlacedNpcs};
