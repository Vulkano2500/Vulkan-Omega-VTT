import fields from './sheet.json' with {type:'json'};
const forbidden=new Set(['__proto__','constructor','prototype']);
export function safeObject(value,depth=0){
 if(depth>12)throw new Error('El JSON tiene demasiados niveles.');
 if(value&&typeof value==='object')for(const [key,item] of Object.entries(value)){if(forbidden.has(key))throw new Error('El JSON contiene claves no admitidas.');safeObject(item,depth+1);}
 return value;
}
export function stripMedia(value){
 safeObject(value);if(typeof value==='string'&&/^data:image\//.test(value))return '[imagen separada]';if(Array.isArray(value))return value.map(stripMedia);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,['image','appearance_image','map','portrait'].includes(key)&&typeof item==='string'? '[imagen separada]':stripMedia(item)]));
 return value;
}
export function reviewCharacter(raw){
 safeObject(raw);if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('La ficha debe ser un objeto JSON.');
 const partial=Boolean(raw.playerInfo);if(raw.playerInfo){const token=raw.playerInfo.characterToken;if(!token)throw new Error('La partida de jugador no contiene una ficha propia.');raw={...token,hp:{current:token.hpCurrent,max:token.hpMax}};}
 const source=raw.sheet&&typeof raw.sheet==='object'&&!Array.isArray(raw.sheet)?raw.sheet:raw;
 const warnings=[],sheet={};
 const aliases={char_name:raw.name,hp_current:raw.hp?.current??raw.hpCurrent,hp_max:raw.hp?.max??raw.hpMax,hp_temp:raw.hp?.temp,level:raw.level,race:raw.race,class_level:raw.class_level,ac:raw.ac,speed:raw.speed,background:raw.background,alignment:raw.alignment};
 for(const [,key,label,type,min,max,initial] of fields){
  let value=source[key]??aliases[key];if(['hp_current','hp_max','hp_temp'].includes(key)&&aliases[key]!==undefined&&aliases[key]!==null)value=aliases[key];
  if(type==='attacks')continue;
  if(type==='number'){
   if(value===undefined||value===null||value===''){sheet[key]=initial;continue;}
   if(typeof value==='string'&&!/^-?\d+$/.test(value.trim()))throw new Error(`${label}: el valor antiguo no es un entero.`);
   const number=Number(value);if(!Number.isSafeInteger(number)||number<min||number>max)throw new Error(`${label}: revisa el rango ${min}–${max} antes de importar.`);sheet[key]=number;
  }else if(type==='boolean'){
   if(value===undefined||value===null||value==='')value=false;
   if(![true,false,'true','false',0,1].includes(value))throw new Error(`${label}: marca de competencia no válida.`);sheet[key]=value===true||value==='true'||value===1;
  }else{
   value=value===undefined||value===null?'':String(value);if(value.length>min)throw new Error(`${label}: supera ${min} caracteres; no se recorta automáticamente.`);sheet[key]=value;
  }
 }
 sheet.char_name=String(raw.name||source.char_name||'').trim();if(!sheet.char_name)throw new Error('Falta el nombre del personaje.');
 if(Object.keys(source).some(key=>/^atk\d+_/.test(key)&&Number(key.match(/\d+/)[0])>100))throw new Error('Hay más de 100 ataques; revisa el archivo antes de importar.');
 const attacks=Array.isArray(source.attacks)?source.attacks:Array.from({length:100},(_,index)=>{const n=index+1;return {name:source[`atk${n}_name`]??'',bonus:source[`atk${n}_bonus`]??'',damage:source[`atk${n}_dmg`]??''};});
 sheet.attacks=attacks.map(row=>({name:String(row.name??''),bonus:String(row.bonus??''),damage:String(row.damage??row.dmg??'')})).filter(row=>Object.values(row).some(v=>v.trim()));
 const known=new Set(fields.map(f=>f[1]));for(const key of Object.keys(source))if(!known.has(key)&&!/^atk\d+_(name|bonus|dmg)$/.test(key)&&!['appearance_image','char_name_2','char_name_3'].includes(key))warnings.push(`Campo adicional conservado en el registro de importación: ${key}.`);
 if(partial)warnings.push('La partida de jugador es parcial: no es un respaldo completo del GM.');
 const image=raw.image||source.appearance_image||null;
 if(image!=='[imagen separada]'&&image&&!/^data:image\/(png|jpeg|webp);base64,/.test(image))warnings.push('El retrato es una referencia externa: no se descargará automáticamente. Puedes subirlo tú.');
 if(sheet.hp_current>sheet.hp_max)throw new Error('Los PG actuales superan los máximos. Revisa el JSON antes de importar.');
 return {sheet,warnings,image};
}
export function tableSource(raw){safeObject(raw);if(raw.format==='vulkan-table'&&raw.version===1)return raw;return raw.gameState?{...raw.gameState,partial:true}:raw;}

export function legacyMarks(raw){
 if(raw.marks)return raw.marks;
 const color=value=>['#ef6547','#f4cf86','#70b4fa','#75dca6','#bc92ff','#f4eee6'].includes(value)?value:'#70b4fa';
 const marks=(raw.drawnLines||[]).map(line=>({kind:'draw',data:{type:'freehand',points:line.points,color:color(line.color),width:Math.min(30,Math.max(1,Number(line.width)||4)),angle:60}}));
 for(const shape of raw.shapes||[]){
  let points;if(shape.type==='circle')points=[{x:shape.cx,y:shape.cy},{x:shape.cx+shape.r,y:shape.cy}];
  else if(['square','rectangle'].includes(shape.type))points=[{x:shape.x,y:shape.y},{x:shape.x+shape.w,y:shape.y+shape.h}];
  else if(shape.type==='triangle'&&shape.points)points=[{x:Math.min(...shape.points.map(p=>p.x)),y:Math.min(...shape.points.map(p=>p.y))},{x:Math.max(...shape.points.map(p=>p.x)),y:Math.max(...shape.points.map(p=>p.y))}];
  else throw new Error('Hay una forma antigua desconocida. Revísala antes de importar.');
  marks.push({kind:'draw',data:{type:shape.type,points,color:color(shape.color),width:Math.min(30,Math.max(1,Number(shape.strokeWidth)||4)),angle:60}});
 }
 for(const fog of raw.fogRegions||[]){
  if(!['reveal','cover','erase','hide','show'].includes(fog.op))throw new Error('Operación de niebla antigua desconocida.');
  const diameter=Number(fog.r)*2;if(diameter>512)throw new Error('Un pincel de niebla antiguo supera 512 px. Ajusta el archivo antes de importar.');
  marks.push({kind:'fog',data:{type:['reveal','erase','show'].includes(fog.op)?'reveal':'cover',points:[{x:fog.cx,y:fog.cy},{x:fog.cx,y:fog.cy}],color:'#f4eee6',width:diameter,angle:60}});
 }
 return marks;
}
