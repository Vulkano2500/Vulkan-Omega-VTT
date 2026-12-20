const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');const {changeHp,install}=require('../server/hp-changes');
test('daño, absorción temporal, curación limitada y temporales sin valores inválidos',()=>{
 assert.deepEqual(changeHp({hp:50,maxHp:50,tempHp:0},'damage',10),{hp:40,tempHp:0});
 assert.deepEqual(changeHp({hp:40,maxHp:50,tempHp:6},'damage',10),{hp:36,tempHp:0});
 assert.deepEqual(changeHp({hp:40,maxHp:50,tempHp:5},'heal',30),{hp:50,tempHp:5});
 assert.deepEqual(changeHp({hp:40,maxHp:50,tempHp:5},'temp',7),{hp:40,tempHp:12});
 assert.deepEqual(changeHp({hp:null,maxHp:50},'damage',10),{hp:40,tempHp:0});
 assert.deepEqual(changeHp({hp:3,maxHp:50},'damage',90),{hp:0,tempHp:0});
 for(const amount of [-1,0,1.5,Infinity,'10',100000])assert.throws(()=>changeHp({hp:50,maxHp:50},'damage',amount),e=>e.status===400);
 assert.throws(()=>changeHp({hp:1,maxHp:null},'heal',1),e=>e.status===400);assert.throws(()=>changeHp({hp:1,maxHp:50,tempHp:99999},'temp',1),e=>e.status===400);
});
test('el endpoint rechaza fichas ajenas y guarda avisos sin PG totales ni anuncios de temporales',async()=>{
 const campaignId=randomUUID(),sceneId=randomUUID(),targetId=randomUUID(),actor={id:randomUUID()},c={id:campaignId,gm_id:actor.id};let handler;const statements=[];let canControl=true,visible=true;
 const db={query:async(sql,args=[])=>{statements.push({sql,args});if(sql.includes("FROM vulkan_game.encounters WHERE"))return {rows:[{id:randomUUID(),state:'active'}]};if(sql.includes('SELECT t.visible'))return {rows:[{visible}]};if(sql.includes('RETURNING activity_revision'))return {rows:[{activity_revision:7}]};return {rows:[],rowCount:1};}};
 install({route:(method,path,fn)=>{handler=fn;},campaign:async()=>c,targets:async()=>[{id:targetId,kind:'npc',name:'Bandido valeroso',version:3,hp:50,maxHp:50,tempHp:0,canControl,visible}]});
 const body={sceneId,kind:'npc',targetId,version:3,action:'damage',amount:10};canControl=false;await assert.rejects(()=>handler(db,actor,{body,params:{id:campaignId}}),e=>e.status===404);assert.ok(!statements.some(q=>q.sql.startsWith('UPDATE')));canControl=true;statements.length=0;
 const response=await handler(db,actor,{body,params:{id:campaignId}});assert.deepEqual(response,{ok:true,id:targetId});let event=statements.find(q=>q.sql.includes('INSERT INTO vulkan_game.chat_messages'));assert.equal(event.args[4],'Bandido valeroso recibió 10 puntos de daño.');assert.ok(!event.args[4].includes('50'));assert.equal(event.args[3],'campaign');assert.ok(event.sql.includes('is_system'));
 statements.length=0;await handler(db,actor,{body:{...body,action:'temp',amount:5},params:{id:campaignId}});assert.ok(!statements.some(q=>q.sql.includes('INSERT INTO vulkan_game.chat_messages')));
 statements.length=0;visible=false;await handler(db,actor,{body,params:{id:campaignId}});event=statements.find(q=>q.sql.includes('INSERT INTO vulkan_game.chat_messages'));assert.equal(event.args[3],'self');
});
test('control real: GM ve todo; jugadores solo su personaje y NPC aprobados asignados',()=>{
 const {controlsTarget}=require('../server/tactical-rules'),owner={id:'owner'},other={id:'other'};
 assert.equal(controlsTarget({kind:'character',owner_id:'owner'},owner,false),true);assert.equal(controlsTarget({kind:'character',owner_id:'owner'},other,false),false);
 for(const classification of ['ally','enemy','common','pet','familiar']){const row={kind:'npc',classification,approval_state:'approved',controller_id:'owner'};assert.equal(controlsTarget(row,owner,false),true);assert.equal(controlsTarget(row,other,false),false);assert.equal(controlsTarget({...row,approval_state:'pending'},owner,false),false);assert.equal(controlsTarget(row,other,true),true);}
});
