const R=require('./game-rules');
const {HttpError,username,verifyPassword,hashPassword}=require('./security');
const {changePassword}=require('./accounts');
function install({route}){
 route('get','/profile',async(db,actor)=>{
  const row=(await db.query('SELECT username,role,profile_portrait,profile_version FROM vulkan_auth.users WHERE id=$1',[actor.id])).rows[0];
  return {id:actor.id,username:row.username,role:row.role,portrait:row.profile_portrait,version:row.profile_version};
 });
 route('post','/profile',async(db,actor,req)=>{
  R.exact(req.body,['version','username','portraitId','currentPassword']);
  const row=(await db.query('SELECT * FROM vulkan_auth.users WHERE id=$1 FOR UPDATE',[actor.id])).rows[0];R.checkVersion({version:row.profile_version},req.body.version);
  const name=username(req.body.username),portrait=req.body.portraitId===null?null:R.id(req.body.portraitId);
  if(name!==row.username&&!await verifyPassword(req.body.currentPassword,row.password_hash))throw new HttpError(400,'Comprueba tu contraseña actual para cambiar el usuario.');
  if(portrait&&!(await db.query("SELECT id FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[portrait,actor.id])).rowCount)throw new HttpError(404,'Retrato no disponible.');
  try{await db.query('UPDATE vulkan_auth.users SET username=$2,profile_portrait=$3,profile_version=profile_version+1 WHERE id=$1',[actor.id,name,portrait]);}
  catch(error){if(error.code==='23505')throw new HttpError(409,'Ese nombre ya está ocupado, incluso si cambias mayúsculas.');throw error;}
  return {ok:true,id:actor.id};
 });
 route('post','/profile/username',async(db,actor,req)=>{
  R.exact(req.body,['version','username','currentPassword']);
  const row=(await db.query('SELECT * FROM vulkan_auth.users WHERE id=$1 FOR UPDATE',[actor.id])).rows[0];R.checkVersion({version:row.profile_version},req.body.version);
  if(!await verifyPassword(req.body.currentPassword,row.password_hash))throw new HttpError(400,'La contraseña actual no coincide.');
  const name=username(req.body.username);
  try{await db.query('UPDATE vulkan_auth.users SET username=$2,profile_version=profile_version+1 WHERE id=$1',[actor.id,name]);}
  catch(error){if(error.code==='23505')throw new HttpError(409,'Ese nombre ya está ocupado. Elige otro.');throw error;}
  return {ok:true,id:actor.id};
 });
 route('post','/profile/avatar',async(db,actor,req)=>{
  R.exact(req.body,['version','portraitId']);
  const row=(await db.query('SELECT profile_version FROM vulkan_auth.users WHERE id=$1 FOR UPDATE',[actor.id])).rows[0];R.checkVersion({version:row.profile_version},req.body.version);
  const portrait=R.id(req.body.portraitId);
  if(!(await db.query("SELECT id FROM vulkan_game.portraits WHERE id=$1 AND owner_id=$2 AND state='ready'",[portrait,actor.id])).rowCount)throw new HttpError(404,'La imagen no está disponible.');
  await db.query('UPDATE vulkan_auth.users SET profile_portrait=$2,profile_version=profile_version+1 WHERE id=$1',[actor.id,portrait]);return {ok:true,id:actor.id};
 });
 route('post','/profile/password',async(db,actor,req)=>{
  R.exact(req.body,['currentPassword','newPassword']);
  const row=(await db.query('SELECT password_hash FROM vulkan_auth.users WHERE id=$1 FOR UPDATE',[actor.id])).rows[0];
  if(!await verifyPassword(req.body.currentPassword,row.password_hash))throw new HttpError(400,'La contraseña actual no coincide.');
  await changePassword(db,actor.id,await hashPassword(req.body.newPassword));return {ok:true,id:actor.id};
 },{idempotent:false});
}
module.exports={install};
