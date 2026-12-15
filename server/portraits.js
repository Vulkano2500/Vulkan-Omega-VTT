const express=require('express');
const { randomUUID,createHash }=require('node:crypto');
const { transaction }=require('./db');
const { HttpError,digest }=require('./security');
const R=require('./game-rules');
const { checkQuota,decodePortrait,PERSONAL,GLOBAL,MAX }=require('./portrait-rules');
const router=express.Router();
const missing=()=>new HttpError(404,'Retrato no disponible.');
function locked(req,write,work) {
  return transaction(async db=>{
    await db.query(write?'SELECT pg_advisory_xact_lock(81642)':'SELECT pg_advisory_xact_lock_shared(81642)');
    const valid=await db.query(`SELECT u.id FROM vulkan_auth.users u JOIN vulkan_auth.access_sessions s ON s.user_id=u.id
      WHERE u.id=$1 AND u.active AND u.auth_version=$2 AND s.auth_version=u.auth_version AND s.sid_hash=$3
      AND s.last_activity>clock_timestamp()-interval '2 hours' FOR SHARE OF u,s`,[req.user.id,req.user.auth_version,digest(req.sessionID)]);
    if(!valid.rowCount) throw new HttpError(401,'Tu sesión terminó. Vuelve a entrar.');
    return work(db);
  });
}
async function storage(method,path,body,type) {
  const url=new URL(process.env.SUPABASE_URL || 'https://invalid.invalid');
  const key=process.env.SUPABASE_SECRET_KEY;
  if(url.protocol!=='https:' || !url.hostname.endsWith('.supabase.co') || !key?.startsWith('sb_secret_')) throw new HttpError(503,'Configura SUPABASE_URL y SUPABASE_SECRET_KEY en el servidor.');
  let response;
  try {
    response=await fetch(new URL(`/storage/v1/object/${path}`,url),{
      method,headers:{apikey:key,...(type?{'Content-Type':type}:{}),...(method==='POST'?{'x-upsert':'true'}:{})},
      ...(body===undefined?{}:{body}),signal:AbortSignal.timeout(8000),redirect:'error',
    });
  } catch { throw new HttpError(503,'Storage no respondió. Conserva el recorte y reintenta.'); }
  if(!response.ok) { await response.body?.cancel(); throw new HttpError(503,'No se pudo acceder a Storage. Revisa el bucket privado y la clave del servidor.'); }
  return response;
}
const pathOf=row=>`vulkan-portraits/${row.owner_id}/${row.id}.webp`;
router.post('/upload',express.raw({type:'image/webp',limit:MAX}),async(req,res)=>{
  const operation=R.id(req.get('x-operation-id'));
  const buffer=await decodePortrait(req.body);
  const fingerprint=createHash('sha256').update(req.body).digest('hex');
  const reservation=await locked(req,true,async db=>{
    const previous=await db.query('SELECT * FROM vulkan_game.portraits WHERE owner_id=$1 AND operation_id=$2',[req.user.id,operation]);
    if(previous.rowCount) {
      const row=previous.rows[0];
      if(row.fingerprint!==fingerprint) throw new HttpError(409,'Esta operación pertenece a otro recorte.');
      if(!['reserved','ready'].includes(row.state)) throw new HttpError(409,'El retrato fue eliminado. Selecciona la imagen otra vez.');
      return row;
    }
    const usage=(await db.query(`SELECT COALESCE(sum(bytes) FILTER(WHERE owner_id=$1),0) AS personal,COALESCE(sum(bytes),0) AS global
      FROM vulkan_game.portraits WHERE state<>'deleted'`,[req.user.id])).rows[0];
    checkQuota(usage.personal,usage.global,buffer.length);
    const id=randomUUID();
    return (await db.query(`INSERT INTO vulkan_game.portraits(id,owner_id,operation_id,fingerprint,bytes,state) VALUES($1,$2,$3,$4,$5,'reserved') RETURNING *`,[id,req.user.id,operation,fingerprint,buffer.length])).rows[0];
  });
  // La reserva ya está confirmada: una caída o respuesta perdida no libera cuota inexistente.
  const result=await locked(req,true,async db=>{
    const row=(await db.query('SELECT * FROM vulkan_game.portraits WHERE id=$1',[reservation.id])).rows[0];
    if(row.state==='ready') return {ok:true,id:row.id};
    if(row.state!=='reserved') throw new HttpError(409,'El retrato ya no está disponible.');
    await (await storage('POST',pathOf(row),buffer,'image/webp')).body?.cancel();
    await db.query("UPDATE vulkan_game.portraits SET state='ready' WHERE id=$1",[row.id]);
    return {ok:true,id:row.id};
  });
  res.json(result);
});
router.get('/',async(req,res)=>{
  const result=await locked(req,false,async db=>{
    const items=(await db.query(`SELECT p.id,p.bytes,p.state,EXISTS(SELECT 1 FROM vulkan_game.characters ch WHERE ch.portrait=p.id) AS in_use
      FROM vulkan_game.portraits p WHERE p.owner_id=$1 AND p.state<>'deleted' ORDER BY p.created_at DESC`,[req.user.id])).rows;
    const total=(await db.query("SELECT COALESCE(sum(bytes),0) AS bytes FROM vulkan_game.portraits WHERE state<>'deleted'")).rows[0];
    return {items,personal:items.reduce((sum,row)=>sum+row.bytes,0),personalLimit:PERSONAL,global:Number(total.bytes),globalLimit:GLOBAL};
  });res.json(result);
});
router.post('/:id/delete',async(req,res)=>{
  R.exact(req.body,[]);const id=R.id(req.params.id);
  await locked(req,true,async db=>{
    const row=(await db.query('SELECT * FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2',[id,req.user.id])).rows[0];
    if(!row) throw missing();
    if(row.state==='deleted') return;
    if((await db.query('SELECT 1 FROM vulkan_game.characters WHERE portrait=$1 LIMIT 1',[id])).rowCount) throw new HttpError(409,'El retrato está en uso. Sustitúyelo en todas las fichas antes de eliminarlo.');
    await db.query("UPDATE vulkan_game.portraits SET state='deleting' WHERE id=$1",[id]);
  });
  await locked(req,true,async db=>{
    const row=(await db.query('SELECT * FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2',[id,req.user.id])).rows[0];
    if(row.state==='deleted') return;
    const body=JSON.stringify({prefixes:[`${row.owner_id}/${row.id}.webp`]});
    await (await storage('DELETE','vulkan-portraits',body,'application/json')).body?.cancel();
    await db.query("UPDATE vulkan_game.portraits SET state='deleted' WHERE id=$1",[id]);
  });res.json({ok:true,id});
});
router.get('/:id',async(req,res)=>{
  const buffer=await locked(req,false,async db=>{
    const row=(await db.query(`SELECT p.* FROM vulkan_game.portraits p WHERE p.id=$1 AND p.state='ready' AND
      (p.owner_id=$2 OR EXISTS(SELECT 1 FROM vulkan_game.characters ch JOIN vulkan_game.campaigns c ON c.id=ch.campaign_id
        JOIN vulkan_game.members viewer ON viewer.campaign_id=c.id AND viewer.user_id=$2
        JOIN vulkan_game.members owner ON owner.campaign_id=c.id AND owner.user_id=ch.owner_id
        WHERE ch.portrait=p.id AND (c.gm_id=$2 OR ch.shared)))`,[R.id(req.params.id),req.user.id])).rows[0];
    if(!row) throw missing();
    const response=await storage('GET',`authenticated/${pathOf(row)}`);
    return Buffer.from(await response.arrayBuffer());
  });res.set('Cache-Control','no-store').type('image/webp').send(buffer);
});
module.exports={router};
