const test=require('node:test'),assert=require('node:assert/strict');
test('bordes: propio brillante, ajeno opaco y GM carmesí; historial estable',async()=>{
 const {chatAppearance}=await import('../shared/chat-appearance.mjs');
 const members=[{id:'player',chatColor:'#4c9dff'}],message={authorId:'player',authorColor:'#4c9dff',authorIsGm:false};
 assert.deepEqual(chatAppearance(message,'player','gm',members),{color:'#4c9dff',glow:true});
 assert.deepEqual(chatAppearance(message,'other','gm',members),{color:'#4c9dff',glow:false});
 assert.deepEqual(chatAppearance({...message,authorColor:'#dc143c',authorIsGm:true},'other','new-gm',members),{color:'#dc143c',glow:true});
 assert.deepEqual(chatAppearance(message,'other','player',members),{color:'#4c9dff',glow:false},'Una transferencia no recolorea los mensajes nuevos guardados.');
 assert.equal(chatAppearance({authorId:'player'},'other','gm',members).color,'#4c9dff','El historial anterior usa la elección actual.');
 assert.equal(chatAppearance({authorId:'gone',authorColor:'url(evil)'},'other','gm',members).color,'#8e9eaa');
});
