// Manual, local-only administrative tool. Never import into Vercel routes.
const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createHash,randomBytes,createCipheriv,createDecipheriv}=require('node:crypto');
const {spawn}=require('node:child_process'),{Readable}=require('node:stream'),{pipeline}=require('node:stream/promises');
const {Client}=require('pg');const MAGIC=Buffer.from('VULKAN06');
const hex=buffer=>createHash('sha256').update(buffer).digest('hex');
const uuid='[a-f0-9-]{36}',safeName=new RegExp(`^(database\\.dump|manifest\\.json|media/(vulkan-portraits|vulkan-campaign-images)/${uuid}/${uuid}\\.webp)$`);
function key(){const value=process.env.VULKAN_BACKUP_KEY;if(!/^[a-f0-9]{64}$/i.test(value||''))throw new Error('VULKAN_BACKUP_KEY requiere 64 caracteres hexadecimales, guardados fuera del respaldo.');return Buffer.from(value,'hex');}
async function hashFile(file){const hash=createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex');}
function databaseUrl(mode){const value=process.env[mode==='restore'?'RESTORE_DATABASE_URL':'BACKUP_DATABASE_URL'];if(!value)throw new Error('Falta URL administrativa directa o Session pooler.');const url=new URL(value);if(url.port==='6543'||url.searchParams.has('sslmode'))throw new Error('Usa conexión directa o Session pooler y DATABASE_CA; no Transaction pooler ni sslmode en la URL.');return url;}
async function client(url){const db=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true,...(process.env.DATABASE_CA?{ca:process.env.DATABASE_CA.replace(/\\n/g,'\n')}:{})}});await db.connect();return db;}
async function pg(command,args,url,tmp){
 const ca=path.join(tmp,'ca.pem');if(process.env.DATABASE_CA)await fsp.writeFile(ca,process.env.DATABASE_CA.replace(/\\n/g,'\n'),{mode:0o600});
 const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:url.pathname.slice(1),PGSSLMODE:'verify-full',...(process.env.DATABASE_CA?{PGSSLROOTCERT:ca}:{})};
 await new Promise((resolve,reject)=>{const child=spawn(command,args,{env,stdio:['ignore','ignore','pipe']});child.stderr.resume();child.on('error',()=>reject(new Error(`No se pudo iniciar ${command}. Instala herramientas PostgreSQL compatibles.`)));child.on('exit',code=>code===0?resolve():reject(new Error(`${command} falló (${code}). Revisa conexión, permisos y versión de PostgreSQL; no se declara válida la copia.`)));});
}
async function storage(resource,method,body){
 const url=new URL(process.env.SUPABASE_URL),secret=process.env.SUPABASE_SECRET_KEY;
 if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||!secret?.startsWith('sb_secret_'))throw new Error('Configura Supabase y su clave secreta en el entorno administrativo.');
 const response=await fetch(new URL('/storage/v1/'+resource,url),{method,headers:{apikey:secret,...(body?{'Content-Type':Buffer.isBuffer(body)?'image/webp':'application/json'}:{})},...(body?{body:Buffer.isBuffer(body)?body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000),redirect:'error'});
 if(!response.ok)throw new Error(`Storage devolvió ${response.status}. La operación no está completa.`);return response;
}
async function pack(dir,files,out){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv),destination=fs.createWriteStream(out,{flags:'wx',mode:0o600});destination.write(Buffer.concat([MAGIC,iv]));
 async function* entries(){for(const name of files){const size=(await fsp.stat(path.join(dir,name))).size,header=Buffer.from(JSON.stringify({name,size})),length=Buffer.alloc(4);length.writeUInt32BE(header.length);yield length;yield header;for await(const chunk of fs.createReadStream(path.join(dir,name)))yield chunk;}}
 await pipeline(Readable.from(entries()),cipher,destination);await fsp.appendFile(out,cipher.getAuthTag());
}
async function unpack(file,dir){
 const size=(await fsp.stat(file)).size;if(size<40||size>2200000000)throw new Error('Tamaño de respaldo no válido.');
 const handle=await fsp.open(file,'r'),header=Buffer.alloc(20),tag=Buffer.alloc(16);try{await handle.read(header,0,20,0);await handle.read(tag,0,16,size-16);}finally{await handle.close();}
 if(!header.subarray(0,8).equals(MAGIC))throw new Error('Formato de respaldo desconocido.');const decipher=createDecipheriv('aes-256-gcm',key(),header.subarray(8));decipher.setAuthTag(tag);
 const plain=path.join(dir,'archive.bin');await pipeline(fs.createReadStream(file,{start:20,end:size-17}),decipher,fs.createWriteStream(plain,{mode:0o600,flags:'wx'}));
 const input=await fsp.open(plain,'r'),total=(await input.stat()).size;let position=0;const names=new Set();
 try{while(position<total){const length=Buffer.alloc(4);if((await input.read(length,0,4,position)).bytesRead!==4)throw new Error('Respaldo truncado.');position+=4;const count=length.readUInt32BE();if(count<1||count>1024)throw new Error('Cabecera no válida.');const buf=Buffer.alloc(count);await input.read(buf,0,count,position);position+=count;const item=JSON.parse(buf.toString());if(!safeName.test(item.name)||names.has(item.name)||!Number.isSafeInteger(item.size)||item.size<0||position+item.size>total)throw new Error('Entrada de respaldo no válida.');names.add(item.name);const output=path.join(dir,item.name);await fsp.mkdir(path.dirname(output),{recursive:true,mode:0o700});if(item.size)await pipeline(fs.createReadStream(plain,{start:position,end:position+item.size-1}),fs.createWriteStream(output,{flags:'wx',mode:0o600}));else await fsp.writeFile(output,'',{flag:'wx',mode:0o600});position+=item.size;}}finally{await input.close();await fsp.rm(plain,{force:true});}
 const manifest=JSON.parse(await fsp.readFile(path.join(dir,'manifest.json'),'utf8'));if(!Array.isArray(manifest.policies)||manifest.format!=='vulkan-backup'||manifest.version!==1||![13,14,15,16,17,18,19].includes(manifest.schema))throw new Error('Versión de respaldo no compatible.');
 if(!Array.isArray(manifest.files)||new Set(manifest.files.map(f=>f.name)).size!==manifest.files.length||manifest.files.length!==names.size-1)throw new Error('Inventario inconsistente.');
 for(const item of manifest.files)if(!names.has(item.name)||await hashFile(path.join(dir,item.name))!==item.sha256)throw new Error('La integridad de la copia no coincide.');return manifest;
}
async function backup(tmp,out){
 const url=databaseUrl('backup'),db=await client(url);let locked=false;
 try{
  await db.query('SELECT pg_advisory_lock(81641)');await db.query('SELECT pg_advisory_lock(81642)');locked=true;
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
  if((await db.query("SELECT 1 FROM vulkan_game.encounters WHERE state<>'ended' LIMIT 1")).rowCount)throw new Error('Finaliza todas las sesiones antes de la copia manual.');
  if((await db.query("SELECT 1 FROM vulkan_game.portraits WHERE state NOT IN('ready','deleted') UNION ALL SELECT 1 FROM vulkan_game.campaign_images WHERE state NOT IN('ready','deleted') LIMIT 1")).rowCount)throw new Error('Resuelve cargas o borrados pendientes antes de respaldar.');
  const schema=Number((await db.query('SELECT max(version) AS n FROM vulkan_game.schema_versions')).rows[0].n);if(schema!==19)throw new Error('Esta herramienta requiere SQL 019.');
  const snapshot=(await db.query('SELECT pg_export_snapshot() AS id')).rows[0].id;
  await pg('pg_dump',['--format=custom','--schema=vulkan_auth','--schema=vulkan_game','--no-owner',`--snapshot=${snapshot}`,'--exclude-table-data=vulkan_auth.sessions','--exclude-table-data=vulkan_auth.access_sessions','--exclude-table-data=vulkan_auth.links','--exclude-table-data=vulkan_auth.rate_limits',`--file=${path.join(tmp,'database.dump')}`],url,tmp);
  const images=(await db.query("SELECT 'vulkan-portraits' AS bucket,owner_id AS scope,id FROM vulkan_game.portraits WHERE state='ready' UNION ALL SELECT 'vulkan-campaign-images',campaign_id,id FROM vulkan_game.campaign_images WHERE state='ready'")).rows;
  const files=['database.dump'];for(const image of images){const name=`media/${image.bucket}/${image.scope}/${image.id}.webp`,output=path.join(tmp,name);await fsp.mkdir(path.dirname(output),{recursive:true,mode:0o700});const bytes=Buffer.from(await(await storage(`object/authenticated/${name.slice(6)}`,'GET')).arrayBuffer());await fsp.writeFile(output,bytes,{mode:0o600});files.push(name);console.log(`Imagen ${files.length-1}/${images.length}`);}
  const policies=(await db.query("SELECT policyname,permissive,cmd,roles,qual,with_check FROM pg_policies WHERE schemaname='realtime' AND tablename='messages' AND policyname LIKE 'vulkan_%'")).rows;
  const manifest={format:'vulkan-backup',version:1,app:require('../package.json').version,schema,createdAt:new Date().toISOString(),source:new URL(process.env.SUPABASE_URL).origin,policies,files:[]};
  for(const name of files)manifest.files.push({name,sha256:await hashFile(path.join(tmp,name))});await fsp.writeFile(path.join(tmp,'manifest.json'),JSON.stringify(manifest),{mode:0o600});
  await db.query('COMMIT');await pack(tmp,[...files,'manifest.json'],out);
 }finally{if(locked){await db.query('ROLLBACK').catch(()=>{});await db.query('SELECT pg_advisory_unlock_all()').catch(()=>{});}await db.end();}
}
async function restore(tmp,manifest){
 if(process.env.VULKAN_RESTORE_ISOLATED!=='YES'||new URL(process.env.SUPABASE_URL).origin===manifest.source)throw new Error('Solo se restaura en otro proyecto aislado con VULKAN_RESTORE_ISOLATED=YES.');
 const url=databaseUrl('restore'),db=await client(url);try{
  if((await db.query("SELECT to_regnamespace('vulkan_auth') AS a,to_regnamespace('vulkan_game') AS g")).rows.some(r=>r.a||r.g))throw new Error('El destino ya tiene esquemas Vulkan. Se requiere un proyecto vacío.');
  for(const bucket of ['vulkan-portraits','vulkan-campaign-images']){const buckets=await(await storage('bucket','GET')).json();const exists=buckets.find(b=>b.id===bucket);if(exists){if(exists.public)throw new Error('El bucket de destino no es privado.');const list=await(await storage(`object/list/${bucket}`,'POST',{prefix:'',limit:1})).json();if(list.length)throw new Error('El bucket de destino no está vacío.');}else await storage('bucket','POST',{id:bucket,name:bucket,public:false,file_size_limit:bucket==='vulkan-portraits'?2000000:8000000,allowed_mime_types:['image/webp']});}
  await db.query("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='vulkan_app') THEN CREATE ROLE vulkan_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS; END IF; END $$;");
  const role=(await db.query("SELECT rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname='vulkan_app'")).rows[0];if(role&&(role.rolsuper||role.rolcreatedb||role.rolcreaterole||role.rolbypassrls))throw new Error('El rol de destino vulkan_app tiene privilegios no permitidos.');
  await pg('pg_restore',['--single-transaction','--no-owner',path.join(tmp,'database.dump')],url,tmp);
  await db.query('BEGIN');await db.query('UPDATE vulkan_auth.users SET auth_version=auth_version+1');await db.query('DELETE FROM vulkan_auth.sessions');await db.query('DELETE FROM vulkan_auth.access_sessions');await db.query('DELETE FROM vulkan_auth.links');await db.query('DELETE FROM vulkan_game.chat_typing');await db.query('DELETE FROM vulkan_game.receipts');
  // Realtime policies live outside the two private application schemas.
  for(const policy of manifest.policies){if(!/^vulkan_[a-z_]+$/.test(policy.policyname)||!['SELECT','INSERT'].includes(policy.cmd))throw new Error('Política no reconocida.');await db.query(`CREATE POLICY "${policy.policyname}" ON realtime.messages AS ${policy.permissive==='PERMISSIVE'?'PERMISSIVE':'RESTRICTIVE'} FOR ${policy.cmd} TO authenticated ${policy.qual?`USING (${policy.qual})`:''} ${policy.with_check?`WITH CHECK (${policy.with_check})`:''}`);}
  await db.query('COMMIT');
  for(const item of manifest.files.filter(f=>f.name.startsWith('media/'))){const bytes=await fsp.readFile(path.join(tmp,item.name));await storage('object/'+item.name.slice(6),'POST',bytes);const copy=Buffer.from(await(await storage('object/authenticated/'+item.name.slice(6),'GET')).arrayBuffer());if(hex(copy)!==item.sha256)throw new Error('No coincide una imagen restaurada.');}
  console.log('Restauración aislada completa. Valida accesos, permisos, imágenes y Realtime antes de promoverla.');
 }finally{await db.end();}
}
async function main(){
 process.umask(0o077);const mode=process.argv[2],file=process.argv[3];if(!['create','verify','restore'].includes(mode)||!file)throw new Error('Uso: backup.js create|verify|restore /ruta/archivo.vulkan-backup');key();
 const target=path.resolve(file);if(target.startsWith(path.resolve(__dirname,'..')+path.sep))throw new Error('Guarda las copias fuera del proyecto y de Git.');const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'vulkan-backup-'));
 try{if(mode==='create'){await backup(tmp,target);const check=await fsp.mkdtemp(path.join(os.tmpdir(),'vulkan-verify-'));try{await unpack(target,check);}finally{await fsp.rm(check,{recursive:true,force:true});}console.log('Copia cifrada e integridad verificadas. Conserva las tres últimas copias válidas.');}else{const manifest=await unpack(target,tmp);console.log(`Copia ${manifest.createdAt}; esquema ${manifest.schema}; ${manifest.files.length} archivos verificados.`);if(mode==='restore')await restore(tmp,manifest);}}
 finally{await fsp.rm(tmp,{recursive:true,force:true});}
}
module.exports={pack,unpack};
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
