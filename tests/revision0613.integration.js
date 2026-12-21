// MANUAL: localhost y BD/Storage DESCARTABLES con SQL 001–019. Nunca producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('0.6.13: solo el DM puede ocultar o mostrar una ficha de personaje',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');assert.equal(new URL(origin).protocol,'http:');
 async function browser(prefix){let cookie='',csrf='';async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){const response=await fetch(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});for(const v of response.headers.getSetCookie())if(v.startsWith('vulkan.sid='))cookie=v.split(';')[0];const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};}await call('/auth/session');const login=await call('/auth/login',{username:process.env[prefix+'_USER'],password:process.env[prefix+'_PASSWORD']});assert.equal(login.status,200);return {call,user:login.data.user};}
 async function ok(client,path,body,op,raw){const r=await client.call(path,body,op,raw);assert.equal(r.status,200,`${path}: ${r.data.error||r.status}`);return r.data;}
 const gm=await browser('TEST_GM'),player=await browser('TEST_PLAYER');assert.notEqual(gm.user.id,player.user.id);




 const campaign=(await ok(gm,'/game/campaigns',{name:'Visibilidad 0613 '+randomUUID().slice(0,8),description:'Descartable'})).id,base='/game/campaigns/'+campaign;
 const invite=await ok(gm,base+'/invite',{username:player.user.username});await ok(player,'/game/invitations/'+invite.id+'/respond',{accept:true});
 const pc=(await ok(player,'/game/characters',{sheet:{char_name:'Personaje de prueba',hp_current:20,hp_max:20},description:'Público'})).id,ch=await ok(player,'/game/characters/'+pc),join=await ok(player,'/game/characters/'+pc+'/request',{version:ch.version,kind:'join',campaignId:campaign});await ok(gm,'/game/requests/'+join.requestId+'/resolve',{approve:true,reason:''});
 const bytes=await require('sharp')({create:{width:512,height:512,channels:3,background:'#394151'}}).webp().toBuffer(),map=(await ok(gm,'/game/campaign-images/'+campaign+'/upload?category=map',bytes,randomUUID(),true)).id;
 const scene=(await ok(gm,base+'/tactical/scenes',{name:'Mapa',imageId:map,gridSize:70,gridType:'square',gridVisible:true,snap:true,metersPerCell:1.5})).id;
 const connectionId=randomUUID();let session,timer,sequence=1;
 try{
  session=(await ok(gm,base+'/encounter/start',{title:'Visibilidad',connectionId})).encounterId;timer=setInterval(()=>{void gm.call(base+'/encounter/presence',{encounterId:session,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);
  const room=await ok(gm,base+'/narrative');await ok(gm,base+'/tactical/activate',{sceneId:scene,version:room.state.version});const tokenId=(await ok(player,base+'/tactical/tokens',{sceneId:scene,targetId:pc,kind:'character',x:100,y:100,size:1,visible:true})).id;
  const body=t=>({sceneId:scene,id:t.id,version:t.version,targetId:pc,kind:'character',x:t.x,y:t.y,size:Number(t.size),visible:!t.visible});
  let token=(await ok(gm,base+'/tactical')).tokens.find(t=>t.id===tokenId);assert.equal((await player.call(base+'/tactical/tokens',body(token))).status,404);
  const op=randomUUID(),hide=body(token);await ok(gm,base+'/tactical/tokens',hide,op);await ok(gm,base+'/tactical/tokens',hide,op);assert.ok(!(await ok(player,base+'/tactical')).tokens.some(t=>t.id===tokenId));token=(await ok(gm,base+'/tactical')).tokens.find(t=>t.id===tokenId);assert.equal(token.visible,false);
  assert.equal((await player.call(base+'/tactical/tokens',body(token))).status,404);await ok(gm,base+'/tactical/tokens',body(token));assert.ok((await ok(player,base+'/tactical')).tokens.some(t=>t.id===tokenId&&t.visible));assert.equal((await ok(player,'/game/characters/'+pc)).sheet.hp_current,20);
 }finally{clearInterval(timer);if(session){const current=(await ok(gm,base+'/encounter')).current;if(current)await ok(gm,base+'/encounter/end',{encounterId:current.id,version:current.version});}}
});
