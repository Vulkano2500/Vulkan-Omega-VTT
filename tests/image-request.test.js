const test=require('node:test'),assert=require('node:assert/strict');
const {imageRequest}=require('../server/image-request');
const id='12345678-1234-1234-1234-123456789abc';
test('el filtro admite fragmentos WebP de mapas sin ampliar las rutas binarias',()=>{
 for(const path of ['/game/portraits/upload',`/game/campaign-images/${id}/upload`,...Array.from({length:8},(_,i)=>`/game/map-uploads/${id}/${id}/parts/${i}`)]){assert.equal(imageRequest('POST',path,true),true);assert.equal(imageRequest('GET',path,true),false);assert.equal(imageRequest('POST',path,false),false);}
 for(const path of [`/game/map-uploads/${id}/init`,`/game/map-uploads/${id}/${id}/finish`,`/game/map-uploads/${id}/${id}/parts/8`,`/game/map-uploads/${id}/${id}/parts/0/delete`,`/game/map-uploads/other/${id}/parts/0`,'/game/characters','/game/portraits/upload/extra'])assert.equal(imageRequest('POST',path,true),false);
});
