const {createHmac,createPrivateKey,sign}=require('node:crypto');
const {HttpError}=require('./security');
// El alcance cambia con los permisos, no con cada coordenada guardada.
async function descriptor(db,c,s){
 if(!s||c.archived)return null;
 const ns=(await db.query('SELECT mode,active_tactical_scene_id FROM vulkan_game.narrative_state WHERE campaign_id=$1',[c.id])).rows[0];
 const live=(await db.query("SELECT id,state FROM vulkan_game.encounters WHERE campaign_id=$1 AND state<>'ended'",[c.id])).rows[0];
 if(ns?.mode!=='tactical'||ns.active_tactical_scene_id!==s.id||!live||live.state==='paused')return null;
 const members=(await db.query('SELECT u.id,u.auth_version FROM vulkan_game.members m JOIN vulkan_auth.users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND u.active ORDER BY u.id',[c.id])).rows;
 const acl=(await db.query(`SELECT t.id,t.visible,t.character_id,t.npc_id,ch.owner_id,n.controller_id,n.approval_state,n.visible AS npc_visible
 FROM vulkan_game.tactical_tokens t LEFT JOIN vulkan_game.characters ch ON ch.id=t.character_id
 LEFT JOIN vulkan_game.campaign_npcs n ON n.id=t.npc_id WHERE t.scene_id=$1 ORDER BY t.id`,[s.id])).rows;
 const scope=createHmac('sha256',process.env.SESSION_SECRET).update(JSON.stringify([c.id,c.gm_id,s.id,live.id,members,acl])).digest('hex');
 return {scope,gmId:c.gm_id,writers:members.map(m=>m.id)};
}
function credentials(value,actor,now=Math.floor(Date.now()/1000)){
 if(!value)return {enabled:false,reason:'El arrastre en vivo requiere la escena compartida y una sesión en curso.'};
 let url,key,jwk;
 try{url=new URL(process.env.SUPABASE_URL);key=process.env.SUPABASE_PUBLISHABLE_KEY;jwk=JSON.parse(process.env.SUPABASE_REALTIME_SIGNING_JWK||'null');
 if(url.protocol!=='https:'||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url.href)||!key?.startsWith('sb_publishable_')||jwk?.kty!=='EC'||jwk.crv!=='P-256'||!jwk.d||!jwk.kid)throw Error();
 }catch{return {enabled:false,reason:'Arrastre en vivo sin configurar. Completa Realtime en la guía 0.5.3.'};}
 if(!value.writers.includes(actor.id))throw new HttpError(403,'Ya no formas parte de esta sesión.');
 const topics=value.writers.map(id=>`vulkan:${value.scope}:${id}`),write=`vulkan:${value.scope}:${actor.id}`;
 const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const input=`${encode({alg:'ES256',typ:'JWT',kid:jwk.kid})}.${encode({iss:`${url.origin}/auth/v1`,aud:'authenticated',sub:actor.id,role:'authenticated',iat:now,exp:now+60,vulkan_read:topics,vulkan_write:write})}`;
 let signature;try{signature=sign('sha256',Buffer.from(input),{key:createPrivateKey({key:jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'}).toString('base64url');}catch{throw new HttpError(503,'Revisa la clave de firma privada de Realtime.');}
 return {enabled:true,url:`wss://${url.host}/realtime/v1/websocket`,key,token:`${input}.${signature}`,expiresAt:(now+60)*1000,scope:value.scope,topics,write};
}
module.exports={descriptor,credentials};
