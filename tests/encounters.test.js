const test=require('node:test');
const assert=require('node:assert/strict');
const {presenceTransition,assertGameplay,firstFreeSlot,GRACE_MS}=require('../server/encounter-rules');
const active={state:'active',pause_reason:null,gm_id:'gm',gm_valid_until:new Date(30000),gm_missing_since:null};
test('tres plazas; una pausa sigue ocupando su reserva',()=>{
  assert.equal(firstFreeSlot([]),1);assert.equal(firstFreeSlot([1,3]),2);
  assert.equal(firstFreeSlot([1,2,3]),null);
  assert.throws(()=>assertGameplay({state:'paused'}),e=>e.status===409);
  assert.doesNotThrow(()=>assertGameplay(null));assert.doesNotThrow(()=>assertGameplay(active));
});
test('la ausencia del último GM respeta los 60 segundos completos',()=>{
  const before=presenceTransition(active,{now:89999,gmId:'gm',validUntil:null});
  assert.equal(before.state,'active');assert.equal(+before.gm_missing_since,30000);
  const after=presenceTransition(active,{now:30000+GRACE_MS,gmId:'gm',validUntil:null});
  assert.equal(after.state,'paused');assert.equal(after.pause_reason,'absence');
});
test('otra conexión válida del mismo GM evita la pausa',()=>{
  const result=presenceTransition(active,{now:100000,gmId:'gm',validUntil:120000});
  assert.equal(result.state,'active');assert.equal(result.gm_missing_since,null);
});
test('volver después de una pausa no reanuda automáticamente',()=>{
  for(const reason of ['manual','absence']){
    const result=presenceTransition({...active,state:'paused',pause_reason:reason},{now:100000,gmId:'gm',validUntil:120000});
    assert.equal(result.state,'paused');assert.equal(result.pause_reason,reason);
  }
});
test('salida explícita empieza el margen al salir, sin consumir una prueba futura',()=>{
  const result=presenceTransition({...active,gm_valid_until:new Date(20000)},{now:20000,gmId:'gm',validUntil:null});
  assert.equal(+result.gm_missing_since,20000);
});
test('transferir la dirección deja la partida pausada para el nuevo GM',()=>{
  const result=presenceTransition(active,{now:5000,gmId:'nuevo',validUntil:null});
  assert.equal(result.state,'paused');assert.equal(result.pause_reason,'gm_changed');assert.equal(result.gm_id,'nuevo');
});
test('consultar de nuevo no reinicia el margen de ausencia',()=>{
  const first=presenceTransition(active,{now:40000,gmId:'gm',validUntil:null});
  const next=presenceTransition(first,{now:90000,gmId:'gm',validUntil:null});
  assert.equal(+next.gm_missing_since,30000);assert.equal(next.state,'paused');
});
