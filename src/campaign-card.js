import {frameCard} from './card-actions.js';
import options from '../shared/campaign-options.json';
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
export function campaignCard(parent,{name,description='',ruleset='dnd5e-2014',capacity=8,count=0,color=options.defaultColor,gradient=null,cover=null,role='GM',archived=false,onOpen,coverNode=null,sessionState=null,sessionMode=null}){
 const card=el('article',undefined,'campaign-tile');card.style.setProperty('--campaign-color',/^#[0-9a-f]{6}$/i.test(color)?color:options.defaultColor);
 if(Array.isArray(gradient)&&gradient.length>=2&&gradient.length<=3&&gradient.every(c=>/^#[0-9a-f]{6}$/i.test(c)))card.style.setProperty('--campaign-background',`linear-gradient(135deg,${gradient.join(',')})`);
 if(cover){const image=coverNode||el('img',undefined,'campaign-tile-cover');if(image.getAttribute('src')!==cover)image.src=cover;image.alt='';image.loading='lazy';card.append(image);}else card.classList.add('no-cover');
 const body=el('div',undefined,'campaign-tile-body');const title=el('h3',name);title.title=name;const label=options.rulesets.find(item=>item.id===ruleset)?.label||'Reglas no disponibles';
 body.append(title);if(sessionState)body.append(el('span',`${sessionState==='paused'?'Sesión en pausa':'Sesión activa'} · ${sessionMode==='tactical'?'Táctico':'Narrativa'}`,'session-chip'));body.append(el('p',`${role} · ${archived?'Archivada':'Activa'}`,'campaign-tile-status'),el('p',description,'campaign-tile-description'));
 const footer=el('div',undefined,'campaign-tile-footer');footer.append(el('small',`${count}/${capacity} jugadores · ${label}`));body.append(footer);card.append(body);if(onOpen){const open=el('button',undefined,'campaign-card-link');open.type='button';open.setAttribute('aria-label',`Abrir campaña ${name}`);open.addEventListener('click',onOpen);card.append(open);card.classList.add('is-clickable');}parent.append(frameCard(card));return card;
}
