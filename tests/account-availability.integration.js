// MANUAL: localhost y base descartable. No crea usuarios; cancela la invitación de prueba.
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
test('disponibilidad: sesión o invitación válida, sin consumir el enlace',async()=>{
 assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');const origin=process.env.APP_ORIGIN;assert.equal(new URL(origin).hostname,'127.0.0.1');
 function browser(){let cookie='',csrf='';return async(path,body)=>{const r=await fetch(origin+'/api'+path,{method:body?'POST':'GET',headers:{Origin:origin,Cookie:cookie,...(body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{})},...(body?{body:JSON.stringify(body)}:{})});for(const v of r.headers.getSetCookie())if(v.startsWith('vulkan.sid='))cookie=v.split(';')[0];const data=await r.json();if(data.csrf)csrf=data.csrf;return {status:r.status,data};};}
 const admin=browser(),guest=browser();await admin('/auth/session');const login=await admin('/auth/login',{username:process.env.TEST_ADMIN_USER,password:process.env.TEST_ADMIN_PASSWORD});assert.equal(login.status,200);await guest('/auth/session');
 const recover=await guest('/auth/recover',{token:'f'.repeat(64),password:'Frase de prueba 12345',username:''});assert.equal(recover.status,400);assert.match(recover.data.error,/enlace/i,'El campo de usuario oculto no bloquea la recuperación.');
 assert.equal((await guest('/auth/username-availability',{username:'Usuario_'+randomUUID().slice(0,8)})).status,401);
 assert.equal((await admin('/auth/username-availability',{username:login.data.user.username})).data.available,true,'La cuenta puede conservar su nombre.');
 const invite=await admin('/admin/links',{kind:'register',label:'Prueba de disponibilidad'});assert.equal(invite.status,201);const token=new URL(invite.data.url).hash.slice('#register='.length);
 try{const checked=await guest('/auth/username-availability',{username:'Libre_'+randomUUID().slice(0,12),token});assert.equal(checked.status,200);assert.equal(checked.data.available,true);
 assert.equal((await guest('/auth/username-availability',{username:login.data.user.username.toUpperCase(),token})).data.available,false);
 const overview=await admin('/admin/overview');assert.equal(overview.data.links.find(l=>l.id===invite.data.id).used_at,null,'Comprobar el nombre no consume la invitación.');
 }finally{await admin('/admin/links/'+invite.data.id+'/cancel',{});}
 assert.equal((await guest('/auth/username-availability',{username:'NombreNuevo',token})).status,400,'Un enlace cancelado deja de permitir la consulta.');
});
