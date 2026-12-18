const test=require('node:test'),assert=require('node:assert/strict');
test('legacy: números, valores vacíos, más de tres ataques y campos desconocidos',async()=>{
 const {reviewCharacter,stripMedia}=await import('../shared/legacy-import.mjs');
 const result=reviewCharacter({name:'Zharek',hp:{current:20,max:20,temp:null},sheet:{level:'2',score_str:'16',ac:'19',hp_temp:'',atk4_name:'Jabalina',atk4_bonus:'+5',atk4_dmg:'1d6',misterio:'conservar'}});
 assert.equal(result.sheet.level,2);assert.equal(result.sheet.hp_temp,0);assert.equal(result.sheet.score_str,16);assert.equal(result.sheet.attacks[0].name,'Jabalina');assert.ok(result.warnings.some(x=>x.includes('misterio')));
 assert.equal(stripMedia({image:'data:image/jpeg;base64,AAAA',sheet:{appearance_image:'data:image/jpeg;base64,AAAA'}}).sheet.appearance_image,'[imagen separada]');
 const live=reviewCharacter({name:'Con cambios',hp:{current:7,max:20},sheet:{hp_current:'20',hp_max:'20'}});assert.equal(live.sheet.hp_current,7);
 const partial=reviewCharacter({playerInfo:{characterToken:{name:'Mi ficha',sheet:{level:'1'}}},gameState:{}});assert.ok(partial.warnings.some(w=>w.includes('parcial')));
 assert.throws(()=>reviewCharacter({name:'Inválido',sheet:{score_str:'mucho'}}));
 assert.throws(()=>reviewCharacter(JSON.parse('{"name":"x","__proto__":{"admin":true}}')));
});
