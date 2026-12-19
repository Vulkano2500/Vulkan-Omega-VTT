// MANUAL ONLY: local server and disposable database/Storage, migrations 001–014.
// Creates test data; keeps it for inspection. Never point .env.test at production.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto');
test('escenas, control, versiones, PG canónicos, solicitudes y cargas por fragmentos',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN,url=new URL(origin);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.protocol,'http:');
 async function browser(prefix){let cookie='',csrf='';async function call(path,body,operation=body===undefined?undefined:randomUUID(),raw=false){const response=await fetch(`${origin}/api${path.startsWith("/auth/")?path:"/game"+path}`,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});for(const value of response.headers.getSetCookie())if(value.startsWith('vulkan.sid='))cookie=value.split(';')[0];const data=response.headers.get('content-type')?.includes('application/json')?await response.json():await response.arrayBuffer();if(data.csrf)csrf=data.csrf;return {status:response.status,data};}
  await call('/auth/session');const username=process.env[`${prefix}_USER`],password=process.env[`${prefix}_PASSWORD`];assert.ok(username&&password);const login=await call('/auth/login',{username,password});assert.equal(login.status,200);return {call,user:login.data.user,name:username.toLowerCase()};}
 const gm=await browser('TEST_GM'),player=await browser('TEST_PLAYER'),outsider=await browser('TEST_ADMIN');assert.equal(new Set([gm.user.id,player.user.id,outsider.user.id]).size,3);
 async function ok(client,path,body,op,raw){const r=await client.call(path,body,op,raw);assert.equal(r.status,200,`${path}: ${r.data.error||r.status}`);return r.data;}
 async function denied(client,path,body,status=404){assert.equal((await client.call(path,body)).status,status,path);}
 let c,encounter,timer,sequence=1;const connectionId=randomUUID();
 try{
  c=(await ok(gm,'/campaigns',{name:`Tablero ${randomUUID().slice(0,8)}`,description:'Prueba descartable'})).id;
  const base=`/campaigns/${c}`;const invite=await ok(gm,`${base}/invite`,{username:player.name});await ok(player,`/invitations/${invite.id}/respond`,{accept:true});
  const pc=(await ok(player,'/characters',{sheet:{char_name:'Prueba táctica',class_level:'Guerrero',hp_current:15,hp_max:20},description:'Descartable'})).id;
  const ch=await ok(player,`/characters/${pc}`),join=await ok(player,`/characters/${pc}/request`,{version:ch.version,kind:'join',campaignId:c});await ok(gm,`/requests/${join.requestId}/resolve`,{approve:true,reason:''});
  const bytes=await require('sharp')({create:{width:512,height:512,channels:3,background:'#334455'}}).webp().toBuffer();const operation=randomUUID(),body={bytes:bytes.length,hash:createHash('sha256').update(bytes).digest('hex')};
  const init=await ok(gm,`/map-uploads/${c}/init`,body,operation);assert.equal((await ok(gm,`/map-uploads/${c}/init`,body,operation)).id,init.id);
  await denied(player,`/map-uploads/${c}/init`,body);await denied(gm,`/map-uploads/${c}/${init.id}/finish`,{},409);
  await ok(gm,`/map-uploads/${c}/${init.id}/parts/0`,bytes,operation,true);await ok(gm,`/map-uploads/${c}/${init.id}/parts/0`,bytes,operation,true);await ok(gm,`/map-uploads/${c}/${init.id}/finish`,{},operation);await ok(gm,`/map-uploads/${c}/${init.id}/finish`,{},operation);
  const config={name:'Escena A',imageId:init.id,gridSize:64,gridType:'square',gridVisible:true,snap:true,metersPerCell:1.5};const first=(await ok(gm,`${base}/tactical/scenes`,config)).id,second=(await ok(gm,`${base}/tactical/scenes`,{...config,name:'Escena B'})).id;
  await denied(outsider,`${base}/tactical`);await denied(player,`${base}/tactical/scenes`,config);assert.equal((await ok(player,`${base}/tactical`)).scene,null);
  const draftHandout=(await ok(gm,`${base}/narrative/scenes`,{kind:'presentation',title:'Preparado antes de jugar',description:'Privado hasta presentar',imageId:init.id})).id;
  const draftBackground=(await ok(gm,`${base}/narrative/scenes`,{kind:'scene',title:'Ubicación privada',description:'Fondo',imageId:init.id})).id;
  assert.ok((await ok(gm,`${base}/narrative/scenes?kind=presentation`)).items.every(row=>row.kind==='presentation'));
  assert.ok((await ok(gm,`${base}/narrative/scenes?kind=scene`)).items.some(row=>row.id===draftBackground));
  const beforeSession=await ok(gm,`${base}/narrative`);await denied(gm,`${base}/narrative/publish`,{version:beforeSession.state.version,sceneId:draftHandout,target:'presentation'},409);
  await ok(gm,`${base}/narrative/mode`,{version:beforeSession.state.version,mode:'narrative'});
  await denied(player,`${base}/narrative/mode`,{version:(await ok(gm,`${base}/narrative`)).state.version,mode:'narrative'});
  encounter=(await ok(gm,`${base}/encounter/start`,{title:'Prueba táctica',connectionId})).encounterId;timer=setInterval(()=>{void gm.call(`${base}/encounter/presence`,{encounterId:encounter,connectionId,sequence:++sequence,action:'heartbeat'}).catch(()=>{});},15000);await ok(gm,`${base}/narrative`);
  let room=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/tactical/activate`,{sceneId:first,version:room.state.version});
  let published=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/narrative/publish`,{version:published.state.version,sceneId:draftHandout,target:'presentation'});assert.equal((await ok(player,`${base}/narrative`)).state.presentation.title,'Preparado antes de jugar');
  let board=await ok(player,`${base}/tactical`);assert.equal(board.scene.id,first);assert.equal((await ok(player,`${base}/tactical?stamp=${board.stamp}`)).unchanged,true);await denied(player,`${base}/tactical?sceneId=${second}`);
  const tokenBody={sceneId:first,targetId:pc,kind:'character',x:70,y:100,size:1,visible:true},op=randomUUID(),token=(await ok(player,`${base}/tactical/tokens`,tokenBody,op)).id;assert.equal((await ok(player,`${base}/tactical/tokens`,tokenBody,op)).id,token);
  board=await ok(player,`${base}/tactical`);const t=board.tokens.find(t=>t.id===token);assert.equal(t.x,96);assert.equal(t.y,96);await denied(player,`${base}/tactical/tokens`,{...tokenBody,id:token,version:t.version-1},409);
  const target=board.targets.find(t=>t.id===pc);await ok(player,`${base}/tactical/hp`,{targetId:pc,kind:'character',version:target.version,current:9,temp:3});assert.equal((await ok(player,`/characters/${pc}`)).sheet.hp_current,9);
  const mark={type:'circle',points:[{x:100,y:100},{x:200,y:100}],width:4,color:'#ef6547',angle:60};await denied(player,`${base}/tactical/marks`,{sceneId:first,data:{...mark,type:'cover'}},404);
  const drawing=(await ok(player,`${base}/tactical/marks`,{sceneId:first,data:mark})).id;
  const hidden=(await ok(gm,`${base}/narrative/npcs`,{name:'Secreto',description:'No revelar',classification:'enemy',imageId:null,visible:false,sheet:{hp_max:10,hp_current:10}})).id;
  await ok(gm,`${base}/tactical/tokens`,{sceneId:first,targetId:hidden,kind:'npc',x:200,y:200,size:1,visible:false});board=await ok(player,`${base}/tactical`);assert.equal(board.targets.some(t=>t.id===hidden),false);assert.equal(board.tokens.some(t=>t.npc_id===hidden),false);
  const pet=(await ok(player,`${base}/companions/request`,{name:'Familiar',description:'Esperar aprobación',classification:'familiar',portraitId:null})).id;board=await ok(player,`${base}/tactical`);assert.equal(board.targets.some(t=>t.id===pet),false);
  let n=await ok(gm,`${base}/narrative/npcs/${pet}`);await ok(gm,`${base}/companions/${pet}/resolve`,{version:n.version,approve:true});board=await ok(player,`${base}/tactical`);assert.equal(board.targets.find(t=>t.id===pet).canControl,true);
  n=await ok(gm,`${base}/narrative/npcs/${pet}`);await ok(gm,`${base}/companions/${pet}/control`,{version:n.version,controllerId:null});board=await ok(player,`${base}/tactical`);assert.equal(board.targets.find(t=>t.id===pet).canControl,false);
  room=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/tactical/activate`,{sceneId:second,version:room.state.version});assert.equal((await ok(player,`${base}/tactical`)).tokens.length,0);assert.equal((await ok(player,`${base}/tactical`)).targets.find(t=>t.id===pc).hp,9);
  room=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/tactical/activate`,{sceneId:first,version:room.state.version});board=await ok(player,`${base}/tactical`);assert.equal(board.tokens.some(t=>t.id===token),true);assert.equal(board.marks.some(m=>m.id===drawing),true);
  await denied(gm,`/campaign-images/${c}/${init.id}/delete`,{},409);
  await ok(gm,`${base}/tactical/fog`,{sceneId:first,version:board.scene.version,full:true});board=await ok(player,`${base}/tactical`);assert.equal(board.scene.fog_full,true);assert.equal(board.marks.some(m=>m.id===drawing),true);
  const copy=(await ok(gm,`${base}/tactical/duplicate`,{sceneId:first,version:board.scene.version})).id;const copied=await ok(gm,`${base}/tactical?sceneId=${copy}`);assert.equal(copied.tokens.length,2);assert.equal(copied.marks.length,1);await ok(gm,`${base}/tactical/scene-delete`,{sceneId:copy,version:copied.scene.version});
  for(const type of ['reveal','cover'])await ok(gm,`${base}/tactical/marks`,{sceneId:first,data:{type,points:[{x:100,y:100},{x:150,y:150}],width:100,color:'#ef6547',angle:60}});
  const fogState=await ok(player,`${base}/tactical`);assert.ok(fogState.marks.some(m=>m.kind==='fog'&&m.data.type==='reveal'));assert.ok(fogState.marks.some(m=>m.kind==='fog'&&m.data.type==='cover'));
  const ally=(await ok(player,`${base}/companions/request`,{name:'NPC solicitado',description:'Necesita permiso',classification:'ally',portraitId:null})).id;
  await denied(player,`${base}/tactical/tokens`,{sceneId:first,targetId:ally,kind:'npc',x:300,y:300,size:1,visible:true});
  const pendingAlly=await ok(gm,`${base}/narrative/npcs/${ally}`);await ok(gm,`${base}/companions/${ally}/resolve`,{version:pendingAlly.version,approve:true});
  await ok(player,`${base}/tactical/tokens`,{sceneId:first,targetId:ally,kind:'npc',x:300,y:300,size:1,visible:true});
  // La visibilidad inicial se confirma al colocar; la salud ajena nunca incluye números.
  const enemy=(await ok(gm,`${base}/narrative/npcs`,{name:'Enemigo de salud',description:'Prueba de privacidad',classification:'enemy',imageId:null,visible:false,sheet:{hp_max:75,hp_current:34}})).id;
  const enemyBody={sceneId:first,targetId:enemy,kind:'npc',x:250,y:250,size:1,visible:false};const enemyToken=(await ok(gm,`${base}/tactical/tokens`,enemyBody)).id;
  let playerBoard=await ok(player,`${base}/tactical`);assert.equal(playerBoard.targets.some(t=>t.id===enemy),false);
  let gmBoard=await ok(gm,`${base}/tactical`),et=gmBoard.tokens.find(t=>t.id===enemyToken);await ok(gm,`${base}/tactical/tokens`,{...enemyBody,id:et.id,version:et.version,visible:true});
  playerBoard=await ok(player,`${base}/tactical`);const publicHealth=playerBoard.targets.find(t=>t.id===enemy);assert.equal(publicHealth.healthState,'Debilitado');for(const key of ['hp','maxHp','tempHp'])assert.equal(key in publicHealth,false);
  gmBoard=await ok(gm,`${base}/tactical`);const exact=gmBoard.targets.find(t=>t.id===enemy);assert.equal(exact.hp,34);assert.equal(exact.maxHp,75);assert.equal(playerBoard.targets.find(t=>t.id===pc).hp,9);
  await denied(player,`${base}/tactical/hp`,{kind:'npc',targetId:enemy,version:exact.version,current:1,temp:0});
  await ok(gm,`${base}/tactical/hp`,{kind:'npc',targetId:enemy,version:exact.version,current:10,temp:0});assert.equal((await ok(player,`${base}/tactical`)).targets.find(t=>t.id===enemy).healthState,'Moribundo');
  gmBoard=await ok(gm,`${base}/tactical`);await ok(gm,`${base}/tactical/scenes`,{...config,id:first,version:gmBoard.scene.version,gridSize:70});gmBoard=await ok(gm,`${base}/tactical`);assert.equal(gmBoard.scene.grid_size,70);assert.equal(Number(gmBoard.tokens.find(t=>t.id===token).size),1);
  // SQL 014: preparación atómica, privacidad, llegadas y navegación entre escenas.
  const sourceBoard=await ok(gm,`${base}/tactical`),sourceRoom=await ok(gm,`${base}/narrative`);
  const preparation={name:'Destino preparado',imageId:init.id,gridSize:70,gridType:'square',gridVisible:true,gridLineWidth:2,snap:true,metersPerCell:2.5,predecessorId:first,predecessorVersion:sourceBoard.scene.version,replaceNext:false,fogFull:true,
   tokens:sourceBoard.tokens.map((t,i)=>({kind:t.character_id?'character':'npc',targetId:t.character_id||t.npc_id,x:35+i*70,y:35,size:Number(t.size),visible:Boolean(t.character_id)})),
   marks:[{type:'reveal',points:[{x:25,y:35},{x:105,y:35}],width:70,color:'#f4cf86',angle:60}]};
  await denied(player,`${base}/tactical/prepare`,preparation);await denied(outsider,`${base}/tactical/prepare`,preparation);
  await denied(gm,`${base}/tactical/prepare`,{...preparation,tokens:[]},409);
  await denied(gm,`${base}/tactical/prepare`,{...preparation,tokens:[...preparation.tokens,preparation.tokens[0]]},400);
  await denied(gm,`${base}/tactical/prepare`,{...preparation,gridLineWidth:0},400);
  await denied(gm,`${base}/tactical/prepare`,{...preparation,predecessorVersion:sourceBoard.scene.version-1},409);
  const createOperation=randomUUID(),destination=(await ok(gm,`${base}/tactical/prepare`,preparation,createOperation)).id;
  assert.equal((await ok(gm,`${base}/tactical/prepare`,preparation,createOperation)).id,destination);
  assert.equal((await ok(player,`${base}/tactical`)).scene.id,first);await denied(player,`${base}/tactical?sceneId=${destination}`);
  const privateDestination=await ok(gm,`${base}/tactical?sceneId=${destination}`);assert.equal(privateDestination.scene.fog_full,true);assert.equal(Number(privateDestination.scene.grid_line_width),2);assert.equal(Number(privateDestination.scene.meters_per_cell),2.5);assert.equal(privateDestination.tokens.length,sourceBoard.tokens.length);assert.equal(privateDestination.marks.length,1);
  const linked=await ok(gm,`${base}/tactical`);assert.equal(linked.scene.next_scene_id,destination);
  const go={sceneId:first,version:sourceRoom.state.version,sceneVersion:linked.scene.version};await denied(player,`${base}/tactical/next`,go);await denied(gm,`${base}/tactical/next`,{...go,sceneVersion:sourceBoard.scene.version},409);
  await ok(gm,`${base}/tactical/next`,go);const arrived=await ok(player,`${base}/tactical`);assert.equal(arrived.scene.id,destination);assert.equal(arrived.tokens.length,1);const arrival=preparation.tokens.find(t=>t.targetId===pc);assert.equal(arrived.tokens[0].x,arrival.x);assert.equal(arrived.tokens[0].y,arrival.y);assert.equal(arrived.marks[0].data.type,'reveal');
  await denied(gm,`${base}/tactical/next`,{sceneId:destination,version:(await ok(gm,`${base}/narrative`)).state.version,sceneVersion:privateDestination.scene.version},409);
  await ok(gm,`${base}/tactical/activate`,{sceneId:first,version:(await ok(gm,`${base}/narrative`)).state.version});
  assert.equal((await ok(gm,`${base}/tactical`)).tokens.find(t=>t.id===token).x,sourceBoard.tokens.find(t=>t.id===token).x);
  await ok(gm,`${base}/tactical/scene-delete`,{sceneId:destination,version:privateDestination.scene.version});assert.equal((await ok(gm,`${base}/tactical`)).scene.next_scene_id,null);
  const session=(await ok(gm,`${base}/encounter`)).current;await ok(gm,`${base}/encounter/pause`,{encounterId:session.id,version:session.version});await denied(player,`${base}/tactical/marks`,{sceneId:first,data:mark},409);
  let afterPause=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/narrative/mode`,{version:afterPause.state.version,mode:'narrative'});assert.equal((await ok(player,`${base}/narrative`)).state.mode,'narrative');
  const paused=(await ok(gm,`${base}/encounter`)).current;await ok(gm,`${base}/encounter/end`,{encounterId:paused.id,version:paused.version});encounter=null;
  afterPause=await ok(gm,`${base}/narrative`);await ok(gm,`${base}/narrative/mode`,{version:afterPause.state.version,mode:'tactical'});
  const prepared=await ok(gm,`${base}/tactical`);await ok(gm,`${base}/tactical/fog`,{sceneId:first,version:prepared.scene.version,full:true});
  await ok(gm,`${base}/tactical/marks`,{sceneId:first,data:{...mark,type:'reveal',width:100}});await denied(player,`${base}/tactical/marks`,{sceneId:first,data:mark},409);

  const offline=(await ok(gm,`${base}/tactical/prepare`,{...preparation,name:'Preparada sin sesión',predecessorId:null,predecessorVersion:null,tokens:[]})).id;
  const offlineScene=await ok(gm,`${base}/tactical?sceneId=${offline}`);assert.equal(offlineScene.scene.fog_full,true);assert.equal((await ok(gm,`${base}/tactical`)).scene.id,first);
  await ok(gm,`${base}/tactical/scene-delete`,{sceneId:offline,version:offlineScene.scene.version});

 }finally{clearInterval(timer);if(c&&encounter){const r=await gm.call(`/campaigns/${c}/encounter`);if(r.status===200&&r.data.current)await gm.call(`/campaigns/${c}/encounter/end`,{encounterId:r.data.current.id,version:r.data.current.version});}}
});
