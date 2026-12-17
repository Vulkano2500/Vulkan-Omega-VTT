const {transaction}=require('./db');
const {HttpError,digest}=require('./security');
function locked(req,write,work) {
  return transaction(async db=>{
    await db.query(write?'SELECT pg_advisory_xact_lock(81642)':'SELECT pg_advisory_xact_lock_shared(81642)');
    const valid=await db.query(`SELECT u.id FROM vulkan_auth.users u JOIN vulkan_auth.access_sessions s ON s.user_id=u.id
      WHERE u.id=$1 AND u.active AND u.auth_version=$2 AND s.auth_version=u.auth_version AND s.sid_hash=$3
      AND s.last_activity>clock_timestamp()-interval '2 hours' FOR SHARE OF u,s`,[req.user.id,req.user.auth_version,digest(req.sessionID)]);
    if(!valid.rowCount) throw new HttpError(401,'Tu sesión terminó. Vuelve a entrar.');
    return work(db);
  });
}
async function storageRequest(resource,method,path,body,type) {
  const url=new URL(process.env.SUPABASE_URL || 'https://invalid.invalid');
  const key=process.env.SUPABASE_SECRET_KEY;
  if(url.protocol!=='https:' || !url.hostname.endsWith('.supabase.co') || !key?.startsWith('sb_secret_')) throw new HttpError(503,'Configura SUPABASE_URL y SUPABASE_SECRET_KEY en el servidor.');
  let response;
  try {
    response=await fetch(new URL(`/storage/v1/${resource}/${path}`,url),{
      method,headers:{apikey:key,...(type?{'Content-Type':type}:{}),...(method==='POST'?{'x-upsert':'true'}:{})},
      ...(body===undefined?{}:{body}),signal:AbortSignal.timeout(8000),redirect:'error',
    });
  } catch { throw new HttpError(503,'Storage no respondió. Conserva la imagen y reintenta.'); }
  if(!response.ok) { await response.body?.cancel(); throw new HttpError(503,'No se pudo acceder a Storage. Revisa el bucket privado y la clave del servidor.'); }
  return response;
}
function storage(method,path,body,type){return storageRequest('object',method,path,body,type);}
async function ensurePrivateBucket(bucket){
  const metadata=await(await storageRequest('bucket','GET',bucket)).json();
  if(metadata.public!==false)throw new HttpError(503,'El bucket de imágenes debe ser privado. Desactiva Public bucket antes de subir archivos.');
}
module.exports={locked,storage,ensurePrivateBucket};
