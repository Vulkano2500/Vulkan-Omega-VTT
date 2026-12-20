// MANUAL: localhost, base/Storage DESCARTABLES con SQL 001–018. No producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('0.6.11: eliminar el mapa compartido conserva otras escenas y permite reemplazarlo',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');assert.equal(new URL(origin).protocol,'http:');
 async function browser(prefix){let cookie='',csrf='';async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){const response=await fetch(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});for(const v of response.headers.getSetCookie())if(v.startsWith('vulkan.sid='))cookie=v.split(';')[0];const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};}await call('/auth/session');const login=await call('/auth/login',{username:process.env[prefix+'_USER'],password:process.env[prefix+'_PASSWORD']});assert.equal(login.status,200);return {call,user:login.data.user};}
 async function ok(client,path,body,op,raw){const r=await client.call(path,body,op,raw);assert.equal(r.status,200,`${path}: ${r.data.error||r.status}`);return r.data;}
 const gm=await browser('TEST_GM'),player=await browser('TEST_PLAYER');assert.notEqual(gm.user.id,player.user.id);


 const campaign=(await ok(gm,'/game/campaigns',{name:'Recuperación de escena '+randomUUID().slice(0,8),description:'Descartable'})).id,base='/game/campaigns/'+campaign;
 const invite=await ok(gm,base+'/invite',{username:player.user.username});await ok(player,'/game/invitations/'+invite.id+'/respond',{accept:true});
 const bytes=await require('sharp')({create:{width:512,height:512,channels:3,background:'#35404a'}}).webp().toBuffer(),map=(await ok(gm,'/game/campaign-images/'+campaign+'/upload?category=map',bytes,randomUUID(),true)).id;
 const config={name:'Original conservada',imageId:map,gridSize:70,gridType:'square',gridVisible:true,snap:true,metersPerCell:1.5};
 const original=(await ok(gm,base+'/tactical/scenes',config)).id,replacement=(await ok(gm,base+'/tactical/scenes',{...config,name:'Segunda preparación'})).id;
 const selected=(await ok(gm,base+'/tactical?sceneId='+original)).scene,duplicate=(await ok(gm,base+'/tactical/duplicate',{sceneId:original,version:selected.version})).id;
 const connectionId=randomUUID();let encounter,timer,sequence=1;
 try{
  encounter=(await ok(gm,base+'/encounter/start',{title:'Recuperar mapa',connectionId})).encounterId;timer=setInterval(()=>{void gm.call(base+'/encounter/presence',{encounterId:encounter,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);
  let room=await ok(gm,base+'/narrative');await ok(gm,base+'/tactical/activate',{sceneId:duplicate,version:room.state.version});
  const row=await ok(gm,base+'/prepared-scenes/'+duplicate+'?kind=tactical'),op=randomUUID(),payload={kind:'tactical',version:row.version};await ok(gm,base+'/prepared-scenes/'+duplicate+'/delete',payload,op);await ok(gm,base+'/prepared-scenes/'+duplicate+'/delete',payload,op);
  const board=await ok(gm,base+'/tactical');assert.equal(board.activeSceneId,null);assert.equal(board.scene,null);assert.deepEqual(new Set(board.scenes.map(s=>s.id)),new Set([original,replacement]));
  assert.equal((await gm.call(base+'/tactical?sceneId='+duplicate)).status,404);assert.equal((await ok(gm,base+'/tactical?sceneId='+replacement)).scene.id,replacement);
  assert.ok((await ok(gm,base+'/prepared-scenes')).items.some(s=>s.id===original));room=await ok(gm,base+'/narrative');assert.equal(room.state.mode,'narrative');
  await ok(gm,base+'/tactical/activate',{sceneId:replacement,version:room.state.version});const playerBoard=await ok(player,base+'/tactical');assert.equal(playerBoard.scene.id,replacement);assert.equal(playerBoard.scenes.length,0);assert.ok((await ok(gm,base+'/tactical')).scenes.some(s=>s.id===original));
 }finally{clearInterval(timer);if(encounter){const current=(await ok(gm,base+'/encounter')).current;if(current)await ok(gm,base+'/encounter/end',{encounterId:current.id,version:current.version});}}
});
