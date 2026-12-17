import {imageUrl} from './campaign-images.js';
import {zoomAt,panFrom,wheelFactor} from '../shared/tactical-camera.mjs';
import {distance,shapePath,DRAW_COLORS} from '../shared/tactical-geometry.mjs';
const NS='http://www.w3.org/2000/svg';
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function svg(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;}
function button(text,action){const n=el('button',text,'secondary');n.type='button';n.addEventListener('click',action);return n;}
export function targetPortrait(target,campaignId){return !target?.portrait?null:target.portrait.scope==='personal'?`/api/game/portraits/${target.portrait.id}`:imageUrl(campaignId,target.portrait.id);}
export function tacticalView(parent,campaignId,{onToolsChange=()=>{},onSelect=()=>{},write=async()=>false}={}){
 const viewport=el('section',undefined,'tactical-viewport');viewport.tabIndex=0;viewport.setAttribute('aria-label','Mapa: rueda para ampliar. Arrastra para mover; Espacio o botón central desplaza con cualquier herramienta. Flechas mueven el token seleccionado; Escape cancela.');viewport.hidden=true;parent.append(viewport);
 const surface=el('div',undefined,'tactical-surface'),image=el('img');image.alt='Mapa de la sesión';image.draggable=false;
 const grid=svg('svg'),drawings=svg('svg'),tokens=el('div',undefined,'tactical-tokens'),fog=svg('svg'),preview=svg('svg');
 for(const layer of [grid,drawings,fog,preview]){layer.classList.add('tactical-svg');layer.setAttribute('aria-hidden','true');}fog.classList.add('tactical-fog');surface.append(image,grid,drawings,tokens,fog,preview);viewport.append(surface);
 const toolbar=el('div',undefined,'tactical-tools'),result=el('output','','tactical-measure'),tool=el('select');tool.setAttribute('aria-label','Herramienta');
 for(const [value,label]of [['pan','Desplazar / seleccionar'],['measure','Medir metros'],['freehand','Lápiz'],['line','Línea'],['circle','Círculo'],['cone','Cono'],['rectangle','Rectángulo'],['square','Cuadrado'],['triangle','Triángulo'],['reveal','Revelar niebla'],['cover','Cubrir niebla']]){const o=el('option',label);o.value=value;tool.append(o);}
 const color=el('select');color.setAttribute('aria-label','Color del trazo');for(const [i,v]of DRAW_COLORS.entries()){const o=el('option',['Carmesí','Oro','Azul','Verde','Morado','Marfil'][i]);o.value=v;color.append(o);}
 const width=el('input');width.type='number';width.min='1';width.max='512';width.value='4';width.setAttribute('aria-label','Grosor en píxeles (niebla hasta 512; trazos hasta 30)');
 const angle=el('input');angle.type='number';angle.min='15';angle.max='180';angle.value='60';angle.setAttribute('aria-label','Ángulo del cono en grados');
 const zoomLabel=el('output');zoomLabel.setAttribute('aria-label','Zoom');result.setAttribute('aria-live','polite');
 let camera={scale:1,x:0,y:0},drag=null,space=false,state=null,enabled=false,disposed=false,source=null,selected=null,toolsVisible=true,editing=true,lastKey='';
 const maskId=`fog-${crypto.randomUUID()}`;
 function transform(){surface.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`;zoomLabel.textContent=`${Math.round(camera.scale*100)} %`;}
 function fit(){if(!state?.scene||!viewport.clientWidth||drag)return;const s=state.scene,scale=Math.min(viewport.clientWidth/s.width,viewport.clientHeight/s.height)*.9;camera={scale,x:(viewport.clientWidth-s.width*scale)/2,y:(viewport.clientHeight-s.height*scale)/2};transform();}
 function zoom(factor,anchor={x:viewport.clientWidth/2,y:viewport.clientHeight/2}){if(!enabled||!state?.scene||drag)return;camera=zoomAt(camera,factor,anchor);transform();}
 function showTools(value){toolsVisible=value;toolbar.hidden=!enabled||!value;onToolsChange(value);return value;}
 const undo=button('Deshacer mi último trazo',async()=>{const mark=state?.marks.findLast(m=>m.canDelete);if(mark)await write(`/tactical/marks/${mark.id}/delete`,{sceneId:state.scene.id},undo);});
 toolbar.append(tool,color,width,angle,button('−',()=>zoom(1/1.2)),zoomLabel,button('+',()=>zoom(1.2)),button('Ajustar',fit),undo,button('Ocultar',()=>showTools(false)),result);toolbar.hidden=true;parent.append(toolbar);
 tool.addEventListener('change',()=>{cancel();if(['cover','reveal'].includes(tool.value)&&Number(width.value)<=30)width.value='100';else if(!['cover','reveal'].includes(tool.value)&&Number(width.value)>30)width.value='4';});
 function point(e){const r=viewport.getBoundingClientRect(),s=state.scene;return {x:Math.max(0,Math.min(s.width,(e.clientX-r.left-camera.x)/camera.scale)),y:Math.max(0,Math.min(s.height,(e.clientY-r.top-camera.y)/camera.scale))};}
 function path(data,extra={}){return svg('path',{d:shapePath(data.type,data.points,data.angle),fill:'none',stroke:data.color,'stroke-width':data.width,'stroke-linecap':'round','stroke-linejoin':'round',...extra});}
 function tokenTarget(t){return state.targets.find(v=>v.kind===(t.character_id?'character':'npc')&&v.id===(t.character_id||t.npc_id));}
 function select(id){selected=id;for(const n of tokens.children)n.classList.toggle('selected',n.dataset.id===id);onSelect(state.tokens.find(t=>t.id===id)||null);}
 function render(){
  const s=state?.scene;if(!s){surface.hidden=true;return;}surface.hidden=false;surface.style.width=`${s.width}px`;surface.style.height=`${s.height}px`;
  for(const layer of [grid,drawings,fog,preview])layer.setAttribute('viewBox',`0 0 ${s.width} ${s.height}`);
  grid.replaceChildren();if(s.grid_visible){const defs=svg('defs'),id=`grid-${maskId}`,size=s.grid_size;let pattern;
   if(s.grid_type==='hex'){const h=size*Math.sqrt(3),r=size/Math.sqrt(3);pattern=svg('pattern',{id,width:size,height:h,patternUnits:'userSpaceOnUse'});for(const [x,y]of [[0,0],[size,0],[size/2,h/2],[0,h],[size,h]]){const pts=Array.from({length:6},(_,i)=>`${x+r*Math.cos((60*i-30)*Math.PI/180)},${y+r*Math.sin((60*i-30)*Math.PI/180)}`).join(' ');pattern.append(svg('polygon',{points:pts,fill:'none',stroke:'#fff6','stroke-width':1}));}}
   else{pattern=svg('pattern',{id,width:size,height:size,patternUnits:'userSpaceOnUse'});pattern.append(svg('path',{d:`M${size},0H0V${size}`,fill:'none',stroke:'#fff6','stroke-width':1}));}defs.append(pattern);grid.append(defs,svg('rect',{width:s.width,height:s.height,fill:`url(#${id})`}));}
  drawings.replaceChildren();for(const mark of state.marks.filter(m=>m.kind==='draw'))drawings.append(path(mark.data));
  tokens.replaceChildren();for(const t of state.tokens){const target=tokenTarget(t);if(!target)continue;const n=button('',()=>select(t.id));n.className='tactical-token';n.dataset.id=t.id;n.classList.toggle('selected',t.id===selected);n.classList.toggle('private-token',!t.visible);n.title=`${target.name}${t.visible?'':' · Oculto'}`;n.setAttribute('aria-label',`${target.name}${target.canControl?' · Puedes moverlo':''}`);const size=Number(t.size)*s.grid_size;Object.assign(n.style,{left:`${t.x}px`,top:`${t.y}px`,width:`${size}px`,height:`${size}px`});const src=targetPortrait(target,campaignId);if(src){const pic=el('img');pic.src=src;pic.alt='';pic.draggable=false;n.append(pic);}else n.textContent=target.name.slice(0,2).toUpperCase();tokens.append(n);}
  const defs=svg('defs'),mask=svg('mask',{id:maskId,maskUnits:'userSpaceOnUse',x:0,y:0,width:s.width,height:s.height});mask.append(svg('rect',{width:s.width,height:s.height,fill:s.fog_full?'white':'black'}));
  for(const m of state.marks.filter(m=>m.kind==='fog'))mask.append(path(m.data,{stroke:m.data.type==='cover'?'white':'black'}));defs.append(mask);fog.replaceChildren(defs,svg('rect',{width:s.width,height:s.height,fill:'#09090c',opacity:state.isGm ? .6 : 1,mask:`url(#${maskId})`}));
  for(const o of tool.options)o.hidden=['cover','reveal'].includes(o.value)&&!state.isGm;if(!state.isGm&&['cover','reveal'].includes(tool.value))tool.value='pan';undo.disabled=!editing||!state.marks.some(m=>m.canDelete);
 }
 function cancel(){const id=drag?.id;drag=null;preview.replaceChildren();if(id!==undefined&&viewport.hasPointerCapture(id))viewport.releasePointerCapture(id);if(state)render();}
 viewport.addEventListener('wheel',e=>{if(!enabled||!state?.scene)return;e.preventDefault();const r=viewport.getBoundingClientRect();zoom(wheelFactor(e.deltaY,e.deltaMode,viewport.clientHeight),{x:e.clientX-r.left,y:e.clientY-r.top});},{passive:false});
 viewport.addEventListener('pointerdown',e=>{
  if(!enabled||!state?.scene||drag||![0,1].includes(e.button))return;e.preventDefault();const hit=e.target.closest('[data-id]'),t=state.tokens.find(v=>v.id===hit?.dataset.id);if(t)select(t.id);else select(null);
  const canMove=t&&tokenTarget(t)?.canControl&&editing;const mode=e.button===1||space?'pan':tool.value==='pan'?(canMove?'token':'pan'):tool.value;
  if(!editing&&!['pan','measure'].includes(mode))return;const start=point(e);drag={id:e.pointerId,mode,start,points:[start],camera:{...camera},client:{x:e.clientX,y:e.clientY},token:t,version:state.scene.version,sceneId:state.scene.id};viewport.setPointerCapture(e.pointerId);viewport.focus({preventScroll:true});
 });
 viewport.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;const p=point(e);if(drag.mode==='pan'){camera=panFrom(drag.camera,drag.client,{x:e.clientX,y:e.clientY});transform();return;}
  if(drag.mode==='token'){const n=[...tokens.children].find(n=>n.dataset.id===drag.token.id);if(n){n.style.left=`${p.x}px`;n.style.top=`${p.y}px`;}drag.end=p;return;}
  const free=['freehand','reveal','cover'].includes(drag.mode);if(free){const last=drag.points.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>=2&&drag.points.length<511)drag.points.push(p);}else drag.points=[drag.start,p];
  const d={type:drag.mode==='measure'?'line':drag.mode,points:free?[...drag.points,p]:drag.points,color:color.value,width:Math.max(1,Math.min(['reveal','cover'].includes(drag.mode)?512:30,Number(width.value)||4)),angle:Math.max(15,Math.min(180,Number(angle.value)||60))};preview.replaceChildren(path(d,{stroke:drag.mode==='cover'?'#222c':drag.mode==='reveal'?'#f4cf8688':color.value}));drag.data=d;
  const meters=distance(drag.start,p,state.scene.grid_size,Number(state.scene.meters_per_cell));result.textContent=`${meters.toFixed(2)} m${drag.mode==='circle'?' de radio':drag.mode==='cone'?' de alcance':''}`;
 });
 async function release(e){if(!drag||drag.id!==e.pointerId)return;const action=drag;drag=null;preview.replaceChildren();if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);
  if(action.mode==='token'&&action.end)await move(action.token,action.end,action.sceneId);
  else if(action.data&&action.mode!=='measure')await write('/tactical/marks',{sceneId:action.sceneId,data:action.data});
  if(!disposed)render();
 }
 async function move(t,p,sceneId=state.scene.id){return write('/tactical/tokens',{sceneId,id:t.id,version:t.version,targetId:t.character_id||t.npc_id,kind:t.character_id?'character':'npc',x:p.x,y:p.y,size:Number(t.size),visible:t.visible});}
 viewport.addEventListener('pointerup',e=>void release(e));viewport.addEventListener('pointercancel',cancel);viewport.addEventListener('lostpointercapture',()=>{if(drag)cancel();});
 viewport.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();space=true;}else if(e.key==='Escape'){cancel();select(null);}else if(['+','=','-','0'].includes(e.key)){e.preventDefault();e.key==='0'?fit():zoom(e.key==='-'?1/1.2:1.2);}else{const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},d=directions[e.key];if(!d||!state?.scene)return;e.preventDefault();const t=state.tokens.find(v=>v.id===selected);if(t&&tokenTarget(t)?.canControl&&editing){const s=state.scene;void move(t,{x:Math.max(0,Math.min(s.width,t.x+d[0]*s.grid_size)),y:Math.max(0,Math.min(s.height,t.y+d[1]*s.grid_size))});}else{camera.x-=d[0]*30;camera.y-=d[1]*30;transform();}}});
 viewport.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;e.preventDefault();}});viewport.addEventListener('blur',()=>{space=false;});
 image.addEventListener('load',()=>{viewport.classList.remove('map-loading');viewport.setAttribute('aria-busy','false');});
 image.addEventListener('error',()=>{viewport.classList.remove('map-loading');viewport.setAttribute('aria-busy','false');result.textContent='No se pudo cargar el mapa. Reintenta la sala.';source=null;lastKey='';});
 const observer=new ResizeObserver(()=>{if(!disposed&&!drag)fit();});observer.observe(viewport);
 return {toggleTools(){return showTools(!toolsVisible);},center(){return point({clientX:viewport.getBoundingClientRect().left+viewport.clientWidth/2,clientY:viewport.getBoundingClientRect().top+viewport.clientHeight/2});},update(value,active,canEdit=true){
  const changed=state?.scene?.id!==value?.scene?.id;editing=canEdit;enabled=active;viewport.hidden=!active;toolbar.hidden=!active||!toolsVisible;
  if(!active){if(drag)cancel();state=value;lastKey='';surface.hidden=true;return;}if(changed)cancel();if(drag)return;const nextKey=`${value?.stamp}:${active}:${canEdit}`;if(nextKey===lastKey)return;lastKey=nextKey;state=value;if(!value?.scene){surface.hidden=true;return;}const s=value.scene;if(source!==s.image_id){source=s.image_id;viewport.classList.add('map-loading');viewport.setAttribute('aria-busy','true');image.src=imageUrl(campaignId,s.image_id);fit();}if(changed){selected=null;fit();}render();
 },clear(){cancel();lastKey='';state=null;source=null;image.removeAttribute('src');tokens.replaceChildren();drawings.replaceChildren();fog.replaceChildren();surface.hidden=true;},destroy(){disposed=true;cancel();observer.disconnect();viewport.remove();toolbar.remove();}};
}
