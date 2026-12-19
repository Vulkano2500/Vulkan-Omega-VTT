const {HttpError}=require('./security');
const R=require('./game-rules');
const {LEASE_MS,GRACE_MS,presenceTransition,firstFreeSlot,assertGameplay}=require('./encounter-rules');
const unavailable=()=>new HttpError(404,'Sesión no disponible o sin permiso.');
const conflict=message=>new HttpError(409,message);
// Solo cuentan conexiones con membresía y acceso vigentes; un heartbeat no renueva la inactividad.
const validConnections=`SELECT ec.user_id,u.username,LEAST(ec.expires_at,s.last_activity+interval '2 hours') AS valid_until
  FROM vulkan_game.encounter_connections ec JOIN vulkan_auth.users u ON u.id=ec.user_id
  JOIN vulkan_auth.access_sessions s ON s.sid_hash=ec.sid_hash AND s.user_id=u.id
  JOIN vulkan_game.encounters e ON e.id=ec.encounter_id
  JOIN vulkan_game.members m ON m.campaign_id=e.campaign_id AND m.user_id=u.id
  WHERE ec.encounter_id=$1 AND NOT ec.closed AND u.active AND s.auth_version=u.auth_version
  AND LEAST(ec.expires_at,s.last_activity+interval '2 hours')>$2`;
async function current(db,campaignId) {
  if(!campaignId)return null;
  return (await db.query("SELECT * FROM vulkan_game.encounters WHERE campaign_id=$1 AND state<>'ended'",[campaignId])).rows[0] || null;
}
async function assertCampaignGameplay(db,campaignId) {assertGameplay(await current(db,campaignId));}
async function synchronize(db) {
  const rows=(await db.query(`SELECT e.*,c.gm_id AS current_gm,clock_timestamp() AS now,
    (SELECT max(LEAST(ec.expires_at,s.last_activity+interval '2 hours'))
     FROM vulkan_game.encounter_connections ec JOIN vulkan_auth.users u ON u.id=ec.user_id
     JOIN vulkan_auth.access_sessions s ON s.sid_hash=ec.sid_hash AND s.user_id=u.id
     JOIN vulkan_game.members m ON m.campaign_id=c.id AND m.user_id=u.id
     WHERE ec.encounter_id=e.id AND ec.user_id=c.gm_id AND NOT ec.closed AND u.active
     AND s.auth_version=u.auth_version AND LEAST(ec.expires_at,s.last_activity+interval '2 hours')>clock_timestamp()) AS valid_until
    FROM vulkan_game.encounters e JOIN vulkan_game.campaigns c ON c.id=e.campaign_id WHERE e.state<>'ended'`)).rows;
  for(const row of rows) {
    const now=+row.now;const until=row.valid_until?+row.valid_until:null;
    const next=presenceTransition(row,{now,gmId:row.current_gm,validUntil:until});
    const changed=next.state!==row.state || next.pause_reason!==row.pause_reason || next.gm_id!==row.gm_id;
    if(changed || +next.gm_valid_until!==+row.gm_valid_until || +next.gm_missing_since!==+row.gm_missing_since) {
      await db.query(`UPDATE vulkan_game.encounters SET state=$2,pause_reason=$3,gm_id=$4,gm_valid_until=$5,
        gm_missing_since=$6,version=version+$7 WHERE id=$1`,[row.id,next.state,next.pause_reason,next.gm_id,next.gm_valid_until,next.gm_missing_since,changed?1:0]);
      if(changed)await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[row.campaign_id]);
    }
  }
}
async function snapshot(db,campaignId) {
  const row=await current(db,campaignId);
  const now=(await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
  const count=(await db.query("SELECT count(*)::int AS used FROM vulkan_game.encounters WHERE state<>'ended'")).rows[0].used;
  const live=row?(await db.query(validConnections,[row.id,now])).rows:[];
  const people=new Map();
  for(const item of live) {
    const person=people.get(item.user_id) || {id:item.user_id,username:item.username,isGm:item.user_id===row.gm_id,connections:0};
    person.connections++;people.set(item.user_id,person);
  }
  return {current:row?{id:row.id,number:row.number,title:row.title,state:row.state,reason:row.pause_reason,
    version:row.version,startedAt:row.started_at,gmOnline:live.some(item=>item.user_id===row.gm_id),
    gmMissingSince:row.gm_missing_since,autoPauseAt:row.state==='active' && row.gm_missing_since?new Date(+row.gm_missing_since+GRACE_MS):null}:null,
    people:[...people.values()].sort((a,b)=>Number(b.isGm)-Number(a.isGm)||a.username.localeCompare(b.username)),capacity:{used:count,limit:3},serverNow:now};
}
async function connection(db,actor,req,encounter,action) {
  R.id(req.body.connectionId);
  const sequence=req.body.sequence;
  if(!Number.isSafeInteger(sequence) || sequence<1)throw new HttpError(400,'Secuencia de conexión no válida.');
  const access=(await db.query('SELECT last_activity,clock_timestamp() AS now FROM vulkan_auth.access_sessions WHERE sid_hash=$1',[actor.sessionHash])).rows[0];
  if(!access)throw new HttpError(401,'Tu sesión terminó. Vuelve a entrar.');
  const now=access.now;
  const expires=new Date(Math.min(+now+LEASE_MS,+access.last_activity+7200000));
  const result=await db.query(`INSERT INTO vulkan_game.encounter_connections(encounter_id,connection_id,user_id,sid_hash,sequence,expires_at,closed)
    VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(encounter_id,connection_id) DO UPDATE
    SET sequence=EXCLUDED.sequence,expires_at=EXCLUDED.expires_at,closed=EXCLUDED.closed
    WHERE vulkan_game.encounter_connections.user_id=EXCLUDED.user_id AND vulkan_game.encounter_connections.sid_hash=EXCLUDED.sid_hash
    AND vulkan_game.encounter_connections.sequence<EXCLUDED.sequence RETURNING user_id`,
  [encounter.id,req.body.connectionId,actor.id,actor.sessionHash,sequence,expires,action==='leave']);
  if(!result.rowCount) {
    const old=(await db.query('SELECT user_id,sid_hash FROM vulkan_game.encounter_connections WHERE encounter_id=$1 AND connection_id=$2',[encounter.id,req.body.connectionId])).rows[0];
    if(!old || old.user_id!==actor.id || old.sid_hash!==actor.sessionHash)throw unavailable();
  }
  if(action!=='leave'&&result.rowCount)await db.query(`INSERT INTO vulkan_game.encounter_attendance(encounter_id,user_id,was_player) VALUES($1,$2,$3) ON CONFLICT(encounter_id,user_id) DO UPDATE SET was_player=vulkan_game.encounter_attendance.was_player OR EXCLUDED.was_player`,[encounter.id,actor.id,actor.id!==encounter.gm_id]);
  if(action==='leave' && actor.id===encounter.gm_id) {
    const others=(await db.query(validConnections,[encounter.id,now])).rows.some(item=>item.user_id===actor.id);
    if(!others)await db.query('UPDATE vulkan_game.encounters SET gm_valid_until=LEAST(gm_valid_until,$2) WHERE id=$1',[encounter.id,now]);
  }
  // Las señales temporales caducadas no son historial de juego.
  if(sequence===1 || sequence%100===0)await db.query("DELETE FROM vulkan_game.encounter_connections WHERE expires_at<clock_timestamp()-interval '1 day'");
}
function install({route,campaign}) {
  route('get','/campaigns/:id/encounter',async(db,actor,req)=>{
    await campaign(db,actor,req.params.id);const query=R.query(req,['before']);
    const before=query.before===undefined?2147483647:Number(query.before);
    if(!Number.isSafeInteger(before)||before<1||before>2147483647)throw new HttpError(400,'Página del historial no válida.');
    const history=(await db.query(`SELECT e.id,e.number,e.title,e.started_at,e.ended_at,e.registered_players,e.attendance_complete,(SELECT count(*)::int FROM vulkan_game.encounter_attendance a WHERE a.encounter_id=e.id AND a.was_player) AS players_attended FROM vulkan_game.encounters e
      WHERE e.campaign_id=$1 AND e.state='ended' AND e.number<$2 ORDER BY e.number DESC LIMIT 20`,[req.params.id,before])).rows;
    return {...await snapshot(db,req.params.id),history,nextBefore:history.length===20?history.at(-1).number:null};
  });
  route('post','/campaigns/:id/encounter/start',async(db,actor,req)=>{
    const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['title','connectionId']);R.id(req.body.connectionId);
    if(await current(db,c.id))throw conflict('Esta campaña ya tiene una sesión abierta.');
    const occupied=(await db.query("SELECT slot FROM vulkan_game.encounters WHERE state<>'ended'")).rows.map(row=>row.slot);
    const slot=firstFreeSlot(occupied);if(!slot)throw conflict('Hay tres campañas con sesión abierta. Finaliza una de esas sesiones antes de iniciar otra.');
    const row=(await db.query(`INSERT INTO vulkan_game.encounters(campaign_id,number,title,slot,gm_id,gm_valid_until,started_by,registered_players,attendance_complete)
      VALUES($1,(SELECT COALESCE(max(number),0)+1 FROM vulkan_game.encounters WHERE campaign_id=$1),$2,$3,$4,clock_timestamp()+interval '30 seconds',$4,(SELECT count(*) FROM vulkan_game.members WHERE campaign_id=$1 AND user_id<>$4),true) RETURNING *`,
    [c.id,R.text(req.body.title??'','Título',100).trim(),slot,actor.id])).rows[0];
    await connection(db,actor,{...req,body:{...req.body,sequence:1}},row,'heartbeat');
    await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);
    return {ok:true,id:c.id,encounterId:row.id};
  });
  route('post','/campaigns/:id/encounter/presence',async(db,actor,req)=>{
    await campaign(db,actor,req.params.id,false,true);R.exact(req.body,['encounterId','connectionId','sequence','action']);R.id(req.body.encounterId);
    if(!['heartbeat','leave'].includes(req.body.action))throw new HttpError(400,'Acción de conexión no válida.');
    const row=await current(db,req.params.id);
    if(!row || row.id!==req.body.encounterId)return {ended:true};
    await connection(db,actor,req,row,req.body.action);await synchronize(db);
    return snapshot(db,req.params.id);
  },{idempotent:false});
  for(const action of ['pause','resume','end'])route('post',`/campaigns/:id/encounter/${action}`,async(db,actor,req)=>{
    const c=await campaign(db,actor,req.params.id,true,true);R.exact(req.body,['encounterId','version','connectionId']);
    const row=await current(db,c.id);if(!row || row.id!==R.id(req.body.encounterId))throw unavailable();R.checkVersion(row,req.body.version);
    if(action==='end')await finish(db,row,actor.id);
    else {
      if((action==='pause' && row.state!=='active') || (action==='resume' && row.state!=='paused'))throw conflict('El estado de la sesión cambió. Actualiza antes de continuar.');
      if(action==='resume') {
        const exists=await db.query(`SELECT 1 FROM vulkan_game.encounter_connections ec JOIN vulkan_auth.access_sessions s ON s.sid_hash=ec.sid_hash
          WHERE ec.encounter_id=$1 AND ec.connection_id=$2 AND ec.user_id=$3 AND ec.sid_hash=$4 AND NOT ec.closed
          AND LEAST(ec.expires_at,s.last_activity+interval '2 hours')>clock_timestamp()`,[row.id,R.id(req.body.connectionId),actor.id,actor.sessionHash]);
        if(!exists.rowCount)throw conflict('Entra a la sesión con esta pestaña antes de reanudar.');
      }
      await db.query('UPDATE vulkan_game.encounters SET state=$2,pause_reason=$3,version=version+1 WHERE id=$1',[row.id,action==='pause'?'paused':'active',action==='pause'?'manual':null]);
      await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[c.id]);
    }
    return {ok:true,id:c.id,encounterId:row.id};
  });
  route('get','/encounters/admin',async(db,actor)=>{
    if(actor.role!=='admin')throw new HttpError(403,'Solo el administrador puede consultar las sesiones abiertas de la instalación.');
    const items=(await db.query(`SELECT e.id,e.campaign_id,e.number,e.title,e.state,e.version,e.started_at,c.name AS campaign_name,u.username AS gm
      FROM vulkan_game.encounters e JOIN vulkan_game.campaigns c ON c.id=e.campaign_id JOIN vulkan_auth.users u ON u.id=c.gm_id
      WHERE e.state<>'ended' ORDER BY e.slot`)).rows;
    return {items};
  });
  route('post','/encounters/:id/emergency-end',async(db,actor,req)=>{
    if(actor.role!=='admin')throw new HttpError(403,'Solo el administrador puede liberar una sesión olvidada.');R.exact(req.body,['version']);
    const row=(await db.query("SELECT * FROM vulkan_game.encounters WHERE id=$1 AND state<>'ended'",[R.id(req.params.id)])).rows[0];
    if(!row)throw unavailable();R.checkVersion(row,req.body.version);await finish(db,row,actor.id);return {ok:true,id:row.id};
  });
}
async function finish(db,row,actorId) {
  await db.query("UPDATE vulkan_game.encounters SET state='ended',pause_reason=NULL,slot=NULL,ended_at=clock_timestamp(),ended_by=$2,version=version+1 WHERE id=$1",[row.id,actorId]);
  await db.query('UPDATE vulkan_game.encounters SET registered_players=(SELECT count(*) FROM vulkan_game.members m JOIN vulkan_game.campaigns c ON c.id=m.campaign_id WHERE m.campaign_id=$2 AND m.user_id<>c.gm_id) WHERE id=$1',[row.id,row.campaign_id]);
  await db.query('DELETE FROM vulkan_game.encounter_connections WHERE encounter_id=$1',[row.id]);
  await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1',[row.campaign_id]);
}
module.exports={install,current,snapshot,synchronize,assertCampaignGameplay};
