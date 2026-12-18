const sort=(a,b)=>a.name.localeCompare(b.name,'es',{sensitivity:'base',numeric:true})||a.id.localeCompare(b.id);
export function tokenPixels(size,gridSize){return Number(size)*gridSize;}
export function tokenGroups(targets,members,isGm){
 const groups=new Map();
 for(const t of targets.filter(t=>isGm||t.canControl).sort(sort)){
  const owner=t.controllerId,key=owner?`player:${owner}`:t.classification==='enemy'?'enemies':'npcs';
  if(!groups.has(key))groups.set(key,{key,section:owner?'Jugadores y sus NPC':key==='enemies'?'Enemigos':'NPC de la campaña',name:owner?(isGm?(members.find(m=>m.id===owner)?.username||'Jugador'):'Tus fichas'):'',targets:[]});
  groups.get(key).targets.push(t);
 }
 return [...groups.values()].sort((a,b)=>{const order=g=>g.key.startsWith('player:')?0:g.key==='npcs'?1:2;return order(a)-order(b)||a.name.localeCompare(b.name,'es',{sensitivity:'base'});});
}
