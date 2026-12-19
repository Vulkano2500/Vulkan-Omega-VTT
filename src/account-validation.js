import {usernameState,passwordState} from '../shared/account-validation.mjs';
export function usernameAvailability(input,feedback,{api,token=()=>null,isActive=()=>true,onChange=()=>{}}){
 let timer=null,sequence=0,disposed=false,lastValue=input.value,state={status:'idle',available:false};
 feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.id||=`username-state-${crypto.randomUUID()}`;input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),feedback.id].filter(Boolean).join(' '));
 function publish(next){state=next;feedback.textContent=next.message||'';feedback.dataset.state=next.status;feedback.hidden=!isActive();feedback.setAttribute('aria-busy',String(next.status==='checking'));input.setAttribute('aria-invalid',String(['invalid','taken'].includes(next.status)));onChange(state);return state;}
 async function checkNow(){clearTimeout(timer);lastValue=input.value;const request=++sequence,value=input.value,local=usernameState(value);
  if(disposed||!isActive())return publish({status:'idle',available:false});
  if(!local.valid)return publish({status:value?'invalid':'idle',available:false,normalized:local.normalized,message:local.message});
  publish({status:'checking',available:false,normalized:local.normalized,message:'Comprobando disponibilidad…'});
  try{const registrationToken=token();const result=await api('/auth/username-availability',{username:value,...(registrationToken?{token:registrationToken}:{})},undefined,{background:true});
   if(disposed||request!==sequence||input.value!==value||!isActive())return {status:'stale',available:false};
   return publish({status:result.available?'available':'taken',available:result.available===true,normalized:result.username,message:result.available?'Nombre de usuario disponible.':'Ese nombre de usuario ya está ocupado.'});
  }catch(error){if(disposed||request!==sequence)return {status:'stale',available:false};return publish({status:'invalid',available:false,message:error.message||'No se pudo comprobar el nombre. Vuelve a intentarlo.'});}
 }
 function refresh(){clearTimeout(timer);lastValue=input.value;++sequence;const local=usernameState(input.value);publish({status:isActive()&&input.value&&!local.valid?'invalid':'idle',available:false,normalized:local.normalized,message:isActive()?(local.valid?'Esperando comprobación…':local.message):''});if(!disposed&&isActive()&&local.valid)timer=setTimeout(()=>void checkNow(),400);}
 function changed(){if(input.value!==lastValue)refresh();}
 input.addEventListener('input',refresh);input.addEventListener('change',changed);
 return {refresh,checkNow,state:()=>state,destroy(){disposed=true;++sequence;clearTimeout(timer);input.removeEventListener('input',refresh);input.removeEventListener('change',changed);}};
}
export function passwordMatch(parent,first,repeat,{isActive=()=>true,onChange=()=>{}}={}){
 const root=document.createElement('div');root.className='password-match';const bar=document.createElement('div');bar.className='password-match-track';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Coincidencia de contraseñas');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');const fill=document.createElement('span');bar.append(fill);const feedback=document.createElement('p');feedback.className='validation-feedback';feedback.id=`password-match-${crypto.randomUUID()}`;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');repeat.setAttribute('aria-describedby',feedback.id);root.append(bar,feedback);parent.append(root);let state=passwordState(first.value,repeat.value);
 function refresh(){state=passwordState(first.value,repeat.value);root.hidden=!isActive();root.dataset.state=state.status;feedback.dataset.state=state.status;feedback.textContent=state.message;fill.style.width=`${state.percent}%`;bar.setAttribute('aria-valuenow',String(state.percent));bar.setAttribute('aria-valuetext',state.message);repeat.setAttribute('aria-invalid',String(Boolean(repeat.value)&&!state.valid));onChange(state);return state;}
 first.addEventListener('input',refresh);repeat.addEventListener('input',refresh);first.addEventListener('change',refresh);repeat.addEventListener('change',refresh);
 return {refresh,valid:()=>state.valid,destroy(){first.removeEventListener('input',refresh);repeat.removeEventListener('input',refresh);first.removeEventListener('change',refresh);repeat.removeEventListener('change',refresh);root.remove();}};
}
