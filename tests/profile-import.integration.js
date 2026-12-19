// MANUAL: servidor local y base/Storage descartables con 001–013. Nunca producción.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('perfil: nombre persistido, avatar independiente, versión e importación idempotente',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');
 let cookie='',csrf='',avatarId=null;
 async function call(path,body,id=body?randomUUID():undefined){const raw=Buffer.isBuffer(body),r=await fetch(origin+'/api'+path,{method:body?'POST':'GET',headers:{Origin:origin,Cookie:cookie,...(body?{'Content-Type':raw?'image/webp':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':id}:{})},...(body?{body:raw?body:JSON.stringify(body)}:{})});for(const value of r.headers.getSetCookie())if(value.startsWith('vulkan.sid='))cookie=value.split(';')[0];const data=await r.json();if(data.csrf)csrf=data.csrf;return {status:r.status,data};}
 await call('/auth/session');const login=await call('/auth/login',{username:process.env.TEST_PLAYER_USER,password:process.env.TEST_PLAYER_PASSWORD});assert.equal(login.status,200);const userId=login.data.user.id,profile=(await call('/game/profile')).data;
 try{
 const available=await call('/auth/username-availability',{username:profile.username});assert.equal(available.status,200);assert.equal(available.data.available,true);
 const renamed='Prueba_Á!'+randomUUID().slice(0,8),body={version:profile.version,username:renamed,currentPassword:process.env.TEST_PLAYER_PASSWORD};
 assert.equal((await call('/game/profile/username',{...body,currentPassword:'No es la contraseña correcta'})).status,400);
 const operation=randomUUID(),updated=await call('/game/profile/username',body,operation);assert.equal(updated.status,200);assert.equal((await call('/game/profile/username',body,operation)).data.id,userId);
 const after=(await call('/game/profile')).data;assert.equal(after.username,renamed);assert.equal(after.version,profile.version+1);assert.equal(after.portrait,profile.portrait);assert.equal((await call('/auth/session')).data.user.id,userId);
 const image=await require('sharp')({create:{width:256,height:256,channels:3,background:'#916040'}}).webp().toBuffer(),upload=await call('/game/portraits/upload',image);assert.equal(upload.status,200);avatarId=upload.data.id;
 assert.equal((await call('/game/profile/avatar',{version:after.version,portraitId:avatarId})).status,200);
 const avatarProfile=(await call('/game/profile')).data;assert.equal(avatarProfile.portrait,avatarId);assert.equal(avatarProfile.username,renamed,'Subir una imagen no reescribe el nombre.');assert.equal((await call('/auth/session')).data.user.portrait,avatarId);
 assert.equal((await call('/game/profile/avatar',{version:avatarProfile.version,portraitId:randomUUID()})).status,404);
 const source={name:'Importación '+randomUUID().slice(0,8),sheet:{level:'2',score_str:'16',atk4_name:'Jabalina',atk4_bonus:'+5',atk4_dmg:'1d6'}},review=await call('/game/imports/review',{source,campaignId:null});assert.equal(review.status,200);assert.equal(review.data.sheet.attacks[0].name,'Jabalina');
 const imported={source,fingerprint:review.data.fingerprint,portraitId:null},importOp=randomUUID(),created=await call('/game/imports/character',imported,importOp);assert.equal(created.status,200);assert.equal((await call('/game/imports/character',imported,importOp)).data.id,created.data.id);assert.equal((await call('/game/imports/character',imported)).status,409);
 const ch=(await call('/game/characters/'+created.data.id)).data;assert.equal(ch.ownerId,userId);assert.equal(ch.campaignId,null);assert.equal(ch.sheet.score_str,16);assert.equal((await call('/game/characters/'+created.data.id+'/export')).data.sheet.attacks[0].name,'Jabalina');
 assert.equal((await call('/game/profile/password',{currentPassword:'No es la contraseña correcta',newPassword:'Una contraseña de prueba nueva'})).status,400);
 }finally{const current=(await call('/game/profile')).data;const restored=await call('/game/profile',{version:current.version,username:profile.username,portraitId:profile.portrait,currentPassword:process.env.TEST_PLAYER_PASSWORD});assert.equal(restored.status,200);if(avatarId)assert.equal((await call('/game/portraits/'+avatarId+'/delete',{})).status,200);}
});
