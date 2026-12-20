const test=require('node:test'),assert=require('node:assert/strict');const {initiativeFormula,ordered,nextTurn}=require('../server/combat-rules');const {rollDice}=require('../server/dice');
test('iniciativa utiliza dados de servidor y un modificador validado',()=>{
 assert.equal(initiativeFormula(3),'1d20+3');assert.equal(initiativeFormula(-2),'1d20-2');assert.equal(initiativeFormula(3,true),'2d20kh1+3');assert.equal(initiativeFormula(3,false,true),'2d20kl1+3');
 let values=[5,18];assert.equal(rollDice(initiativeFormula(3,true),()=>values.shift()).total,21);values=[5,18];assert.equal(rollDice(initiativeFormula(3,false,true),()=>values.shift()).total,8);
 for(const args of [[101],['3'],[1.5],[0,true,true],[0,'yes',false]])assert.throws(()=>initiativeFormula(...args),e=>e.status===400);
});
test('automática ordena resultados; manual conserva el orden narrativo sin dados',()=>{
 const list=[{id:'j',token_id:'tj',score:20,dex_modifier:3,position:1},{id:'dragon',token_id:'td',score:18,dex_modifier:0,position:0},{id:'j2',token_id:'t2',score:14,dex_modifier:1,position:2}];
 assert.deepEqual(ordered(list,true).map(e=>e.id),['j','dragon','j2']);assert.deepEqual(ordered(list,false).map(e=>e.id),['dragon','j','j2']);assert.equal(ordered([...list,{id:'retirado',token_id:null,score:100}],true).length,3);assert.equal(ordered(list.map(e=>({...e,removed:e.id==='dragon'})),true).length,2);
});
test('solo cerrar una vuelta suma una ronda; seis vueltas representan 36 segundos',()=>{
 const entries=[{id:'a'},{id:'b'},{id:'c'}];let current='a',rounds=0;for(let i=0;i<18;i++){const next=nextTurn(entries,current,rounds);current=next.current;rounds=next.rounds;}assert.equal(current,'a');assert.equal(rounds,6);assert.equal(rounds*6,36);assert.deepEqual(nextTurn([],null,rounds),{current:null,rounds:6});
});
test('proyección de combate: los NPC y sus dados solo pertenecen al GM',async()=>{
 const {view}=require('../server/combat');const c={id:'campaign',gm_id:'gm'},combat={campaign_id:c.id,run_id:'run',encounter_id:'session',scene_id:'scene',phase:'collecting',automatic:true,current_entry:'npc',rounds:6,version:2};
 const entries=[{id:'npc',kind:'npc',token_id:'tn',name:'Enemigo reservado',score:20,roll:{total:20},dex_modifier:4,position:0,token_visible:true,npc_visible:true},{id:'pc',kind:'character',character_id:'char',owner_id:'player',live_owner_id:'player',character_campaign:c.id,token_id:'tp',name:'Mi personaje',score:null,dex_modifier:3,position:1,token_visible:true}];
 const db={query:async sql=>{if(sql.includes('FROM vulkan_game.combats'))return {rows:[combat]};if(sql.includes('FROM vulkan_game.encounters'))return {rows:[{id:'session',state:'active'}]};if(sql.includes('FROM vulkan_game.narrative_state'))return {rows:[{active_tactical_scene_id:'scene',mode:'tactical'}]};if(sql.includes('FROM vulkan_game.combat_entries'))return {rows:entries};if(sql.includes('FROM vulkan_game.members'))return {rows:[{chat_color:'#4c9dff'}]};throw new Error(sql);}};
 const player=await view(db,c,{id:'player'});assert.equal(player.pending.length,1);assert.ok(!('entries'in player));assert.ok(!JSON.stringify(player).includes('Enemigo reservado'));assert.ok(!JSON.stringify(player).includes('score'));
 const gm=await view(db,c,{id:'gm'});assert.equal(gm.entries[0].score,20);assert.equal(gm.elapsedSeconds,36);
 combat.phase='active';entries[0].token_visible=false;assert.equal((await view(db,c,{id:'player'})).turn,null);assert.ok((await view(db,c,{id:'gm'})).turn);
});
