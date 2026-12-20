// MANUAL: servidor en 127.0.0.1, BD y Storage descartables, SQL 001–016.
// Crea datos de prueba para inspección. Nunca ejecutar contra producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('biblioteca personal: aislamiento, versiones, retrato protegido y aprobación antes de colocar fichas',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');assert.equal(new URL(origin).protocol,'http:');
 async function browser(prefix){let cookie='',csrf='';async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){const response=await fetch(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});for(const v of response.headers.getSetCookie())if(v.startsWith('vulkan.sid='))cookie=v.split(';')[0];const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};}await call('/auth/session');const login=await call('/auth/login',{username:process.env[prefix+'_USER'],password:process.env[prefix+'_PASSWORD']});assert.equal(login.status,200);return {call,user:login.data.user};}
 async function ok(client,path,body,op,raw){const r=await client.call(path,body,op,raw);assert.equal(r.status,200,`${path}: ${r.data.error||r.status}`);return r.data;}
 const player=await browser('TEST_PLAYER'),gm=await browser('TEST_GM');assert.notEqual(player.user.id,gm.user.id);
 const campaign=(await ok(gm,'/game/campaigns',{name:'Mascotas '+randomUUID().slice(0,8),description:'Descartable'})).id,base='/game/campaigns/'+campaign;
 const draft={name:'Familiar '+randomUUID().slice(0,8),description:'Guardián',classification:'familiar',portraitId:null,sheet:{hp_current:9,hp_max:12,score_dex:16},joinCampaignId:campaign};
 assert.equal((await player.call('/game/personal-npcs',draft)).status,404);
 assert.ok(!(await ok(player,'/game/personal-npcs')).items.some(n=>n.name===draft.name),'Solicitud rechazada revierte también la ficha personal.');
 const invite=await ok(gm,base+'/invite',{username:player.user.username});await ok(player,'/game/invitations/'+invite.id+'/respond',{accept:true});
 for(const classification of ['enemy','ally'])assert.equal((await player.call('/game/personal-npcs',{...draft,classification})).status,400);
 const bytes=await require('sharp')({create:{width:128,height:128,channels:3,background:'#334455'}}).webp().toBuffer();const portrait=(await ok(player,'/game/portraits/upload',bytes,randomUUID(),true)).id;draft.portraitId=portrait;
 const operation=randomUUID(),created=await ok(player,'/game/personal-npcs',draft,operation);assert.ok(created.requestId);assert.equal((await ok(player,'/game/personal-npcs',draft,operation)).id,created.id);
 assert.equal((await gm.call('/game/personal-npcs/'+created.id)).status,404);assert.ok(!(await ok(gm,'/game/personal-npcs')).items.some(n=>n.id===created.id));
 const own=await ok(player,'/game/personal-npcs/'+created.id);assert.equal(own.sheet.hp_max,12);assert.equal(own.links[0].approval_state,'pending');
 assert.equal((await player.call('/game/portraits/'+portrait+'/delete',{})).status,409,'El retrato de la biblioteca sigue protegido.');
 assert.equal((await player.call('/game/personal-npcs/'+created.id+'/delete',{version:own.version})).status,409);
 assert.equal((await player.call('/game/personal-npcs/'+created.id+'/request',{version:own.version,campaignId:campaign})).status,409);
 assert.equal((await player.call('/game/personal-npcs',{...draft,id:created.id,version:own.version-1})).status,409);
 // Una edición local no cambia silenciosamente la versión que el GM revisa.
 await ok(player,'/game/personal-npcs',{...draft,id:created.id,version:own.version,description:'Edición local',joinCampaignId:null});
 const pending=await ok(gm,base+'/narrative/npcs/'+created.requestId);assert.equal(pending.description,'Guardián');assert.equal(pending.sheet.hp_max,12);
 let timer,session;const connectionId=randomUUID();let sequence=1;
 try{
  session=(await ok(gm,base+'/encounter/start',{title:'Prueba de familiar',connectionId})).encounterId;
  timer=setInterval(()=>{void gm.call(base+'/encounter/presence',{encounterId:session,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);
  await ok(gm,base+'/narrative');const mapBytes=await require('sharp')({create:{width:512,height:512,channels:3,background:'#202830'}}).webp().toBuffer();const map=(await ok(gm,'/game/campaign-images/'+campaign+'/upload?category=map',mapBytes,randomUUID(),true)).id;const scene=(await ok(gm,base+'/tactical/scenes',{name:'Prueba',imageId:map,gridSize:70,gridType:'square',gridVisible:true,snap:true,metersPerCell:1.5})).id;
  const room=await ok(gm,base+'/narrative');await ok(gm,base+'/tactical/activate',{sceneId:scene,version:room.state.version});
  const tokenBody={sceneId:scene,kind:'npc',targetId:created.requestId,x:100,y:100,size:1,visible:true};
  assert.equal((await player.call(base+'/tactical/tokens',tokenBody)).status,404,'Pendiente no puede colocarse.');
  await ok(gm,base+'/companions/'+created.requestId+'/resolve',{version:pending.version,approve:true});
  let board=await ok(player,base+'/tactical');assert.equal(board.targets.find(t=>t.id===created.requestId).canControl,true);
  const token=(await ok(player,base+'/tactical/tokens',tokenBody)).id;board=await ok(player,base+'/tactical');const placed=board.tokens.find(t=>t.id===token);assert.equal(placed.size,1);
  await ok(player,base+'/tactical/tokens',{...tokenBody,id:token,version:placed.version,x:240,y:240});board=await ok(player,base+'/tactical');
  await ok(player,base+'/tactical/tokens/'+token+'/delete',{sceneId:scene,version:board.tokens.find(t=>t.id===token).version});assert.ok(!(await ok(player,base+'/tactical')).tokens.some(t=>t.id===token));
 }finally{clearInterval(timer);if(session){const current=(await ok(gm,base+'/encounter')).current;if(current)await ok(gm,base+'/encounter/end',{encounterId:current.id,version:current.version});}}
 // Independencia de la biblioteca: borrar la versión de campaña no borra el original.
 const approved=await ok(gm,base+'/narrative/npcs/'+created.requestId);await ok(gm,base+'/narrative/npcs/'+created.requestId+'/delete',{version:approved.version});
 const retained=await ok(player,'/game/personal-npcs/'+created.id);assert.equal(retained.description,'Edición local');assert.equal(retained.links.length,0);
 assert.equal((await player.call('/game/portraits/'+portrait+'/delete',{})).status,409);
 const character=(await ok(player,'/game/characters',{sheet:{char_name:'Retrato compartido'},portraitId:portrait})).id;const info=await ok(player,'/game/characters/'+character);const removed=await ok(player,'/game/characters/'+character+'/delete',{version:info.version});assert.equal(removed.portraitKept,true,'Borrar un personaje no elimina el retrato de un NPC personal.');
 await ok(player,'/game/personal-npcs/'+created.id+'/delete',{version:retained.version});assert.equal((await player.call('/game/personal-npcs/'+created.id)).status,404);await ok(player,'/game/portraits/'+portrait+'/delete',{});
});
