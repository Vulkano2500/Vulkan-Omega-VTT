// EJECUCIÓN MANUAL: servidor local + base/Storage DESCARTABLES con migraciones 001–011.
const test=require('node:test'),assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
test('narración, imágenes privadas, chat, audiencias, dados y continuidad',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN,url=new URL(origin);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.protocol,'http:');
 const {pool}=require('../server/db');let admin,gm,sessionId,campaignId,timer,portraitReservation,sequence=1;const connectionId=randomUUID();
 async function browser(prefix){let cookie='',csrf='';
  async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){
   const response=await fetch(`${origin}/api${path}`,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
   for(const value of response.headers.getSetCookie())if(value.startsWith('vulkan.sid='))cookie=value.split(';')[0];
   const data=response.headers.get('content-type')?.includes('application/json')?await response.json():Buffer.from(await response.arrayBuffer());if(data.csrf)csrf=data.csrf;return {status:response.status,data};
  }
  const username=process.env[`${prefix}_USER`],password=process.env[`${prefix}_PASSWORD`];assert.ok(username&&password,`Falta ${prefix}.`);await call('/auth/session');const login=await call('/auth/login',{username,password});assert.equal(login.status,200);return {call,user:login.data.user,name:username.toLowerCase()};
 }
 async function ok(client,path,body,operation,raw){const result=await client.call(`/game${path}`,body,operation,raw);assert.equal(result.status,200,`${path}: ${result.data.error||result.status}`);return result.data;}
 async function denied(client,path,body,status=404){assert.equal((await client.call(`/game${path}`,body)).status,status,path);}
 const room=client=>ok(client,`/campaigns/${campaignId}/narrative`);
 async function sessionAction(action){const current=(await ok(gm,`/campaigns/${campaignId}/encounter`)).current;return ok(gm,`/campaigns/${campaignId}/encounter/${action}`,{encounterId:current.id,version:current.version,...(action==='resume'?{connectionId}:{})});}
 try{
  gm=await browser('TEST_GM');const player=await browser('TEST_PLAYER');admin=await browser('TEST_ADMIN');assert.equal(admin.user.role,'admin');assert.equal(new Set([gm.user.id,player.user.id,admin.user.id]).size,3);
  assert.equal((await ok(admin,'/encounters/admin')).items.length,0,'Cierra únicamente las sesiones de pruebas anteriores en la base descartable.');
  campaignId=(await ok(gm,'/campaigns',{name:`Narración ${randomUUID().slice(0,8)}`,description:'Campaña descartable'})).id;
  await denied(admin,`/campaigns/${campaignId}/narrative`);
  for(const person of [player,admin]){const invite=await ok(gm,`/campaigns/${campaignId}/invite`,{username:person.name});await ok(person,`/invitations/${invite.id}/respond`,{accept:true});}
  sessionId=(await ok(gm,`/campaigns/${campaignId}/encounter/start`,{title:'Narración de prueba',connectionId})).encounterId;
  timer=setInterval(()=>{void gm.call(`/game/campaigns/${campaignId}/encounter/presence`,{encounterId:sessionId,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);
  const sharp=require('sharp');const image=await sharp({create:{width:16,height:8,channels:3,background:'#b81739'}}).webp().toBuffer();
  const operation=randomUUID(),a=(await ok(gm,`/campaign-images/${campaignId}/upload`,image,operation,true)).id;
  assert.equal((await ok(gm,`/campaign-images/${campaignId}/upload`,image,operation,true)).id,a,'Reintentar no duplica la imagen.');
  const b=(await ok(gm,`/campaign-images/${campaignId}/upload`,image,randomUUID(),true)).id;
  const unused=(await ok(gm,`/campaign-images/${campaignId}/upload`,image,randomUUID(),true)).id;
  await ok(gm,`/campaign-images/${campaignId}/${unused}/delete`,{});await denied(gm,`/campaign-images/${campaignId}/${unused}`);
  const other=(await ok(gm,'/campaigns',{name:`Otra campaña ${randomUUID().slice(0,6)}`,description:''})).id;
  await denied(gm,`/campaigns/${other}/cover`,{version:1,imageId:a},400);
  await assert.rejects(pool.query('UPDATE vulkan_game.campaigns SET cover_image_id=$2 WHERE id=$1',[other,a]));
  await denied(player,`/campaign-images/${campaignId}`);await denied(player,`/campaign-images/${campaignId}/${b}`);
  let c=(await ok(gm,`/campaigns/${campaignId}`)).campaign;
  await ok(gm,`/campaigns/${campaignId}/cover`,{version:c.version,imageId:a});
  assert.equal((await ok(player,'/home')).campaigns.find(item=>item.id===campaignId).cover_image_id,a);
  assert.ok(Buffer.isBuffer(await ok(player,`/campaign-images/${campaignId}/${a}`)));
  const draft=(await ok(gm,`/campaigns/${campaignId}/narrative/scenes`,{kind:'scene',title:'Ubicación privada',description:'Antes de confirmar',imageId:b})).id;
  await denied(player,`/campaigns/${campaignId}/narrative/scenes`);assert.equal((await room(player)).state.scene,null);
  await denied(player,`/campaign-images/${campaignId}/${b}`);
  let snapshot=await room(gm);assert.equal((await ok(gm,`/campaigns/${campaignId}/narrative?stateVersion=${snapshot.state.version}&stateRole=gm`)).state,null,'No retransmite escenas sin cambios.');
  await ok(gm,`/campaigns/${campaignId}/narrative/publish`,{version:snapshot.state.version,sceneId:draft,target:'scene'});
  snapshot=await room(player);assert.equal(snapshot.state.scene.title,'Ubicación privada');assert.ok(Buffer.isBuffer(await ok(player,`/campaign-images/${campaignId}/${b}`)));
  await ok(gm,`/campaigns/${campaignId}/narrative/scenes`,{id:draft,version:1,kind:'scene',title:'Preparación siguiente secreta',description:'No publicada',imageId:a});
  assert.equal((await room(player)).state.scene.title,'Ubicación privada','Editar el borrador no publica sus cambios.');
  const presentation=(await ok(gm,`/campaigns/${campaignId}/narrative/scenes`,{kind:'presentation',title:'Un PNJ',description:'Presentación reutilizable',imageId:b})).id;
  snapshot=await room(gm);await ok(gm,`/campaigns/${campaignId}/narrative/publish`,{version:snapshot.state.version,sceneId:presentation,target:'presentation'});
  const revision=(await room(player)).state.presentationRevision;snapshot=await room(gm);
  await ok(gm,`/campaigns/${campaignId}/narrative/publish`,{version:snapshot.state.version,sceneId:presentation,target:'presentation'});
  assert.ok((await room(player)).state.presentationRevision>revision);
  assert.equal((await ok(gm,`/campaign-images/${campaignId}`)).items.length,2,'Reutilizar presentaciones no copia el archivo.');
  const usage=await ok(gm,`/campaign-images/${campaignId}`);portraitReservation=randomUUID();
  await pool.query("INSERT INTO vulkan_game.portraits(id,owner_id,operation_id,fingerprint,bytes,state) VALUES($1,$2,$3,'prueba-cuota',2000000,'reserved')",[portraitReservation,gm.user.id,randomUUID()]);
  assert.equal((await ok(gm,`/campaign-images/${campaignId}`)).global,usage.global+2000000,'La cuota global incluye reservas de retratos.');
  assert.equal((await ok(gm,'/portraits')).global,usage.global+2000000,'Los retratos incluyen las imágenes de campaña en el total.');
  await pool.query('DELETE FROM vulkan_game.portraits WHERE id=$1',[portraitReservation]);portraitReservation=null;
  await denied(gm,`/campaign-images/${campaignId}/${b}/delete`,{},409);
  // El editor aplica datos y portada en una única actualización, con permisos y versión.
  let editCampaign=(await ok(gm,`/campaigns/${campaignId}`)).campaign;
  const editedBody={version:editCampaign.version,name:'Campaña editada',description:'Descripción editada',playerCapacity:8,cardColor:'#203040',archived:false,imageId:b};
  const editOperation=randomUUID();await ok(gm,`/campaigns/${campaignId}/update`,editedBody,editOperation);await ok(gm,`/campaigns/${campaignId}/update`,editedBody,editOperation);
  editCampaign=(await ok(gm,`/campaigns/${campaignId}`)).campaign;assert.equal(editCampaign.name,editedBody.name);assert.equal(editCampaign.description,editedBody.description);assert.equal(editCampaign.cardColor,editedBody.cardColor);assert.equal(editCampaign.coverImageId,b);assert.equal(editCampaign.version,editedBody.version+1,'Reintentar no vuelve a aplicar los cambios.');
  await ok(gm,`/campaigns/${campaignId}/update`,{version:editCampaign.version,name:editCampaign.name,description:editCampaign.description,archived:false});assert.equal((await ok(gm,`/campaigns/${campaignId}`)).campaign.coverImageId,b,'Omitir imageId conserva la portada anterior.');editCampaign=(await ok(gm,`/campaigns/${campaignId}`)).campaign;
  await denied(gm,`/campaigns/${campaignId}/update`,{...editedBody,name:'No sobrescribir',imageId:null},409);
  assert.equal((await ok(gm,`/campaigns/${campaignId}`)).campaign.coverImageId,b);
  const otherCampaign=(await ok(gm,`/campaigns/${other}`)).campaign;
  await denied(gm,`/campaigns/${other}/update`,{version:otherCampaign.version,name:'No aplicar cambios parciales',description:'Cambio rechazado',archived:false,imageId:a},400);
  const untouched=(await ok(gm,`/campaigns/${other}`)).campaign;assert.equal(untouched.name,otherCampaign.name);assert.equal(untouched.description,otherCampaign.description);assert.equal(untouched.coverImageId,null);assert.equal(untouched.version,otherCampaign.version);
  await denied(player,`/campaigns/${campaignId}/update`,{...editedBody,version:editCampaign.version});
  await ok(gm,`/campaigns/${campaignId}/update`,{...editedBody,version:editCampaign.version,imageId:null});assert.equal((await ok(gm,`/campaigns/${campaignId}`)).campaign.coverImageId,null);
  editCampaign=(await ok(gm,`/campaigns/${campaignId}`)).campaign;await ok(gm,`/campaigns/${campaignId}/update`,{version:editCampaign.version,name:editCampaign.name,description:editCampaign.description,archived:false});assert.equal((await ok(gm,`/campaigns/${campaignId}`)).campaign.cardColor,'#203040','Los clientes sin imageId siguen siendo compatibles.');
  const pub=(await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'**Hola** <script>no ejecutar</script>',audience:'campaign',characterId:null})).id;
  const whisper=(await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'Solo para el GM',audience:'gm',characterId:null})).id;
  // Privados entre dos miembros: ni el GM ni otro administrador miembro los reciben.
  const peer=(await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'Solo el destinatario',audience:'private',recipientId:admin.user.id,characterId:null})).id;
  assert.ok((await room(player)).messages.some(m=>m.id===peer));assert.ok((await room(admin)).messages.some(m=>m.id===peer));assert.equal((await room(gm)).messages.some(m=>m.id===peer),false);
  await denied(gm,`/campaigns/${campaignId}/narrative/messages/${peer}/delete`,{version:1});
  const direct=(await ok(gm,`/campaigns/${campaignId}/narrative/text`,{content:'Pregunta privada al jugador',audience:'private',recipientId:player.user.id,characterId:null})).id;
  assert.ok((await room(player)).messages.some(m=>m.id===direct));assert.equal((await room(admin)).messages.some(m=>m.id===direct),false);
  await denied(player,`/campaigns/${campaignId}/narrative/text`,{content:'Destinatario ajeno',audience:'private',recipientId:randomUUID(),characterId:null});
  const privateTyping=randomUUID();await ok(player,`/campaigns/${campaignId}/narrative/typing`,{connectionId:privateTyping,sequence:1,active:true,audience:'private',recipientId:admin.user.id});
  assert.ok((await room(admin)).typing.some(t=>t.user_id===player.user.id));assert.equal((await room(gm)).typing.some(t=>t.user_id===player.user.id),false);
  await ok(player,`/campaigns/${campaignId}/narrative/typing`,{connectionId:privateTyping,sequence:2,active:false,audience:'private',recipientId:admin.user.id});
  const rollOp=randomUUID(),rollBody={formula:'1d20+3',audience:'self',characterId:null};
  const dice=(await ok(player,`/campaigns/${campaignId}/narrative/roll`,rollBody,rollOp)).id;
  assert.equal((await ok(player,`/campaigns/${campaignId}/narrative/roll`,rollBody,rollOp)).id,dice);
  snapshot=await room(player);const entry=snapshot.messages.find(item=>item.id===dice);assert.equal(entry.kind,'roll');assert.ok(entry.roll.total>=4&&entry.roll.total<=23);assert.equal(snapshot.messages.filter(item=>item.id===dice).length,1);
  assert.equal((await room(gm)).messages.some(item=>item.id===dice),false);
  assert.ok((await room(gm)).messages.some(item=>item.id===whisper));assert.equal((await room(admin)).messages.some(item=>item.id===whisper||item.id===dice),false);
  const privateRoll=(await ok(player,`/campaigns/${campaignId}/narrative/roll`,{formula:'2d20kh1',audience:'gm',characterId:null})).id;
  assert.ok((await room(gm)).messages.some(item=>item.id===privateRoll));assert.equal((await room(admin)).messages.some(item=>item.id===privateRoll),false);
  await denied(player,`/campaigns/${campaignId}/narrative/text`,{content:'Falso',audience:'campaign',kind:'roll'},400);
  await denied(player,`/campaigns/${campaignId}/narrative/text`,{content:'No puedo hablar como un personaje ajeno',audience:'campaign',characterId:randomUUID()});
  await denied(player,`/campaigns/${campaignId}/narrative/roll`,{formula:'1d20',audience:'campaign',total:20},400);
  let textEntry=(await room(player)).messages.find(item=>item.id===pub);
  await ok(player,`/campaigns/${campaignId}/narrative/messages/${pub}/edit`,{version:textEntry.version,content:'Editado'});
  textEntry=(await room(gm)).messages.find(item=>item.id===pub);assert.ok(textEntry.editedAt);await denied(admin,`/campaigns/${campaignId}/narrative/messages/${pub}/delete`,{version:textEntry.version});
  await ok(gm,`/campaigns/${campaignId}/narrative/messages/${pub}/delete`,{version:textEntry.version});textEntry=(await room(player)).messages.find(item=>item.id===pub);assert.equal(textEntry.deleted,true);assert.equal(textEntry.content,'');
  await denied(player,`/campaigns/${campaignId}/narrative/messages/${dice}/delete`,{version:1},409);
  await assert.rejects(pool.query("UPDATE vulkan_game.chat_messages SET content='alterado' WHERE id=$1",[dice]));
  await sessionAction('pause');await denied(player,`/campaigns/${campaignId}/narrative/roll`,{formula:'1d20',audience:'campaign',characterId:null},409);
  await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'Texto durante pausa',audience:'campaign',characterId:null});
  snapshot=await room(gm);await denied(gm,`/campaigns/${campaignId}/narrative/publish`,{version:snapshot.state.version,sceneId:draft,target:'scene'},409);
  await ok(gm,`/campaigns/${campaignId}/narrative/scenes`,{kind:'presentation',title:'Borrador durante pausa',description:'Privado',imageId:null});await sessionAction('resume');
  const typingId=randomUUID();await ok(player,`/campaigns/${campaignId}/narrative/typing`,{connectionId:typingId,sequence:1,active:true,audience:'gm'});
  assert.ok((await room(gm)).typing.some(item=>item.user_id===player.user.id));assert.equal((await room(admin)).typing.some(item=>item.user_id===player.user.id),false);
  await ok(player,`/campaigns/${campaignId}/narrative/typing`,{connectionId:typingId,sequence:2,active:false,audience:'gm'});assert.equal((await room(gm)).typing.some(item=>item.user_id===player.user.id),false);
  // Antesala independiente: esperar no equivale a entrar ni renueva la autenticación.
  const waitingActivity=(await pool.query('SELECT last_activity FROM vulkan_auth.access_sessions WHERE user_id=$1',[player.user.id])).rows.map(row=>row.last_activity.toISOString()).sort();
  const waitingConnection=randomUUID();await ok(player,`/campaigns/${campaignId}/narrative/waiting`,{connectionId:waitingConnection,encounterId:sessionId,sequence:1,active:true});
  let lobby=await ok(gm,`/campaigns/${campaignId}/narrative/lobby`);assert.ok(lobby.people.some(person=>person.id===player.user.id&&person.waiting));
  await ok(player,`/campaigns/${campaignId}/narrative/waiting`,{connectionId:waitingConnection,encounterId:sessionId,sequence:2,active:false});
  lobby=await ok(gm,`/campaigns/${campaignId}/narrative/lobby`);assert.equal(lobby.people.some(person=>person.id===player.user.id&&person.waiting),false);
  await ok(player,`/campaigns/${campaignId}/narrative/waiting`,{connectionId:waitingConnection,encounterId:sessionId,sequence:1,active:true});assert.equal((await ok(gm,`/campaigns/${campaignId}/narrative/lobby`)).people.some(person=>person.id===player.user.id&&person.waiting),false,'Una señal antigua no resucita presencia.');
  assert.deepEqual((await pool.query('SELECT last_activity FROM vulkan_auth.access_sessions WHERE user_id=$1',[player.user.id])).rows.map(row=>row.last_activity.toISOString()).sort(),waitingActivity,'Esperar no renueva la autenticación.');
  await denied(player,`/campaigns/${campaignId}/narrative/notes`);
  const originalNotes=await ok(gm,`/campaigns/${campaignId}/narrative/notes`),noteOperation=randomUUID();
  const noteBody={version:originalNotes.version,content:'Secreto persistente del GM original'};
  const savedNotes=await ok(gm,`/campaigns/${campaignId}/narrative/notes`,noteBody,noteOperation);
  assert.deepEqual(await ok(gm,`/campaigns/${campaignId}/narrative/notes`,noteBody,noteOperation),savedNotes);
  assert.equal((await ok(gm,`/campaigns/${campaignId}/narrative/notes`)).content,noteBody.content);
  await denied(gm,`/campaigns/${campaignId}/narrative/notes`,{...noteBody,content:'Pestaña antigua'},409);
  await denied(player,`/campaigns/${campaignId}/narrative/npcs`,{name:'PNJ ajeno',description:'',imageId:null,visible:true});
  const npc=(await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{name:'PNJ reservado',description:'Secreto',imageId:a,visible:false})).id;
  assert.equal((await room(player)).roster.npcs.some(item=>item.id===npc),false);
  await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{id:npc,version:1,name:'PNJ presentado',description:'Visible',imageId:a,visible:true});
  assert.ok((await room(player)).roster.npcs.some(item=>item.id===npc));
  await denied(gm,`/campaigns/${campaignId}/narrative/npcs`,{id:npc,version:1,name:'Cambio antiguo',description:'',imageId:a,visible:true},409);
  await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${npc}/delete`,{version:2});
  assert.equal((await room(player)).roster.npcs.some(item=>item.id===npc),false);
  // NPC detallado: estadísticas privadas, ficha parcial, CAS e idempotencia.
  const deepBody={name:'Centinela',description:'Vigila la entrada',imageId:a,visible:false,classification:'enemy',sheet:{score_str:20,ac:16,proficiency_bonus:3,backstory:'Secreto del GM',attacks:[{name:'Lanza',bonus:'+8',damage:'1d8+5'}]}};
  const deepOperation=randomUUID(),deep=(await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,deepBody,deepOperation)).id;
  assert.equal((await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,deepBody,deepOperation)).id,deep);
  await denied(player,`/campaigns/${campaignId}/narrative/npcs/${deep}`);
  const deepSaved=await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${deep}`);assert.deepEqual(deepSaved.sheet,deepBody.sheet);assert.equal('level' in deepSaved.sheet,false);assert.equal('sheet' in (await pool.query('SELECT * FROM vulkan_game.campaign_npcs WHERE id=$1',[deep])).rows[0],false,'Los listados de versiones anteriores no pueden filtrar la ficha privada.');
  assert.equal('sheet' in (await ok(gm,`/campaigns/${campaignId}/narrative/npcs`)).items.find(row=>row.id===deep),false);
  await denied(gm,`/campaigns/${campaignId}/narrative/npcs`,{...deepBody,classification:'pink'},400);
  await denied(gm,`/campaigns/${campaignId}/narrative/npcs`,{...deepBody,sheet:{score_str:999}},400);
  await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{id:deep,version:1,name:deepBody.name,description:deepBody.description,imageId:a,visible:true});
  const publicNpc=await ok(player,`/campaigns/${campaignId}/narrative/npcs/${deep}`);assert.equal('sheet' in publicNpc,false);assert.equal(publicNpc.classification,'enemy','Clientes anteriores conservan clasificación y estadísticas.');
  assert.equal('sheet' in (await room(player)).roster.npcs.find(row=>row.id===deep),false);
  const npcHandout=(await ok(gm,`/campaigns/${campaignId}/narrative/scenes`,{kind:'presentation',npcId:deep})).id;
  snapshot=await room(gm);await ok(gm,`/campaigns/${campaignId}/narrative/publish`,{version:snapshot.state.version,sceneId:npcHandout,target:'presentation'});
  const npcSnapshot=(await room(player)).state.presentation;assert.equal(npcSnapshot.title,'Centinela');assert.equal(npcSnapshot.npcClassification,'enemy');assert.equal('sheet' in npcSnapshot,false);assert.equal(JSON.stringify(npcSnapshot).includes('Secreto del GM'),false);
  await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{...deepBody,id:deep,version:2,name:'Nombre nuevo',classification:'ally',visible:true});
  assert.deepEqual((await room(player)).state.presentation,npcSnapshot,'Editar NPC no altera el handout ya preparado y publicado.');
  const otherCampaign=(await ok(gm,'/campaigns',{name:'Aislamiento NPC',description:''})).id;
  await denied(gm,`/campaigns/${otherCampaign}/narrative/scenes`,{kind:'presentation',npcId:deep});
  await denied(gm,`/campaigns/${otherCampaign}/narrative/npcs/${deep}`);
  await denied(player,`/campaign-images/${campaignId}/${a}/category`,{category:'map'});
  await ok(gm,`/campaign-images/${campaignId}/${a}/category`,{category:'portrait'});
  const categorized=(await ok(gm,`/campaign-images/${campaignId}`)).items.find(row=>row.id===a);assert.ok(categorized.categories.includes('portrait'));
  await denied(gm,`/campaign-images/${campaignId}/${a}/category`,{category:'audio'},400);
  await sessionAction('pause');
  await denied(gm,`/campaigns/${campaignId}/narrative/npcs`,{...deepBody,id:deep,version:3,visible:true},409);
  await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{name:'Privado durante pausa',description:'',imageId:null,visible:false,classification:'familiar',sheet:{}});
  await sessionAction('resume');
  // Borrado de NPC y retrato exclusivo, con repetición segura y cuota confirmada.
  const exclusiveImage=(await ok(gm,`/campaign-images/${campaignId}/upload?category=portrait`,image,randomUUID(),true)).id;
  const disposableNpc=(await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{name:'NPC para eliminar',description:'Descartable',imageId:exclusiveImage,visible:false,classification:'pet',sheet:{hp_max:4}})).id;
  await denied(player,`/campaigns/${campaignId}/narrative/npcs/${disposableNpc}/delete`,{version:1});
  const beforeDelete=await ok(gm,`/campaign-images/${campaignId}`),removedImage=beforeDelete.items.find(row=>row.id===exclusiveImage),deleteOp=randomUUID();
  const deletion=await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${disposableNpc}/delete`,{version:1},deleteOp);
  assert.equal(deletion.portraitKept,false);assert.deepEqual(await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${disposableNpc}/delete`,{version:1},deleteOp),deletion);
  assert.equal((await pool.query('SELECT 1 FROM vulkan_game.campaign_npcs WHERE id=$1',[disposableNpc])).rowCount,0);
  assert.equal((await pool.query('SELECT 1 FROM vulkan_game.campaign_npc_sheets WHERE npc_id=$1',[disposableNpc])).rowCount,0);
  const afterDelete=await ok(gm,`/campaign-images/${campaignId}`);assert.equal(afterDelete.items.some(row=>row.id===exclusiveImage),false);assert.equal(beforeDelete.bytes-afterDelete.bytes,removedImage.bytes);
  // Una presentación conserva su propio snapshot y, por tanto, la imagen compartida.
  const reusedNpc=(await ok(gm,`/campaigns/${campaignId}/narrative/npcs`,{name:'Retrato reutilizado',description:'',imageId:a,visible:false})).id;
  const reusedDeletion=await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${reusedNpc}/delete`,{version:1});assert.equal(reusedDeletion.portraitKept,true);
  assert.ok((await ok(gm,`/campaign-images/${campaignId}`)).items.some(row=>row.id===a));
  // Personajes: borrar ficha y notas; conservar el retrato mientras otra copia lo use.
  const personalBytes=await sharp(image).resize(16,16).webp().toBuffer();const personalImage=(await ok(player,'/portraits/upload',personalBytes,randomUUID(),true)).id;
  const charToDelete=(await ok(player,'/characters',{sheet:{char_name:'Ficha descartable'},notes:'Notas para borrar',portraitId:personalImage})).id;
  const savedCharacter=await ok(player,`/characters/${charToDelete}`);
  const duplicate=(await ok(player,`/characters/${charToDelete}/duplicate`,{version:savedCharacter.version,name:'Segunda referencia'})).id;
  const joinForDelete=await ok(player,`/characters/${charToDelete}/request`,{version:savedCharacter.version,kind:'join',campaignId});
  const pendingReview=(await ok(gm,`/campaigns/${campaignId}`)).requests.find(r=>r.id===joinForDelete.requestId);assert.equal(pendingReview.portrait,personalImage);assert.equal(pendingReview.payload.portrait,personalImage);assert.equal('notes' in pendingReview.payload,false);
  await ok(gm,`/portraits/${personalImage}`);await denied(admin,`/portraits/${personalImage}`);await denied(player,`/portraits/${personalImage}/delete`,{},409);
  await ok(gm,`/requests/${joinForDelete.requestId}/resolve`,{approve:true,reason:''});
  const incorporatedForDelete=await ok(player,`/characters/${charToDelete}`);
  await denied(gm,`/characters/${charToDelete}/delete`,{version:incorporatedForDelete.version});
  await denied(player,`/characters/${charToDelete}/delete`,{version:incorporatedForDelete.version+1},409);
  const removedCharacter=await ok(player,`/characters/${charToDelete}/delete`,{version:incorporatedForDelete.version});assert.equal(removedCharacter.portraitKept,true);
  assert.equal((await pool.query('SELECT 1 FROM vulkan_game.private_notes WHERE character_id=$1',[charToDelete])).rowCount,0);assert.equal((await pool.query('SELECT 1 FROM vulkan_game.requests WHERE character_id=$1',[charToDelete])).rowCount,0);
  await denied(player,`/characters/${charToDelete}`);
  const duplicateSaved=await ok(player,`/characters/${duplicate}`);const finalOp=randomUUID(),finalDeletion=await ok(player,`/characters/${duplicate}/delete`,{version:duplicateSaved.version},finalOp);
  assert.equal(finalDeletion.portraitKept,false);assert.deepEqual(await ok(player,`/characters/${duplicate}/delete`,{version:duplicateSaved.version},finalOp),finalDeletion);
  assert.equal((await ok(player,'/portraits')).items.some(row=>row.id===personalImage),false);
  const map=(await ok(gm,`/campaign-images/${campaignId}/upload`,image,randomUUID(),true)).id;
  snapshot=await room(gm);await ok(gm,`/campaigns/${campaignId}/narrative/board`,{version:snapshot.state.version,mode:'narrative',imageId:map,gridSize:50,gridVisible:true});
  assert.equal((await room(player)).state.mapImageId,null);await denied(player,`/campaign-images/${campaignId}/${map}`);
  snapshot=await room(gm);await denied(player,`/campaigns/${campaignId}/narrative/board`,{version:snapshot.state.version,mode:'tactical',imageId:map,gridSize:50,gridVisible:true});
  await ok(gm,`/campaigns/${campaignId}/narrative/board`,{version:snapshot.state.version,mode:'tactical',imageId:map,gridSize:50,gridVisible:true});
  const board=await room(player);assert.equal(board.state.mode,'tactical');assert.equal(board.state.mapImageId,map);assert.equal(board.state.gridSize,50);assert.ok(Buffer.isBuffer(await ok(player,`/campaign-images/${campaignId}/${map}`)));
  await denied(gm,`/campaign-images/${campaignId}/${map}/delete`,{},409);
  await sessionAction('pause');snapshot=await room(gm);await denied(gm,`/campaigns/${campaignId}/narrative/board`,{version:snapshot.state.version,mode:'narrative',imageId:map,gridSize:50,gridVisible:false},409);
  const duringPause=await ok(gm,`/campaigns/${campaignId}/narrative/notes`);await ok(gm,`/campaigns/${campaignId}/narrative/notes`,{version:duringPause.version,content:noteBody.content});await sessionAction('resume');
  snapshot=await room(gm);await ok(gm,`/campaigns/${campaignId}/narrative/board`,{version:snapshot.state.version,mode:'narrative',imageId:map,gridSize:50,gridVisible:false});
  c=(await ok(gm,`/campaigns/${campaignId}`)).campaign;await ok(gm,`/campaigns/${campaignId}/transfer`,{version:c.version,userId:admin.user.id});c=(await ok(admin,`/campaigns/${campaignId}`)).campaign;
  await ok(admin,`/campaigns/${campaignId}/transfer/respond`,{version:c.version,accept:true});await denied(gm,`/campaigns/${campaignId}/narrative/scenes`);await denied(gm,`/campaigns/${campaignId}/narrative/notes`);assert.equal((await ok(admin,`/campaigns/${campaignId}/narrative/notes`)).content,'','El nuevo GM no hereda notas privadas.');const roleRefresh=await ok(gm,`/campaigns/${campaignId}/narrative?stateVersion=${(await room(gm)).state.version}&stateRole=gm`);assert.ok(roleRefresh.state);assert.equal(roleRefresh.state.mapImageId,null);assert.ok((await ok(admin,`/campaigns/${campaignId}/narrative/scenes`)).items.length);
  assert.equal('sheet' in (await ok(gm,`/campaigns/${campaignId}/narrative/npcs/${deep}`)),false,'El antiguo GM pierde las estadísticas.');assert.deepEqual((await ok(admin,`/campaigns/${campaignId}/narrative/npcs/${deep}`)).sheet,deepBody.sheet);
  await ok(admin,`/campaigns/${campaignId}/remove`,{userId:player.user.id});await denied(player,`/campaigns/${campaignId}/narrative`);await denied(player,`/campaign-images/${campaignId}/${b}`);
  const active=(await ok(admin,`/campaigns/${campaignId}/encounter`)).current;await ok(admin,`/campaigns/${campaignId}/encounter/end`,{encounterId:active.id,version:active.version});const retained=await room(admin);assert.equal(retained.session,null);assert.ok(retained.messages.some(item=>item.id===pub),'Finalizar no elimina la crónica.');assert.equal(retained.messages.some(item=>item.id===whisper||item.id===privateRoll),false,'Un GM nuevo no hereda mensajes privados dirigidos al anterior.');
  await denied(admin,`/campaigns/${campaignId}/narrative/text`,{content:'No enviar fuera de una sesión',audience:'campaign',characterId:null},409);
  await denied(admin,`/campaigns/${campaignId}/narrative/roll`,{formula:'1d20+6',audience:'campaign',characterId:null},409);
  assert.equal((await room(admin)).messages.some(item=>item.content==='No enviar fuera de una sesión'),false);
 }finally{
  clearInterval(timer);
  if(portraitReservation)try{await pool.query('DELETE FROM vulkan_game.portraits WHERE id=$1',[portraitReservation]);}catch{}
  if(admin&&sessionId){try{const item=(await ok(admin,'/encounters/admin')).items.find(row=>row.id===sessionId);if(item)await ok(admin,`/encounters/${item.id}/emergency-end`,{version:item.version});}catch{}}
  await pool.end();
 }
});
