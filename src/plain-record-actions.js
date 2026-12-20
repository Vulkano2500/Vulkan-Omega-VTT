import {chatIcon} from './chat-icons.js';
// Preserve handlers and names; destructive confirmation buttons keep their text.
export function plainRecordActions(root){
 function enhance(b){if(b.getAttribute('aria-busy')==='true')return;const label=b.getAttribute('aria-label')||b.title||b.textContent.trim(),svg=b.querySelector('svg'),edit=/^Editar(?:\s|$)/i.test(label)||b.classList.contains('profile-edit-name'),remove=b.classList.contains('card-delete')||/^Eliminar\s+\S/i.test(label)||Boolean(svg&&/^Eliminar(?:\s|$)/i.test(label));if(!edit&&!remove)return;if((edit||remove)&&!svg&&b.type!=='submit'){b.setAttribute('aria-label',label);b.title=label;chatIcon(b,edit?'edit':'delete');}if(b.querySelector('svg'))b.classList.add('plain-record-action');}
 function scan(node){if(node.nodeType!==1)return;if(node.matches('button'))enhance(node);for(const b of node.querySelectorAll('button'))enhance(b);}
 const observer=new MutationObserver(records=>{for(const record of records){const button=record.target.nodeType===1?record.target.closest('button'):record.target.parentElement?.closest('button');if(button)enhance(button);for(const node of record.addedNodes)scan(node);}});observer.observe(root,{childList:true,subtree:true});scan(root);return ()=>observer.disconnect();
}
