const {HttpError}=require('./security');
const LEASE_MS=30000;
const GRACE_MS=60000;
function firstFreeSlot(occupied) {return [1,2,3].find(slot=>!occupied.includes(slot)) ?? null;}
function assertGameplay(encounter) {
  if(encounter?.state==='paused') throw new HttpError(409,'El encuentro está pausado. Puedes consultar fichas y escribir notas privadas; el GM debe reanudar antes de cambiar datos de juego.');
}
function presenceTransition(encounter,{now,gmId,validUntil}) {
  const next={...encounter,gm_id:gmId};
  if(encounter.state==='ended') return next;
  if(gmId!==encounter.gm_id) {
    next.state='paused';next.pause_reason='gm_changed';next.gm_missing_since=null;
    next.gm_valid_until=new Date(validUntil ?? now);return next;
  }
  if(validUntil!==null && validUntil>now) {
    next.gm_valid_until=new Date(validUntil);next.gm_missing_since=null;
  } else {
    const missing=encounter.gm_missing_since ? +new Date(encounter.gm_missing_since) : Math.min(now,+new Date(encounter.gm_valid_until));
    next.gm_missing_since=new Date(missing);
    if(next.state==='active' && now>=missing+GRACE_MS) {next.state='paused';next.pause_reason='absence';}
  }
  return next;
}
module.exports={LEASE_MS,GRACE_MS,firstFreeSlot,assertGameplay,presenceTransition};
