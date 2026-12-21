// MANUAL: HTTP localhost, BD/Storage DESCARTABLES con SQL 001–019. Nunca producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('0.6.12: hilos, últimos 50, privacidad, retratos y ajustes de tablero',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');assert.equal(new URL(origin).protocol,'http:');
 async function browser(prefix){let cookie='',csrf='';async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){const response=await fetch(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});for(const v of response.headers.getSetCookie())if(v.startsWith('vulkan.sid='))cookie=v.split(';')[0];const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};}await call('/auth/session');const login=await call('/auth/login',{username:process.env[prefix+'_USER'],password:process.env[prefix+'_PASSWORD']});assert.equal(login.status,200);return {call,user:login.data.user};}
 async function ok(client,path,body,op,raw){const r=await client.call(path,body,op,raw);assert.equal(r.status,200,`${path}: ${r.data.error||r.status}`);return r.data;}
 const gm=await browser('TEST_GM'),player=await browser('TEST_PLAYER');assert.notEqual(gm.user.id,player.user.id);



 const campaign=(await ok(gm,'/game/campaigns',{name:'Revisión 0612 '+randomUUID().slice(0,8),description:'Descartable'})).id,base='/game/campaigns/'+campaign;
 const invite=await ok(gm,base+'/invite',{username:player.user.username});await ok(player,'/game/invitations/'+invite.id+'/respond',{accept:true});
 const pc=(await ok(player,'/game/characters',{sheet:{char_name:'Aliado reconocible',score_dex:16,hp_current:30,hp_max:30},description:'Público'})).id,ch=await ok(player,'/game/characters/'+pc),join=await ok(player,'/game/characters/'+pc+'/request',{version:ch.version,kind:'join',campaignId:campaign});await ok(gm,'/game/requests/'+join.requestId+'/resolve',{approve:true,reason:''});
 const bytes=await require('sharp')({create:{width:512,height:512,channels:3,background:'#323941'}}).webp().toBuffer(),map=(await ok(gm,'/game/campaign-images/'+campaign+'/upload?category=map',bytes,randomUUID(),true)).id;
 const config={name:'Mapa',imageId:map,gridSize:70,gridType:'square',gridVisible:true,snap:true,metersPerCell:1.5,gridLineWidth:2,gridColor:'#aa5577'},scene=(await ok(gm,base+'/tactical/scenes',config)).id;
 const connectionId=randomUUID();let session,timer,sequence=1,pool;
 try{
  session=(await ok(gm,base+'/encounter/start',{title:'Hilos',connectionId})).encounterId;timer=setInterval(()=>{void gm.call(base+'/encounter/presence',{encounterId:session,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);
  let room=await ok(gm,base+'/narrative');await ok(gm,base+'/tactical/activate',{sceneId:scene,version:room.state.version});
  await ok(player,base+'/tactical/tokens',{sceneId:scene,targetId:pc,kind:'character',x:100,y:100,size:1,visible:true});let board=await ok(gm,base+'/tactical');const target=board.targets.find(t=>t.id===pc);assert.equal(target.name,'Aliado reconocible');let token=board.tokens.find(t=>t.character_id===pc);
  await ok(player,base+'/tactical/tokens',{sceneId:scene,id:token.id,version:token.version,targetId:pc,kind:'character',x:token.x,y:token.y,size:2,visible:true});board=await ok(player,base+'/tactical');assert.equal(Number(board.tokens.find(t=>t.id===token.id).size),2);
  await ok(gm,base+'/tactical/scenes',{...config,id:scene,version:board.scene.version,gridSize:90,gridLineWidth:3,gridColor:'#33aaff'});board=await ok(player,base+'/tactical');assert.equal(board.scene.grid_size,90);assert.equal(board.scene.grid_color,'#33aaff');assert.equal(Number(board.scene.grid_line_width),3);
  assert.equal((await player.call(base+'/tactical/scenes',{...config,id:scene,version:board.scene.version})).status,404);
  const text={content:'Hola @'+player.user.username,audience:'campaign',characterId:null,thread:'offrole'};await ok(gm,base+'/narrative/text',text);assert.equal((await ok(player,base+'/narrative?thread=offrole')).messages.length,1);assert.equal((await ok(player,base+'/narrative')).messages.length,0);
  assert.equal((await player.call(base+'/narrative/roll',{formula:'1d20',audience:'campaign',characterId:null,thread:'offrole'})).status,400);
  await ok(player,base+'/narrative/text',{...text,content:'Privado Off Rol',audience:'self'});assert.equal((await ok(gm,base+'/narrative?thread=offrole')).messages.length,1);assert.equal((await ok(player,base+'/narrative?thread=offrole')).messages.length,2);
  await ok(player,base+'/narrative/roll',{formula:'1d20+3',audience:'campaign',characterId:pc,thread:'campaign'});assert.ok((await ok(gm,base+'/narrative')).messages.some(m=>m.kind==='roll'));assert.ok((await ok(gm,base+'/narrative?thread=offrole')).messages.every(m=>m.kind==='text'));
  // Fixture de 55 mensajes para paginación, evita el rate limit de envío real.
  pool=require('../server/db').pool;await pool.query(`INSERT INTO vulkan_game.chat_messages(campaign_id,encounter_id,author_id,character_name,audience,kind,content,revision,thread) SELECT $1,$2,$3,'','campaign','text','Mensaje '||n,n+100,'campaign' FROM generate_series(1,55) n`,[campaign,session,gm.user.id]);await pool.query('UPDATE vulkan_game.narrative_state SET activity_revision=200 WHERE campaign_id=$1',[campaign]);
  const latest=await ok(player,base+'/narrative');assert.equal(latest.messages.length,50);assert.ok(latest.older);assert.equal(latest.messages[0].content,'Mensaje 55');const previous=await ok(player,base+'/narrative?before='+latest.older);assert.equal(previous.messages.length,6);assert.equal(previous.older,null);assert.equal((await ok(player,base+'/narrative?thread=offrole')).messages.length,2);
 }finally{clearInterval(timer);if(session){const current=(await ok(gm,base+'/encounter')).current;if(current)await ok(gm,base+'/encounter/end',{encounterId:current.id,version:current.version});}if(pool)await pool.end();}
});
