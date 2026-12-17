const test=require('node:test'),assert=require('node:assert/strict');
const {campaignOptions}=require('../server/campaign-options');
test('conserva compatibilidad y solo permite D&D 5E 2014, de 1 a 8 jugadores y colores hex',()=>{
 assert.deepEqual(campaignOptions({}),{ruleset:'dnd5e-2014',playerCapacity:8,cardColor:'#2b201c'});
 assert.deepEqual(campaignOptions({ruleset:'dnd5e-2014',playerCapacity:1,cardColor:'#ABCDEF'}),{ruleset:'dnd5e-2014',playerCapacity:1,cardColor:'#abcdef'});
 for(const body of [{ruleset:'dnd5e-2024'},{ruleset:null},{playerCapacity:0},{playerCapacity:9},{playerCapacity:1.5},{playerCapacity:'3'},{playerCapacity:null},{cardColor:'red'},{cardColor:'url(https://example.com)'},{cardColor:'#fff'}])assert.throws(()=>campaignOptions(body),error=>error.status===400);
});
test('editar datos antiguos no restablece el color ni la capacidad guardados',()=>{
 const current={ruleset:'dnd5e-2014',player_capacity:3,card_color:'#102030'};
 assert.deepEqual(campaignOptions({},current),{ruleset:'dnd5e-2014',playerCapacity:3,cardColor:'#102030'});
 assert.equal(campaignOptions({playerCapacity:8},current).cardColor,'#102030');
});
