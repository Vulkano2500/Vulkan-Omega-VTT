const test=require('node:test'),assert=require('node:assert/strict');
const protocol=import('../shared/image-upload.mjs');
const item=()=>({id:'12345678-1234-1234-1234-123456789abc',hash:'a'.repeat(64),blob:new Blob([new Uint8Array(2000001)],{type:'image/webp'})});
test('fragmentos, progreso por bytes y confirmación mantienen la operación original',async()=>{
 const {uploadMapParts}=await protocol,job=item(),calls=[],events=[];
 const api=async(path,body,id,options={})=>{calls.push({path,body,id});if(path.endsWith('/init'))return {id:'image',ready:false,assembled:false};if(path.includes('/parts/')){options.onUploadProgress({loaded:body.size,total:body.size});return {ok:true};}return {id:'image',ok:true};};
 const result=await uploadMapParts(api,'campaign',job,value=>events.push(value));assert.equal(result.id,'image');assert.deepEqual(calls.filter(c=>c.path.includes('/parts/')).map(c=>c.body.size),[1000000,1000000,1]);assert.ok(calls.every(c=>c.id===job.id));assert.equal(calls.at(-1).path,'/game/map-uploads/campaign/image/finish');assert.ok(events.some(e=>e.message==='Subiendo fragmento 1 de 3'));assert.ok(events.every((e,i)=>e.percent<100&&(!i||e.percent>=events[i-1].percent)));
});
test('fallo de un fragmento conserva estado HTTP y etapa; no anuncia éxito ni finaliza',async()=>{
 const {uploadMapParts}=await protocol,job=item(),events=[],calls=[];
 const api=async path=>{calls.push(path);if(path.endsWith('/init'))return {id:'image',ready:false};throw Object.assign(new Error('Solicitud rechazada'),{status:403});};
 await assert.rejects(uploadMapParts(api,'campaign',job,e=>events.push(e)),e=>e.stage==='Fragmento 1 de 3'&&e.status===403);assert.ok(calls.every(p=>!p.endsWith('/finish')));assert.ok(events.every(e=>e.percent<100));assert.equal(job.id,'12345678-1234-1234-1234-123456789abc');
});
test('reintento de un mapa ensamblado solo confirma, y un mapa listo no se duplica',async()=>{
 const {uploadMapParts}=await protocol;for(const ready of [false,true]){const calls=[],api=async path=>{calls.push(path);return path.endsWith('/init')?{id:'image',ready,assembled:true}:{id:'image'};};assert.equal((await uploadMapParts(api,'campaign',item())).id,'image');assert.equal(calls.length,ready?1:2);assert.ok(calls.every(p=>!p.includes('/parts/')));}
});
