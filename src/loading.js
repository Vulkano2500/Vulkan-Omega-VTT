import {loadingTracker} from '../shared/loading-model.mjs';
function node(tag,className,text){const result=document.createElement(tag);if(className)result.className=className;if(text)result.textContent=text;return result;}
let bar=null,status=null,finishTimer;
export const beginLoading=loadingTracker(({busy,label})=>{
  if(!bar){
    const header=document.querySelector('.brand-bar');if(!header)return;
    bar=node('div','header-progress');bar.hidden=true;bar.setAttribute('role','progressbar');
    bar.setAttribute('aria-label','Cargando');bar.append(node('span','header-progress-line'));header.append(bar);
    status=node('span','sr-only');status.setAttribute('role','status');status.setAttribute('aria-live','polite');header.append(status);
  }
  clearTimeout(finishTimer);
  if(busy){bar.hidden=false;bar.classList.remove('is-complete');bar.setAttribute('aria-label',label||'Cargando');if(status.textContent!==(label||'Cargando…'))status.textContent=label||'Cargando…';}
  else {bar.classList.add('is-complete');status.textContent='Carga terminada.';finishTimer=setTimeout(()=>{bar.hidden=true;},240);}
});
export function pageSkeleton(parent,type='campaigns') {
  const skeleton=node('div',`page-skeleton skeleton-${type}`);skeleton.setAttribute('aria-hidden','true');
  const heading=node('div','skeleton-heading');heading.append(node('span','skeleton-line skeleton-kicker'),node('span','skeleton-line skeleton-title'));
  const columns=node('div','skeleton-columns');
  for(let column=0;column<2;column++) {
    const card=node('div','skeleton-card');card.append(node('span','skeleton-line skeleton-subtitle'));
    for(let row=0;row<(column?3:5);row++)card.append(node('span','skeleton-line'));
    columns.append(card);
  }
  skeleton.append(heading,columns);parent.replaceChildren(skeleton);
}
export function revealContent(parent) {
  parent.classList.remove('page-reveal');
  for(const target of parent.querySelectorAll('h2,h3,h4'))target.dataset.reveal='title';
  for(const target of parent.querySelectorAll('button'))target.dataset.reveal='button';
  for(const image of parent.querySelectorAll('img')) {
    image.dataset.reveal='image';
    if(!image.complete){image.classList.add('image-pending');const done=()=>image.classList.remove('image-pending');image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});}
  }
  for(const target of parent.querySelectorAll('p,label,dt,dd,summary,li,.character-mark:not(img)')) {
    if(!target.querySelector('[data-reveal]'))target.dataset.reveal='body';
  }
  parent.classList.add('page-reveal');
}
