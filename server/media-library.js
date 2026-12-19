const R=require('./game-rules');
function install({route}){
 route('get','/media-library',async(db,actor,req)=>{
  R.query(req,[]);
  const personal=(await db.query(`SELECT p.id,p.bytes,p.state,'personal' AS scope,ARRAY['portrait']::text[] AS categories,'portrait' AS category,NULL::uuid AS campaign_id,NULL::text AS campaign_name,false AS archived,
   ARRAY(SELECT 'Perfil' FROM vulkan_auth.users WHERE profile_portrait=p.id
    UNION SELECT CASE WHEN ch.owner_id=$1 THEN ch.sheet->>'char_name' ELSE 'Personaje' END FROM vulkan_game.characters ch WHERE ch.portrait=p.id
    UNION SELECT 'NPC' FROM vulkan_game.campaign_npcs WHERE personal_portrait_id=p.id
    UNION SELECT 'Incorporación pendiente' FROM vulkan_game.requests WHERE state='pending' AND kind='join' AND payload->>'portrait'=p.id::text
    UNION SELECT 'Presentación' FROM vulkan_game.narrative_scenes WHERE personal_portrait_id=p.id
    UNION SELECT 'Presentación activa' FROM vulkan_game.narrative_state WHERE presentation_personal_portrait_id=p.id) AS "references"
   FROM vulkan_game.portraits p WHERE p.owner_id=$1 AND p.state<>'deleted' ORDER BY p.created_at DESC`,[actor.id])).rows;
  // Ser propietario de la carga no concede acceso a una campaña cuya dirección se transfirió.
  const campaign=(await db.query(`SELECT i.id,i.bytes,i.state,'campaign' AS scope,ARRAY(SELECT i.category
    UNION SELECT 'cover' WHERE EXISTS(SELECT 1 FROM vulkan_game.campaigns WHERE cover_image_id=i.id)
    UNION SELECT 'map' WHERE EXISTS(SELECT 1 FROM vulkan_game.tactical_scenes WHERE image_id=i.id)
    UNION SELECT 'portrait' WHERE EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs WHERE image_id=i.id)
    UNION SELECT 'scene' WHERE EXISTS(SELECT 1 FROM vulkan_game.narrative_scenes WHERE image_id=i.id)) AS categories,i.category,i.campaign_id,c.name AS campaign_name,c.archived,
   ARRAY(SELECT 'Portada de campaña' FROM vulkan_game.campaigns WHERE cover_image_id=i.id
    UNION SELECT title FROM vulkan_game.narrative_scenes WHERE image_id=i.id
    UNION SELECT 'Fondo publicado' FROM vulkan_game.narrative_state WHERE scene_image_id=i.id
    UNION SELECT 'Presentación activa' FROM vulkan_game.narrative_state WHERE presentation_image_id=i.id
    UNION SELECT 'Mapa táctico' FROM vulkan_game.narrative_state WHERE map_image_id=i.id
    UNION SELECT name FROM vulkan_game.campaign_npcs WHERE image_id=i.id
    UNION SELECT name FROM vulkan_game.tactical_scenes WHERE image_id=i.id) AS "references"
   FROM vulkan_game.campaign_images i JOIN vulkan_game.campaigns c ON c.id=i.campaign_id
   JOIN vulkan_game.members m ON m.campaign_id=c.id AND m.user_id=$1
   WHERE i.owner_id=$1 AND c.gm_id=$1 AND i.state<>'deleted' ORDER BY i.created_at DESC`,[actor.id])).rows;
  return {items:[...personal,...campaign]};
 });
}
module.exports={install};
