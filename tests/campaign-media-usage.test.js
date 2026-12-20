const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');const {install}=require('../server/campaign-media-usage');
test('resolver usos: GM, versión, colores acotados y ninguna sustitución parcial por categorías incorrectas',async()=>{
 const campaignId=randomUUID(),imageId=randomUUID(),replacementId=randomUUID(),actor={id:randomUUID()},routes=new Map(),writes=[];let ref={type:'cover',id:campaignId,name:'Campaña',version:3,category:'cover'},category='cover';
 install({readyImage:async()=>{},route:(m,path,fn)=>routes.set(m+path,fn),campaign:async(db,user,id,gm,writable)=>{assert.equal(gm,true);assert.equal(writable,true);return {id:campaignId,gm_id:actor.id};}});
 const handler=routes.get('post/campaigns/:id/images/:imageId/resolve');const db={query:async(sql,args=[])=>{if(sql.startsWith('UPDATE')||sql.startsWith('DELETE'))writes.push({sql,args});if(sql.includes("SELECT 'cover' AS"))return {rows:[ref]};if(sql.includes('SELECT id,state FROM'))return {rows:[{id:imageId,state:'ready'}]};if(sql.includes('SELECT category'))return {rows:[{category}]};if(sql.includes('FROM vulkan_game.encounters WHERE'))return {rows:[]};return {rows:[],rowCount:1};}};
 const request=body=>handler(db,actor,{params:{id:campaignId,imageId},body:{type:ref.type,refId:ref.id,version:3,action:'background',replacementId:null,colors:['#102030','#804020'],...body}});
 await assert.rejects(()=>request({version:1}),e=>e.status===409);assert.equal(writes.length,0);
 for(const colors of [[],['red'],['#112233','url(x)'],['#112233','#223344','#334455','#445566']])await assert.rejects(()=>request({colors}),e=>e.status===400);assert.equal(writes.length,0);
 assert.deepEqual(await request({}),{ok:true,id:imageId});let write=writes.find(q=>q.sql.includes('cover_image_id=NULL'));assert.deepEqual(write.args,[campaignId,'#102030',['#102030','#804020']]);
 writes.length=0;ref={...ref,type:'npc',id:randomUUID(),category:'portrait'};category='cover';await assert.rejects(()=>request({action:'replace',replacementId}),e=>e.status===400);assert.equal(writes.length,0);
 category='portrait';await request({action:'replace',replacementId});write=writes.find(q=>q.sql.includes('campaign_npcs'));assert.ok(write.sql.includes('personal_portrait_id=NULL'));assert.equal(write.args[1],replacementId);
});
test('eliminar una escena táctica retira la escena compartida y enlaces antes del DELETE',async()=>{
 const c=randomUUID(),imageId=randomUUID(),scene=randomUUID(),writes=[];let handler;
 install({readyImage:async()=>{},route:(method,path,fn)=>{if(method==='post')handler=fn;},campaign:async()=>({id:c})});
 const db={query:async(sql,args=[])=>{if(sql.includes('SELECT id,state'))return {rows:[{id:imageId,state:'ready'}]};if(sql.includes("SELECT 'cover' AS"))return {rows:[{id:scene,type:'tactical',name:'Escena',version:1,category:'map'}]};if(sql.includes('FROM vulkan_game.encounters WHERE'))return {rows:[]};writes.push(sql);return {rows:[],rowCount:1};}};
 await handler(db,{id:randomUUID()},{params:{id:c,imageId},body:{type:'tactical',refId:scene,version:1,action:'delete',replacementId:null,colors:null}});
 const removed=writes.findIndex(s=>s.startsWith('DELETE FROM vulkan_game.tactical_scenes'));assert.ok(removed>=0);assert.ok(writes.findIndex(s=>s.includes("active_tactical_scene_id=NULL"))<removed);assert.ok(writes.findIndex(s=>s.includes('SET next_scene_id=NULL'))<removed);
});
