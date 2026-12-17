const express=require('express');const {randomUUID,createHash}=require('node:crypto');
const {HttpError}=require('./security');const R=require('./game-rules');const {locked,storage,ensurePrivateBucket}=require('./media-storage');
const {MAX,CAMPAIGN,GLOBAL,decodeImage,checkCampaignQuota}=require('./media-rules');
const CATEGORIES=['map','portrait','scene','cover','other'];
function category(value){if(!CATEGORIES.includes(value))throw new HttpError(400,'Categoría de imagen no válida.');return value;}
async function imagePaths(db,row){const upload=(await db.query('SELECT total_bytes FROM vulkan_game.map_uploads WHERE image_id=$1',[row.id])).rows[0];return upload?require('./map-uploads').paths({...row,total_bytes:upload.total_bytes}):[`${row.campaign_id}/${row.id}.webp`];}
const pathOf=row=>`vulkan-campaign-images/${row.campaign_id}/${row.id}.webp`;
const {campaignReferences:references}=require('./media-deletion');
function createRouter({campaign}) {
 const router=express.Router();
 router.post('/:campaignId/upload',express.raw({type:'image/webp',limit:MAX}),async(req,res)=>{
  const id=R.id(req.params.campaignId),operation=R.id(req.get('x-operation-id'));
  const imageCategory=category(R.query(req,['category']).category??'other');
  // Autorizar antes de decodificar una carga potencialmente costosa.
  await locked(req,false,db=>campaign(db,req.user,id,true,true));
  await ensurePrivateBucket('vulkan-campaign-images');
  const buffer=await decodeImage(req.body),fingerprint=createHash('sha256').update(req.body).digest('hex');
  const row=await locked(req,true,async db=>{
   await campaign(db,req.user,id,true,true);
   const previous=(await db.query('SELECT * FROM vulkan_game.campaign_images WHERE owner_id=$1 AND operation_id=$2',[req.user.id,operation])).rows[0];
   if(previous){if(previous.campaign_id!==id||previous.fingerprint!==fingerprint)throw new HttpError(409,'La operación pertenece a otra imagen.');if(!['reserved','ready'].includes(previous.state))throw new HttpError(409,'La carga fue eliminada. Selecciona el archivo otra vez.');return previous;}
   const usage=(await db.query(`SELECT COALESCE(sum(bytes) FILTER(WHERE campaign_id=$1),0) AS campaign,
    COALESCE(sum(bytes),0)+(SELECT COALESCE(sum(bytes),0) FROM vulkan_game.portraits WHERE state<>'deleted') AS global
    FROM vulkan_game.campaign_images WHERE state<>'deleted'`,[id])).rows[0];
   checkCampaignQuota(usage.campaign,usage.global,buffer.length);
   return (await db.query(`INSERT INTO vulkan_game.campaign_images(id,campaign_id,owner_id,operation_id,fingerprint,bytes,state,category)
    VALUES($1,$2,$3,$4,$5,$6,'reserved',$7) RETURNING *`,[randomUUID(),id,req.user.id,operation,fingerprint,buffer.length,imageCategory])).rows[0];
  });
  await locked(req,true,async db=>{
   await campaign(db,req.user,id,true,true);const current=(await db.query('SELECT * FROM vulkan_game.campaign_images WHERE id=$1',[row.id])).rows[0];
   if(current.state==='ready')return;if(current.state!=='reserved')throw new HttpError(409,'La imagen ya no está disponible.');
   await(await storage('POST',pathOf(current),buffer,'image/webp')).body?.cancel();
   await db.query("UPDATE vulkan_game.campaign_images SET state='ready' WHERE id=$1",[row.id]);
  });res.json({ok:true,id:row.id});
 });
 router.get('/:campaignId',async(req,res)=>res.json(await locked(req,false,async db=>{
  await campaign(db,req.user,req.params.campaignId,true);
  const items=(await db.query(`SELECT i.id,i.bytes,i.state,i.category,ARRAY(
   SELECT i.category
   UNION SELECT 'map' WHERE EXISTS(SELECT 1 FROM vulkan_game.narrative_state WHERE map_image_id=i.id) OR EXISTS(SELECT 1 FROM vulkan_game.tactical_scenes WHERE image_id=i.id)
   UNION SELECT 'portrait' WHERE EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs WHERE image_id=i.id)
   UNION SELECT 'cover' WHERE EXISTS(SELECT 1 FROM vulkan_game.campaigns WHERE cover_image_id=i.id)
   UNION SELECT 'scene' WHERE EXISTS(SELECT 1 FROM vulkan_game.narrative_scenes WHERE image_id=i.id)
   ) AS categories,ARRAY(
   SELECT 'Portada de campaña' WHERE EXISTS(SELECT 1 FROM vulkan_game.campaigns WHERE cover_image_id=i.id)
   UNION ALL SELECT title FROM vulkan_game.narrative_scenes WHERE image_id=i.id
   UNION ALL SELECT 'Fondo publicado' FROM vulkan_game.narrative_state WHERE scene_image_id=i.id
   UNION ALL SELECT 'Presentación publicada' FROM vulkan_game.narrative_state WHERE presentation_image_id=i.id
   UNION ALL SELECT 'Mapa táctico' FROM vulkan_game.narrative_state WHERE map_image_id=i.id
   UNION ALL SELECT name FROM vulkan_game.campaign_npcs WHERE image_id=i.id
   UNION ALL SELECT name FROM vulkan_game.tactical_scenes WHERE image_id=i.id
   ) AS "references" FROM vulkan_game.campaign_images i WHERE i.campaign_id=$1 AND i.state<>'deleted' ORDER BY i.created_at DESC`,[req.params.campaignId])).rows;
  const global=(await db.query("SELECT (SELECT COALESCE(sum(bytes),0) FROM vulkan_game.campaign_images WHERE state<>'deleted')+(SELECT COALESCE(sum(bytes),0) FROM vulkan_game.portraits WHERE state<>'deleted') AS bytes")).rows[0].bytes;
  return {items,bytes:items.reduce((sum,item)=>sum+item.bytes,0),limit:CAMPAIGN,global:Number(global),globalLimit:GLOBAL};
 })));
 router.post('/:campaignId/:id/category',async(req,res)=>{
  R.exact(req.body,['category']);const value=category(req.body.category);
  await locked(req,true,async db=>{
   await campaign(db,req.user,req.params.campaignId,true,true);
   const result=await db.query("UPDATE vulkan_game.campaign_images SET category=$3 WHERE id=$1 AND campaign_id=$2 AND state='ready' RETURNING id",[R.id(req.params.id),req.params.campaignId,value]);
   if(!result.rowCount)throw new HttpError(404,'Imagen no disponible.');
  });res.json({ok:true});
 });
 router.post('/:campaignId/:id/delete',async(req,res)=>{
  R.exact(req.body,[]);const id=R.id(req.params.id);
  await locked(req,true,async db=>{
   await campaign(db,req.user,req.params.campaignId,true,true);
   const row=(await db.query('SELECT * FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2',[id,req.params.campaignId])).rows[0];if(!row)throw new HttpError(404,'Imagen no disponible.');
   if(row.state==='deleted')return;const refs=await references(db,id);if(refs.length)throw new HttpError(409,`Imagen en uso: ${refs.join(', ')}.`);
   await db.query("UPDATE vulkan_game.campaign_images SET state='deleting' WHERE id=$1",[id]);
  });
  await locked(req,true,async db=>{
   await campaign(db,req.user,req.params.campaignId,true,true);const row=(await db.query('SELECT * FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2',[id,req.params.campaignId])).rows[0];
   if(row.state==='deleted')return;
   await(await storage('DELETE','vulkan-campaign-images',JSON.stringify({prefixes:await imagePaths(db,row)}),'application/json')).body?.cancel();
   await db.query("UPDATE vulkan_game.campaign_images SET state='deleted' WHERE id=$1",[id]);
  });res.json({ok:true,id});
 });
 router.get('/:campaignId/:id',async(req,res)=>{
  const output=await locked(req,false,async db=>{
   const c=await campaign(db,req.user,req.params.campaignId),id=R.id(req.params.id);
   const row=(await db.query(`SELECT i.* FROM vulkan_game.campaign_images i WHERE i.id=$1 AND i.campaign_id=$2 AND i.state='ready'
    AND ($3 OR EXISTS(SELECT 1 FROM vulkan_game.campaigns WHERE id=$2 AND cover_image_id=i.id)
    OR EXISTS(SELECT 1 FROM vulkan_game.narrative_state WHERE campaign_id=$2 AND (scene_image_id=i.id OR presentation_image_id=i.id OR (mode='tactical' AND map_image_id=i.id)))
    OR EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs WHERE campaign_id=$2 AND image_id=i.id AND visible AND approval_state='approved'))`,[id,c.id,c.gm_id===req.user.id])).rows[0];
   if(!row)throw new HttpError(404,'Imagen no disponible.');if(row.bytes>4000000){const signed=await(await storage('POST',`sign/${pathOf(row)}`,JSON.stringify({expiresIn:30}),'application/json')).json();if(typeof signed.signedURL!=='string'||!signed.signedURL.startsWith('/object/sign/'))throw new HttpError(503,'No se pudo autorizar el mapa.');return {url:new URL(`/storage/v1${signed.signedURL}`,process.env.SUPABASE_URL).toString()};}return {buffer:Buffer.from(await(await storage('GET',`authenticated/${pathOf(row)}`)).arrayBuffer())};
  });res.set('Cache-Control','no-store');if(output.url)return res.redirect(302,output.url);res.type('image/webp').send(output.buffer);
 });return router;
}
async function readyImage(db,campaignId,id){if(id===null)return;const result=await db.query("SELECT 1 FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2 AND state='ready'",[R.id(id),campaignId]);if(!result.rowCount)throw new HttpError(400,'Selecciona una imagen de esta campaña cuya carga esté confirmada.');}
module.exports={createRouter,readyImage};
