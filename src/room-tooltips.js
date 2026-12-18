// Portal outside the scrollable rail: labels stay visible without widening it.
export function roomTooltips(container,selector='.room-tool'){
 const tooltip=document.createElement('div');tooltip.className='room-tooltip';
 tooltip.id=`room-tooltip-${crypto.randomUUID()}`;tooltip.setAttribute('role','tooltip');
 document.body.append(tooltip);let active=null,oldTitle=null,oldDescription=null;
 function hide(){
  tooltip.classList.remove('is-visible');
  if(active){if(oldTitle!==null)active.setAttribute('title',oldTitle);if(oldDescription===null)active.removeAttribute('aria-describedby');else active.setAttribute('aria-describedby',oldDescription);}
  active=null;
 }
 function show(button){
  if(!button||button.disabled)return;
  if(active!==button){hide();active=button;oldTitle=button.getAttribute('title');oldDescription=button.getAttribute('aria-describedby');}
  button.removeAttribute('title');tooltip.textContent=button.getAttribute('aria-label')||oldTitle||'';
  button.setAttribute('aria-describedby',[oldDescription,tooltip.id].filter(Boolean).join(' '));
  const rect=button.getBoundingClientRect(),width=tooltip.offsetWidth,height=tooltip.offsetHeight;
  const left=Math.max(8,rect.left-width-12),top=Math.max(8,Math.min(innerHeight-height-8,rect.top+(rect.height-height)/2));
  tooltip.style.left=`${left}px`;tooltip.style.top=`${top}px`;tooltip.classList.add('is-visible');
 }
 function over(event){const button=event.target.closest(selector);if(button)show(button);else hide();}
 function out(event){if(active&&!active.contains(event.relatedTarget))hide();}
 function key(event){if(event.key==='Escape')hide();}
 container.addEventListener('pointerover',over);container.addEventListener('focusin',over);
 container.addEventListener('pointerout',out);container.addEventListener('focusout',out);
 container.addEventListener('click',hide);container.addEventListener('scroll',hide,true);
 document.addEventListener('keydown',key);window.addEventListener('resize',hide);
 return ()=>{hide();tooltip.remove();container.removeEventListener('pointerover',over);container.removeEventListener('focusin',over);container.removeEventListener('pointerout',out);container.removeEventListener('focusout',out);container.removeEventListener('click',hide);container.removeEventListener('scroll',hide,true);document.removeEventListener('keydown',key);window.removeEventListener('resize',hide);};
}
