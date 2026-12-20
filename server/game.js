const express = require('express');
const { transaction } = require('./db');
const { HttpError, digest, username } = require('./security');
const R = require('./game-rules');
const E = require('./encounters');
const {prepareDeletion,finishDeletion}=require('./media-deletion');
const {campaignOptions,playerCount,assertCapacity}=require('./campaign-options');
const {readyImage}=require('./campaign-images');
const router = express.Router();
router.use('/portraits', require('./portraits').router);
const unavailable = () => new HttpError(404, 'Contenido no disponible o sin permiso.');
const conflict = message => new HttpError(409, message);

function route(method, path, handler, {idempotent=true,afterCommit=null}={}) {
  router[method](path, async (req, res) => {
    const write = method !== 'get';
    const actor = req.user;
    const result = await transaction(async db => {
      // La lectura también puede confirmar una pausa por ausencia; el bloqueo
      // exclusivo ordena plazas, señales de presencia y cambios de juego.
      await db.query('SELECT pg_advisory_xact_lock(81642)');
      const valid = await db.query(`SELECT u.id FROM vulkan_auth.users u JOIN vulkan_auth.access_sessions s ON s.user_id = u.id
        WHERE u.id=$1 AND u.active AND u.auth_version=$2 AND s.auth_version=u.auth_version AND s.sid_hash=$3
        AND s.last_activity > clock_timestamp() - interval '2 hours' FOR SHARE OF u, s`,
      [actor.id, actor.auth_version, digest(req.sessionID)]);
      if (!valid.rowCount) throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
      await E.synchronize(db);
      let operation; let fingerprint;
      if (write && idempotent) {
        operation = R.id(req.get('x-operation-id'));
        fingerprint = digest(`${req.method}:${req.originalUrl}:${JSON.stringify(req.body)}`);
        const previous = await db.query(`SELECT fingerprint,result FROM vulkan_game.receipts WHERE actor_id=$1 AND operation_id=$2`, [actor.id, operation]);
        if (previous.rowCount) {
          if (previous.rows[0].fingerprint !== fingerprint) throw conflict('No reutilices una operación para datos distintos.');
          return previous.rows[0].result;
        }
      }
      const response = await handler(db, actor, req);
      if (write && idempotent) {
        // Solo confirmación e ID, nunca fichas o notas reutilizables tras revocar.
        await db.query(`INSERT INTO vulkan_game.receipts(actor_id,operation_id,fingerprint,result) VALUES ($1,$2,$3,$4)`, [actor.id, operation, fingerprint, JSON.stringify(response)]);
      }
      return response;
    });
    if(afterCommit)await afterCommit(req,result);
    res.json(result);
  });
}
async function campaign(db, actor, value, gm = false, writable = false) {
  const { rows } = await db.query(`SELECT c.* FROM vulkan_game.campaigns c JOIN vulkan_game.members m ON m.campaign_id=c.id
    WHERE c.id=$1 AND m.user_id=$2`, [R.id(value), actor.id]);
  const row = rows[0];
  if (!row || (gm && row.gm_id !== actor.id)) throw unavailable();
  if (writable && row.archived) throw conflict('La campaña está archivada y solo permite consulta.');
  return row;
}
async function character(db, actor, value, ownerOnly = false) {
  const { rows } = await db.query('SELECT * FROM vulkan_game.characters WHERE id=$1', [R.id(value)]);
  const row = rows[0];
  if (!row) throw unavailable();
  let context;
  if (row.campaign_id) {
    const member = await db.query(`SELECT c.* FROM vulkan_game.campaigns c JOIN vulkan_game.members m ON m.campaign_id=c.id WHERE c.id=$1 AND m.user_id=$2`, [row.campaign_id, actor.id]);
    context = member.rows[0];
  }
  const owner = row.owner_id === actor.id;
  if (!owner && (ownerOnly || context?.gm_id !== actor.id)) throw unavailable();
  const pending = await db.query("SELECT * FROM vulkan_game.requests WHERE character_id=$1 AND state='pending'", [row.id]);
  return { row, context, owner, pending: pending.rows[0] };
}
async function saveSheet(db, row, patch, meta = {}) {
  await E.assertCampaignGameplay(db,row.campaign_id);
  const sheet = R.mergeSheet(row.sheet, patch);
  const revisions = { ...row.structure_versions };
  for (const key of R.STRUCTURAL) if (key in patch && patch[key] !== row.sheet[key]) revisions[key] = (revisions[key] || 0) + 1;
  await db.query(`UPDATE vulkan_game.characters SET sheet=$2,description=$3,structure_versions=$4,version=version+1 WHERE id=$1`,
  [row.id, JSON.stringify(sheet), meta.description ?? row.description, JSON.stringify(revisions)]);
  if (row.campaign_id) await touchCampaign(db, row.campaign_id);
}
async function touchCampaign(db, campaignId) {
  await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1', [campaignId]);
}
async function detach(db, campaignId, userId) {
  await db.query('DELETE FROM vulkan_game.tactical_tokens WHERE campaign_id=$1 AND character_id IN(SELECT id FROM vulkan_game.characters WHERE campaign_id=$1 AND owner_id=$2)',[campaignId,userId]);
  await db.query('UPDATE vulkan_game.campaign_npcs SET controller_id=NULL,version=version+1 WHERE campaign_id=$1 AND controller_id=$2',[campaignId,userId]);
  await db.query("UPDATE vulkan_game.campaign_npcs SET approval_state='rejected',version=version+1 WHERE campaign_id=$1 AND requested_by=$2 AND approval_state='pending'",[campaignId,userId]);
  await db.query(`UPDATE vulkan_game.characters SET campaign_id=NULL,shared=false,version=version+1 WHERE campaign_id=$1 AND owner_id=$2`, [campaignId, userId]);
  await db.query(`UPDATE vulkan_game.requests SET state='cancelled',reason='La membresía terminó.',resolved_at=now()
    WHERE campaign_id=$1 AND owner_id=$2 AND state='pending'`, [campaignId, userId]);
  await db.query("UPDATE vulkan_game.invitations SET state='cancelled' WHERE campaign_id=$1 AND user_id=$2 AND state='pending'", [campaignId, userId]);
  await db.query('UPDATE vulkan_game.campaigns SET pending_gm_id=NULL WHERE id=$1 AND pending_gm_id=$2', [campaignId, userId]);
  await db.query('DELETE FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2', [campaignId, userId]);
  await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1', [campaignId]);
}

route('get', '/access', async (db, actor, req) => {
  const query=R.query(req,['campaignId','characterId']);
  const result = {};
  if (query.campaignId) {
    const c = await campaign(db, actor, query.campaignId);
    result.campaign = { version: c.version, archived: c.archived, gmId: c.gm_id };
  }
  if (query.characterId) {
    const { row, context, owner } = await character(db, actor, query.characterId);
    result.character = { version: row.version, archived: Boolean(context?.archived), isOwner: owner,
      gmId: context?.gm_id ?? null, campaignId: row.campaign_id };
    result.character.encounter=await E.current(db,row.campaign_id);
    if (owner) result.character.notesVersion = (await db.query('SELECT version FROM vulkan_game.private_notes WHERE character_id=$1', [row.id])).rows[0].version;
  }
  return result;
});
route('get', '/home', async (db, actor) => {
  const campaigns = await db.query(`SELECT c.id,c.name,c.description,c.cover_image_id,c.ruleset,c.player_capacity,c.card_color,c.card_gradient,
    (SELECT e.state FROM vulkan_game.encounters e WHERE e.campaign_id=c.id AND e.state<>'ended' LIMIT 1) AS session_state,(SELECT ns.mode FROM vulkan_game.narrative_state ns WHERE ns.campaign_id=c.id) AS session_mode,
    (SELECT count(*)::int FROM vulkan_game.members p WHERE p.campaign_id=c.id AND p.user_id<>c.gm_id) AS player_count,c.archived,c.version,(c.gm_id=$1) AS is_gm FROM vulkan_game.campaigns c
    JOIN vulkan_game.members m ON m.campaign_id=c.id WHERE m.user_id=$1 ORDER BY c.created_at DESC`, [actor.id]);
  const invitations = await db.query(`SELECT i.id,c.name,c.description,u.username AS gm,i.expires_at,c.archived FROM vulkan_game.invitations i
    JOIN vulkan_game.campaigns c ON c.id=i.campaign_id JOIN vulkan_auth.users u ON u.id=c.gm_id
    WHERE i.user_id=$1 AND i.state='pending' AND i.expires_at > clock_timestamp() ORDER BY i.created_at DESC`, [actor.id]);
  const characters = await db.query(`SELECT ch.id,ch.sheet->>'char_name' AS name,ch.sheet->>'class_level' AS class_level,
    ch.sheet->>'level' AS level,ch.description,ch.portrait,ch.version,ch.campaign_id,c.name AS campaign_name,c.archived,ch.shared
    FROM vulkan_game.characters ch LEFT JOIN vulkan_game.campaigns c ON c.id=ch.campaign_id WHERE ch.owner_id=$1 ORDER BY ch.created_at DESC`, [actor.id]);
  return { campaigns: campaigns.rows, invitations: invitations.rows, characters: characters.rows };
});
route('post', '/campaigns', async (db, actor, req) => {
  R.exact(req.body, ['name','description','ruleset','playerCapacity','cardColor']);
  const name = R.text(req.body.name, 'Nombre', 100, true).trim();
  const description = R.text(req.body.description ?? '', 'Descripción', 4000);
  const options=campaignOptions(req.body);
  const { rows } = await db.query('INSERT INTO vulkan_game.campaigns(name,description,gm_id,ruleset,player_capacity,card_color) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [name,description,actor.id,options.ruleset,options.playerCapacity,options.cardColor]);
  await db.query('INSERT INTO vulkan_game.members(campaign_id,user_id) VALUES ($1,$2)', [rows[0].id, actor.id]);
  return { ok: true, id: rows[0].id };
});
route('get', '/campaigns/:id', async (db, actor, req) => {
  const c = await campaign(db, actor, req.params.id);
  const gm = c.gm_id === actor.id;
  const members = await db.query(`SELECT u.id,u.username,(u.id=$2) AS is_gm FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 ORDER BY u.username`, [c.id, c.gm_id]);
  const roster = await db.query(`SELECT ch.id,ch.sheet->>'char_name' AS name,ch.owner_id,u.username AS owner_name,ch.portrait,ch.description,CASE WHEN $2 OR ch.owner_id=$3 THEN ch.version END AS version,ch.sheet->>'class_level' AS class_level,ch.sheet->>'level' AS level FROM vulkan_game.characters ch JOIN vulkan_auth.users u ON u.id=ch.owner_id WHERE ch.campaign_id=$1`, [c.id, gm, actor.id]);
  const shared = await db.query(`SELECT ch.id,ch.portrait,ch.description,u.username AS owner_name FROM vulkan_game.characters ch
    JOIN vulkan_auth.users u ON u.id=ch.owner_id JOIN vulkan_game.members m ON m.user_id=ch.owner_id AND m.campaign_id=ch.campaign_id
    WHERE ch.campaign_id=$1 AND ch.shared ORDER BY ch.created_at`, [c.id]);
  const requests = await db.query(`SELECT r.id,r.character_id,r.kind,r.state,r.reason,
    CASE WHEN r.state='pending' THEN r.payload ELSE '{}'::jsonb END AS payload,
    CASE WHEN r.state='pending' AND r.kind='join' THEN COALESCE(r.payload->>'portrait',(SELECT ch.portrait::text FROM vulkan_game.characters ch WHERE ch.id=r.character_id AND ch.version=(r.payload->>'version')::int+1)) END AS portrait,r.created_at,r.resolved_at,u.username AS owner_name
    FROM vulkan_game.requests r JOIN vulkan_auth.users u ON u.id=r.owner_id
    JOIN vulkan_game.members m ON m.user_id=r.owner_id AND m.campaign_id=r.campaign_id
    WHERE r.campaign_id=$1 AND ($2 OR r.owner_id=$3)
    ORDER BY r.created_at DESC LIMIT 100`, [c.id, gm, actor.id]);
  const invitations = gm ? await db.query(`SELECT i.id,u.username,i.expires_at,i.state,(i.expires_at<=clock_timestamp()) AS expired FROM vulkan_game.invitations i
    JOIN vulkan_auth.users u ON u.id=i.user_id WHERE campaign_id=$1 ORDER BY i.created_at DESC LIMIT 100`, [c.id]) : { rows: [] };
  return { campaign: { id: c.id, name: c.name, description: c.description, archived: c.archived, version: c.version,
    ruleset:c.ruleset,playerCapacity:c.player_capacity,cardColor:c.card_color,cardGradient:c.card_gradient,coverImageId:c.cover_image_id, gmId: c.gm_id, isGm: gm, pendingGmId: c.pending_gm_id }, members: members.rows, roster: roster.rows,
  shared: gm?shared.rows.map(R.sharedView):[], requests: gm?requests.rows:[], invitations: invitations.rows };
});
route('post', '/campaigns/:id/update', async (db, actor, req) => {
  R.exact(req.body, ['version','name','description','archived','ruleset','playerCapacity','cardColor','imageId','cardGradient']);
  const c = await campaign(db, actor, req.params.id, true);
  R.checkVersion(c, req.body.version);
  if (typeof req.body.archived !== 'boolean') throw new HttpError(400, 'Estado de campaña no válido.');
  if(req.body.archived && await E.current(db,c.id)) throw conflict('Finaliza la sesión abierta antes de archivar la campaña.');
  if (c.archived && req.body.archived) throw conflict('Reactiva la campaña antes de editar sus datos.');
  const options=campaignOptions(req.body,c);
  const gradient=Object.hasOwn(req.body,'cardGradient')?req.body.cardGradient:c.card_gradient;if(gradient!==null&&gradient!==undefined&&(!Array.isArray(gradient)||gradient.length<2||gradient.length>3||!gradient.every(v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))))throw new HttpError(400,'Gradiente de dos o tres colores #RRGGBB.');
  const imageId=Object.hasOwn(req.body,'imageId')?req.body.imageId:c.cover_image_id;
  if(Object.hasOwn(req.body,'imageId'))await readyImage(db,c.id,imageId);
  if(options.playerCapacity!==c.player_capacity&&options.playerCapacity<(await playerCount(db,c.id)))throw conflict('No puedes reducir la capacidad por debajo de los jugadores actuales.');
  await db.query(`UPDATE vulkan_game.campaigns SET name=$2,description=$3,archived=$4,ruleset=$5,player_capacity=$6,card_color=$7,cover_image_id=$8,card_gradient=$9,version=version+1 WHERE id=$1`,
   [c.id,R.text(req.body.name,'Nombre',100,true).trim(),R.text(req.body.description,'Descripción',4000),req.body.archived,options.ruleset,options.playerCapacity,options.cardColor,imageId,gradient??null]);
  return { ok: true, id: c.id };
});
route('post', '/campaigns/:id/invite', async (db, actor, req) => {
  R.exact(req.body, ['username']);
  const c = await campaign(db, actor, req.params.id, true, true);
  const name = username(req.body.username);
  const found = await db.query('SELECT id FROM vulkan_auth.users WHERE username_key=lower($1) AND active', [name]);
  const target = found.rows[0];
  if (!target) throw new HttpError(404, 'No existe una cuenta activa con ese usuario.');
  const member = await db.query('SELECT user_id FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2', [c.id, target.id]);
  if (member.rowCount) throw conflict('Ese usuario ya pertenece a la campaña.');
  await assertCapacity(db,c);
  await db.query(`UPDATE vulkan_game.invitations SET state='cancelled' WHERE campaign_id=$1 AND user_id=$2 AND state='pending' AND expires_at<=clock_timestamp()`, [c.id, target.id]);
  const pending = await db.query("SELECT id FROM vulkan_game.invitations WHERE campaign_id=$1 AND user_id=$2 AND state='pending'", [c.id, target.id]);
  if (pending.rowCount) throw conflict('Ya hay una invitación pendiente para esa cuenta.');
  const { rows } = await db.query('INSERT INTO vulkan_game.invitations(campaign_id,user_id) VALUES ($1,$2) RETURNING id', [c.id, target.id]);
  await touchCampaign(db, c.id);
  return { ok: true, id: rows[0].id };
});
route('post', '/invitations/:id/respond', async (db, actor, req) => {
  R.exact(req.body, ['accept']);
  if (typeof req.body.accept !== 'boolean') throw new HttpError(400, 'Respuesta no válida.');
  const { rows } = await db.query('SELECT * FROM vulkan_game.invitations WHERE id=$1 AND user_id=$2', [R.id(req.params.id), actor.id]);
  const i = rows[0];
  if (!i) throw unavailable();
  const valid = await db.query("SELECT id FROM vulkan_game.invitations WHERE id=$1 AND state='pending' AND expires_at>clock_timestamp()", [i.id]);
  if (!valid.rowCount) throw conflict('La invitación ya no está disponible.');
  const c = await db.query('SELECT id,archived,player_capacity FROM vulkan_game.campaigns WHERE id=$1', [i.campaign_id]);
  if (req.body.accept && c.rows[0].archived) throw conflict('La campaña está archivada.');
  if(req.body.accept&&!(await db.query('SELECT 1 FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2',[i.campaign_id,actor.id])).rowCount)await assertCapacity(db,c.rows[0]);
  const consumed = await db.query(`UPDATE vulkan_game.invitations SET state=$2
    WHERE id=$1 AND state='pending' AND expires_at>clock_timestamp() RETURNING id`, [i.id, req.body.accept ? 'accepted' : 'declined']);
  if (!consumed.rowCount) throw conflict('La invitación ya no está disponible.');
  if (req.body.accept) {
    await db.query('INSERT INTO vulkan_game.members(campaign_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [i.campaign_id, actor.id]);
    await db.query('UPDATE vulkan_game.campaigns SET version=version+1 WHERE id=$1', [i.campaign_id]);
  }
  return { ok: true, id: i.campaign_id };
});
route('post', '/campaigns/:id/invitations/:invite/cancel', async (db, actor, req) => {
  R.exact(req.body, []);
  const c = await campaign(db, actor, req.params.id, true);
  await db.query("UPDATE vulkan_game.invitations SET state='cancelled' WHERE id=$1 AND campaign_id=$2 AND state='pending'", [R.id(req.params.invite), c.id]);
  await touchCampaign(db, c.id);
  return { ok: true, id: c.id };
});
route('post', '/campaigns/:id/leave', async (db, actor, req) => {
  R.exact(req.body, []);
  const c = await campaign(db, actor, req.params.id);
  if (c.gm_id === actor.id) throw conflict('Transfiere la dirección y espera su aceptación antes de abandonar.');
  await detach(db, c.id, actor.id);
  return { ok: true, id: c.id };
});
route('post', '/campaigns/:id/remove', async (db, actor, req) => {
  R.exact(req.body, ['userId']);
  const c = await campaign(db, actor, req.params.id, true, true);
  const target = R.id(req.body.userId);
  if (target === c.gm_id) throw conflict('El GM no puede expulsarse a sí mismo.');
  await detach(db, c.id, target);
  return { ok: true, id: c.id };
});
route('post', '/campaigns/:id/transfer', async (db, actor, req) => {
  R.exact(req.body, ['version','userId']);
  const c = await campaign(db, actor, req.params.id, true, true);
  R.checkVersion(c, req.body.version);
  const target = req.body.userId === null ? null : R.id(req.body.userId);
  if (target) {
    const member = await db.query(`SELECT m.user_id FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND m.user_id=$2 AND u.active`, [c.id, target]);
    if (!member.rowCount || target === c.gm_id) throw unavailable();
  }
  await db.query('UPDATE vulkan_game.campaigns SET pending_gm_id=$2,version=version+1 WHERE id=$1', [c.id, target]);
  return { ok: true, id: c.id };
});
route('post', '/campaigns/:id/transfer/respond', async (db, actor, req) => {
  R.exact(req.body, ['version','accept']);
  const c = await campaign(db, actor, req.params.id, false, true);
  R.checkVersion(c, req.body.version);
  if (typeof req.body.accept !== 'boolean' || c.pending_gm_id !== actor.id) throw unavailable();
  if(req.body.accept)await db.query('UPDATE vulkan_game.members SET chat_color=NULL WHERE campaign_id=$1 AND user_id=$2',[c.id,actor.id]);
  await db.query('UPDATE vulkan_game.campaigns SET gm_id=$2,pending_gm_id=NULL,version=version+1 WHERE id=$1', [c.id, req.body.accept ? actor.id : c.gm_id]);
  await E.synchronize(db);
  return { ok: true, id: c.id };
});

async function ownPortrait(db,actor,id) {
  const result=await db.query("SELECT id FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[R.id(id),actor.id]);
  if(!result.rowCount) throw new HttpError(400,'Selecciona un retrato propio cuya subida haya terminado.');
}
route('post','/characters/:id/portrait',async(db,actor,req)=>{
  R.exact(req.body,['version','portraitId']);
  const {row,context,pending}=await character(db,actor,req.params.id,true);
  R.checkVersion(row,req.body.version);
  await E.assertCampaignGameplay(db,row.campaign_id);
  if(context?.archived || pending?.kind==='join') throw conflict('No puedes cambiar el retrato durante una incorporación pendiente o en una campaña archivada.');
  if(req.body.portraitId!==null) await ownPortrait(db,actor,req.body.portraitId);
  await db.query('UPDATE vulkan_game.characters SET portrait=$2,version=version+1 WHERE id=$1',[row.id,req.body.portraitId]);
  if(row.campaign_id) await touchCampaign(db,row.campaign_id);
  return {ok:true,id:row.id};
});
route('post','/characters/:id/delete',async(db,actor,req)=>{
 R.exact(req.body,['version']);const {row,context}=await character(db,actor,req.params.id,true);R.checkVersion(row,req.body.version);
 if(context?.archived)throw conflict('Reactiva la campaña antes de eliminar su personaje.');
 await E.assertCampaignGameplay(db,row.campaign_id);
 const affected=(await db.query('SELECT DISTINCT campaign_id FROM vulkan_game.requests WHERE character_id=$1',[row.id])).rows.map(item=>item.campaign_id);
 await db.query('DELETE FROM vulkan_game.private_notes WHERE character_id=$1',[row.id]);
 await db.query('DELETE FROM vulkan_game.requests WHERE character_id=$1',[row.id]);
 await db.query('DELETE FROM vulkan_game.characters WHERE id=$1',[row.id]);
 for(const id of new Set([...affected,...(row.campaign_id?[row.campaign_id]:[])]))await touchCampaign(db,id);
 const media=await prepareDeletion(db,{kind:'portrait',id:row.portrait,ownerId:actor.id});
 return {ok:true,id:row.id,...media};
},{afterCommit:(req,result)=>finishDeletion(req,result,campaign)});
route('post', '/characters', async (db, actor, req) => {
  R.exact(req.body, ['sheet','description','notes','portraitId']);
  const portraitId=req.body.portraitId ?? null;
  if(portraitId!==null) await ownPortrait(db,actor,portraitId);
  const sheet = R.newSheet(req.body.sheet);
  R.mergeSheet(sheet, {});
  const { rows } = await db.query('INSERT INTO vulkan_game.characters(owner_id,sheet,description,portrait) VALUES ($1,$2,$3,$4) RETURNING id',
  [actor.id, JSON.stringify(sheet), R.text(req.body.description ?? '', 'Descripción', 4000),portraitId]);
  await db.query('INSERT INTO vulkan_game.private_notes(character_id,content) VALUES ($1,$2)', [rows[0].id, R.text(req.body.notes ?? '', 'Notas privadas', 16000)]);
  return { ok: true, id: rows[0].id };
});
route('get', '/characters/:id', async (db, actor, req) => {
  const { row, context, owner, pending } = await character(db, actor, req.params.id);
  const result = R.characterView(row, actor, context?.gm_id === actor.id);
  result.campaign = context ? { name: context.name, archived: context.archived, isGm: context.gm_id === actor.id } : null;
  result.encounter=await E.current(db,row.campaign_id);
  result.readOnly = Boolean(context?.archived || pending?.kind === 'join');
  result.canEdit = !result.readOnly;
  result.pending = pending ? { id: pending.id, kind: pending.kind, payload: pending.payload } : null;
  result.history = (await db.query(`SELECT id,kind,state,reason,created_at,resolved_at FROM vulkan_game.requests
    WHERE character_id=$1 AND ($2 OR campaign_id=$3) ORDER BY created_at DESC LIMIT 50`, [row.id, owner, context?.id ?? null])).rows;
  return result;
});
route('post', '/characters/:id/update', async (db, actor, req) => {
  R.exact(req.body, ['version','patch','description']);
  const { row, context, owner, pending } = await character(db, actor, req.params.id);
  R.checkVersion(row, req.body.version);
  if (context?.archived) throw conflict('La campaña está archivada. Puedes consultar o duplicar tu personaje.');
  if (pending?.kind === 'join') throw conflict('Cancela la incorporación antes de editar y vuelve a presentar la ficha.');
  const patch = R.sheetPatch(req.body.patch ?? {});
  if (owner && row.campaign_id && context?.gm_id !== actor.id && R.STRUCTURAL.some(key => key in patch && patch[key] !== row.sheet[key])) {
    throw conflict('Raza, clase y nivel necesitan una propuesta al GM.');
  }
  await saveSheet(db, row, patch, { description: req.body.description === undefined ? row.description : R.text(req.body.description, 'Descripción', 4000) });
  return { ok: true, id: row.id };
});
route('get', '/characters/:id/notes', async (db, actor, req) => {
  const { row } = await character(db, actor, req.params.id, true);
  const { rows } = await db.query('SELECT content,version FROM vulkan_game.private_notes WHERE character_id=$1', [row.id]);
  return rows[0];
});
route('post', '/characters/:id/notes', async (db, actor, req) => {
  R.exact(req.body, ['version','content']);
  const { row, context } = await character(db, actor, req.params.id, true);
  if (context?.archived) throw conflict('La campaña archivada permite consulta de notas, sin edición.');
  const { rows } = await db.query('SELECT version FROM vulkan_game.private_notes WHERE character_id=$1', [row.id]);
  R.checkVersion(rows[0], req.body.version);
  await db.query('UPDATE vulkan_game.private_notes SET content=$2,version=version+1 WHERE character_id=$1', [row.id, R.text(req.body.content, 'Notas', 16000)]);
  return { ok: true, id: row.id };
});
route('post', '/characters/:id/share', async (db, actor, req) => {
  R.exact(req.body, ['version','shared']);
  const { row, context } = await character(db, actor, req.params.id, true);
  R.checkVersion(row, req.body.version);
  if (typeof req.body.shared !== 'boolean') throw new HttpError(400, 'Compartición no válida.');
  if (req.body.shared && (!context || context.archived)) throw conflict('Necesitas una campaña activa y una incorporación aprobada.');
  await db.query('UPDATE vulkan_game.characters SET shared=$2,version=version+1 WHERE id=$1', [row.id, req.body.shared]);
  if (row.campaign_id) await touchCampaign(db, row.campaign_id);
  return { ok: true, id: row.id };
});
route('post', '/characters/:id/duplicate', async (db, actor, req) => {
  R.exact(req.body, ['version','name']);
  const { row } = await character(db, actor, req.params.id, true);
  R.checkVersion(row, req.body.version);
  const sheet = { ...row.sheet, char_name: R.text(req.body.name, 'Nombre', 80, true) };
  const { rows } = await db.query('INSERT INTO vulkan_game.characters(owner_id,sheet,description,portrait) VALUES ($1,$2,$3,$4) RETURNING id', [actor.id, JSON.stringify(sheet), row.description,row.portrait]);
  await db.query('INSERT INTO vulkan_game.private_notes(character_id,content) SELECT $2,content FROM vulkan_game.private_notes WHERE character_id=$1', [row.id, rows[0].id]);
  return { ok: true, id: rows[0].id };
});
async function requestCharacter(db,actor,req) {
  R.exact(req.body, ['version','kind','campaignId','patch']);
  const { row, context, pending } = await character(db, actor, req.params.id, true);
  R.checkVersion(row, req.body.version);
  if (pending) throw conflict('Ya hay una revisión pendiente. Puedes cancelarla antes de presentar otra.');
  const kind = req.body.kind;
  if (!['join','structure','withdraw'].includes(kind)) throw new HttpError(400, 'Solicitud no válida.');
  let c; let payload = {};
  if (kind === 'join') {
    if (row.campaign_id) throw conflict('El personaje ya tiene una campaña. Utiliza una copia independiente para otra.');
    c = await campaign(db, actor, req.body.campaignId, false, true);
    payload = { sheet: row.sheet, description: row.description, portrait:row.portrait, version: row.version };
  } else {
    if (!context) throw unavailable();
    c = context;
    if (kind === 'structure') {
      if (c.archived) throw conflict('La campaña está archivada.');
      payload = R.sheetPatch(req.body.patch);
      if (!Object.keys(payload).length || Object.keys(payload).some(key => !R.STRUCTURAL.includes(key))) throw new HttpError(400, 'Propón solo raza, clase o nivel.');
    }
  }
  const { rows } = await db.query(`INSERT INTO vulkan_game.requests(character_id,campaign_id,owner_id,kind,payload,base_revisions)
    VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [row.id, c.id, actor.id, kind, JSON.stringify(payload), JSON.stringify(row.structure_versions)]);
  // La revisión reserva la versión mostrada sin cambiar los campos del personaje.
  await db.query('UPDATE vulkan_game.characters SET version=version+1 WHERE id=$1', [row.id]);
  await touchCampaign(db, c.id);
  return { ok: true, id: row.id, requestId: rows[0].id };
}
route('post','/characters/:id/request',requestCharacter);

route('post', '/requests/:id/cancel', async (db, actor, req) => {
  R.exact(req.body, []);
  const { rows } = await db.query("SELECT * FROM vulkan_game.requests WHERE id=$1 AND owner_id=$2 AND state='pending'", [R.id(req.params.id), actor.id]);
  if (!rows[0]) throw unavailable();
  await db.query("UPDATE vulkan_game.requests SET state='cancelled',reason='Cancelada por el propietario.',resolved_at=now() WHERE id=$1", [rows[0].id]);
  await db.query('UPDATE vulkan_game.characters SET version=version+1 WHERE id=$1', [rows[0].character_id]);
  await touchCampaign(db, rows[0].campaign_id);
  return { ok: true, id: rows[0].character_id };
});
route('post', '/requests/:id/resolve', async (db, actor, req) => {
  R.exact(req.body, ['approve','reason']);
  const { rows } = await db.query('SELECT * FROM vulkan_game.requests WHERE id=$1', [R.id(req.params.id)]);
  const request = rows[0];
  if (!request) throw unavailable();
  const c = await campaign(db, actor, request.campaign_id, true, request.kind !== 'withdraw');
  if (request.state !== 'pending') throw conflict('Esta revisión ya está resuelta.');
  if (typeof req.body.approve !== 'boolean') throw new HttpError(400, 'Decisión no válida.');
  let reason = R.text(req.body.reason ?? '', 'Motivo', 1000, !req.body.approve);
  const member = await db.query('SELECT user_id FROM vulkan_game.members WHERE campaign_id=$1 AND user_id=$2', [c.id, request.owner_id]);
  if (!member.rowCount) throw unavailable();
  const ch = (await db.query('SELECT * FROM vulkan_game.characters WHERE id=$1', [request.character_id])).rows[0];
  if (req.body.approve) {
    if (request.kind === 'join') {
      await E.assertCampaignGameplay(db,c.id);
      if (ch.campaign_id || ch.version !== request.payload.version + 1) throw conflict('La ficha cambió. Cancela la solicitud y presenta una nueva.');
      await db.query('UPDATE vulkan_game.characters SET campaign_id=$2,shared=false,version=version+1 WHERE id=$1', [ch.id, c.id]);
    } else {
      if (ch.campaign_id !== c.id) throw unavailable();
      if (request.kind === 'withdraw') {await db.query('DELETE FROM vulkan_game.tactical_tokens WHERE character_id=$1',[ch.id]);await db.query('UPDATE vulkan_game.characters SET campaign_id=NULL,shared=false,version=version+1 WHERE id=$1', [ch.id]);}
      else {
        const decision = R.reviewStructure(ch.sheet, ch.structure_versions, request.payload, request.base_revisions);
        await saveSheet(db, ch, decision.applied);
        if (decision.conflicts.length) reason = `${reason ? reason + ' · ' : ''}Campos descartados por cambios posteriores del GM: ${decision.conflicts.map(key => R.fields.find(field => field[1] === key)[2]).join(', ')}.`;
      }
    }
  } else await db.query('UPDATE vulkan_game.characters SET version=version+1 WHERE id=$1', [ch.id]);
  await db.query('UPDATE vulkan_game.requests SET state=$2,reason=$3,resolved_by=$4,resolved_at=now() WHERE id=$1',
  [request.id, req.body.approve ? 'approved' : 'rejected', reason, actor.id]);
  await touchCampaign(db, c.id);
  return { ok: true, id: ch.id };
});

E.install({route,campaign});
router.use('/map-uploads',require('./map-uploads').createRouter({campaign}));
router.use('/campaign-images',require('./campaign-images').createRouter({campaign}));
require('./narrative').install({router,route,campaign});
require('./room-tools').install({router,route,campaign});
require('./tactical').install({route,campaign});
require('./companions').install({route,campaign});
require('./personal-npcs').install({route,campaign});
require('./campaign-media-usage').install({route,campaign,readyImage});
require('./combat').install({route,campaign});
require('./prepared-scene-editor').install({route,campaign,readyImage});
require('./profile').install({route});
require('./media-library').install({route});
require('./portability').install({route,campaign,character,requestCharacter});
module.exports = { router };
