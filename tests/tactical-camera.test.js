const test=require('node:test'),assert=require('node:assert/strict');const camera=import('../shared/tactical-camera.mjs');
test('el zoom mantiene bajo el cursor el mismo punto del mapa ampliado',async()=>{
 const {zoomAt}=await camera,old={scale:.8,x:40,y:-20},anchor={x:330,y:200},next=zoomAt(old,1.5,anchor);
 assert.ok(Math.abs(next.scale-1.2)<1e-9);assert.ok(Math.abs((anchor.x-old.x)/old.scale-(anchor.x-next.x)/next.scale)<1e-9);assert.ok(Math.abs((anchor.y-old.y)/old.scale-(anchor.y-next.y)/next.scale)<1e-9);
 assert.equal(zoomAt(old,100,anchor).scale,4);assert.equal(zoomAt(old,.0001,anchor).scale,.05);
});
test('arrastrar un mapa ampliado desplaza los píxeles de pantalla sin multiplicarlos por el zoom',async()=>{
 const {panFrom}=await camera;assert.deepEqual(panFrom({scale:2,x:-300,y:40},{x:100,y:120},{x:150,y:100}),{scale:2,x:-250,y:20});
});
test('la rueda admite unidades de píxel, línea y página y acota deltas extremos',async()=>{
 const {wheelFactor}=await camera;assert.ok(wheelFactor(-120,0,600)>1);assert.ok(wheelFactor(120,0,600)<1);
 assert.equal(wheelFactor(1,1,600),wheelFactor(16,0,600));assert.equal(wheelFactor(1,2,300),wheelFactor(300,0,300));assert.ok(Number.isFinite(wheelFactor(1e9,0,600)));
});
