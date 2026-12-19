import {mediaLibrary} from './media-library.js';
import {imageProgress} from './feedback.js';
import {chatIcon} from './chat-icons.js';
import {deleteButton} from './card-actions.js';
function el(tag,text,className) {
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;
}
function button(text,action) {const node=el('button',text,'secondary');node.type='button';node.addEventListener('click',action);return node;}
export function portraitImage(id,alt='Retrato del personaje',className='portrait-preview') {
  const image=el('img',undefined,className);image.src=`/api/game/portraits/${id}`;image.alt=alt;image.loading='lazy';image.width=256;image.height=256;return image;
}
export function portraitPicker(parent,{api,onError=()=>{},initial=null,onChange=async()=>{},uploadPath='/game/portraits/upload',imageSource=id=>`/api/game/portraits/${id}`,personalLibrary=true,outputSize=1024,profileMode=false,onProgress=null,onStatus=()=>{}}) {
  let value=initial,working=false,disposed=false,dialog=null,bitmap=null,automatic=null,automaticPreview=null,automaticId=null;
  const root=el('div',undefined,`portrait-picker${profileMode?' profile-avatar-picker':''}`);parent.append(root);
  const preview=el('div',undefined,'portrait-drop');root.append(preview);const imageState=imageProgress(preview);
  const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;root.append(file);
  const feedback=el('p','','note');feedback.setAttribute('role','status');root.append(feedback);
  const ownCampaign=/^\/game\/campaign-images\/([^/]+)\/upload/.exec(uploadPath)?.[1];
  const library=mediaLibrary({api,onError,isSelected:item=>item.id===value,canChoose:item=>ownCampaign?item.scope==='campaign'&&item.campaign_id===ownCampaign:item.scope==='personal',onChoose:async item=>{if(working||dialog)throw new Error('Termina primero la carga o el recorte.');working=true;try{await onChange(item.id);if(!disposed){automatic=null;automaticId=null;retryAutomatic.hidden=true;value=item.id;render();}}finally{working=false;}}});root.append(library.button);
  const fail=async error=>{if(disposed)return;feedback.textContent=error.message;feedback.dataset.state='error';onStatus('error',error.message);await onError(error);};
  function render() {
    if(automaticPreview){URL.revokeObjectURL(automaticPreview);automaticPreview=null;}
    preview.replaceChildren();if(value){const image=el('img',undefined,'portrait-preview');image.src=imageSource(value);image.alt='Retrato elegido';preview.append(image);}
    {preview.classList.toggle('has-image',Boolean(value));const overlay=el('span',undefined,'profile-avatar-overlay');const icon=chatIcon(el('span',undefined,'profile-upload-icon'),'upload');overlay.append(icon,el('span','Arrastre su imagen aquí o Haga clic para subirla'));preview.append(overlay);}clear.hidden=!value&&!automatic;preview.append(clear);
  }
  {preview.tabIndex=0;preview.setAttribute('role','button');preview.setAttribute('aria-label','Subir o cambiar retrato');preview.addEventListener('click',event=>{if(event.target.closest('.portrait-clear'))return;if(!working&&!dialog)file.click();});preview.addEventListener('keydown',event=>{if(event.target.closest('.portrait-clear'))return;if(event.key==='Enter'||event.key===' '){event.preventDefault();if(!working&&!dialog)file.click();}});}
  const clear=deleteButton('retrato seleccionado',async()=>{
    if(working||dialog)return;working=true;try{await onChange(null);if(automaticId&&automaticId===value)await api(`/game/portraits/${automaticId}/delete`,{},crypto.randomUUID());if(disposed)return;automaticId=null;value=null;automatic=null;retryAutomatic.hidden=true;imageState.hide();render();feedback.textContent='Retrato retirado. Haz clic en el área para elegir otro. Las imágenes guardadas sin uso se pueden eliminar desde Gestionar retratos.';}catch(error){await fail(error);}finally{working=false;}
  });clear.classList.add('portrait-clear');clear.addEventListener('click',event=>event.stopPropagation());clear.title='Quitar retrato y elegir otro';
  const retryAutomatic=button('Reintentar retrato importado',()=>void sendAutomatic());retryAutomatic.hidden=true;root.append(retryAutomatic);
  async function sendAutomatic(){if(!automatic||working||disposed)return;working=true;retryAutomatic.disabled=true;const item=automatic;
    try{imageState.update({percent:40,stage:'Subida del retrato importado',message:'Subiendo retrato del JSON'});const result=await api(uploadPath,item.blob,item.id,{onUploadProgress:e=>{if(!disposed)imageState.update({percent:e.total?40+50*Math.min(1,e.loaded/e.total):40,stage:'Subida del retrato importado',message:'Subiendo retrato del JSON'});}});if(disposed)return;if(automatic!==item)return;await onChange(result.id);value=result.id;automaticId=result.id;automatic=null;render();retryAutomatic.hidden=true;imageState.complete();}
    catch(error){if(!disposed){imageState.fail(error);retryAutomatic.hidden=false;await fail(error);}}finally{working=false;retryAutomatic.disabled=false;}
  }
  const choose=async(source,automatically=false)=>{
    if(working||disposed||dialog)return;
    if(!['image/jpeg','image/png','image/webp'].includes(source?.type)||source.size>(automatically?16000000:8000000)) {imageState.fail(new Error('Selecciona JPG, PNG o WebP de hasta 8 MB.'));feedback.textContent='Selecciona JPG, PNG o WebP de hasta 8 MB.';feedback.dataset.state='error';onStatus('error',feedback.textContent);return;}
    if(!automatically){automatic=null;retryAutomatic.hidden=true;}working=true;imageState.update({percent:5,stage:'Lectura',message:'Preparando imagen para recortar'});if(profileMode){feedback.textContent='';feedback.dataset.state='neutral';onStatus('editing','Preparando vista previa…');}
    try {
      const decoded=await createImageBitmap(source,{imageOrientation:'from-image'});
      if(disposed){decoded.close();return;}
      if(decoded.width>8192||decoded.height>8192){decoded.close();throw new Error('La imagen original no puede superar 8192 píxeles por lado.');}
      if(automatically){imageState.update({percent:25,stage:'Optimización del retrato',message:'Recortando y optimizando retrato del JSON'});const canvas=el('canvas'),side=Math.min(decoded.width,decoded.height);canvas.width=canvas.height=outputSize;canvas.getContext('2d').drawImage(decoded,(decoded.width-side)/2,(decoded.height-side)/2,side,side,0,0,outputSize,outputSize);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));decoded.close();if(disposed)return;if(!blob||blob.size>2000000)throw new Error('El retrato no pudo optimizarse a 2 MB.');automatic={blob,id:crypto.randomUUID()};if(automaticPreview)URL.revokeObjectURL(automaticPreview);const url=automaticPreview=URL.createObjectURL(blob),image=el('img',undefined,'portrait-preview');image.src=url;image.alt='Retrato del JSON';image.addEventListener('load',()=>{URL.revokeObjectURL(url);if(automaticPreview===url)automaticPreview=null;},{once:true});preview.replaceChildren(image);preview.append(clear);clear.hidden=false;preview.classList.add('has-image');working=false;await sendAutomatic();return;}
      imageState.hide();bitmap=decoded;onStatus('editing','Ajusta el recorte antes de subir la imagen.');openEditor();
    }catch(error){imageState.fail(error);await fail(error);}finally{working=false;file.value='';}
  };
  file.addEventListener('change',()=>{if(file.files[0])void choose(file.files[0]);});
  preview.addEventListener('dragover',event=>{event.preventDefault();preview.classList.add('is-dragging');});
  preview.addEventListener('dragleave',()=>preview.classList.remove('is-dragging'));
  preview.addEventListener('drop',event=>{event.preventDefault();preview.classList.remove('is-dragging');if(event.dataTransfer.files[0])void choose(event.dataTransfer.files[0]);});
  function closeEditor(reason='cancelled') {
    imageState.hide();if(dialog){dialog.close();dialog.remove();dialog=null;}bitmap?.close();bitmap=null;if(!disposed)onStatus(reason,reason==='success'?'Imagen de perfil guardada correctamente.':'Edición cancelada.');
  }
  function openEditor() {
    dialog=el('dialog',undefined,'portrait-editor glass');dialog.setAttribute('aria-labelledby','portrait-editor-title');
    const title=el('h2','Encuadra el retrato');title.id='portrait-editor-title';dialog.append(title,el('p','Arrastra la imagen o usa los controles. Solo se guardará el recorte cuadrado.','note'));
    const canvas=el('canvas');canvas.width=512;canvas.height=512;canvas.setAttribute('aria-label','Vista previa del recorte cuadrado');const cropArea=el('div',undefined,'portrait-crop-progress');cropArea.append(canvas);dialog.append(cropArea);const cropState=imageProgress(cropArea);
    const sliders={};
    for(const [key,label,min,max,initial] of [['zoom','Zoom',1,3,1],['x','Posición horizontal',-1,1,0],['y','Posición vertical',-1,1,0]]) {
      const caption=el('label',label);const input=el('input');input.type='range';input.min=min;input.max=max;input.step=.01;input.value=initial;caption.append(input);dialog.append(caption);sliders[key]=input;input.addEventListener('input',draw);
    }
    const status=el('p','','note');status.setAttribute('role','status');const uploadProgress=el('progress',undefined,'avatar-upload-progress');uploadProgress.max=100;uploadProgress.hidden=true;uploadProgress.setAttribute('aria-label','Subiendo imagen');dialog.append(uploadProgress,status);
    let pendingBlob=null,operation=null,uploadedId=null;
    function rect() {
      const side=Math.min(bitmap.width,bitmap.height)/Number(sliders.zoom.value);
      return {side,x:(bitmap.width-side)/2*(1+Number(sliders.x.value)),y:(bitmap.height-side)/2*(1+Number(sliders.y.value))};
    }
    function draw() {
      if(!bitmap)return;const {side,x,y}=rect();const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,512);ctx.drawImage(bitmap,x,y,side,side,0,0,512,512);
    }
    let pointer=null;
    canvas.addEventListener('pointerdown',event=>{if(pendingBlob||working)return;pointer={x:event.clientX,y:event.clientY};canvas.setPointerCapture(event.pointerId);});
    canvas.addEventListener('pointerup',()=>{pointer=null;});canvas.addEventListener('pointercancel',()=>{pointer=null;});
    canvas.addEventListener('pointermove',event=>{
      if(!pointer||!bitmap)return;const {side}=rect();const width=canvas.getBoundingClientRect().width;
      for(const [key,dimension,delta] of [['x',bitmap.width,event.clientX-pointer.x],['y',bitmap.height,event.clientY-pointer.y]]) {
        if(dimension>side)sliders[key].value=Math.max(-1,Math.min(1,Number(sliders[key].value)-2*delta/width*side/(dimension-side)));
      }
      pointer={x:event.clientX,y:event.clientY};draw();
    });
    const controls=el('div',undefined,'actions');dialog.append(controls);
    const cancel=button('Cancelar',()=>{if(!working)closeEditor();});
    const apply=button('Guardar recorte',async()=>{
      if(working)return;working=true;apply.disabled=true;cancel.disabled=true;Object.values(sliders).forEach(input=>input.disabled=true);status.textContent='Guardando retrato…';cropState.update({percent:20,stage:'Optimización del recorte',message:'Optimizando recorte'});
      try {
        if(!pendingBlob) {
          const output=el('canvas');output.width=outputSize;output.height=outputSize;const {side,x,y}=rect();output.getContext('2d').drawImage(bitmap,x,y,side,side,0,0,outputSize,outputSize);
          pendingBlob=await new Promise(resolve=>output.toBlob(resolve,'image/webp',.88));operation=crypto.randomUUID();
          if(!pendingBlob||pendingBlob.type!=='image/webp'||pendingBlob.size>2000000){pendingBlob=null;throw new Error('No se pudo generar el recorte WebP de hasta 2 MB.');}
        }
        if(!uploadedId){onStatus('uploading','Subiendo imagen…');if(onProgress){uploadProgress.hidden=false;uploadProgress.value=0;onProgress({loaded:0,total:pendingBlob.size});}
          cropState.update({percent:40,stage:'Subida del retrato',message:'Subiendo retrato'});
          uploadedId=(await api(uploadPath,pendingBlob,operation,{onUploadProgress:event=>{cropState.update({percent:event.total?40+50*Math.min(1,event.loaded/event.total):40,stage:'Subida del retrato',message:event.total&&event.loaded>=event.total?'Archivo enviado; esperando confirmación':'Subiendo retrato'});if(disposed)return;onProgress?.(event);if(event.total)uploadProgress.value=Math.min(100,event.loaded/event.total*100);else uploadProgress.removeAttribute('value');status.textContent=event.total&&event.loaded>=event.total?'Imagen enviada. Esperando confirmación…':'Subiendo imagen…';}})).id;
        }
        cropState.update({percent:95,stage:'Guardar vínculo',message:'Guardando imagen en la ficha o perfil'});onStatus('saving','Guardando imagen en tu perfil…');
        if(disposed)return;
        await onChange(uploadedId);if(disposed)return;
        automaticId=null;value=uploadedId;render();feedback.textContent=profileMode?'Imagen de perfil guardada correctamente.':'Retrato guardado. Se utilizará el recorte elegido.';feedback.dataset.state='success';closeEditor('success');imageState.complete();
      }catch(error){if(!disposed){cropState.fail(error);status.textContent=error.message+' Puedes reintentar el mismo recorte.';status.dataset.state='error';feedback.textContent=status.textContent;feedback.dataset.state='error';onStatus('error',status.textContent);apply.textContent='Reintentar';await onError(error);}}
      finally{working=false;apply.disabled=false;cancel.disabled=false;if(!pendingBlob)Object.values(sliders).forEach(input=>input.disabled=false);}
    });apply.className='primary';controls.append(cancel,apply);
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!working)closeEditor();});document.body.append(dialog);draw();dialog.showModal();
  }
  render();
  return {openFile:choose,prepareFile:source=>choose(source,true),value:()=>value,busy:()=>working||Boolean(dialog)||Boolean(automatic),destroy(){disposed=true;if(automaticPreview)URL.revokeObjectURL(automaticPreview);automaticPreview=null;library.destroy();automatic=null;closeEditor();}};
}
