const express=require('express');
const { randomUUID,createHash }=require('node:crypto');
const { HttpError }=require('./security');
const R=require('./game-rules');
const { checkQuota,decodePortrait,PERSONAL,GLOBAL,MAX }=require('./portrait-rules');
const router=express.Router();
const missing=()=>new HttpError(404,'Retrato no disponible.');
const {locked,storage,ensurePrivateBucket}=require('./media-storage');
const pathOf=row=>`vulkan-portraits/${row.owner_id}/${row.id}.webp`;
router.post('/upload',express.raw({type:'image/webp',limit:MAX}),async(req,res)=>{
  const operation=R.id(req.get('x-operation-id'));
  await ensurePrivateBucket('vulkan-portraits');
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
    const usage=(await db.query(`SELECT COALESCE(sum(bytes) FILTER(WHERE owner_id=$1),0) AS personal,COALESCE(sum(bytes),0) +
      (SELECT COALESCE(sum(bytes),0) FROM vulkan_game.campaign_images WHERE state<>'deleted') AS global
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
    const items=(await db.query(`SELECT p.id,p.bytes,p.state,EXISTS(SELECT 1 FROM vulkan_game.personal_npcs WHERE portrait_id=p.id UNION ALL SELECT 1 FROM vulkan_auth.users WHERE profile_portrait=p.id UNION ALL SELECT 1 FROM vulkan_game.characters ch WHERE ch.portrait=p.id UNION ALL SELECT 1 FROM vulkan_game.campaign_npcs n WHERE n.personal_portrait_id=p.id UNION ALL SELECT 1 FROM vulkan_game.requests WHERE state='pending' AND kind='join' AND payload->>'portrait'=p.id::text UNION ALL SELECT 1 FROM vulkan_game.narrative_scenes WHERE personal_portrait_id=p.id UNION ALL SELECT 1 FROM vulkan_game.narrative_state WHERE presentation_personal_portrait_id=p.id) AS in_use
      FROM vulkan_game.portraits p WHERE p.owner_id=$1 AND p.state<>'deleted' ORDER BY p.created_at DESC`,[req.user.id])).rows;
    const total=(await db.query("SELECT COALESCE(sum(bytes),0)+(SELECT COALESCE(sum(bytes),0) FROM vulkan_game.campaign_images WHERE state<>'deleted') AS bytes FROM vulkan_game.portraits WHERE state<>'deleted'")).rows[0];
    return {items,personal:items.reduce((sum,row)=>sum+row.bytes,0),personalLimit:PERSONAL,global:Number(total.bytes),globalLimit:GLOBAL};
  });res.json(result);
});
router.post('/:id/delete',async(req,res)=>{
  R.exact(req.body,[]);const id=R.id(req.params.id);
  await locked(req,true,async db=>{
    const row=(await db.query('SELECT * FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2',[id,req.user.id])).rows[0];
    if(!row) throw missing();
    if(row.state==='deleted') return;
    if((await db.query(`SELECT 1 FROM vulkan_game.personal_npcs WHERE portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_auth.users WHERE profile_portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.characters WHERE portrait=$1 UNION ALL SELECT 1 FROM vulkan_game.campaign_npcs WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.requests WHERE state='pending' AND kind='join' AND payload->>'portrait'=$1::text UNION ALL SELECT 1 FROM vulkan_game.narrative_scenes WHERE personal_portrait_id=$1 UNION ALL SELECT 1 FROM vulkan_game.narrative_state WHERE presentation_personal_portrait_id=$1 LIMIT 1`,[id])).rowCount) throw new HttpError(409,'El retrato está en uso. Sustitúyelo en todas las fichas antes de eliminarlo.');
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
      (p.owner_id=$2 OR EXISTS(SELECT 1 FROM vulkan_auth.users au JOIN vulkan_game.members am ON am.user_id=au.id JOIN vulkan_game.members vm ON vm.campaign_id=am.campaign_id AND vm.user_id=$2 WHERE au.active AND au.profile_portrait=p.id) OR EXISTS(SELECT 1 FROM vulkan_game.requests r JOIN vulkan_game.campaigns rc ON rc.id=r.campaign_id
        JOIN vulkan_game.members rm ON rm.campaign_id=rc.id AND rm.user_id=$2 JOIN vulkan_game.members om ON om.campaign_id=rc.id AND om.user_id=r.owner_id
        LEFT JOIN vulkan_game.characters ch ON ch.id=r.character_id
        WHERE r.state='pending' AND r.kind='join' AND rc.gm_id=$2 AND p.id::text=COALESCE(r.payload->>'portrait',CASE WHEN ch.version=(r.payload->>'version')::int+1 THEN ch.portrait::text END)) OR EXISTS(SELECT 1 FROM vulkan_game.characters ch JOIN vulkan_game.campaigns c ON c.id=ch.campaign_id
        JOIN vulkan_game.members viewer ON viewer.campaign_id=c.id AND viewer.user_id=$2
        JOIN vulkan_game.members owner ON owner.campaign_id=c.id AND owner.user_id=ch.owner_id
        WHERE ch.portrait=p.id AND (c.gm_id=$2 OR ch.shared)) OR EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs n JOIN vulkan_game.campaigns nc ON nc.id=n.campaign_id JOIN vulkan_game.members nm ON nm.campaign_id=nc.id AND nm.user_id=$2 WHERE n.personal_portrait_id=p.id AND (nc.gm_id=$2 OR n.requested_by=$2 OR (n.approval_state='approved' AND (n.visible OR n.controller_id=$2)))) OR EXISTS(SELECT 1 FROM vulkan_game.narrative_scenes hs JOIN vulkan_game.campaigns hc ON hc.id=hs.campaign_id JOIN vulkan_game.members hm ON hm.campaign_id=hc.id AND hm.user_id=$2 WHERE hs.personal_portrait_id=p.id AND hc.gm_id=$2) OR EXISTS(SELECT 1 FROM vulkan_game.narrative_state ps JOIN vulkan_game.members pm ON pm.campaign_id=ps.campaign_id AND pm.user_id=$2 WHERE ps.presentation_personal_portrait_id=p.id))`,[R.id(req.params.id),req.user.id])).rows[0];
    if(!row) throw missing();
    const response=await storage('GET',`authenticated/${pathOf(row)}`);
    return Buffer.from(await response.arrayBuffer());
  });res.set('Cache-Control','no-store').type('image/webp').send(buffer);
});
module.exports={router};
