const test=require('node:test'),assert=require('node:assert/strict');
function fixture({used=false,kind='campaign',fail=false}={}){
 const row={id:'image',campaign_id:'campaign',owner_id:'owner',state:'ready'},events=[];
 const db={query:async(sql)=>{
  if(sql.startsWith('SELECT *'))return {rows:[{...row}]};
  if(sql.startsWith('SELECT \'Portada'))return {rows:used?[{name:'Escena conservada'}]:[]};
  if(sql.startsWith('SELECT 1 FROM vulkan_game.characters'))return {rowCount:used?1:0};
  if(sql.includes("state='deleting'")){row.state='deleting';events.push('reserved');return {rowCount:1};}
  if(sql.includes("state='deleted'")){row.state='deleted';events.push('released');return {rowCount:1};}
  throw new Error(sql);
 }};
 const mediaPath=require.resolve('../server/media-storage'),modulePath=require.resolve('../server/media-deletion');
 const saved=require.cache[mediaPath],savedDeletion=require.cache[modulePath];
 require.cache[mediaPath]={id:mediaPath,filename:mediaPath,loaded:true,exports:{locked:async(req,write,work)=>{assert.equal(write,true);return work(db);},storage:async(method,bucket,body)=>{events.push('storage');assert.equal(row.state,'deleting');assert.equal(method,'DELETE');assert.equal(bucket,kind==='campaign'?'vulkan-campaign-images':'vulkan-portraits');assert.deepEqual(JSON.parse(body),{prefixes:[`${kind==='campaign'?'campaign':'owner'}/image.webp`]});if(fail)throw Object.assign(new Error('Storage no disponible'),{status:503});return {body:{cancel:async()=>{}}};}}};
 delete require.cache[modulePath];const rules=require('../server/media-deletion');
 if(saved)require.cache[mediaPath]=saved;else delete require.cache[mediaPath];if(savedDeletion)require.cache[modulePath]=savedDeletion;else delete require.cache[modulePath];
 return {rules,db,row,events,recover(){fail=false;}};
}
test('conserva un retrato todavía referenciado sin reservar ni borrar Storage',async()=>{
 const f=fixture({used:true});const result=await f.rules.prepareDeletion(f.db,{kind:'campaign',id:'image',campaignId:'campaign'});
 assert.deepEqual(result,{media:null,portraitKept:true});assert.equal(f.row.state,'ready');assert.deepEqual(f.events,[]);
});
test('la cuota no se libera hasta confirmar Storage; el mismo borrado se reintenta',async()=>{
 const f=fixture({fail:true});const result=await f.rules.prepareDeletion(f.db,{kind:'campaign',id:'image',campaignId:'campaign'});
 const authorize=async(db,actor,id,gm,writable)=>{assert.equal(id,'campaign');assert.equal(gm,true);assert.equal(writable,true);};
 await assert.rejects(f.rules.finishDeletion({user:{id:'owner'}},result,authorize),error=>error.status===503);
 assert.equal(f.row.state,'deleting');f.recover();await f.rules.finishDeletion({user:{id:'owner'}},result,authorize);
 assert.equal(f.row.state,'deleted');assert.deepEqual(f.events,['reserved','storage','storage','released']);
 await f.rules.finishDeletion({user:{id:'owner'}},result,authorize);assert.equal(f.events.filter(e=>e==='storage').length,2);
});
test('solo el propietario puede finalizar la limpieza de un retrato personal',async()=>{
 const f=fixture({kind:'portrait'});const result=await f.rules.prepareDeletion(f.db,{kind:'portrait',id:'image',ownerId:'owner'});
 await assert.rejects(f.rules.finishDeletion({user:{id:'other'}},result),error=>error.status===404);
 assert.equal(f.row.state,'deleting');assert.equal(f.events.includes('storage'),false);
 await f.rules.finishDeletion({user:{id:'owner'}},result);assert.equal(f.row.state,'deleted');
});
test('rechaza alcance de imagen incorrecto y respeta una autorización de GM revocada',async()=>{
 const f=fixture();await assert.rejects(f.rules.prepareDeletion(f.db,{kind:'campaign',id:'image',campaignId:'other'}),error=>error.status===404);
 const result=await f.rules.prepareDeletion(f.db,{kind:'campaign',id:'image',campaignId:'campaign'});
 await assert.rejects(f.rules.finishDeletion({user:{id:'owner'}},result,async()=>{throw Object.assign(new Error('Sin permiso'),{status:404});}),error=>error.status===404);
 assert.equal(f.events.includes('storage'),false);
});
