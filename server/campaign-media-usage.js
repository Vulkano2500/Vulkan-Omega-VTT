const R=require('./game-rules');const {HttpError}=require('./security');
const missing=()=>new HttpError(404,'Imagen o uso no disponible.');
async function usages(db,c,imageId){return (await db.query(`
 SELECT 'cover' AS type,id,name,version,'cover' AS category FROM vulkan_game.campaigns WHERE id=$1 AND cover_image_id=$2
 UNION ALL SELECT 'tactical',id,name,version,'map' FROM vulkan_game.tactical_scenes WHERE campaign_id=$1 AND image_id=$2
 UNION ALL SELECT 'narrative',id,title,version,CASE WHEN npc_classification IS NULL THEN 'scene' ELSE 'portrait' END FROM vulkan_game.narrative_scenes WHERE campaign_id=$1 AND image_id=$2
 UNION ALL SELECT 'npc',id,name,version,'portrait' FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND image_id=$2
 UNION ALL SELECT 'state-scene',campaign_id,'Fondo publicado',version,CASE WHEN scene->>'npcClassification' IS NULL THEN 'scene' ELSE 'portrait' END FROM vulkan_game.narrative_state WHERE campaign_id=$1 AND scene_image_id=$2
 UNION ALL SELECT 'state-presentation',campaign_id,'Handout publicado',version,CASE WHEN presentation->>'npcClassification' IS NULL THEN 'scene' ELSE 'portrait' END FROM vulkan_game.narrative_state WHERE campaign_id=$1 AND presentation_image_id=$2
 UNION ALL SELECT 'state-map',campaign_id,'Mapa compartido',version,'map' FROM vulkan_game.narrative_state WHERE campaign_id=$1 AND map_image_id=$2
 ORDER BY type,name`,[c.id,imageId])).rows;}
async function image(db,c,value){const row=(await db.query('SELECT id,state FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2',[R.id(value),c.id])).rows[0];if(!row)throw missing();return row;}
async function clearPublished(db,c,kind,sceneId){
 if(kind==='tactical'){
  await db.query("UPDATE vulkan_game.narrative_state SET active_tactical_scene_id=NULL,map_image_id=NULL,mode='narrative',version=version+1 WHERE campaign_id=$1 AND active_tactical_scene_id=$2",[c.id,sceneId]);
  await db.query('UPDATE vulkan_game.tactical_scenes SET next_scene_id=NULL,version=version+1 WHERE campaign_id=$1 AND next_scene_id=$2',[c.id,sceneId]);
 }else await db.query(`UPDATE vulkan_game.narrative_state SET scene=CASE WHEN scene_id=$2 THEN NULL ELSE scene END,scene_image_id=CASE WHEN scene_id=$2 THEN NULL ELSE scene_image_id END,scene_id=CASE WHEN scene_id=$2 THEN NULL ELSE scene_id END,presentation=CASE WHEN presentation_id=$2 THEN NULL ELSE presentation END,presentation_image_id=CASE WHEN presentation_id=$2 THEN NULL ELSE presentation_image_id END,presentation_personal_portrait_id=CASE WHEN presentation_id=$2 THEN NULL ELSE presentation_personal_portrait_id END,presentation_revision=presentation_revision+1,presentation_id=CASE WHEN presentation_id=$2 THEN NULL ELSE presentation_id END,version=version+1 WHERE campaign_id=$1 AND (scene_id=$2 OR presentation_id=$2)`,[c.id,sceneId]);
}
async function replaceTacticalMap(db,c,sceneId,id){
    const replacement=await require('./tactical').geometry(db,c.id,id),oldScene=(await db.query('SELECT * FROM vulkan_game.tactical_scenes WHERE id=$1',[sceneId])).rows[0];
    // Conserva la escena, ajustando posiciones al espacio del mapa nuevo.
    const sx=replacement.width/(oldScene.width||replacement.width),sy=replacement.height/(oldScene.height||replacement.height);
    await db.query('UPDATE vulkan_game.tactical_tokens SET x=LEAST($3,GREATEST(0,x*$4)),y=LEAST($5,GREATEST(0,y*$6)),version=version+1 WHERE scene_id=$1 AND campaign_id=$2',[sceneId,c.id,replacement.width,sx,replacement.height,sy]);
    const marks=(await db.query('SELECT id,data FROM vulkan_game.tactical_marks WHERE scene_id=$1',[sceneId])).rows;for(const m of marks){if(Array.isArray(m.data.points))m.data.points=m.data.points.map(point=>({...point,x:Math.min(replacement.width,Math.max(0,point.x*sx)),y:Math.min(replacement.height,Math.max(0,point.y*sy))}));await db.query('UPDATE vulkan_game.tactical_marks SET data=$2 WHERE id=$1',[m.id,JSON.stringify(m.data)]);}
    await db.query('UPDATE vulkan_game.tactical_scenes SET image_id=$2,width=$3,height=$4,version=version+1 WHERE id=$1',[sceneId,id,replacement.width,replacement.height]);
}
function install({route,campaign,readyImage}){
 route('get','/campaigns/:id/prepared-scenes',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true);R.query(req,[]);
  return {items:(await db.query(`SELECT t.id,t.name,t.image_id,NULL::uuid AS personal_portrait_id,t.version,t.created_at,'tactical' AS kind,(s.active_tactical_scene_id=t.id) AS active FROM vulkan_game.tactical_scenes t LEFT JOIN vulkan_game.narrative_state s ON s.campaign_id=t.campaign_id WHERE t.campaign_id=$1
   UNION ALL SELECT n.id,n.title,n.image_id,n.personal_portrait_id,n.version,n.created_at,n.kind,(s.scene_id=n.id OR s.presentation_id=n.id) FROM vulkan_game.narrative_scenes n LEFT JOIN vulkan_game.narrative_state s ON s.campaign_id=n.campaign_id WHERE n.campaign_id=$1 ORDER BY created_at DESC,id`,[c.id])).rows};
 });
 route('get','/campaigns/:id/images/:imageId/usages',async(db,actor,req)=>{const c=await campaign(db,actor,req.params.id,true);R.query(req,[]);const row=await image(db,c,req.params.imageId);return {id:row.id,state:row.state,items:await usages(db,c,row.id)};});
 route('post','/campaigns/:id/images/:imageId/resolve',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true,true),b=req.body;R.exact(b,['type','refId','version','action','replacementId','colors']);const old=await image(db,c,req.params.imageId);if(old.state!=='ready')throw new HttpError(409,'La imagen ya está eliminándose.');
  const ref=(await usages(db,c,old.id)).find(u=>u.type===b.type&&u.id===b.refId);if(!ref)throw new HttpError(409,'Ese uso cambió. Actualiza la lista.');R.checkVersion(ref,b.version);
  if(b.action==='delete'&&['tactical','narrative'].includes(ref.type)){
   await clearPublished(db,c,ref.type,ref.id);const table=ref.type==='tactical'?'tactical_scenes':'narrative_scenes';await db.query(`DELETE FROM vulkan_game.${table} WHERE id=$1 AND campaign_id=$2`,[ref.id,c.id]);
  }else if(b.action==='background'&&ref.type==='cover'){
   if(!Array.isArray(b.colors)||b.colors.length<1||b.colors.length>3||!b.colors.every(v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)))throw new HttpError(400,'Selecciona entre uno y tres colores #RRGGBB.');
   await db.query('UPDATE vulkan_game.campaigns SET cover_image_id=NULL,card_color=$2,card_gradient=$3,version=version+1 WHERE id=$1',[c.id,b.colors[0],b.colors.length>1?b.colors:null]);
  }else if(b.action==='replace'){
   const id=R.id(b.replacementId);if(id===old.id)throw new HttpError(400,'Elige una imagen diferente.');await readyImage(db,c.id,id);const category=(await db.query('SELECT category FROM vulkan_game.campaign_images WHERE id=$1',[id])).rows[0]?.category;
   if(category!==ref.category)throw new HttpError(400,'Selecciona una imagen de la categoría indicada.');
   if(ref.type==='cover')await db.query('UPDATE vulkan_game.campaigns SET cover_image_id=$2,version=version+1 WHERE id=$1',[c.id,id]);
   else if(ref.type==='tactical'){
    await replaceTacticalMap(db,c,ref.id,id);
   }else if(ref.type==='narrative')await db.query('UPDATE vulkan_game.narrative_scenes SET image_id=$2,version=version+1 WHERE id=$1',[ref.id,id]);
   else if(ref.type==='npc')await db.query('UPDATE vulkan_game.campaign_npcs SET image_id=$2,personal_portrait_id=NULL,version=version+1 WHERE id=$1',[ref.id,id]);
   // Los estados publicados se resuelven explícitamente para no alterar otros usos.
   if(ref.type.startsWith('state-')){
    if(ref.type==='state-map'){
     const state=(await db.query('SELECT active_tactical_scene_id FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];if(state?.active_tactical_scene_id)throw new HttpError(409,'Reemplaza primero la imagen de la escena táctica activa.');
    }
    const column={"state-scene":"scene_image_id","state-presentation":"presentation_image_id","state-map":"map_image_id"}[ref.type],snapshot={"state-scene":"scene","state-presentation":"presentation"}[ref.type];
    await db.query(`UPDATE vulkan_game.narrative_state SET ${column}=$2,${snapshot?`${snapshot}=jsonb_set(${snapshot},'{imageId}',to_jsonb($2::text)),`:''}presentation_revision=presentation_revision+1,version=version+1 WHERE campaign_id=$1`,[c.id,id]);
   }else if(ref.type==='tactical')await db.query('UPDATE vulkan_game.narrative_state SET map_image_id=$3,version=version+1 WHERE campaign_id=$1 AND active_tactical_scene_id=$2',[c.id,ref.id,id]);
   else if(ref.type==='narrative'){
    await db.query(`UPDATE vulkan_game.narrative_state SET scene_image_id=CASE WHEN scene_id=$2 THEN $3 ELSE scene_image_id END,scene=CASE WHEN scene_id=$2 THEN jsonb_set(scene,'{imageId}',to_jsonb($3::text)) ELSE scene END,presentation_image_id=CASE WHEN presentation_id=$2 THEN $3 ELSE presentation_image_id END,presentation=CASE WHEN presentation_id=$2 THEN jsonb_set(presentation,'{imageId}',to_jsonb($3::text)) ELSE presentation END,presentation_revision=presentation_revision+1,version=version+1 WHERE campaign_id=$1 AND (scene_id=$2 OR presentation_id=$2)`,[c.id,ref.id,id]);
   }
  }else throw new HttpError(400,'Acción no disponible para este uso.');
  if(ref.type!=='cover')await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);return {ok:true,id:old.id};
 });
}
module.exports={install,usages,clearPublished,replaceTacticalMap};
