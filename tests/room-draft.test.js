const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/narrative-room.js'),'utf8');
const body=source.match(/function dirty\(\)\{([^{}]*)\}/);
assert.ok(body,'Se encuentra el callback local de borradores de la sala.');
const keys=['sceneDirty','notesDirty','npcDirty','boardDirty','mediaDirty','combatDirty','pending'];
const report=new Function('onDraft','text',...keys,body[1]);
function draft(text='',patch={}){let result;report(value=>{result=value;},{value:text},...keys.map(key=>patch[key]??false));return result;}
test('la sala sin borradores puede inicializarse sin referencias inexistentes',()=>{assert.equal(draft(),false);});
test('cada borrador de sala protege los cambios, incluidos NPC y tablero',()=>{for(const key of keys)assert.equal(draft('',{[key]:key==='pending'?{}:true}),true,key);assert.equal(draft('Mensaje sin enviar'),true);assert.equal(draft('   '),false);});
