const test=require('node:test'),assert=require('node:assert/strict');
const {audience,chatTarget}=require('../server/chat-audience');
const actor={id:'11111111-1111-4111-8111-111111111111'},recipient='22222222-2222-4222-8222-222222222222',campaign={id:'campaign',gm_id:'33333333-3333-4333-8333-333333333333'};
test('audiencias privadas conservan compatibilidad y validan al destinatario real',async()=>{
 assert.equal(audience('private'),'private');assert.throws(()=>audience('all-users'));
 const calls=[],db={query:async(sql,params)=>{calls.push({sql,params});return {rowCount:1};}};
 assert.deepEqual(await chatTarget(db,campaign,actor,'private',recipient),{group:'private',recipient});assert.deepEqual(calls[0].params,[campaign.id,recipient]);assert.match(calls[0].sql,/u.active/);
 assert.deepEqual(await chatTarget(db,campaign,actor,'gm'),{group:'gm',recipient:campaign.gm_id});assert.deepEqual(await chatTarget(db,campaign,actor,'campaign'),{group:'campaign',recipient:null});
 await assert.rejects(chatTarget(db,campaign,actor,'campaign',recipient));await assert.rejects(chatTarget(db,campaign,actor,'private',actor.id));await assert.rejects(chatTarget(db,campaign,actor,'private','not-an-id'));
 await assert.rejects(chatTarget({query:async()=>({rowCount:0})},campaign,actor,'private',recipient),{status:404});
});
test('la selección privada no se convierte silenciosamente en mensaje público',async()=>{
 const {chatSelection,privateMessageLabel}=await import('../shared/chat-selection.mjs');assert.deepEqual(chatSelection(`private:${recipient}`),{audience:'private',recipientId:recipient});assert.deepEqual(chatSelection('gm'),{audience:'gm'});assert.equal(privateMessageLabel({audience:'private',recipientName:'Vulkano'}),'Privado · Vulkano');assert.equal(privateMessageLabel({audience:'campaign'}),'');
});
test('un handout anterior no abre al entrar, una nueva publicación sí y el cierre se conserva en esa visita',async()=>{
 const {presentationVisible}=await import('../shared/presentation-state.mjs');assert.equal(presentationVisible(true,'npc:1',null,false),false);assert.equal(presentationVisible(true,'npc:1','npc:1',true),false);assert.equal(presentationVisible(true,'npc:2','npc:1',true),true);assert.equal(presentationVisible(true,'npc:1',null,true),true);assert.equal(presentationVisible(false,null,null,true),false);
});
