const test=require('node:test'),assert=require('node:assert/strict');
const rules=require('../server/tactical-rules');
const geometry=import('../shared/tactical-geometry.mjs');
test('medidas métricas y centros cuadrados/hexagonales usan la misma escala',async()=>{
 const {distance,snapPoint,inBounds}=await geometry;
 assert.equal(distance({x:0,y:0},{x:192,y:256},64,1.5),7.5);
 assert.deepEqual(snapPoint({x:80,y:63},64),{x:96,y:32});
 for(const p of [{x:0,y:0},{x:70,y:60},{x:389,y:213}]){const a=snapPoint(p,64,'hex'),b=snapPoint(a,64,'hex');assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-9);}
 assert.equal(inBounds({x:NaN,y:1},100,100),false);assert.equal(inBounds({x:101,y:1},100,100),false);assert.equal(inBounds({x:100,y:0},100,100),true);
});
test('marcos de clase y geometrías no dependen de HTML ni del zoom',async()=>{
 const {classFrame,shapePath}=await geometry;assert.equal(classFrame('BÁRBARO 5'),'/class-frames/barbaro.png');assert.equal(classFrame('Clase casera'),'/class-frames/neutral.png');for(const name of ['barbaro','bardo','brujo','clerigo','druida','explorador','guerrero','hechicero','mago','monje','paladin','picaro','neutral'])assert.ok(require('node:fs').statSync(require('node:path').join(__dirname,'../public/class-frames',`${name}.png`)).isFile());
 const points=[{x:10,y:20},{x:40,y:60}];for(const type of ['circle','cone','rectangle','square','triangle','line','freehand']){const path=shapePath(type,points,60);assert.ok(path.startsWith('M'));assert.equal(/NaN|undefined|Infinity/.test(path),false);}
 assert.match(shapePath('circle',points),/a50,50/);
});
test('un jugador controla únicamente sus personajes o NPC aprobados y asignados',()=>{
 const user={id:'owner'};assert.equal(rules.controlsTarget({kind:'character',owner_id:'owner'},user,false),true);
 assert.equal(rules.controlsTarget({kind:'character',owner_id:'other'},user,false),false);
 const pet={kind:'npc',controller_id:'owner',classification:'pet',approval_state:'approved'};assert.equal(rules.controlsTarget(pet,user,false),true);
 for(const patch of [{controller_id:'other'},{approval_state:'pending'},{approval_state:'rejected'},{classification:'invalid'}])assert.equal(rules.controlsTarget({...pet,...patch},user,false),false);
 assert.equal(rules.controlsTarget({...pet,classification:'enemy'},user,true),true);
});
test('trazos rechazan coordenadas inválidas, propiedades extras y niebla de jugadores',()=>{
 const scene={width:800,height:600},mark={type:'circle',points:[{x:20,y:30},{x:90,y:110}],width:4,color:'#ef6547',angle:60};
 assert.deepEqual(rules.mark(mark,scene,false),mark);
 for(const patch of [{points:[{x:0,y:0},{x:801,y:10}]},{points:[{x:NaN,y:10},{x:10,y:10}]},{color:'url(https://invalid)'},{width:31},{angle:200},{points:Array(513).fill({x:1,y:1})},{extra:true}])assert.throws(()=>rules.mark({...mark,...patch},scene,true));
 assert.throws(()=>rules.mark({...mark,type:'reveal'},scene,false),e=>e.status===404);
 assert.equal(rules.mark({...mark,type:'reveal',width:300},scene,true).width,300);
});

test('preparación del GM fuera de sesión y en escenas privadas respeta la pausa del tablero activo',()=>{
 assert.equal(rules.canPrepareScene(true,'tactical','s','s',false),true);
 assert.equal(rules.canPrepareScene(false,'tactical','s','s',false),false);
 assert.equal(rules.canPrepareScene(true,'tactical','s','s',true),false);
 assert.equal(rules.canPrepareScene(true,'tactical','s','draft',true),true);
 assert.equal(rules.canPrepareScene(true,'narrative','s','s',true),true);
 for(const classification of ['ally','enemy','pet','familiar']){const row={kind:'npc',classification,controller_id:'owner',approval_state:'approved'};assert.equal(rules.controlsTarget(row,{id:'owner'},false),true);assert.equal(rules.controlsTarget({...row,approval_state:'pending'},{id:'owner'},false),false);assert.equal(rules.controlsTarget(row,{id:'other'},false),false);}
});
