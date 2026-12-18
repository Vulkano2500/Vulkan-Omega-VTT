const test=require('node:test'),assert=require('node:assert/strict');
const {healthState,healthInfo}=require('../server/token-health');
test('salud pública por rangos sin incluir HP exactos',()=>{
 for(const [hp,label]of [[100,'Sin Heridas'],[95,'Pequeñas heridas'],[90,'Pequeñas heridas'],[89,'Rasguños'],[80,'Rasguños'],[79,'Herido'],[60,'Herido'],[59,'Debilitado'],[40,'Debilitado'],[39,'Débil'],[20,'Débil'],[19,'Moribundo'],[10,'Moribundo'],[1,'Moribundo'],[0,'Fuera de combate']])assert.equal(healthState(hp,100),label);
 assert.equal(healthState(null,100),'Sin datos de salud');assert.equal(healthState(10,0),'Sin datos de salud');
 const sheet={hp_current:34,hp_max:75,hp_temp:8};assert.deepEqual(healthInfo(sheet,false),{healthState:'Debilitado'});assert.deepEqual(healthInfo(sheet,true),{hp:34,maxHp:75,tempHp:8});
 for(const key of ['hp','maxHp','tempHp'])assert.equal(key in healthInfo(sheet,false),false);
});
test('panel propio, grupos del GM, orden alfabético y escala por casillas',async()=>{
 const {tokenGroups,tokenPixels}=await import('../shared/token-panel.mjs');
 const targets=[{id:'1',name:'Zaratras',kind:'character',controllerId:'p',canControl:true},{id:'2',name:'Águila',classification:'familiar',controllerId:'p',canControl:true},{id:'3',name:'Bandido',classification:'enemy',controllerId:null,canControl:false},{id:'4',name:'Aldana',classification:'ally',controllerId:null,canControl:false},{id:'5',name:'Otra persona',kind:'character',controllerId:'q',canControl:false}];
 assert.deepEqual(tokenGroups(targets,[],false).flatMap(g=>g.targets.map(t=>t.id)),['2','1']);
 const groups=tokenGroups(targets,[{id:'p',username:'Pepe'},{id:'q',username:'Ana'}],true);assert.deepEqual(groups.map(g=>g.key),['player:q','player:p','npcs','enemies']);assert.deepEqual(groups[1].targets.map(t=>t.name),['Águila','Zaratras']);
 assert.equal(tokenPixels(1,70),70);assert.equal(tokenPixels('2',70),140);assert.equal(tokenPixels(.5,70),35);assert.equal(tokenPixels(1,100),100);
});
test('vista previa de dibujos valida emisor, formas, tamaño y puntos; niebla queda reservada',async()=>{
 const {markPreview,sampledMark}=await import('../shared/mark-preview.mjs');const state={scene:{width:1000,height:1000},live:{writers:['a','b']}};
 const data={type:'freehand',points:[{x:10,y:20},{x:40,y:50}],width:4,angle:60,color:'#ef6547'},message={kind:'mark',dragId:'01234567-89ab-cdef-0123-456789abcdef',seq:1,phase:'move',data};
 assert.equal(markPreview(state,'a',message).data.type,'freehand');assert.equal(markPreview(state,'b',message).writer,'b');assert.equal(markPreview(state,'intruso',message),null);
 for(const patch of [{type:'reveal'},{type:'<script>'},{width:100},{color:'url(javascript:bad)'},{points:[{x:0,y:0},{x:1001,y:0}]},{angle:NaN}])assert.equal(markPreview(state,'a',{...message,data:{...data,...patch}}),null);
 const many={...data,points:Array.from({length:512},(_,i)=>({x:i,y:i}))};assert.equal(markPreview(state,'a',{...message,data:many}),null);const sampled=sampledMark(many);assert.equal(sampled.points.length,64);assert.deepEqual(sampled.points[0],many.points[0]);assert.deepEqual(sampled.points.at(-1),many.points.at(-1));assert.ok(markPreview(state,'a',{...message,data:sampled}));assert.equal(markPreview({...state,live:null},'a',message),null);
});
