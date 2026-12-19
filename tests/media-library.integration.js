// MANUAL: servidor local y base/Storage descartables, SQL 001–014. Nunca producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('biblioteca: aislamiento de cuentas, categorías y retratos en uso protegidos',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');
 async function client(prefix){let cookie='',csrf='';const call=async(path,body)=>{const binary=Buffer.isBuffer(body),response=await fetch(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,...(body===undefined?{}:{'Content-Type':binary?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':randomUUID()})},...(body===undefined?{}:{body:binary?body:JSON.stringify(body)})});for(const item of response.headers.getSetCookie())if(item.startsWith('vulkan.sid='))cookie=item.split(';')[0];const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};};await call('/auth/session');assert.equal((await call('/auth/login',{username:process.env[prefix+'_USER'],password:process.env[prefix+'_PASSWORD']})).status,200);return call;}
 const gm=await client('TEST_GM'),player=await client('TEST_PLAYER'),image=await require('sharp')({create:{width:256,height:256,channels:3,background:'#694638'}}).webp().toBuffer();let mine=null,other=null,campaignImage=null,campaign=null;const profile=(await player('/game/profile')).data;
 try{
  const a=await player('/game/portraits/upload',image),b=await gm('/game/portraits/upload',image);assert.equal(a.status,200);assert.equal(b.status,200);mine=a.data.id;other=b.data.id;
  campaign=(await gm('/game/campaigns',{name:'Biblioteca '+randomUUID().slice(0,8),description:'Prueba descartable'})).data.id;assert.ok(campaign);
  const uploaded=await gm('/game/campaign-images/'+campaign+'/upload?category=portrait',image);assert.equal(uploaded.status,200);campaignImage=uploaded.data.id;
  const own=await player('/game/media-library');assert.equal(own.status,200);assert.ok(own.data.items.some(i=>i.id===mine&&i.scope==='personal'));assert.ok(!own.data.items.some(i=>i.id===other||i.id===campaignImage));
  const directed=await gm('/game/media-library');assert.equal(directed.status,200);assert.ok(directed.data.items.some(i=>i.id===campaignImage&&i.campaign_id===campaign));assert.ok(!directed.data.items.some(i=>i.id===mine));
  assert.equal((await player('/game/profile/avatar',{version:profile.version,portraitId:mine})).status,200);const linked=(await player('/game/media-library')).data.items.find(i=>i.id===mine);assert.ok(linked.references.length);assert.equal((await player('/game/portraits/'+mine+'/delete',{})).status,409);
  assert.equal((await player('/game/portraits/'+other+'/delete',{})).status,404);
 }finally{
  const current=(await player('/game/profile')).data;if(current.portrait!==profile.portrait)await player('/game/profile/avatar',{version:current.version,portraitId:profile.portrait});
  if(mine)await player('/game/portraits/'+mine+'/delete',{});if(other)await gm('/game/portraits/'+other+'/delete',{});if(campaignImage)await gm('/game/campaign-images/'+campaign+'/'+campaignImage+'/delete',{});
 }
});
