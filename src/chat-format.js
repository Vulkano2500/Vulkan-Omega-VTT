import {chatBlocks} from '../shared/chat-format.mjs';
function inline(parent,tokens) {
 for(const token of tokens){
  if(token.type==='text'){parent.append(document.createTextNode(token.value));continue;}
  const tags={strong:'strong',em:'em',underline:'u',strike:'s',code:'code',link:'a',spoiler:'button',bolditalic:'strong',underlineitalic:'u'};
  const element=document.createElement(tags[token.type]);
  if(token.type==='link'){element.href=token.href;element.target='_blank';element.rel='noopener noreferrer';}
  if(token.type==='spoiler'){
   element.type='button';element.className='chat-spoiler';element.setAttribute('aria-label','Mostrar spoiler');element.setAttribute('aria-expanded','false');
   element.addEventListener('click',event=>{if(!element.classList.contains('revealed'))event.preventDefault();const open=element.classList.toggle('revealed');element.setAttribute('aria-expanded',String(open));if(open)element.removeAttribute('aria-label');else element.setAttribute('aria-label','Mostrar spoiler');});
  }
  if(token.value!==undefined)element.textContent=token.value;
  else if(['bolditalic','underlineitalic'].includes(token.type)){const em=document.createElement('em');inline(em,token.children);element.append(em);}
  else inline(element,token.children);parent.append(element);
 }
}
export function renderChat(parent,text) {
 parent.replaceChildren();for(const block of chatBlocks(text)){
  const tags={paragraph:'p',secondary:'small',quote:'blockquote',codeblock:'pre',ul:'ul',ol:'ol'};
  const element=document.createElement(block.type==='heading'?`h${block.level+3}`:tags[block.type]);
  if(block.type==='codeblock'){const code=document.createElement('code');code.textContent=block.value;element.append(code);}
  else if(block.items)for(const tokens of block.items){const li=document.createElement('li');inline(li,tokens);element.append(li);}
  else inline(element,block.children);parent.append(element);
 }
}
