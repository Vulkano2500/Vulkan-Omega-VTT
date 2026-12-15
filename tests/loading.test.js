const test=require('node:test');
const assert=require('node:assert/strict');
const model=import('../shared/loading-model.mjs');
test('la barra espera todas las operaciones y finalizar dos veces no altera otras cargas',async()=>{
  const {loadingTracker}=await model;const changes=[];const begin=loadingTracker(state=>changes.push(state));
  const first=begin('Campaña'),second=begin('Retrato');
  assert.equal(changes.at(-1).busy,true);assert.equal(changes.at(-1).label,'Retrato');
  first();first();assert.equal(changes.at(-1).busy,true);second();assert.equal(changes.at(-1).busy,false);
});
test('las señales automáticas no hacen parpadear la barra; entrar expresamente sí',async()=>{
  const {foregroundRequest}=await model;
  for(const path of ['/auth/session','/auth/activity','/game/access?campaignId=x'])assert.equal(foregroundRequest(path),false);
  assert.equal(foregroundRequest('/game/campaigns/x/encounter/presence',{action:'heartbeat'}),false);
  assert.equal(foregroundRequest('/game/campaigns/x/encounter/presence',{action:'heartbeat'},{foreground:true}),true);
  assert.equal(foregroundRequest('/game/campaigns/x/encounter',undefined,{background:true}),false);
  assert.equal(foregroundRequest('/game/campaigns/x/encounter/presence',{action:'leave'},{keepalive:true}),false);
  assert.equal(foregroundRequest('/game/home'),true);
  assert.equal(foregroundRequest('/auth/login',{username:'amigo'}),true);
});
test('al terminar la carga más reciente queda visible la anterior pendiente',async()=>{
  const {loadingTracker}=await model;const states=[];const begin=loadingTracker(value=>states.push(value));
  const page=begin('Página'),image=begin('Imagen');image();assert.equal(states.at(-1).label,'Página');
  assert.equal(states.at(-1).busy,true);page();assert.equal(states.at(-1).busy,false);
});
