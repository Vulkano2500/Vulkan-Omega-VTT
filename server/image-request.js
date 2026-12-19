// Solo estas rutas reciben binarios. Origen, CSRF, sesión y permisos se validan después.
function imageRequest(method,path,isWebp){
 if(method!=='POST'||!isWebp)return false;
 const id='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
 return path==='/game/portraits/upload'||new RegExp(`^/game/campaign-images/${id}/upload$`,'i').test(path)||new RegExp(`^/game/map-uploads/${id}/${id}/parts/[0-7]$`,'i').test(path);
}
module.exports={imageRequest};
