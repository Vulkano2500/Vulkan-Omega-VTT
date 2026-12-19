import {imageProgress} from './feedback.js';
import {chatIcon} from './chat-icons.js';
// Misma zona interactiva para galerías, portadas, mapas y retratos; sin botones anidados.
export function imageDrop(file,{label='Arrastre su imagen aquí o Haga clic para subirla'}={}){
 const area=document.createElement('div');area.className='image-drop';area.tabIndex=0;area.setAttribute('role','button');area.setAttribute('aria-label',label);
 const image=document.createElement('img');image.alt='Imagen seleccionada';image.hidden=true;
 const overlay=document.createElement('span');overlay.className='profile-avatar-overlay';const icon=chatIcon(document.createElement('span'),'upload');icon.className='profile-upload-icon';const text=document.createElement('span');text.textContent=label;overlay.append(icon,text);file.hidden=true;area.append(image,overlay,file);
 function open(){if(!file.matches(':disabled'))file.click();}
 area.addEventListener('click',e=>{if(e.target!==file){e.preventDefault();open();}});area.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
 area.addEventListener('dragover',e=>{e.preventDefault();area.classList.add('is-dragging');});area.addEventListener('dragleave',()=>area.classList.remove('is-dragging'));
 area.addEventListener('drop',e=>{e.preventDefault();area.classList.remove('is-dragging');if(file.matches(':disabled')||!e.dataTransfer.files.length)return;file.files=e.dataTransfer.files;file.dispatchEvent(new Event('change'));});
 return {element:area,progress:imageProgress(area),preview(url){image.hidden=!url;area.classList.toggle('has-image',Boolean(url));if(url)image.src=url;else image.removeAttribute('src');}};
}
