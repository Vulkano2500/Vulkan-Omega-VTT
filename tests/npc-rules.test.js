const test=require('node:test'),assert=require('node:assert/strict');
const NPC=require('../server/npc-rules');
test('NPC narrativo sin estadísticas y ficha parcial: no introduce valores de personaje',()=>{
 assert.deepEqual(NPC.sheet({}),{});
 assert.deepEqual(NPC.sheet({race:'Elfo',score_str:20,proficiency_bonus:4}),{race:'Elfo',score_str:20,proficiency_bonus:4});
 assert.deepEqual(NPC.sheet({hp_current:5}),{hp_current:5});
 for(const value of [{score_str:null},{level:''},{proficiency_bonus:1.5},{proficiency_bonus:21},{hp_current:10,hp_max:5},{slot1_total:1,slot1_used:2},{prepared1:'1',spells1:''},{private_data:'no'},[],null])assert.throws(()=>NPC.sheet(value),error=>error.status===400);
});
test('elenco y handouts no filtran estadísticas del GM',()=>{
 const row={id:'npc',campaign_id:'camp',name:'Guardián',description:'Un aliado',image_id:null,visible:true,version:2,classification:'ally',sheet:{score_str:20,backstory:'Secreto'}};
 assert.equal(Object.hasOwn(NPC.view(row,false,true),'sheet'),false);
 assert.equal(Object.hasOwn(NPC.view(row,true),'sheet'),false,'El elenco evita repetir fichas completas en cada consulta de sala.');
 assert.deepEqual(NPC.view(row,true,true).sheet,row.sheet);
 assert.equal(NPC.view(row,false).can_open,false);
});
test('clasificaciones cerradas y campos no autorizados rechazados',()=>{
 for(const type of ['ally','enemy','common','pet','familiar'])assert.equal(NPC.classification(type),type);
 for(const type of ['neutral','#ffffff','<script>',null])assert.throws(()=>NPC.classification(type),error=>error.status===400);
});
test('modelo: espacios vacíos opcionales, modificadores y paleta legible',async()=>{
 const {sparseSheet,npcSkillBonus,npcProficiency,NPC_TYPES}=await import('../shared/npc-model.mjs');
 assert.deepEqual(sparseSheet({race:'',level:NaN,score_str:20,hp_temp:0,inspiration:false}),{score_str:20,hp_temp:0,inspiration:false});
 assert.ok(Number.isNaN(npcProficiency({})));
 assert.equal(npcSkillBonus({score_str:20,save_prof_str:true,proficiency_bonus:4},'save_prof_str'),9);
 assert.ok(Number.isNaN(npcSkillBonus({},'skill_prof_percepcion')));
 function luminance(hex){const c=hex.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
 for(const {color} of Object.values(NPC_TYPES))assert.ok((luminance('#f0e7de')+.05)/(luminance(color)+.05)>=4.5);
});

test('la ficha completa de mascotas y familiares exige control aprobado vigente',()=>{
 const row={id:'n',classification:'familiar',controller_id:'owner',approval_state:'approved',sheet:{hp_current:8,hp_max:10}};
 assert.deepEqual(NPC.view(row,false,true,'owner').sheet,row.sheet);
 for(const patch of [{controller_id:'other'},{approval_state:'pending'},{classification:'invalid'}])assert.equal(Object.hasOwn(NPC.view({...row,...patch},false,true,'owner'),'sheet'),false);
});

test('un NPC aliado o enemigo aprobado exige controlador asignado por el GM para revelar su ficha',()=>{
 for(const classification of ['ally','enemy','common']){const row={classification,approval_state:'approved',controller_id:'owner',sheet:{hp_max:10}};assert.deepEqual(NPC.view(row,false,true,'owner').sheet,row.sheet);assert.equal(Object.hasOwn(NPC.view(row,false,true,'other'),'sheet'),false);assert.equal(Object.hasOwn(NPC.view({...row,approval_state:'pending'},false,true,'owner'),'sheet'),false);}
});
