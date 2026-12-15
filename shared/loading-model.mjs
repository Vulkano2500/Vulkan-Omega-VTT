export function loadingTracker(onChange) {
  const tasks=new Map();let next=0;
  function emit(){onChange({busy:tasks.size>0,label:[...tasks.values()].at(-1)||''});}
  return label=>{
    const id=++next;tasks.set(id,label);emit();
    return ()=>{if(tasks.delete(id))emit();};
  };
}
export function foregroundRequest(path,body,options={}) {
  if(options.background || options.keepalive)return false;
  if(options.foreground)return true;
  return !/^\/auth\/(session|activity)(?:\?|$)/.test(path) && !/^\/game\/access(?:\?|$)/.test(path)
    && !(/\/encounter\/presence$/.test(path) && body?.action==='heartbeat');
}
