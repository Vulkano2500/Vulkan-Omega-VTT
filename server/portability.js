const R=require('./game-rules'),T=require('./tactical-rules');
const {HttpError,digest}=require('./security');const {storage}=require('./media-storage');
const fail=message=>new HttpError(400,message);
function fingerprint(source){return digest(JSON.stringify(source));}
async function sheet(source){try{const {reviewCharacter}=await import('../shared/legacy-import.mjs');const review=reviewCharacter(source);return {...review,description:R.text(source.description??'','Descripción',4000),notes:R.text(source.notes??'','Notas privadas',16000),sheet:R.mergeSheet(R.newSheet(review.sheet),{})};}catch(error){throw fail(error.message);}}
async function sourceCheck(source){R.object(source);if(Buffer.byteLength(JSON.stringify(source))>150000)throw fail('Los datos de importación sin imágenes superan 150 KB.');const legacy=await import('../shared/legacy-import.mjs');try{legacy.safeObject(source);}catch(error){throw fail(error.message);}return legacy;}
async function ownPortrait(db,id,owner){if(id===null||id===undefined)return null;R.id(id);if(!(await db.query("SELECT 1 FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[id,owner])).rowCount)throw new HttpError(404,'Retrato no disponible.');return id;}
function tokensOf(raw){const rows=raw.tokens??[];if(!Array.isArray(rows)||rows.length>80)throw fail('Una mesa admite hasta 80 fichas por importación.');return rows;}
function install({route,campaign,character,requestCharacter}){
 route('post','/imports/review',async(db,actor,req)=>{
  R.exact(req.body,['source','campaignId']);const legacy=await sourceCheck(req.body.source),source=req.body.source,hash=fingerprint(source);
  const previous=(await db.query('SELECT target_id,kind FROM vulkan_game.import_sources WHERE actor_id=$1 AND fingerprint=$2',[actor.id,hash])).rows[0];
  if(req.body.campaignId){
   const c=await campaign(db,actor,req.body.campaignId,true,true),raw=legacy.tableSource(source);const tokens=tokensOf(raw);
   try{const marks=legacy.legacyMarks(raw);if(!Array.isArray(marks)||marks.length>300)throw new Error('La mesa supera 300 trazos.');}catch(error){throw fail(error.message);}
   const members=(await db.query('SELECT u.id,u.username FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND u.active ORDER BY u.username',[c.id])).rows;
   const pcs=(await db.query("SELECT id,sheet->>'char_name' AS name,'character' AS kind FROM vulkan_game.characters WHERE campaign_id=$1",[c.id])).rows;
   const npcs=(await db.query("SELECT id,name,'npc' AS kind FROM vulkan_game.campaign_npcs WHERE campaign_id=$1 AND approval_state='approved'",[c.id])).rows;
   const warnings=['Se creará una escena nueva y privada. No se sustituye ni activa la actual.','Vincular una ficha existente conserva sus PG, recursos, equipo, nivel y retrato.'];
   if(raw.partial)warnings.push('Este archivo es una partida parcial de jugador, no un respaldo del GM.');
   if(raw.objects?.length)warnings.push(`${raw.objects.length} objetos antiguos no tienen equivalente y se excluyen; conserva el JSON original.`);
   if(raw.format!=='vulkan-table')warnings.push('Los colores antiguos se adaptan a la paleta actual. Los pinceles de niebla grandes o geometrías fuera del mapa requieren revisión previa.');
   if(raw.shapes?.length)warnings.push('Se adaptan formas y colores antiguos a las herramientas actuales; los triángulos usan su caja envolvente.');
   return {kind:'table',actorId:actor.id,fingerprint:hash,previous,members,targets:[...pcs,...npcs],warnings,tokens:tokens.map((t,index)=>({index,name:String(t.name||'Sin nombre'),kind:t.kind|| (t.type==='pc'?'character':'npc')}))};
  }
  const review=await sheet(source);const names=(await db.query("SELECT id FROM vulkan_game.characters WHERE owner_id=$1 AND lower(sheet->>'char_name')=lower($2)",[actor.id,review.sheet.char_name])).rows;
  return {kind:'character',fingerprint:hash,previous,sheet:review.sheet,description:review.description,warnings:[...review.warnings,...(names.length?['Ya tienes una ficha con ese nombre. Se creará otra, sin sobrescribirla.']:[])]};
 });
 route('post','/imports/character',async(db,actor,req)=>{
  R.exact(req.body,['source','fingerprint','portraitId','joinCampaignId']);await sourceCheck(req.body.source);const hash=fingerprint(req.body.source);if(hash!==req.body.fingerprint)throw fail('El archivo cambió después de revisarlo.');
  const old=(await db.query('SELECT target_id FROM vulkan_game.import_sources WHERE actor_id=$1 AND fingerprint=$2',[actor.id,hash])).rows[0];if(old)throw new HttpError(409,'Ese archivo ya fue importado. Comprueba tu biblioteca.');
  const review=await sheet(req.body.source),portrait=await ownPortrait(db,req.body.portraitId,actor.id);
  const row=(await db.query('INSERT INTO vulkan_game.characters(owner_id,sheet,description,portrait) VALUES($1,$2,$3,$4) RETURNING id',[actor.id,JSON.stringify(review.sheet),review.description,portrait])).rows[0];
  await db.query("INSERT INTO vulkan_game.private_notes(character_id,content) VALUES($1,$2)",[row.id,review.notes]);
  await db.query("INSERT INTO vulkan_game.import_sources(actor_id,fingerprint,kind,target_id,source) VALUES($1,$2,'character',$3,$4)",[actor.id,hash,row.id,JSON.stringify(req.body.source)]);
  const request=req.body.joinCampaignId!==undefined&&req.body.joinCampaignId!==null?await requestCharacter(db,actor,{params:{id:row.id},body:{version:1,kind:'join',campaignId:R.id(req.body.joinCampaignId)}}):null;return {ok:true,id:row.id,...(request?{requestId:request.requestId}:{})};
 });
 route('get','/characters/:id/export',async(db,actor,req)=>{
  const {row,owner}=await character(db,actor,req.params.id,true);if(!owner)throw new HttpError(404,'Ficha no disponible.');
  let image=null;if(row.portrait){const portrait=(await db.query("SELECT * FROM vulkan_game.portraits WHERE id=$1 AND state='ready'",[row.portrait])).rows[0];if(portrait)image='data:image/webp;base64,'+Buffer.from(await(await storage('GET',`authenticated/vulkan-portraits/${portrait.owner_id}/${portrait.id}.webp`)).arrayBuffer()).toString('base64');}
  const notes=(await db.query('SELECT content FROM vulkan_game.private_notes WHERE character_id=$1',[row.id])).rows[0]?.content||'';
  return {format:'vulkan-character',version:1,name:row.sheet.char_name,description:row.description,notes,sheet:row.sheet,image,exportedAt:new Date().toISOString()};
 });
 route('post','/campaigns/:id/import-table',async(db,actor,req)=>{
  R.exact(req.body,['source','fingerprint','name','imageId','bindings']);const c=await campaign(db,actor,req.params.id,true,true),legacy=await sourceCheck(req.body.source),raw=legacy.tableSource(req.body.source),hash=fingerprint(req.body.source);
  if(hash!==req.body.fingerprint)throw fail('Revisa de nuevo el archivo modificado.');
  if((await db.query('SELECT 1 FROM vulkan_game.import_sources WHERE actor_id=$1 AND fingerprint=$2',[actor.id,hash])).rowCount)throw new HttpError(409,'Esta mesa ya fue importada.');
  const image=(await db.query("SELECT * FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2 AND state='ready'",[R.id(req.body.imageId),c.id])).rows[0];if(!image?.width||!image?.height)throw fail('Selecciona un mapa optimizado de esta campaña.');
  const tokens=tokensOf(raw);if(!Array.isArray(req.body.bindings)||req.body.bindings.length!==tokens.length)throw fail('Asigna un destino a cada ficha.');
  const width=image.width,height=image.height,oldWidth=Number(raw.worldW??raw.scene?.width??width),oldHeight=Number(raw.worldH??raw.scene?.height??height);T.number(oldWidth,1,20000,'Ancho antiguo');T.number(oldHeight,1,20000,'Alto antiguo');const sx=width/oldWidth,sy=height/oldHeight;
  const px=Number(raw.gridPx??raw.scene?.grid_size??70)*sx,grid=Math.round(T.number(px,16,200,'Cuadrícula en píxeles'));const meters=T.number(Number(raw.metersPerSquare??raw.scene?.meters_per_cell??1.5),.1,1000,'Metros por casilla');
  const gridType=raw.scene?.grid_type??'square',snap=raw.scene?.snap??true;if(!['square','hex'].includes(gridType)||typeof snap!=='boolean')throw fail('Cuadrícula no válida.');
  const scene=(await db.query('INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,width,height,grid_size,grid_visible,meters_per_cell,fog_full,grid_type,snap,grid_line_width) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id',[c.id,R.text(req.body.name,'Nombre de escena',100,true),image.id,width,height,grid,raw.gridVisible??raw.scene?.grid_visible??true,meters,Boolean(raw.fogEnabled||raw.fogType==='hidden'||raw.scene?.fog_full),gridType,snap,T.number(Number(raw.scene?.grid_line_width??1),.5,6,'Grosor de cuadrícula')])).rows[0];
  const references=[];const placed=new Set();for(let index=0;index<tokens.length;index++){
   const t=tokens[index],binding=req.body.bindings[index];R.exact(binding,['mode','targetId','ownerId','classification','portraitId']);if(binding.mode==='skip')continue;if(!['link','new'].includes(binding.mode))throw fail('Elige vincular, crear u omitir cada ficha.');
   const kind=t.kind||(t.type==='pc'?'character':'npc');if(!['character','npc'].includes(kind))throw fail('Tipo de ficha desconocido.');let target;
   if(binding.mode==='link'){
    const table=kind==='character'?'characters':'campaign_npcs';target=(await db.query(`SELECT id FROM vulkan_game.${table} WHERE id=$1 AND campaign_id=$2${kind==='npc'?" AND approval_state='approved'":''}`,[R.id(binding.targetId),c.id])).rows[0];if(!target)throw fail('La ficha vinculada no pertenece a esta campaña.');
   }else if(kind==='character'){
    const owner=R.id(binding.ownerId);if(!(await db.query('SELECT 1 FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND m.user_id=$2 AND u.active',[c.id,owner])).rowCount)throw fail('Asigna un propietario activo de esta campaña.');
    const review=await sheet({...t,hp:{current:t.hpCurrent??t.sheet?.hp_current,max:t.hpMax??t.sheet?.hp_max,temp:t.sheet?.hp_temp}});
    const portrait=await ownPortrait(db,binding.portraitId,actor.id);if(portrait&&owner!==actor.id)throw fail('Para otro propietario importa primero su ficha desde su cuenta y vincúlala; no se transfiere tu biblioteca de imágenes.');
    target=(await db.query('INSERT INTO vulkan_game.characters(owner_id,campaign_id,sheet,portrait,description) VALUES($1,$2,$3,$4,$5) RETURNING id',[owner,c.id,JSON.stringify(review.sheet),portrait,review.description])).rows[0];await db.query("INSERT INTO vulkan_game.private_notes(character_id,content) VALUES($1,'')",[target.id]);
   }else{
    const classification=require('./npc-rules').classification(binding.classification),portrait=await ownPortrait(db,binding.portraitId,actor.id);
    target=(await db.query("INSERT INTO vulkan_game.campaign_npcs(campaign_id,name,description,classification,visible,personal_portrait_id,approval_state) VALUES($1,$2,$6,$3,$4,$5,'approved') RETURNING id",[c.id,R.text(String(t.name||'NPC'),'Nombre',80,true),classification,t.visible??!t.hidden,portrait,R.text(t.description??'','Descripción',4000)])).rows[0];
    if(t.sheet||t.hpMax!==undefined||t.hp?.max!==undefined){const review=await sheet({...t,name:t.name||'NPC',hp:{current:t.hpCurrent??t.hp?.current??t.hpMax,max:t.hpMax??t.hp?.max,temp:t.hpTemp??t.hp?.temp}});await db.query('INSERT INTO vulkan_game.campaign_npc_sheets(npc_id,sheet) VALUES($1,$2)',[target.id,JSON.stringify(review.sheet)]);}
   }
   if(placed.has(`${kind}:${target.id}`))throw fail('Una ficha existente solo puede colocarse una vez en la misma escena. Revisa las vinculaciones.');placed.add(`${kind}:${target.id}`);references.push(target.id);
   const size=raw.format==='vulkan-table'?Number(t.size??1):Number(t.size??raw.gridPx??70)/Number(raw.gridPx??70),x=Number(t.x)*sx,y=Number(t.y)*sy;T.number(x,0,width,'X');T.number(y,0,height,'Y');T.number(size,.25,8,'Tamaño de ficha');
   await db.query('INSERT INTO vulkan_game.tactical_tokens(scene_id,campaign_id,character_id,npc_id,x,y,size,visible) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[scene.id,c.id,kind==='character'?target.id:null,kind==='npc'?target.id:null,x,y,size,t.visible??!t.hidden]);
  }
  let marks;try{marks=legacy.legacyMarks(raw);}catch(error){throw fail(error.message);}
  if(!Array.isArray(marks)||marks.length>300)throw fail('La mesa supera 300 trazos.');let revision=0;
  for(const row of marks){const data={...row.data,points:row.data.points?.map(point=>({x:Number(point.x)*sx,y:Number(point.y)*sy}))};const mark=T.mark(data,{width,height},true);await db.query('INSERT INTO vulkan_game.tactical_marks(scene_id,campaign_id,owner_id,kind,data,revision) VALUES($1,$2,$3,$4,$5,$6)',[scene.id,c.id,actor.id,['reveal','cover'].includes(mark.type)?'fog':'draw',JSON.stringify(mark),++revision]);}
  await db.query('UPDATE vulkan_game.tactical_scenes SET version=$2 WHERE id=$1',[scene.id,revision+1]);
  await db.query("INSERT INTO vulkan_game.import_sources(actor_id,fingerprint,kind,target_id,source,reference_ids) VALUES($1,$2,'table',$3,$4,$5)",[actor.id,hash,scene.id,JSON.stringify(req.body.source),references]);return {ok:true,id:scene.id};
 });
 route('get','/campaigns/:id/export-table',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true),query=R.query(req,['sceneId']);const scene=(await db.query('SELECT * FROM vulkan_game.tactical_scenes WHERE campaign_id=$1 AND id=$2',[c.id,R.id(query.sceneId)])).rows[0];if(!scene)throw new HttpError(404,'Selecciona una escena.');
  const tokens=(await db.query(`SELECT t.x,t.y,t.size,t.visible,CASE WHEN t.character_id IS NOT NULL THEN 'character' ELSE 'npc' END AS kind,COALESCE(ch.sheet->>'char_name',n.name) AS name,COALESCE(ch.description,n.description) AS description,COALESCE(ch.sheet,ns.sheet) AS sheet,n.classification,COALESCE(ch.portrait,n.personal_portrait_id) AS portrait_id,n.image_id FROM vulkan_game.tactical_tokens t LEFT JOIN vulkan_game.characters ch ON ch.id=t.character_id LEFT JOIN vulkan_game.campaign_npcs n ON n.id=t.npc_id LEFT JOIN vulkan_game.campaign_npc_sheets ns ON ns.npc_id=n.id WHERE t.scene_id=$1 ORDER BY t.id`,[scene.id])).rows;
  const marks=(await db.query('SELECT kind,data FROM vulkan_game.tactical_marks WHERE scene_id=$1 ORDER BY revision,id',[scene.id])).rows;const result={format:'vulkan-table',version:1,scene,tokens,marks,exportedAt:new Date().toISOString()};if(Buffer.byteLength(JSON.stringify(result))>150000)throw fail('Esta escena supera 150 KB de datos portátiles. Exporta las fichas por separado y prepara una escena más pequeña.');return result;
 });
 route('get','/campaigns/:id/export-media/:imageId',async(db,actor,req)=>{
  const c=await campaign(db,actor,req.params.id,true),query=R.query(req,['scope','part']);if(!['personal','campaign'].includes(query.scope))throw fail('Ámbito de imagen no válido.');const id=R.id(req.params.imageId),part=Number(query.part);if(!Number.isInteger(part)||part<0||part>7)throw fail('Fragmento no válido.');
  let path;if(query.scope==='personal'){
   const row=(await db.query(`SELECT p.* FROM vulkan_game.portraits p WHERE p.id=$1 AND p.state='ready' AND (EXISTS(SELECT 1 FROM vulkan_game.characters ch WHERE ch.campaign_id=$2 AND ch.portrait=p.id) OR EXISTS(SELECT 1 FROM vulkan_game.campaign_npcs n WHERE n.campaign_id=$2 AND n.personal_portrait_id=p.id))`,[id,c.id])).rows[0];if(row)path=`vulkan-portraits/${row.owner_id}/${id}.webp`;
  }else{const row=(await db.query("SELECT id FROM vulkan_game.campaign_images WHERE id=$1 AND campaign_id=$2 AND state='ready'",[id,c.id])).rows[0];if(row)path=`vulkan-campaign-images/${c.id}/${id}.webp`;}
  if(!path)throw new HttpError(404,'Imagen no disponible.');const bytes=Buffer.from(await(await storage('GET',`authenticated/${path}`)).arrayBuffer());return {part,parts:Math.ceil(bytes.length/1000000),bytes:bytes.subarray(part*1000000,(part+1)*1000000).toString('base64')};
 });
}
module.exports={install};
