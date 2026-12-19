const {username}=require('./security');
async function usernameAvailability(db,value,exceptId=null){
 const name=username(value);
 const occupied=await db.query('SELECT 1 FROM vulkan_auth.users WHERE username_key=lower($1) AND ($2::uuid IS NULL OR id<>$2)',[name,exceptId]);
 return {username:name,available:occupied.rowCount===0};
}
module.exports={usernameAvailability};
