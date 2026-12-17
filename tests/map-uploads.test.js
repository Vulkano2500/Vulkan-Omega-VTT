const test=require('node:test'),assert=require('node:assert/strict');
// Only pure validation is loaded: no database connection or Storage call.
const storagePath=require.resolve('../server/media-storage');const saved=require.cache[storagePath];require.cache[storagePath]={id:storagePath,filename:storagePath,loaded:true,exports:{}};
const {spec,paths}=require('../server/map-uploads');if(saved)require.cache[storagePath]=saved;else delete require.cache[storagePath];
test('mapas reservan únicamente tamaños y hashes válidos antes de aceptar fragmentos',()=>{
 const good={bytes:8000000,hash:'a'.repeat(64)};assert.deepEqual(spec(good),good);
 for(const body of [{...good,bytes:8000001},{...good,bytes:0},{...good,bytes:1.5},{...good,hash:'invalid'},{...good,path:'other/image.webp'}])assert.throws(()=>spec(body));
});
test('la limpieza incluye el archivo final y todos los fragmentos de una reserva',()=>{
 const keys=paths({campaign_id:'campaign',id:'image',total_bytes:2000001});assert.deepEqual(keys,['campaign/image.webp','campaign/image.part0.webp','campaign/image.part1.webp','campaign/image.part2.webp']);
 assert.equal(paths({campaign_id:'c',id:'i',total_bytes:8000000}).length,9);
});
