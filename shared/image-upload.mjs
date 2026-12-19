// Porcentaje global ponderado por etapas; el tramo de envío usa bytes reales.
export async function sendImage(api,path,blob,operation,onProgress=()=>{}){
 let stage='Subida de imagen';try{onProgress({percent:40,stage,message:'Subiendo imagen'});const result=await api(path,blob,operation,{onUploadProgress:event=>onProgress({percent:event.total?40+50*Math.min(1,event.loaded/event.total):40,stage,message:event.total&&event.loaded>=event.total?'Archivo enviado; esperando confirmación':'Subiendo imagen'})});onProgress({percent:98,stage:'Confirmación',message:'Imagen guardada; preparando vista previa'});return result;}catch(error){error.stage||=stage;throw error;}
}
export async function uploadMapParts(api,campaignId,item,onProgress=()=>{},cancelled=()=>false){
 let stage='Verificación del mapa';const report=(percent,message)=>onProgress({percent,stage,message});
 try{
  report(34,'Verificando mapa optimizado');if(!item.hash){const hash=await crypto.subtle.digest('SHA-256',await item.blob.arrayBuffer());item.hash=[...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');}
  stage='Reserva de carga';report(38,'Preparando subida del mapa');const upload=await api(`/game/map-uploads/${campaignId}/init`,{bytes:item.blob.size,hash:item.hash},item.id);if(upload.ready){report(98,'Mapa confirmado; preparando vista previa');return {id:upload.id};}
  const count=Math.ceil(item.blob.size/1000000);
  if(!upload.assembled)for(let index=0;index<count;index++){
   if(cancelled())throw new Error('Carga interrumpida. Puedes revisar la reserva en Galería.');stage=`Fragmento ${index+1} de ${count}`;const start=index*1000000,part=item.blob.slice(start,(index+1)*1000000,'image/webp');const label=`Subiendo fragmento ${index+1} de ${count}`;report(40+50*start/item.blob.size,label);
   await api(`/game/map-uploads/${campaignId}/${upload.id}/parts/${index}`,part,item.id,{onUploadProgress:event=>report(40+50*(start+Math.min(part.size,event.loaded))/item.blob.size,event.loaded>=part.size?`Confirmando fragmento ${index+1} de ${count}`:label)});report(40+50*(start+part.size)/item.blob.size,`Fragmento ${index+1} de ${count} confirmado`);
  }
  stage='Validación y guardado del mapa';report(94,'Validando mapa y limpiando fragmentos');const result=await api(`/game/map-uploads/${campaignId}/${upload.id}/finish`,{},item.id,{timeout:29000});report(98,'Mapa confirmado; preparando vista previa');return result;
 }catch(error){error.stage||=stage;throw error;}
}
