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

test('Mano mueve fichas controlables y solo desplaza al arrastrar el fondo',async()=>{
 const {pointerMode}=await camera;
 assert.equal(pointerMode('pan',true,true,0,false),'token');
 assert.equal(pointerMode('pan',false,false,0,false),'pan');
 assert.equal(pointerMode('pan',true,false,0,false),'select');
 assert.equal(pointerMode('pan',true,true,1,false),'pan');
 assert.equal(pointerMode('measure',true,true,2,false),'pan');
 assert.equal(pointerMode('pan',true,true,0,true),'pan');
 for(const tool of ['measure','freehand','reveal','cover'])assert.equal(pointerMode(tool,true,true,0,false),tool);
});
test('agarrar el borde de una ficha no cambia su centro ni pierde el punto de agarre',async()=>{
 const {tokenDragPoint}=await camera,token={x:100,y:200},start={x:120,y:190},scene={width:1000,height:1000};
 assert.deepEqual(tokenDragPoint(token,start,start,scene),{x:100,y:200});
 assert.deepEqual(tokenDragPoint(token,start,{x:170,y:230},scene),{x:150,y:240});
 assert.deepEqual(tokenDragPoint(token,start,{x:0,y:0},scene),{x:0,y:10});
 assert.deepEqual(tokenDragPoint({x:990,y:990},start,{x:170,y:230},scene),{x:1000,y:1000});
});
