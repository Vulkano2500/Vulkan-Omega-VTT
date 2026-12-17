import {renderChat} from './chat-format.js';
import {campaignImages,imageUrl} from './campaign-images.js';
import {revealContent} from './loading.js';
function el(tag,text,className){const result=document.createElement(tag);if(text!==undefined)result.textContent=text;if(className)result.className=className;return result;}
function button(text,handler,className='secondary'){const result=el('button',text,className);result.type='button';result.addEventListener('click',()=>handler(result));return result;}
function field(parent,label,type='text',max=120){const caption=el('label',label);const control=el(type==='textarea'?'textarea':'input');if(type!=='textarea')control.type=type;control.maxLength=max;caption.append(control);parent.append(caption);return control;}
export function narrativeRoom(parent,{campaign,characters,userId,api,connection,expectedSession,onNavigate,onError,onDraft,onCampaign}){
 let disposed=false,data=null,polling=false,cursor=null,older=null,pending=null,stageKey='',dismissed=null,sceneDirty=false,library=null,scenesLoading=false,scenes=[],nextScene=null,editorId=null,editorVersion=null,selectedImage=null;
 let typingTimer=null,lastTyping=0,typingSequence=0,typingActive=false;const typingId=crypto.randomUUID();const messages=new Map(),nodes=new Map(),dialogs=new Set();
 const root=el('section',undefined,'narrative-room');parent.append(root);
 const backdrop=el('div',undefined,'narrative-backdrop');backdrop.setAttribute('aria-hidden','true');root.append(backdrop);
 const toolbar=el('div',undefined,'narrative-toolbar');const heading=el('div');heading.append(el('p','SALA NARRATIVA','eyebrow'),el('h2',campaign.name));
 const sessionLabel=el('span','','narrative-session');const tools=el('div',undefined,'actions');
 tools.append(button('Campaña',()=>onNavigate({type:'campaign',id:campaign.id})),button('Mi ficha',()=>void showSheet()),button('Dados',()=>{formula.focus();formula.select();}));toolbar.append(heading,sessionLabel,tools);root.append(toolbar);
 const status=el('p','','narrative-status');status.setAttribute('role','status');root.append(status);
 const retry=button('Reintentar la misma operación',()=>void sendPending());retry.hidden=true;root.append(retry);
 const retryLoad=button('Reintentar carga de sala',()=>void refresh(false,!data));retryLoad.hidden=true;root.append(retryLoad);
 const layout=el('div',undefined,'narrative-layout');root.append(layout);
 const chat=el('aside',undefined,'narrative-chat glass');chat.append(el('h3','Crónica de la campaña'));layout.append(chat);
 const olderButton=button('Cargar mensajes anteriores',()=>void refresh(true));olderButton.hidden=true;chat.append(olderButton);
 const log=el('div',undefined,'narrative-chat-log');log.setAttribute('role','log');log.setAttribute('aria-label','Mensajes y tiradas confirmadas');log.setAttribute('aria-live','polite');chat.append(log);
 const typing=el('p','','narrative-typing');typing.setAttribute('role','status');chat.append(typing);
 const composer=el('form',undefined,'narrative-composer');chat.append(composer);
 const audienceLabel=el('label','Audiencia');const audience=el('select');for(const [value,title]of [['campaign','Toda la campaña'],['gm','Privado al GM'],['self','Solo yo']]){const option=el('option',title);option.value=value;audience.append(option);}audienceLabel.append(audience);
 const actorLabel=el('label','Hablar como');const actor=el('select');const userOption=el('option','Mi usuario');userOption.value='';actor.append(userOption);
 for(const character of characters){const option=el('option',character.name);option.value=character.id;actor.append(option);}actorLabel.append(actor);
 const selectors=el('div',undefined,'narrative-composer-options');selectors.append(audienceLabel,actorLabel);composer.append(selectors);
 const text=field(composer,'Mensaje','textarea',4000);text.placeholder='Escribe tu historia… o /roll 1d20+3';text.rows=3;
 const send=el('button','Enviar mensaje','primary');send.type='submit';send.disabled=true;composer.append(send);
 const dice=el('div',undefined,'narrative-dice');const formula=field(dice,'Fórmula de dados','text',160);formula.value='1d20+3';
 const roll=button('Lanzar',()=>void sendRoll(), 'primary');roll.disabled=true;dice.append(roll);composer.append(dice);
 const help=el('details');help.append(el('summary','Formato y dados'),el('p','**negrita**, *cursiva*, __subrayado__, ~~tachado~~, ||spoiler||, `código`, # título, > cita, listas y [enlace](https://…). Bloques: tres acentos graves. Dados: 1d20+3, 2d6, 2d20kh1 (ventaja), 2d20kl1 (desventaja).','note'));chat.append(help);
 const stage=el('section',undefined,'narrative-stage');stage.setAttribute('aria-label','Escena narrativa');layout.append(stage);const sceneTitle=el('h3','Sala narrativa'),sceneText=el('p','Cargando escena…');const sceneHeading=el('div',undefined,'narrative-scene-heading');sceneHeading.append(sceneTitle,sceneText);stage.append(sceneHeading);
 const presentation=el('article',undefined,'narrative-presentation glass');presentation.hidden=true;stage.append(presentation);
 const controls=el('div',undefined,'narrative-stage-controls');const join=button('Entrar a esta sesión',async trigger=>{if(!data?.session)return;trigger.disabled=true;try{await connection.join(campaign.id,data.session.id,campaign.name);applyControls();}finally{trigger.disabled=false;}});
 controls.append(join,button('Gestionar sesión',()=>onNavigate({type:'campaign',id:campaign.id})));stage.append(controls);
 const gm=el('details',undefined,'narrative-gm glass');gm.hidden=true;gm.append(el('summary','Preparación privada del GM'));root.append(gm);
 const editor=el('form',undefined,'narrative-editor');const modeLabel=el('label','Preparar');const mode=el('select');for(const [value,title]of [['scene','Fondo / ubicación'],['presentation','Presentación de lugar o PNJ']]){const option=el('option',title);option.value=value;mode.append(option);}modeLabel.append(mode);editor.append(modeLabel);
 const draftTitle=field(editor,'Título'),draftDescription=field(editor,'Descripción','textarea',4000);const selected=el('div',undefined,'narrative-selected-image');editor.append(selected);
 const editActions=el('div',undefined,'actions');const saveDraft=el('button','Guardar preparación','primary');saveDraft.type='submit';editActions.append(saveDraft,button('Sin imagen',()=>{selectedImage=null;sceneDirty=true;previewSelection();dirty();}),button('Nueva preparación',()=>resetEditor()));editor.append(editActions);const editorFields=el('fieldset',undefined,'narrative-editor-fields');editorFields.append(...editor.childNodes);editor.append(editorFields);gm.append(editor);
 const assetDetails=el('details');assetDetails.append(el('summary','Imágenes de esta campaña'));const assetArea=el('div');assetDetails.append(assetArea);gm.append(assetDetails);
 const historyTitle=el('h4','Escenas y presentaciones guardadas');const history=el('div',undefined,'narrative-scene-list');const loadScenes=button('Cargar anteriores',()=>void getScenes(true));loadScenes.hidden=true;gm.append(historyTitle,history,loadScenes);
 const dismiss=button('Retirar presentación visible',trigger=>void perform(`/campaigns/${campaign.id}/narrative/publish`,{version:data.state.version,sceneId:null,target:'presentation'},()=>refresh(),trigger));
 const clearScene=button('Usar fondo de Vulkan',trigger=>void perform(`/campaigns/${campaign.id}/narrative/publish`,{version:data.state.version,sceneId:null,target:'scene'},()=>refresh(),trigger));gm.append(dismiss,clearScene);
 function dirty(){onDraft(Boolean(text.value.trim()||sceneDirty||pending));}
 function resetEditor(){editorId=null;editorVersion=null;selectedImage=null;draftTitle.value='';draftDescription.value='';mode.value='scene';sceneDirty=false;previewSelection();dirty();}
 function previewSelection(){selected.replaceChildren();if(selectedImage){const image=el('img');image.src=imageUrl(campaign.id,selectedImage);image.alt='Preparación privada';selected.append(image);}else selected.append(el('span','Sin imagen seleccionada','note'));}
 async function fail(error,access=false){if(disposed)return;status.textContent=error.message;if(error.status===401||(access&&[403,404].includes(error.status)))await onError(error);}
 async function perform(path,body,done,trigger){if(pending){status.textContent='Resuelve primero la operación pendiente con Reintentar.';return false;}pending={path,body:structuredClone(body),done,trigger,id:crypto.randomUUID(),running:false};dirty();return sendPending();}
 async function sendPending(){if(!pending||pending.running||disposed)return false;const operation=pending;operation.running=true;retry.hidden=true;applyControls();const label=operation.trigger?.textContent;
  if(operation.trigger){operation.trigger.disabled=true;operation.trigger.textContent='Guardando…';operation.trigger.setAttribute('aria-busy','true');}status.textContent='Esperando confirmación…';
  try{await api(`/game${operation.path}`,operation.body,operation.id);if(disposed)return false;pending=null;status.textContent='Confirmado.';await operation.done();dirty();return true;}
  catch(error){if(disposed)return false;if(error.status&&error.status<500){pending=null;await fail(error);}else{retry.hidden=false;status.textContent='Resultado sin confirmar. Reintenta la misma operación para comprobarlo sin duplicarla.';}dirty();return false;}
  finally{operation.running=false;if(operation.trigger){operation.trigger.disabled=false;operation.trigger.textContent=label;operation.trigger.removeAttribute('aria-busy');}applyControls();}
 }
 function payload(){return {audience:audience.value,characterId:actor.value||null};}
 async function sendRoll(value=formula.value,characterId=actor.value||null){return perform(`/campaigns/${campaign.id}/narrative/roll`,{...payload(),characterId,formula:value},()=>refresh(),roll);}
 composer.addEventListener('submit',async event=>{event.preventDefault();if(!data)return;const value=text.value;if(!value.trim())return;const command=value.match(/^\/(?:roll|r)\s+(.+)$/i);
  const body=command?{...payload(),formula:command[1]}:{...payload(),content:value};
  await perform(`/campaigns/${campaign.id}/narrative/${command?'roll':'text'}`,body,async()=>{if(text.value===value)text.value='';typingSignal(false);dirty();await refresh();},send);
 });
 function typingSignal(active){clearTimeout(typingTimer);if(!data?.session||data.campaign.archived||disposed)return;
  if(active&&typingActive&&Date.now()-lastTyping<5000){typingTimer=setTimeout(()=>typingSignal(false),2200);return;}
  if(!active&&!typingActive)return;if(active)lastTyping=Date.now();typingActive=active;const body={connectionId:typingId,sequence:++typingSequence,active,audience:audience.value};
  void api(`/game/campaigns/${campaign.id}/narrative/typing`,body,undefined,{background:true}).catch(()=>{});
  if(active)typingTimer=setTimeout(()=>typingSignal(false),2200);
 }
 text.addEventListener('input',()=>{dirty();typingSignal(Boolean(text.value.trim()));});audience.addEventListener('change',()=>typingSignal(false));
 editor.addEventListener('input',()=>{sceneDirty=true;dirty();});editor.addEventListener('submit',event=>{event.preventDefault();
  void perform(`/campaigns/${campaign.id}/narrative/scenes`,{...(editorId?{id:editorId,version:editorVersion}:{}),kind:mode.value,title:draftTitle.value,description:draftDescription.value,imageId:selectedImage},async()=>{resetEditor();await getScenes();},saveDraft);
 });
 assetDetails.addEventListener('toggle',()=>{if(assetDetails.open&&!library&&data?.campaign.isGm)library=campaignImages(assetArea,{campaignId:campaign.id,api,writable:!data.campaign.archived,onSelect:id=>{if(pending){status.textContent='Resuelve la operación pendiente antes de cambiar la imagen.';return;}selectedImage=id;sceneDirty=true;previewSelection();dirty();},onError:fail});});
 gm.addEventListener('toggle',()=>{if(gm.open&&data?.campaign.isGm)void getScenes();});
 async function getScenes(more=false){if(disposed||!data?.campaign.isGm||scenesLoading)return;scenesLoading=true;loadScenes.disabled=true;try{
  const result=await api(`/game/campaigns/${campaign.id}/narrative/scenes${more&&nextScene?`?before=${nextScene}`:''}`);if(disposed||!data.campaign.isGm)return;
  if(!more){scenes=[];history.replaceChildren();}scenes.push(...result.items);nextScene=result.nextBefore;loadScenes.hidden=!nextScene;
  for(const row of result.items){const card=el('article',undefined,'narrative-scene-item');card.append(el('strong',row.title),el('small',row.kind==='scene'?'Ubicación':'Presentación'));
   if(row.image_id){const image=el('img');image.src=imageUrl(campaign.id,row.image_id);image.alt=row.title;image.loading='lazy';card.append(image);}
   card.append(button('Editar preparación',()=>{if(pending)return;if(sceneDirty&&!window.confirm('¿Descartar la preparación sin guardar?'))return;editorId=row.id;editorVersion=row.version;mode.value=row.kind;draftTitle.value=row.title;draftDescription.value=row.description;selectedImage=row.image_id;sceneDirty=false;previewSelection();dirty();draftTitle.focus();}),
    button('Mostrar',trigger=>void perform(`/campaigns/${campaign.id}/narrative/publish`,{version:data.state.version,sceneId:row.id,target:row.kind},()=>refresh(),trigger)),
    button('Eliminar preparación',trigger=>{if(window.confirm('¿Eliminar esta preparación? La imagen no se borrará. No hay papelera.'))void perform(`/campaigns/${campaign.id}/narrative/scenes/${row.id}/delete`,{version:row.version},async()=>{await getScenes();await library?.refresh();},trigger);}));const buttons=card.querySelectorAll('button');buttons[0].dataset.sceneAction='edit';buttons[1].dataset.sceneAction='publish';buttons[2].dataset.sceneAction='delete';history.append(card);
  }if(!scenes.length)history.append(el('p','Guarda una ubicación o presentación para reutilizarla.','note'));
 }catch(error){await fail(error);}finally{scenesLoading=false;loadScenes.disabled=false;applyControls();}}
 function messageNode(message){
  const card=el('article',undefined,`chat-entry ${message.kind==='roll'?'chat-roll':''}`);card.dataset.message=message.id;
  const header=el('header');header.append(el('strong',message.username),el('span',message.character?` · ${message.character}`:''),el('small',`Sesión #${message.sessionNumber} · ${new Date(message.createdAt).toLocaleString([],{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}${message.audience==='gm'?' · Privado al GM':message.audience==='self'?' · Solo yo':''}${message.editedAt?' · Editado':''}`));card.append(header);
  if(message.deleted)card.append(el('p','Mensaje eliminado.','note'));
  else if(message.kind==='roll'){
   const result=message.roll;card.append(el('span','TIRADA CONFIRMADA','roll-badge'),el('strong',result.formula,'roll-formula'),el('strong',String(result.total),'roll-total'));
   const detail=result.terms.map(term=>'rolls'in term?`${term.sign<0?'-':''}[${term.rolls.map((value,index)=>term.kept.includes(index)?String(value):`(${value})`).join(', ')}]`:`${term.sign<0?'-':'+'}${term.value}`).join(' ');card.append(el('p',detail,'note'));
  }else{const content=el('div',undefined,'chat-text');renderChat(content,message.content);card.append(content);
   if(message.authorId===currentUserId())card.append(button('Editar',()=>editMessage(message)));
   if(message.authorId===currentUserId()||data.campaign.isGm)card.append(button('Eliminar',trigger=>{if(window.confirm('¿Eliminar este mensaje de texto?'))void perform(`/campaigns/${campaign.id}/narrative/messages/${message.id}/delete`,{version:message.version},()=>refresh(),trigger);}));
  }return card;
 }
 function currentUserId(){return userId;}
 function editMessage(message){
  const dialog=el('dialog',undefined,'narrative-dialog glass');dialog.setAttribute('aria-label','Editar mensaje');const form=el('form');const value=field(form,'Mensaje','textarea',4000);value.value=message.content;
  const save=el('button','Guardar edición','primary');save.type='submit';const feedback=el('p','','note');feedback.setAttribute('role','status');
  const retryEdit=button('Reintentar edición',async()=>{await sendPending();feedback.textContent=status.textContent;retryEdit.hidden=!pending;value.readOnly=Boolean(pending);});retryEdit.hidden=true;
  form.append(save,button('Cerrar',()=>dialog.close()),retryEdit,feedback);dialog.append(form);document.body.append(dialog);dialogs.add(dialog);
  dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();},{once:true});
  form.addEventListener('submit',async event=>{
   event.preventDefault();value.readOnly=true;
   await perform(`/campaigns/${campaign.id}/narrative/messages/${message.id}/edit`,{version:message.version,content:value.value},async()=>{dialog.close();await refresh();},save);
   feedback.textContent=status.textContent;value.readOnly=Boolean(pending);retryEdit.hidden=!pending;
  });dialog.showModal();
 }
 async function showSheet(){const id=actor.value||characters[0]?.id;if(!id){status.textContent='Incorpora un personaje propio para abrir su ficha.';return;}try{
  const result=await api(`/game/characters/${id}`);if(disposed)return;const dialog=el('dialog',undefined,'narrative-dialog glass');dialog.setAttribute('aria-label',result.sheet.char_name);dialog.append(el('h2',result.sheet.char_name));
  if(result.portrait){const image=el('img');image.src=`/api/game/portraits/${result.portrait}`;image.alt='Retrato del personaje';dialog.append(image);}
  for(const [label,value]of [['Clase',result.sheet.class_level],['PG',`${result.sheet.hp_current}/${result.sheet.hp_max}`],['Armadura',result.sheet.ac],['Recursos',result.sheet.resources],['Equipo',result.sheet.equipment]])dialog.append(el('h4',label),el('p',String(value||'—')));
  const checks=el('div',undefined,'actions');for(const [key,label]of [['str','Fuerza'],['dex','Destreza'],['con','Constitución'],['int','Inteligencia'],['wis','Sabiduría'],['cha','Carisma']]){const mod=Math.floor((result.sheet[`score_${key}`]-10)/2),signed=`${mod>=0?'+':''}${mod}`;const check=button(`${label} ${signed}`,()=>{dialog.close();void sendRoll(`1d20${signed}`,id);});check.disabled=!data?.session||data.session.state==='paused'||data.campaign.archived||!connection.isJoined();checks.append(check);}dialog.append(el('h4','Pruebas de característica'),checks);
  dialog.append(button('Abrir ficha completa',()=>{dialog.close();onNavigate({type:'character',id});}),button('Cerrar',()=>dialog.close()));document.body.append(dialog);dialogs.add(dialog);dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();},{once:true});dialog.showModal();
 }catch(error){await fail(error);}}
 function applyControls(){if(!data||disposed)return;const online=navigator.onLine&&!polling,joined=connection.current()?.encounterId===data.session?.id&&connection.isJoined();
  send.disabled=Boolean(pending)||!data.session||data.campaign.archived||!online||!joined;
  roll.disabled=send.disabled||data.session?.state==='paused';saveDraft.disabled=Boolean(pending)||data.campaign.archived;editorFields.disabled=Boolean(pending)||data.campaign.archived;
  for(const control of history.querySelectorAll('[data-scene-action]'))control.disabled=Boolean(pending)||data.campaign.archived||(control.dataset.sceneAction==='publish'&&(!data.session||data.session.state==='paused'));
  join.hidden=!data.session||joined||data.campaign.archived;dismiss.disabled=clearScene.disabled=Boolean(pending)||!data.session||data.session.state==='paused'||data.campaign.archived;
  if(!data.session)sessionLabel.textContent='Sin sesión abierta · historial disponible';else sessionLabel.textContent=`Sesión #${data.session.number} · ${data.session.state==='paused'?'En pausa':'En curso'}`;
 }
 function renderState(){const key=JSON.stringify(data.state);if(key===stageKey)return;stageKey=key;
  const scene=data.state.scene;sceneTitle.textContent=scene?.title||'Una mesa. Mil historias.';sceneText.textContent=scene?.description||'El fuego sigue encendido.';
  const old=backdrop.querySelector('img');const wanted=scene?.imageId?imageUrl(campaign.id,scene.imageId):null;
  if(wanted&&old?.getAttribute('src')!==wanted){const image=el('img');image.src=wanted;image.alt='';backdrop.replaceChildren(image);}else if(!wanted)backdrop.replaceChildren();
  const item=data.state.presentation,keyPresentation=`${item?.id}:${data.state.presentationRevision}`;
  presentation.replaceChildren();presentation.hidden=!item||dismissed===keyPresentation;
  if(item){if(item.imageId){const image=el('img');image.src=imageUrl(campaign.id,item.imageId);image.alt=item.title;presentation.append(image);}presentation.append(el('h3',item.title),el('p',item.description),button('Cerrar presentación',()=>{dismissed=keyPresentation;presentation.hidden=true;}));revealContent(presentation);}
 }
 async function refresh(historyPage=false,initial=false){if(disposed||polling)return;polling=true;olderButton.disabled=true;let response;
  try{
   const parameters=new URLSearchParams();if(historyPage&&older)parameters.set('before',older);else if(!historyPage&&cursor!==null)parameters.set('after',cursor);if(data?.state)parameters.set('stateVersion',data.state.version);const query=parameters.size?`?${parameters}`:'';
   response=await api(`/game/campaigns/${campaign.id}/narrative${query}`,undefined,undefined,{background:!initial&&!historyPage,label:historyPage?'Cargando historial…':'Cargando sala narrativa…'});if(disposed)return;
   if(!response.state&&data)response.state=data.state;retryLoad.hidden=true;const wasGm=data?.campaign.isGm;data=response;onCampaign(data.campaign);
   if(wasGm&&!data.campaign.isGm){library?.destroy();library=null;assetArea.replaceChildren();history.replaceChildren();scenes=[];resetEditor();gm.open=false;}
   gm.hidden=!data.campaign.isGm;
   if(wasGm!==undefined&&wasGm!==data.campaign.isGm)for(const message of messages.values()){const next=messageNode(message);nodes.get(message.id)?.replaceWith(next);nodes.set(message.id,next);}
   const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<90,position=log.scrollHeight;
   for(const message of data.messages){const old=messages.get(message.id);if(!old||BigInt(message.revision)>BigInt(old.revision)){const node=messageNode(message);nodes.get(message.id)?.replaceWith(node);messages.set(message.id,message);nodes.set(message.id,node);}}
   const sorted=[...messages.values()].sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1);let anchor=log.firstElementChild;for(const message of sorted){const node=nodes.get(message.id);if(node===anchor)anchor=anchor.nextElementSibling;else log.insertBefore(node,anchor);}
   if(historyPage){older=data.older;log.scrollTop+=log.scrollHeight-position;}else{cursor=data.cursor;if(initial)older=data.older;if(nearBottom||initial)log.scrollTop=log.scrollHeight;}
   olderButton.hidden=!older;const notice=data.typing.length?`${data.typing.map(person=>person.username).join(', ')} ${data.typing.length===1?'está':'están'} escribiendo…`:'';if(typing.textContent!==notice)typing.textContent=notice;renderState();
   if(initial){previewSelection();revealContent(root);if(data.session&&(!expectedSession||expectedSession===data.session.id)&&connection.current()?.encounterId!==data.session.id)await connection.join(campaign.id,data.session.id,campaign.name);}
  }catch(error){if(!disposed)retryLoad.hidden=false;await fail(error,true);}finally{polling=false;olderButton.disabled=false;applyControls();}return response;
 }
 // shortcut: sincronización por consultas cada 3 s; usar Realtime al validar el objetivo de latencia inferior a 500 ms.
 const ready=refresh(false,true);const interval=setInterval(()=>{if(!document.hidden)void refresh();},3000);const online=()=>{void refresh();applyControls();};window.addEventListener('online',online);window.addEventListener('offline',applyControls);const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener('visibilitychange',visible);
 return {ready,refresh,connectionChanged:applyControls,destroy(){typingSignal(false);disposed=true;clearInterval(interval);clearTimeout(typingTimer);library?.destroy();for(const dialog of dialogs){dialog.close();dialog.remove();}dialogs.clear();messages.clear();nodes.clear();pending=null;window.removeEventListener('online',online);window.removeEventListener('offline',applyControls);document.removeEventListener('visibilitychange',visible);}};
}
