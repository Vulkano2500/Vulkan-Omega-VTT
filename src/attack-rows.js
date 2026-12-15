export function formatAttacks(rows = []) {
  return rows.map(row => [row.name,row.bonus,row.damage].filter(Boolean).join(' · ')).join('\n');
}
export function attackRows(parent, initial = [], disabled = false) {
  const holder=document.createElement('div'); holder.className='attack-rows'; parent.append(holder);
  const value=document.createElement('input'); value.type='hidden'; value.value=JSON.stringify(initial); parent.append(value);
  const rows=[];
  function append(row={name:'',bonus:'',damage:''}) {
    const line=document.createElement('div'); line.className='paper-attack-row'; holder.append(line);
    const inputs={};
    for(const [key,title,max] of [['name','Nombre',120],['bonus','Bonif.',40],['damage','Daño / tipo',120]]) {
      const label=document.createElement('label'); label.textContent=title;
      const input=document.createElement('input'); input.type='text'; input.maxLength=max; input.value=row[key]; input.disabled=disabled;
      label.append(input); line.append(label); inputs[key]=input;
      input.addEventListener('input',()=>{
        const data=rows.map(controls=>Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.value])));
        value.value=JSON.stringify(data.filter(row=>Object.values(row).some(v=>v.trim())));
        if(Object.values(data.at(-1)).some(v=>v.trim())) append();
        value.dispatchEvent(new Event('input',{bubbles:true}));
      });
    }
    rows.push(inputs);
  }
  initial.forEach(append);
  while(rows.length<3 || (rows.length===initial.length && initial.length)) append();
  return value;
}
