// EJECUCIÓN MANUAL: servidor local + base/Storage DESCARTABLES con migraciones 001–005.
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
  let snapshot=await room(gm);assert.equal((await ok(gm,`/campaigns/${campaignId}/narrative?stateVersion=${snapshot.state.version}`)).state,null,'No retransmite escenas sin cambios.');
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
  const pub=(await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'**Hola** <script>no ejecutar</script>',audience:'campaign',characterId:null})).id;
  const whisper=(await ok(player,`/campaigns/${campaignId}/narrative/text`,{content:'Solo para el GM',audience:'gm',characterId:null})).id;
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
  c=(await ok(gm,`/campaigns/${campaignId}`)).campaign;await ok(gm,`/campaigns/${campaignId}/transfer`,{version:c.version,userId:admin.user.id});c=(await ok(admin,`/campaigns/${campaignId}`)).campaign;
  await ok(admin,`/campaigns/${campaignId}/transfer/respond`,{version:c.version,accept:true});await denied(gm,`/campaigns/${campaignId}/narrative/scenes`);assert.ok((await ok(admin,`/campaigns/${campaignId}/narrative/scenes`)).items.length);
  await ok(admin,`/campaigns/${campaignId}/remove`,{userId:player.user.id});await denied(player,`/campaigns/${campaignId}/narrative`);await denied(player,`/campaign-images/${campaignId}/${b}`);
  const active=(await ok(admin,`/campaigns/${campaignId}/encounter`)).current;await ok(admin,`/campaigns/${campaignId}/encounter/end`,{encounterId:active.id,version:active.version});const retained=await room(admin);assert.equal(retained.session,null);assert.ok(retained.messages.some(item=>item.id===pub),'Finalizar no elimina la crónica.');assert.equal(retained.messages.some(item=>item.id===whisper||item.id===privateRoll),false,'Un GM nuevo no hereda mensajes privados dirigidos al anterior.');
 }finally{
  clearInterval(timer);
  if(portraitReservation)try{await pool.query('DELETE FROM vulkan_game.portraits WHERE id=$1',[portraitReservation]);}catch{}
  if(admin&&sessionId){try{const item=(await ok(admin,'/encounters/admin')).items.find(row=>row.id===sessionId);if(item)await ok(admin,`/encounters/${item.id}/emergency-end`,{version:item.version});}catch{}}
  await pool.end();
 }
});
