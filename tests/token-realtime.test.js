const test=require('node:test'),assert=require('node:assert/strict');
const {generateKeyPairSync,verify}=require('node:crypto');
const {credentials,descriptor}=require('../server/tactical-realtime');
const preview=import('../shared/token-preview.mjs');
function state(){return {scene:{id:'scene',width:1000,height:1000},live:{gmId:'gm',writers:['gm','a','b','c','d']},tokens:['a','b','c','d'].map((u,i)=>({id:u,character_id:u,visible:true,version:1,x:i,y:i})),targets:['a','b','c','d'].map(u=>({id:u,kind:'character',controllerId:u,visible:true}))};}
function move(id){return {id,version:1,seq:1,dragId:'01234567-89ab-cdef-0123-456789abcdef',phase:'move',x:120,y:240};}
test('cuatro arrastres independientes, sin confiar en la identidad del payload',async()=>{
 const {tokenPreview}=await preview,s=state();
 for(const id of ['a','b','c','d'])assert.equal(tokenPreview(s,id,move(id)).id,id);
 assert.equal(tokenPreview(s,'gm',move('a')).id,'a');
 for(const writer of ['b','outsider'])assert.equal(tokenPreview(s,writer,{...move('a'),writer:'a'}),null);
 for(const patch of [{x:Infinity},{x:-1},{y:1001},{version:0},{seq:-1},{phase:'delete'},{dragId:'bad'}])assert.equal(tokenPreview(s,'a',{...move('a'),...patch}),null);
 s.tokens[0].visible=false;assert.equal(tokenPreview(s,'a',move('a')),null);s.tokens[0].visible=true;s.targets[0].controllerId='b';assert.equal(tokenPreview(s,'a',move('a')),null);
 s.live=null;assert.equal(tokenPreview(s,'a',move('a')),null);
});
test('JWT corto: firma ES256 verificable, canales de lectura y único emisor',()=>{
 const saved={};for(const name of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_REALTIME_SIGNING_JWK'])saved[name]=process.env[name];
 try{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'P-256'}),jwk={...privateKey.export({format:'jwk'}),kid:'test-only'};
  process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';process.env.SUPABASE_REALTIME_SIGNING_JWK=JSON.stringify(jwk);
  const result=credentials({scope:'scope',writers:['a','b']},{id:'a'},1000),[header,payload,sig]=result.token.split('.'),claims=JSON.parse(Buffer.from(payload,'base64url'));
  assert.equal(verify('sha256',Buffer.from(`${header}.${payload}`),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')),true);
  assert.equal(claims.exp,1060);assert.equal(claims.sub,'a');assert.equal(claims.role,'authenticated');assert.equal(claims.vulkan_write,'vulkan:scope:a');assert.deepEqual(claims.vulkan_read,['vulkan:scope:a','vulkan:scope:b']);assert.equal(JSON.stringify(result).includes(jwk.d),false);
  assert.throws(()=>credentials({scope:'scope',writers:['b']},{id:'a'}));
  assert.equal(credentials(null,{id:'a'}).enabled,false);delete process.env.SUPABASE_REALTIME_SIGNING_JWK;assert.equal(credentials({scope:'scope',writers:['a']},{id:'a'}).enabled,false);
 }finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;}
});
test('el alcance rota al revocar control, cambiar miembros o esconder un token',async()=>{
 const saved=process.env.SESSION_SECRET;process.env.SESSION_SECRET='test-only-not-a-real-secret';let owner='a',visible=true,member='a',mode='tactical';
 const db={query:async sql=>({rows:sql.includes('SELECT mode')?[{mode,active_tactical_scene_id:'scene'}]:sql.includes('SELECT id,state')?[{id:'session',state:'active'}]:sql.includes('SELECT u.id')?[{id:member,auth_version:1}]:[{id:'token',visible,owner_id:owner}]})};
 try{const c={id:'campaign',gm_id:'gm'},s={id:'scene'},a=await descriptor(db,c,s);owner='b';assert.notEqual((await descriptor(db,c,s)).scope,a.scope);owner='a';visible=false;assert.notEqual((await descriptor(db,c,s)).scope,a.scope);visible=true;member='b';assert.notEqual((await descriptor(db,c,s)).scope,a.scope);mode='narrative';assert.equal(await descriptor(db,c,s),null);}finally{if(saved===undefined)delete process.env.SESSION_SECRET;else process.env.SESSION_SECRET=saved;}
});

test('socket privado: identifica emisor por canal, conserva cuatro flujos y se cierra al salir',async()=>{
 const {tacticalRealtime}=await import('../src/tactical-realtime.js');const original=global.WebSocket;
 class Socket{static latest;constructor(){this.readyState=0;this.sent=[];Socket.latest=this;}send(text){this.sent.push(JSON.parse(text));}close(){this.readyState=3;}}
 global.WebSocket=Socket;const received=[],statuses=[];let resets=0;
 const session={enabled:true,scope:'scope',url:'wss://example.supabase.co/realtime/v1/websocket',key:'sb_publishable_test',token:'short-lived-test',topics:['a','b','c','d'].map(id=>`vulkan:scope:${id}`),write:'vulkan:scope:a'};
 const client=tacticalRealtime({api:async()=>session,campaignId:'campaign',onMove:(id,p)=>received.push([id,p]),onSaved:()=>{},onReset:()=>resets++,onStatus:s=>statuses.push(s)});
 try{
  const board=state();board.live.scope='scope';client.update(board,true);await new Promise(resolve=>setImmediate(resolve));
  const ws=Socket.latest;ws.readyState=1;ws.onopen();assert.equal(ws.sent.length,4);
  for(const join of [...ws.sent]){assert.equal(join.join_ref,join.ref);assert.equal(join.payload.config.private,true);assert.equal(join.payload.config.broadcast.self,false);assert.equal(join.payload.access_token,session.token);ws.onmessage({data:JSON.stringify({event:'phx_reply',topic:join.topic,ref:join.ref,join_ref:join.ref,payload:{status:'ok'}})});}
  for(const id of ['a','b','c','d'])ws.onmessage({data:JSON.stringify({event:'broadcast',topic:`realtime:vulkan:scope:${id}`,payload:{event:'move',payload:move(id)}})});
  assert.deepEqual(received.map(r=>r[0]),['a','b','c','d']);
  ws.onmessage({data:'null'});ws.onmessage({data:'broken'});ws.onmessage({data:JSON.stringify({event:'broadcast',topic:'realtime:foreign',payload:{event:'move',payload:move('a')}})});assert.equal(received.length,4);
  client.publish(move('a'));assert.equal(ws.sent.at(-1).event,'broadcast');assert.equal(ws.sent.at(-1).topic,'realtime:vulkan:scope:a');
  client.update(null,false);assert.equal(ws.readyState,3);assert.ok(resets>0);assert.ok(statuses.includes(''));
 }finally{client.destroy();global.WebSocket=original;}
});
