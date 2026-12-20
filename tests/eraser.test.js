const test=require('node:test'),assert=require('node:assert/strict');const {hits,segmentDistance,install}=require('../server/eraser');
test('el pincel intersecta líneas y formas sin borrar otras lejanas',()=>{
 assert.equal(segmentDistance({x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0}),0);
 assert.equal(hits({type:'freehand',points:[{x:0,y:10},{x:100,y:10}],width:2},[{x:20,y:12},{x:25,y:12}],6),true);
 assert.equal(hits({type:'line',points:[{x:0,y:100},{x:100,y:100}],width:2},[{x:20,y:12}],6),false);
 for(const type of ['rectangle','square','triangle','circle','cone'])assert.equal(hits({type,points:[{x:20,y:20},{x:80,y:80}],angle:90,width:2},[{x:40,y:40}],12),true);
});
test('borrado general exige GM y solo consulta la capa de dibujos',async()=>{
 let handler;install({route:(m,p,fn)=>handler=fn,campaign:async(db,actor,id,gm)=>{assert.equal(gm,true);throw Object.assign(new Error('Sin permiso'),{status:404});}});await assert.rejects(()=>handler({}, {},{params:{id:'c'},body:{}}),e=>e.status===404);
 const sql=[];install({route:(m,p,fn)=>handler=fn,campaign:async()=>({id:'c'}),scene:async()=>({id:'s',width:100,height:100}),editable:async()=>{},touch:async()=>{}});const db={query:async text=>{sql.push(text);return {rows:[]};}};await handler(db,{}, {params:{id:'c'},body:{sceneId:'s',width:10,points:[{x:10,y:10}]}});assert.ok(sql.some(s=>s.includes("kind='draw'")));assert.ok(!sql.some(s=>s.includes("kind='fog'")));
});
