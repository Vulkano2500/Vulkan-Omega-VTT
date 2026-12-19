export function usernameState(value){
 if(typeof value!=='string')return {valid:false,message:'Escribe un nombre de usuario.'};
 const normalized=value.normalize('NFKC').trim();
 if([...normalized].length<3||[...normalized].length>32||!/^[-\p{L}\p{M}\p{N}_.@!#$%&*+ ]+$/u.test(normalized))return {valid:false,normalized,message:'Usa 3–32 caracteres: letras, números, espacios o _ . - @ ! # $ % & * +.'};
 return {valid:true,normalized};
}
export function passwordState(value,repeat){
 if(!value&&!repeat)return {valid:false,status:'idle',percent:0,message:'Escribe y repite tu nueva contraseña.'};
 if([...value].length<12||[...value].length>128||new TextEncoder().encode(value).length>512)return {valid:false,status:'invalid',percent:35,message:'La contraseña debe tener entre 12 y 128 caracteres.'};
 if(!repeat)return {valid:false,status:'pending',percent:50,message:'Repite la contraseña para comprobarla.'};
 if(value!==repeat)return {valid:false,status:'invalid',percent:65,message:'Las contraseñas no coinciden.'};
 return {valid:true,status:'valid',percent:100,message:'Las contraseñas coinciden.'};
}
