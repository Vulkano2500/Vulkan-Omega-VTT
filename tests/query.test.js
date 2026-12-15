const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../server/game-rules');
const request=query=>({query,baseUrl:'/api/game',path:'/campaigns/123/encounter'});
test('la consulta de sesión acepta la reescritura exacta de Vercel y conserva el cursor',()=>{
  assert.deepEqual(R.query(request({path:'game/campaigns/123/encounter'}),['before'],true),{});
  assert.deepEqual(R.query(request({path:'game/campaigns/123/encounter',before:'20'}),['before'],true),{before:'20'});
  assert.deepEqual(R.query(request({path:['game','campaigns','123','encounter']}),['before'],true),{});
});
test('la consulta local funciona sin metadatos de Vercel',()=>{
  assert.deepEqual(R.query(request({}),['before'],false),{});
  assert.deepEqual(R.query(request({before:'10'}),['before'],false),{before:'10'});
  assert.throws(()=>R.query(request({path:'game/campaigns/123/encounter'}),['before'],false),e=>e.status===400);
});
test('no acepta rutas ajenas ni usa el parámetro de transporte para autorizar',()=>{
  for(const path of ['game/campaigns/otra/encounter','game/encounters/admin',42,['game',42]]) {
    assert.throws(()=>R.query(request({path}),['before'],true),e=>e.status===400);
  }
  assert.throws(()=>R.query(request({path:'game/campaigns/123/encounter',role:'admin'}),['before'],true),e=>e.status===400);
});
test('la comprobación de permisos en segundo plano usa la misma separación de parámetros',()=>{
  const req={query:{path:'game/access',characterId:'personaje'},baseUrl:'/api/game',path:'/access'};
  assert.deepEqual(R.query(req,['campaignId','characterId'],true),{characterId:'personaje'});
  assert.deepEqual(req.query,{path:'game/access',characterId:'personaje'},'No modifica el objeto de la plataforma.');
});
test('los cuerpos de las operaciones siguen rechazando campos desconocidos',()=>{
  assert.throws(()=>R.exact({title:'Sesión',connectionId:'id',path:'game/campaigns/123/encounter'},['title','connectionId']),e=>e.status===400);
  assert.throws(()=>R.exact({title:'Sesión',role:'admin'},['title']),e=>e.status===400);
});
