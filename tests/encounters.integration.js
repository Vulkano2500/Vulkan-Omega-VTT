// Solo ejecución manual: servidor local y proyecto/base DESCARTABLE, nunca producción.
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
test('plazas concurrentes, presencia, pausa, permisos, continuidad e idempotencia',async()=>{
  assert.equal(process.env.VULKAN_TEST_ISOLATED,'YES');
  const origin=process.env.APP_ORIGIN;const url=new URL(origin);
  assert.equal(url.hostname,'127.0.0.1');assert.equal(url.protocol,'http:');
  const {pool}=require('../server/db');const campaigns=[];let gm,admin;
  async function browser(prefix) {
    let cookie='',csrf='';
    async function call(path,body,operation=body===undefined?undefined:randomUUID()) {
      const response=await fetch(`${origin}/api${path}`,{method:body===undefined?'GET':'POST',
        headers:{Cookie:cookie,Origin:origin,...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf,'X-Operation-Id':operation})},
        ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
      for(const value of response.headers.getSetCookie())if(value.startsWith('vulkan.sid='))cookie=value.split(';')[0];
      const data=await response.json();if(data.csrf)csrf=data.csrf;return {status:response.status,data};
    }
    const username=process.env[`${prefix}_USER`],password=process.env[`${prefix}_PASSWORD`];assert.ok(username&&password,`Faltan credenciales de ${prefix}.`);
    await call('/auth/session');const login=await call('/auth/login',{username,password});assert.equal(login.status,200);
    return {call,user:login.data.user,name:username.toLowerCase()};
  }
  async function ok(client,path,body,operation) {
    const result=await client.call(`/game${path}`,body,operation);assert.equal(result.status,200,`${path}: ${result.data.error||result.status}`);return result.data;
  }
  const state=(client,id)=>ok(client,`/campaigns/${id}/encounter`);
  const presence=(client,id,encounterId,connectionId,sequence,action='heartbeat')=>ok(client,`/campaigns/${id}/encounter/presence`,{encounterId,connectionId,sequence,action});
  async function action(client,id,name,extra={}) {
    const row=(await state(client,id)).current;return ok(client,`/campaigns/${id}/encounter/${name}`,{encounterId:row.id,version:row.version,...extra});
  }
  try {
    gm=await browser('TEST_GM');const player=await browser('TEST_PLAYER');admin=await browser('TEST_ADMIN');
    assert.equal(admin.user.role,'admin');assert.equal(new Set([gm.user.id,player.user.id,admin.user.id]).size,3);
    assert.equal((await ok(admin,'/encounters/admin')).items.length,0,'Usa una base descartable SIN encuentros abiertos.');
    for(let i=0;i<4;i++)campaigns.push((await ok(gm,'/campaigns',{name:`Encuentro prueba ${randomUUID().slice(0,8)}`,description:''})).id);
    const operations=campaigns.map(()=>randomUUID()),connections=campaigns.map(()=>randomUUID());
    const bodies=campaigns.map((id,i)=>({title:`Sesión ${i+1}`,connectionId:connections[i]}));
    const starts=await Promise.all(campaigns.map((id,i)=>gm.call(`/game/campaigns/${id}/encounter/start`,bodies[i],operations[i])));
    assert.equal(starts.filter(item=>item.status===200).length,3);assert.equal(starts.filter(item=>item.status===409).length,1);
    const successful=starts.map((item,index)=>({item,index})).filter(({item})=>item.status===200);
    const index=successful[0].index,id=campaigns[index],encounterId=starts[index].data.encounterId,connectionId=connections[index];
    const blockedIndex=starts.findIndex(item=>item.status===409),fourthId=campaigns[blockedIndex];
    const replay=await ok(gm,`/campaigns/${id}/encounter/start`,bodies[index],operations[index]);assert.equal(replay.encounterId,encounterId);
    assert.equal((await ok(admin,'/encounters/admin')).items.length,3);
    assert.equal((await player.call(`/game/campaigns/${id}/encounter`)).status,404);
    assert.equal((await admin.call(`/game/campaigns/${id}/encounter`)).status,404);
    const invitation=await ok(gm,`/campaigns/${id}/invite`,{username:player.name});await ok(player,`/invitations/${invitation.id}/respond`,{accept:true});
    assert.equal((await player.call(`/game/campaigns/${id}/encounter/pause`,{encounterId,version:1})).status,404);
    const chId=(await ok(player,'/characters',{sheet:{char_name:'Continuidad de prueba',hp_max:20,hp_current:10},notes:'Nota privada persistente'})).id;
    let ch=await ok(player,`/characters/${chId}`);const join=await ok(player,`/characters/${chId}/request`,{version:ch.version,kind:'join',campaignId:id});
    await ok(gm,`/requests/${join.requestId}/resolve`,{approve:true,reason:''});
    const activityBefore=(await pool.query('SELECT last_activity FROM vulkan_auth.access_sessions WHERE user_id=$1 ORDER BY last_activity DESC',[gm.user.id])).rows.map(row=>+row.last_activity);
    await presence(gm,id,encounterId,connectionId,2);
    const activityAfter=(await pool.query('SELECT last_activity FROM vulkan_auth.access_sessions WHERE user_id=$1 ORDER BY last_activity DESC',[gm.user.id])).rows.map(row=>+row.last_activity);
    assert.deepEqual(activityAfter,activityBefore,'Los heartbeats no son interacción de usuario.');
    await action(gm,id,'pause');let snapshot=await state(player,id);assert.equal(snapshot.current.state,'paused');assert.equal(snapshot.capacity.used,3);
    assert.equal((await gm.call(`/game/campaigns/${fourthId}/encounter/start`,bodies[blockedIndex])).status,409);
    ch=await ok(player,`/characters/${chId}`);
    for(const actor of [player,gm])assert.equal((await actor.call(`/game/characters/${chId}/update`,{version:ch.version,patch:{hp_current:1}})).status,409);
    let notes=await ok(player,`/characters/${chId}/notes`);await ok(player,`/characters/${chId}/notes`,{version:notes.version,content:'Editada durante pausa'});
    assert.equal((await gm.call(`/game/characters/${chId}/notes`)).status,404);
    assert.equal((await presence(gm,id,encounterId,connectionId,3)).current.state,'paused','Reconectar no reanuda.');
    await action(gm,id,'resume',{connectionId});
    await ok(player,`/characters/${chId}/update`,{version:ch.version,patch:{hp_current:9}});
    const secondConnection=randomUUID();await presence(gm,id,encounterId,secondConnection,1);
    snapshot=await presence(gm,id,encounterId,connectionId,4,'leave');assert.equal(snapshot.current.gmOnline,true);
    assert.equal(snapshot.current.gmMissingSince,null,'Otra conexión válida evita el margen de ausencia.');
    snapshot=await presence(gm,id,encounterId,secondConnection,2,'leave');assert.equal(snapshot.current.gmOnline,false);assert.equal(snapshot.current.state,'active');
    // Un heartbeat viejo no puede resucitar la conexión que ya salió.
    snapshot=await presence(gm,id,encounterId,secondConnection,1);assert.equal(snapshot.current.gmOnline,false);
    // Adelanta solo los relojes de ESTA prueba; evita dormir un minuto.
    await pool.query("UPDATE vulkan_game.encounters SET gm_valid_until=clock_timestamp()-interval '61 seconds',gm_missing_since=clock_timestamp()-interval '61 seconds' WHERE id=$1",[encounterId]);
    snapshot=await state(player,id);assert.equal(snapshot.current.state,'paused');assert.equal(snapshot.current.reason,'absence');
    snapshot=await presence(gm,id,encounterId,connectionId,5);assert.equal(snapshot.current.state,'paused');
    await action(gm,id,'resume',{connectionId});
    // Revocar una sesión deja de contar su conexión, aunque el lease todavía no venciera.
    const extra=await browser('TEST_GM');const revokedId=randomUUID();await presence(extra,id,encounterId,revokedId,1);
    await presence(gm,id,encounterId,connectionId,6,'leave');await extra.call('/auth/logout',{});
    snapshot=await state(player,id);assert.equal(snapshot.current.gmOnline,false);
    assert.equal(snapshot.people.some(person=>person.id===gm.user.id),false);
    assert.equal((await ok(player,`/characters/${chId}`)).sheet.hp_current,9);
    assert.equal((await ok(player,`/characters/${chId}/notes`)).content,'Editada durante pausa');
    const playerConnectionA=randomUUID(),playerConnectionB=randomUUID();await presence(player,id,encounterId,playerConnectionA,1);await presence(player,id,encounterId,playerConnectionB,1);await presence(player,id,encounterId,playerConnectionA,2,'leave');await presence(player,id,encounterId,playerConnectionB,2,'leave');
    await action(gm,id,'end');snapshot=await state(player,id);assert.equal(snapshot.current,null);assert.equal(snapshot.history[0].number,1);assert.equal(snapshot.capacity.used,2);assert.equal(snapshot.history[0].players_attended,1);assert.equal(snapshot.history[0].registered_players,1);assert.equal(snapshot.history[0].attendance_complete,true);
    assert.equal((await ok(player,`/characters/${chId}`)).sheet.hp_current,9);
    await ok(gm,`/campaigns/${fourthId}/encounter/start`,bodies[blockedIndex]);
    const forgotten=(await ok(admin,'/encounters/admin')).items.find(item=>item.campaign_id!==fourthId);
    assert.ok(forgotten);await ok(admin,`/encounters/${forgotten.id}/emergency-end`,{version:forgotten.version});
    const next=await ok(gm,`/campaigns/${id}/encounter/start`,{title:'Segundo encuentro',connectionId:randomUUID()});assert.notEqual(next.encounterId,encounterId);
    assert.equal((await state(gm,id)).current.number,2);assert.equal((await ok(admin,'/encounters/admin')).items.length,3);
    const c=(await ok(gm,`/campaigns/${id}`)).campaign;
    assert.equal((await gm.call(`/game/campaigns/${id}/update`,{version:c.version,name:c.name,description:c.description,archived:true})).status,409);
  }finally{
    // Únicamente encuentros de las campañas creadas por esta prueba.
    if(gm)for(const id of campaigns){try{if((await state(gm,id)).current)await action(gm,id,'end');}catch{}}
    await pool.end();
  }
});
