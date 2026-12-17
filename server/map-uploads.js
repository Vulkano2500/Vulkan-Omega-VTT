const express=require('express'),{randomUUID,createHash}=require('node:crypto');
const R=require('./game-rules'),{HttpError}=require('./security'),{locked,storage,ensurePrivateBucket}=require('./media-storage');
const PART=1000000,MAX=8000000;const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function spec(body){R.exact(body,['bytes','hash']);if(!Number.isSafeInteger(body.bytes)||body.bytes<1||body.bytes>MAX||typeof body.hash!=='string'||!(/^[a-f0-9]{64}$/).test(body.hash))throw new HttpError(400,'Mapa no válido: máximo 8 MB y SHA-256.');return body;}
function paths(row,parts=true){return [ `${row.campaign_id}/${row.id}.webp`,...(parts?Array.from({length:Math.ceil(row.total_bytes/PART)},(_,i)=>`${row.campaign_id}/${row.id}.part${i}.webp`):[]) ];}
async function upload(db,req,campaign){
 const c=await campaign(db,req.user,req.params.campaignId,true,true);
 const row=(await db.query('SELECT i.*,u.total_bytes,u.hash,u.chunks,u.final_bytes FROM vulkan_game.campaign_images i JOIN vulkan_game.map_uploads u ON u.image_id=i.id WHERE i.id=$1 AND i.campaign_id=$2',[R.id(req.params.id),c.id])).rows[0];
 if(!row||row.owner_id!==req.user.id||!['reserved','ready'].includes(row.state))throw new HttpError(404,'Carga de mapa no disponible.');return row;
}
function createRouter({campaign}){
 const router=express.Router();
 router.post('/:campaignId/init',async(req,res)=>{
  const b=spec(req.body),operation=R.id(req.get('x-operation-id'));await locked(req,false,db=>campaign(db,req.user,req.params.campaignId,true,true));await ensurePrivateBucket('vulkan-campaign-images');
  const row=await locked(req,true,async db=>{
   const c=await campaign(db,req.user,req.params.campaignId,true,true);const old=(await db.query('SELECT i.*,u.hash,u.total_bytes,u.final_bytes FROM vulkan_game.campaign_images i LEFT JOIN vulkan_game.map_uploads u ON u.image_id=i.id WHERE owner_id=$1 AND operation_id=$2',[req.user.id,operation])).rows[0];
   if(old){if(old.campaign_id!==c.id||old.hash!==b.hash||old.total_bytes!==b.bytes||!['reserved','ready'].includes(old.state))throw new HttpError(409,'Operación de carga incompatible.');return old;}
   const usage=(await db.query("SELECT COALESCE(sum(bytes) FILTER(WHERE campaign_id=$1),0) AS campaign,COALESCE(sum(bytes),0)+(SELECT COALESCE(sum(bytes),0) FROM vulkan_game.portraits WHERE state<>'deleted') AS global FROM vulkan_game.campaign_images WHERE state<>'deleted'",[c.id])).rows[0];
   const reserved=b.bytes+MAX;if(Number(usage.campaign)+reserved>200000000||Number(usage.global)+reserved>800000000)throw new HttpError(409,'No hay espacio para el mapa y su reserva temporal de validación.');
   const id=randomUUID();await db.query("INSERT INTO vulkan_game.campaign_images(id,campaign_id,owner_id,operation_id,fingerprint,bytes,state,category) VALUES($1,$2,$3,$4,$5,$6,'reserved','map')",[id,c.id,req.user.id,operation,b.hash,reserved]);await db.query('INSERT INTO vulkan_game.map_uploads(image_id,total_bytes,hash) VALUES($1,$2,$3)',[id,b.bytes,b.hash]);return {id,state:'reserved',final_bytes:null};
  });res.json({id:row.id,ready:row.state==='ready',assembled:row.final_bytes!==null});
 });
 router.post('/:campaignId/:id/parts/:part',express.raw({type:'image/webp',limit:PART}),async(req,res)=>{
  await locked(req,true,async db=>{
   const row=await upload(db,req,campaign);if(row.state==='ready')return;
   const part=Number(req.params.part),count=Math.ceil(row.total_bytes/PART);
   if(!/^\d$/.test(req.params.part)||part>=count||!Buffer.isBuffer(req.body)||req.body.length!==Math.min(PART,row.total_bytes-part*PART))throw new HttpError(400,'Fragmento no válido.');
   if(row.final_bytes!==null)throw new HttpError(409,'Finaliza la carga ya ensamblada.');const fingerprint=hash(req.body);
   if(row.chunks[String(part)]){if(row.chunks[String(part)]!==fingerprint)throw new HttpError(409,'No se sustituye un fragmento confirmado.');return;}
   await(await storage('POST',`vulkan-campaign-images/${row.campaign_id}/${row.id}.part${part}.webp`,req.body,'image/webp')).body?.cancel();
   await db.query('UPDATE vulkan_game.map_uploads SET chunks=chunks||$2::jsonb WHERE image_id=$1',[row.id,JSON.stringify({[part]:fingerprint})]);
  });res.json({ok:true});
 });
 router.post('/:campaignId/:id/finish',async(req,res)=>{
  R.exact(req.body,[]);
  await locked(req,true,async db=>{
   const row=await upload(db,req,campaign);if(row.state==='ready'||row.final_bytes!==null)return;const count=Math.ceil(row.total_bytes/PART);
   if(Object.keys(row.chunks).length!==count)throw new HttpError(409,'Faltan fragmentos del mapa.');
   const parts=await Promise.all(Array.from({length:count},async(_,i)=>Buffer.from(await(await storage('GET',`authenticated/vulkan-campaign-images/${row.campaign_id}/${row.id}.part${i}.webp`)).arrayBuffer())));
   const bytes=Buffer.concat(parts);if(bytes.length!==row.total_bytes||hash(bytes)!==row.hash)throw new HttpError(400,'Los fragmentos no coinciden con el mapa original.');
   let result,info;try{const image=require('sharp')(bytes,{limitInputPixels:4096*4096,animated:false});info=await image.metadata();if(info.format!=='webp'||info.pages>1||Math.max(info.width,info.height)>4096)throw new Error('format');result=await image.webp({quality:88}).toBuffer();if(result.length>MAX)throw new Error('size');}catch{throw new HttpError(400,'Mapa WebP estático de hasta 4096 píxeles y 8 MB.');}
   await(await storage('POST',`vulkan-campaign-images/${row.campaign_id}/${row.id}.webp`,result,'image/webp')).body?.cancel();
   await db.query('UPDATE vulkan_game.map_uploads SET final_bytes=$2 WHERE image_id=$1',[row.id,result.length]);await db.query('UPDATE vulkan_game.campaign_images SET width=$2,height=$3 WHERE id=$1',[row.id,info.width,info.height]);
  });
  const id=await locked(req,true,async db=>{
   const row=await upload(db,req,campaign);if(row.state==='ready')return row.id;if(row.final_bytes===null)throw new HttpError(409,'El mapa aún no está validado.');
   await(await storage('DELETE','vulkan-campaign-images',JSON.stringify({prefixes:paths(row).slice(1)}),'application/json')).body?.cancel();
   await db.query("UPDATE vulkan_game.campaign_images SET bytes=$2,state='ready' WHERE id=$1",[row.id,row.final_bytes]);await db.query("UPDATE vulkan_game.map_uploads SET chunks='{}'::jsonb WHERE image_id=$1",[row.id]);return row.id;
  });res.json({ok:true,id});
 });return router;
}
module.exports={createRouter,spec,paths};
