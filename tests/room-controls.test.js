const test=require('node:test'),assert=require('node:assert/strict');
const controls=import('../shared/room-controls.mjs');
const active={loaded:true,session:{id:'session',state:'active'},joined:true};
test('cada dado abre con su fórmula básica, sin tirar ni añadir modificadores',async()=>{
 const {DICE_FACES,dieFormula}=await controls;
 assert.deepEqual(DICE_FACES.map(dieFormula),['1d4','1d6','1d8','1d10','1d12','1d20','1d100']);
 assert.throws(()=>dieFormula(0));assert.throws(()=>dieFormula(7));
});
test('sala consultada sin sesión explica el bloqueo y solo ofrece iniciar al GM',async()=>{
 const {roomActivity}=await controls;
 const gm=roomActivity({loaded:true,isGm:true}),player=roomActivity({loaded:true});
 assert.equal(gm.canChat,false);assert.equal(gm.canRoll,false);assert.equal(gm.action,'start');assert.match(gm.message,/Inicia una sesión/);
 assert.equal(player.canChat,false);assert.equal(player.action,null);assert.match(player.message,/GM debe iniciar/);
});
test('chat y dados requieren conexión a la sesión y no dependen del refresco de fondo',async()=>{
 const {roomActivity}=await controls;
 assert.equal(roomActivity(active).canChat,true);assert.equal(roomActivity(active).canRoll,true);
 const disconnected=roomActivity({...active,joined:false});assert.equal(disconnected.canChat,false);assert.equal(disconnected.action,'join');
 for(const override of [{online:false},{pending:true},{archived:true},{loaded:false}]){
  const state=roomActivity({...active,...override});assert.equal(state.canChat,false);assert.equal(state.canRoll,false);assert.ok(state.message);assert.equal(state.action,null);
 }
});
test('pausa conserva el chat de texto y bloquea las tiradas',async()=>{
 const {roomActivity}=await controls;const state=roomActivity({...active,session:{state:'paused'}});
 assert.equal(state.canChat,true);assert.equal(state.canRoll,false);assert.match(state.message,/puedes enviar texto/);
});
test('Enter envía, Shift+Enter conserva líneas y una composición IME no envía',async()=>{
 const {sendsChat}=await controls;
 assert.equal(sendsChat({key:'Enter'}),true);assert.equal(sendsChat({key:'Enter',shiftKey:true}),false);
 assert.equal(sendsChat({key:'Enter',isComposing:true}),false);assert.equal(sendsChat({key:'Enter',keyCode:229}),false);assert.equal(sendsChat({key:'a'}),false);
});

test('la luz del chat refleja su visibilidad en escritorio, móvil y UI minimizada',async()=>{
 const {isRoomChatVisible}=await controls;
 for(const [state,visible]of [
  [{},true],
  [{chatHidden:true},false],
  [{panelCollapsed:true},true],
  [{compact:true},false],
  [{compact:true,panelCollapsed:true},true],
  [{compact:true,panelCollapsed:true,chatHidden:true},false],
  [{minimized:true},false],
  [{minimized:true,minimizedChat:true},true],
  [{minimized:true,minimizedChat:true,compact:true,chatHidden:true},true],
  [{minimizedChat:true,chatHidden:true},false],
 ])assert.equal(isRoomChatVisible(state),visible,JSON.stringify(state));
});

test('cada icono abre su panel y lo vuelve a cerrar sin minimizar la UI',async()=>{
 const {roomPanelAction}=await controls;
 assert.equal(roomPanelAction({current:'notes',requested:'notes'}),'close');
 assert.equal(roomPanelAction({current:'notes',requested:'draw'}),'open');
 assert.equal(roomPanelAction({current:'notes',requested:'notes',collapsed:true}),'open');
 assert.equal(roomPanelAction({current:'notes',requested:'notes',minimized:true}),'open');
});
