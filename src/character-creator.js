import {enhanceCheckboxes} from './checkboxes.js';
import {NPC_TYPES,sparseSheet,npcProficiency,npcSkillBonus} from '../shared/npc-model.mjs';
import {imageUrl} from './campaign-images.js';
import fields from '../shared/sheet.json';
import { CREATOR_STEPS, PAPER_GROUPS, defaults, fieldStep, parseSpells } from '../shared/creator-model.mjs';
import { modifier, proficiency, skillBonus } from '../shared/workspace-ui.mjs';
import { attachSpellRows } from './spell-rows.js';
import { attackRows, formatAttacks } from './attack-rows.js';
import { portraitPicker } from './portrait-picker.js';

function element(tag,text,className) {
  const node = document.createElement(tag); if (text !== undefined) node.textContent = text;
  if (className) node.className = className; return node;
}
export function createCharacterWizard(parent,{ user,onCreate,api,onError,npc=null,campaignId=null,readOnly=false,character=null,personalNpc=false,requestCampaigns=[],defaultCampaignId=null }) {
  const schema = new Map(fields.map(field => [field[1],field]));
  const initial = npc ? {...Object.fromEntries(fields.map(([,key,,type])=>[key,type==='boolean'?false:type==='attacks'?[]:''])),...npc.sheet,char_name:npc.name||''} : character?{...defaults(fields,user.username),...character.sheet}:defaults(fields,user.username); const controls = new Map(); const calculated = new Map();
  let current = 0; let visited = 0; let busy = false;
  const form = element('form',undefined,'character-creator'); form.noValidate = true; parent.append(form);
  const progress = element('nav',undefined,'creator-progress'); progress.setAttribute('aria-label',character?'Hojas de la versión presentada':npc?'Pasos de la ficha del NPC':'Pasos para crear tu personaje'); form.append(progress);
  const pageHost=npc?element('div',undefined,'creator-pages'):form;if(npc)form.append(pageHost);
  const stepNames=character?CREATOR_STEPS.slice(0,3):npc?['Retrato e identidad',...CREATOR_STEPS.slice(0,3)]:CREATOR_STEPS;
  const allPages = stepNames.map((name,index) => {
    const page = element('section',undefined,`creator-page creator-page-${index+1}`); page.dataset.step = index; page.hidden = index !== 0;
    const title = element('h3',`${npc?'Paso '+(index+1):index < 3 ? 'Hoja '+(index+1) : 'Revisión final'} · ${name}`,'creator-page-title'); title.tabIndex = -1; page.append(title); pageHost.append(page);
    const item = element('div',undefined,'creator-step-item'); const target = element('button',undefined,'creator-step'); target.type='button';
    target.append(element('span',String(index+1),'step-number'),element('span',name)); target.addEventListener('click',()=>go(index)); item.append(target); progress.append(item);
    return page;
  });
  const pages=npc?allPages.slice(1):allPages;
  const feedback = element('p','','creator-feedback'); feedback.setAttribute('role','status'); form.append(feedback);
  const bar = element('div',undefined,'creator-actions');
  const previous = element('button','Anterior','secondary'); previous.type='button'; previous.addEventListener('click',()=>go(current-1));
  const next = element('button','Siguiente','primary'); next.type='button'; next.addEventListener('click',()=>go(current+1));
  const create = element('button',npc?(npc.id?'Guardar NPC':'Crear NPC'):'Crear personaje','primary'); create.type='submit';
  const stepLabel = element('span','','note'); bar.append(previous,stepLabel,next,create); form.append(bar);

  function box(parent,title,className='') { const result=element('section',undefined,`paper-box ${className}`); result.append(element('h4',title)); parent.append(result); return result; }
  function group(parent,className='') { const result=element('div',undefined,className); parent.append(result); return result; }
  function computed(parent,key,label) {
    const row=element('div',undefined,'paper-calculated'); row.append(element('span',label)); const value=element('strong','','numbers'); row.append(value); calculated.set(key,value); parent.append(row); return value;
  }
  function field(parent,key,label) {
    const spec=schema.get(key); const [, , name,type,min,max]=spec;
    const wrapper=element('div',undefined,`sheet-field ${type==='boolean'?'is-check':''}`); wrapper.dataset.field=key;
    const caption=element('label',label || name); let control;
    if (key==='spell_ability') {
      control=element('select');
      for (const [value,title] of [['','Sin lanzamiento'],['int','Inteligencia'],['wis','Sabiduría'],['cha','Carisma']]) { const option=element('option',title); option.value=value; control.append(option); }
      control.value=initial[key];
    } else {
      control=element(type==='textarea'?'textarea':'input');
      if (type==='boolean') { control.type='checkbox'; control.checked=initial[key]; }
      else {
        if (type!=='textarea') control.type=type;
        if (type==='number') { control.min=min; control.max=max; control.step=1; control.required=!npc; }
        else control.maxLength=min;
        control.value=initial[key];
      }
    }
    control.dataset.key=key;
    if (key==='char_name') control.required=true;
    if (type==='boolean') { caption.className='check'; caption.prepend(control); } else caption.append(control);
    wrapper.append(caption); parent.append(wrapper); controls.set(key,{control,type,step:fieldStep(spec)});
    return control;
  }
  function noteField(parent,label,max) {
    const caption=element('label',label); const input=element('textarea'); input.maxLength=max; caption.append(input); parent.append(caption); return input;
  }
  function repeatName(parent) { const title=box(parent,'Retrato del personaje','paper-name portrait-name'); computed(title,'repeat-name',''); return title; }

  let npcDescription,npcType,npcVisible,npcPortrait,personalCampaign=null,personalSend=null;
  if(npc){
    const identity=box(allPages[0],'Identidad del NPC','npc-identity');
    const portraitCard=box(identity,'Retrato cuadrado','npc-portrait-card');
    npcPortrait=personalNpc&&!readOnly?portraitPicker(portraitCard,{api,onError,initial:npc.personal_portrait_id??null,onChange:async()=>form.dispatchEvent(new Event('input',{bubbles:true}))}):readOnly?{value:()=>npc.image_id??npc.personal_portrait_id??null,busy:()=>false,destroy(){}}:portraitPicker(portraitCard,{api,onError,initial:npc.image_id??npc.personal_portrait_id??null,personalLibrary:false,uploadPath:`/game/campaign-images/${campaignId}/upload?category=portrait`,imageSource:id=>id===npc.personal_portrait_id?`/api/game/portraits/${id}`:imageUrl(campaignId,id),onChange:async()=>form.dispatchEvent(new Event('input',{bubbles:true}))});
    if(readOnly&&(npc.image_id||npc.personal_portrait_id)){const image=element('img',undefined,'portrait-preview');image.src=npc.image_id?imageUrl(campaignId,npc.image_id):`/api/game/portraits/${npc.personal_portrait_id}`;image.alt=npc.name;portraitCard.append(image);}
    const info=group(identity,'npc-identity-fields');field(info,'char_name','Nombre del NPC');
    npcDescription=noteField(info,'Descripción para la presentación',4000);npcDescription.value=npc.description||'';
    const caption=element('label','Clasificación');npcType=element('select');for(const [key,item]of Object.entries(NPC_TYPES).filter(([key])=>!personalNpc||['pet','familiar'].includes(key))){const option=element('option',item.label);option.value=key;npcType.append(option);}npcType.value=npc.classification||(personalNpc?'pet':'ally');caption.append(npcType);info.append(caption);
    const visibleLabel=element('label','Visible en el elenco de jugadores','check');npcVisible=element('input');npcVisible.type='checkbox';npcVisible.checked=Boolean(npc.visible);visibleLabel.prepend(npcVisible);visibleLabel.hidden=personalNpc;info.append(visibleLabel,element('p',personalNpc?'Tu mascota o familiar permanece en tu biblioteca. Enviarlo a una campaña requiere aprobación del GM; editarlo aquí no cambia versiones ya aprobadas.':readOnly?'Ficha completa · acceso del GM o controlador autorizado.':'Crea un NPC narrativo ahora o continúa para añadir estadísticas opcionales. La ficha completa la consulta el GM; un NPC aprobado también admite al controlador asignado por el GM.','note'));
  }

  // Hoja 1: cabecera, atributos/competencias a la izquierda, combate/equipo
  // en el centro, personalidad/rasgos a la derecha, como la referencia.
  const firstHeader=box(pages[0],'VULKAN · Identidad','paper-identity-header');
  const primary=group(firstHeader,'paper-primary-identity');
  if(!npc)field(primary,'char_name','Nombre del personaje'); field(primary,'race','Raza'); field(primary,'class_level','Clase y especialización'); field(primary,'level','Nivel');
  const secondary=group(firstHeader,'paper-secondary-identity');
  for (const key of ['background','player_name','alignment','xp']) field(secondary,key);
  const firstBody=group(pages[0],'paper-first-body'); const left=group(firstBody,'paper-left'); const rail=group(left,'ability-rail');
  for (const key of PAPER_GROUPS.abilities) {
    const input=field(rail,key); const wrapper=input.closest('.sheet-field'); wrapper.classList.add('ability-field');
    input.setAttribute('aria-label',`Valor base de ${schema.get(key)[2]}`);
    const value=element('strong','','ability-modifier numbers'); input.parentElement.append(value); calculated.set(key,value);
  }
  const checks=group(left,'paper-checks'); field(checks,'inspiration');
  if(npc){const label=element('label','Competencia manual (opcional)');const input=element('input');input.type='number';input.min=0;input.max=20;input.step=1;input.value=initial.proficiency_bonus??'';label.append(input);checks.append(label);controls.set('proficiency_bonus',{control:input,type:'number',step:0});} computed(checks,'proficiency','Bonificador de competencia');
  const saves=box(checks,'Tiradas de salvación','paper-check-list');
  for (const key of PAPER_GROUPS.saves) { const input=field(saves,key,schema.get(key)[2].replace('Salvación: ','')); const value=element('span','','skill-value numbers'); input.parentElement.append(value); calculated.set(key,value); }
  const skills=box(checks,'Habilidades','paper-check-list');
  for (const key of PAPER_GROUPS.skills) { const input=field(skills,key); const value=element('span','','skill-value numbers'); input.parentElement.append(value); calculated.set(key,value); }
  const passive=box(left,'Sabiduría pasiva (Percepción)','paper-left-wide'); field(passive,'passive_perception','Ajuste manual (opcional)'); computed(passive,'passive','Valor calculado');
  const languages=box(left,'Otras competencias e idiomas','paper-left-wide'); field(languages,'other_prof_lang','Competencias e idiomas');
  const middle=group(firstBody,'paper-middle'); const combat=box(middle,'Combate'); const combatTop=group(combat,'paper-three');
  field(combatTop,'ac','Armadura'); const initiative=field(combatTop,'initiative','Iniciativa manual'); initiative.placeholder='Destreza'; field(combatTop,'speed','Velocidad');
  computed(combat,'initiative','Iniciativa calculada');
  for (const [key,title] of [['hp_max','Puntos de golpe máximos'],['hp_current','Puntos de golpe actuales'],['hp_temp','Puntos de golpe temporales']]) field(box(combat,title,'paper-hp'),key,title);
  const healthBottom=group(combat,'paper-two'); const dice=box(healthBottom,'Dados de golpe'); field(dice,'hit_dice_total','Total'); field(dice,'hit_dice','Disponibles / tipo');
  const death=box(healthBottom,'Salvaciones de muerte','paper-death');
  for (const [prefix,title] of [['death_success_','Éxitos'],['death_fail_','Fallos']]) {
    const row=group(death,'death-row'); row.append(element('span',title));
    for (let index=1;index<=3;index++) field(row,`${prefix}${index}`,`${title} ${index}`);
  }
  field(combat,'death_saves','Anotaciones de salvaciones');
  const attacks=box(middle,'Ataques y conjuros');
  const attackControl=attackRows(attacks,initial.attacks); controls.set('attacks',{control:attackControl,type:'attacks',step:0});
  field(attacks,'attacks_notes','Anotaciones de ataques');
  const equipment=box(middle,'Equipo','paper-equipment'); const coins=group(equipment,'paper-coins');
  for (const [key,title] of [['coin_pc','PC'],['coin_pp','PP'],['coin_pe','PE'],['coin_po','PO'],['coin_ppi','PPI']]) field(coins,key,title);
  field(equipment,'equipment','Inventario'); field(equipment,'resources','Recursos de clase (actuales / máximos)');
  const right=group(firstBody,'paper-right');
  for (const key of PAPER_GROUPS.traits) field(box(right,schema.get(key)[2],key==='features'?'paper-features':''),key,schema.get(key)[2]);

  // Hoja 2: apariencia e historia a la izquierda; aliados/símbolo,
  // rasgos adicionales y tesoro en el bloque ancho de la derecha.
  const secondHeader=group(pages[1],npc?'paper-header npc-history-header':'paper-header');
  let portrait;if(character){const area=repeatName(secondHeader);const portraitSource=character.portraitSource||(character.portrait?`/api/game/portraits/${character.portrait}`:null);if(portraitSource){const image=element('img');image.src=portraitSource;image.alt='Retrato de la versión presentada';area.append(image);}portrait={value:()=>character.portrait||null,busy:()=>false,destroy:()=>{}};}else portrait=npc?npcPortrait:portraitPicker(repeatName(secondHeader),{api,onError});
  const physical=group(secondHeader,'paper-header-fields');
  for (const key of ['age','height','weight','eyes','skin','hair']) field(physical,key);
  const secondBody=group(pages[1],'paper-second-body'); const secondLeft=group(secondBody,'paper-second-left');
  const appearance=box(secondLeft,'Apariencia del personaje','paper-appearance'); field(appearance,'appearance_description','Rasgos físicos');
  const publicDescription=npc?npcDescription:noteField(appearance,'Descripción para compartir con la campaña',4000);
  const backstory=box(secondLeft,'Historia del personaje','paper-backstory'); field(backstory,'backstory','Historia');
  const secondRight=group(secondBody,'paper-second-right'); const allies=box(secondRight,'Aliados y organizaciones','paper-allies'); const allyColumns=group(allies,'paper-allies-columns');
  field(allyColumns,'allies_orgs','Aliados y organizaciones'); const symbol=box(allyColumns,'Símbolo'); field(symbol,'symbol_name','Nombre'); field(symbol,'symbol','Símbolo, deidad u orden');
  field(box(secondRight,'Rasgos y atributos adicionales','paper-additional'),'additional_features','Rasgos adicionales');
  field(box(secondRight,'Tesoro','paper-treasure'),'treasure','Tesoro');
  const privateNotes=npc||character?{value:''}:noteField(box(pages[1],'Notas privadas · solo para ti','paper-private'),'Notas privadas (no se comparten con el GM)',16000);

  // Hoja 3: 0–2 / 3–5 / 6–9, con espacios y preparación independientes.
  const thirdHeader=group(pages[2],'paper-header paper-casting-header'); const caster=box(thirdHeader,'Lanzamiento'); field(caster,'spell_class','Clase lanzadora de conjuros');
  const casting=group(thirdHeader,'paper-header-fields'); field(casting,'spell_ability','Característica de lanzamiento'); field(casting,'spell_dc','CD manual (opcional)'); field(casting,'spell_attack','Ataque manual (opcional)');
  computed(casting,'spell_dc','CD calculada'); computed(casting,'spell_attack','Ataque calculado');
  const spellColumns=group(pages[2],'paper-spell-columns'); const columns=[group(spellColumns),group(spellColumns),group(spellColumns)];
  field(box(columns[0],'0 · Trucos','paper-cantrips'),'cantrips','Un truco por línea');
  const rowCounts=[0,12,12,12,12,8,8,8,6,6];
  for (let level=1;level<=9;level++) {
    const column=level<=2?0:level<=5?1:2; const card=box(columns[column],`${level} · Conjuros de nivel ${level}`,'paper-spell-level');
    const slots=group(card,'paper-two'); field(slots,`slot${level}_total`,'Espacios totales'); field(slots,`slot${level}_used`,'Gastados');
    const names=field(card,`spells${level}`); const flags=field(card,`prepared${level}`);
    attachSpellRows(card,names,flags,{level,rows:rowCounts[level]});
  }
  field(box(pages[2],'Anotaciones generales de conjuros'),'spells','Notas de conjuros y ajustes manuales');

  if(personalNpc&&!readOnly){const box=element('section',undefined,'paper-box personal-npc-destination');box.append(element('h4','Enviar a una campaña'));const label=element('label','Solicitar aprobación del GM','check');personalSend=element('input');personalSend.type='checkbox';personalSend.checked=requestCampaigns.length>0;personalSend.disabled=!requestCampaigns.length;label.prepend(personalSend);box.append(label);const caption=element('label','Campaña');personalCampaign=element('select');personalCampaign.required=true;const none=element('option','Selecciona una campaña');none.value='';personalCampaign.append(none);for(const c of requestCampaigns){const option=element('option',c.name);option.value=c.id;personalCampaign.append(option);}personalCampaign.value=requestCampaigns.some(c=>c.id===defaultCampaignId)?defaultCampaignId:(requestCampaigns.length===1?requestCampaigns[0].id:'');personalCampaign.disabled=!personalSend.checked;personalSend.addEventListener('change',()=>{personalCampaign.disabled=!personalSend.checked;});caption.append(personalCampaign);box.append(caption,element('p',requestCampaigns.length?'Puedes desmarcar la solicitud para guardar solo en tu biblioteca.':'No hay campañas disponibles para una solicitud nueva.','note'));allPages.at(-1).append(box);}
  function draft() {
    const sheet={};
    for (const [key,{control,type}] of controls) sheet[key]=type==='boolean'?control.checked:type==='number'?control.valueAsNumber:type==='attacks'?JSON.parse(control.value):control.value;
    if(npc){const {char_name,...stats}=sparseSheet(sheet);if(personalNpc)return {name:char_name||'',sheet:stats,description:npcDescription.value,classification:npcType.value,portraitId:portrait.value(),joinCampaignId:personalSend?.checked?personalCampaign.value:null};return {name:char_name||'',sheet:stats,description:npcDescription.value,classification:npcType.value,visible:npcVisible.checked,imageId:portrait.value()===npc.personal_portrait_id?null:portrait.value(),keepPersonalPortrait:portrait.value()===npc.personal_portrait_id};}
    return {sheet,description:publicDescription.value,notes:privateNotes.value,portraitId:portrait.value()};
  }
  const signed=value=>Number.isFinite(value)?`${value>=0?'+':''}${value}`:'—';
  function updateCalculated() {
    const value=draft(),sheet=npc?{...value.sheet,char_name:value.name}:value.sheet;
    for (const [key,value] of calculated) {
      if (key.startsWith('score_')) value.textContent=signed(modifier(sheet[key]));
      else if (key.startsWith('save_prof_')||key.startsWith('skill_prof_')) value.textContent=signed(npc?npcSkillBonus(sheet,key):skillBonus(sheet,key));
      else if (key==='proficiency') value.textContent=signed(npc?npcProficiency(sheet):proficiency(sheet.level));
      else if (key==='initiative') value.textContent=signed(modifier(sheet.score_dex));
      else if (key==='passive') {const passive=10+(npc?npcSkillBonus(sheet,'skill_prof_percepcion'):skillBonus(sheet,'skill_prof_percepcion'));value.textContent=Number.isFinite(passive)?String(passive):'—';}
      else if (key==='spell_dc'||key==='spell_attack') {
        const bonus=sheet.spell_ability?modifier(sheet[`score_${sheet.spell_ability}`])+(npc?npcProficiency(sheet):proficiency(sheet.level)):NaN;
        value.textContent=key==='spell_dc'?(Number.isFinite(bonus)?8+bonus:'—'):signed(bonus);
      } else value.textContent=sheet.char_name||'Tu personaje';
    }
  }
  form.addEventListener('input',event=>{ if (event.target.setCustomValidity) event.target.setCustomValidity(''); feedback.textContent=npc?'NPC sin guardar.':'Borrador sin guardar. El personaje se crea al confirmar el resumen.'; updateCalculated(); });
  function show(step,focus=true) {
    current=step; visited=Math.max(visited,step);
    allPages.forEach((page,index)=>{ page.hidden=index!==step; const target=progress.children[index].querySelector('button'); target.disabled=(!readOnly&&index>visited)||busy; if(index===step)target.setAttribute('aria-current','step');else target.removeAttribute('aria-current'); });
    previous.hidden=step===0; previous.textContent=!npc&&step===3?'Volver a editar':'Anterior'; next.hidden=step===allPages.length-1; create.hidden=readOnly||(personalNpc?step!==3:npc?(step!==0&&step!==3):step!==3);create.className=npc&&step===0?'secondary':'primary';
    stepLabel.textContent=npc?`Paso ${step+1} de 4 · estadísticas opcionales`:step<3?`Hoja ${step+1} de 3`:'Comprueba todos los datos antes de crear';
    if(npc&&focus)pageHost.scrollTop=0;
    if (focus) allPages[step].querySelector('.creator-page-title').focus();
  }
  function validateStep(step) {
    if(readOnly)return true;
    const sheet=draft().sheet;const sheetStep=npc?step-1:step;
    if(npc&&step===0)controls.get('char_name').control.setCustomValidity(!draft().name.trim()?'Escribe un nombre para el NPC.':'');
    if (sheetStep===0) {
      if(!npc)controls.get('char_name').control.setCustomValidity(!sheet.char_name.trim()?'Escribe un nombre para el personaje.':'');
      controls.get('hp_current').control.setCustomValidity(sheet.hp_current>sheet.hp_max?'Los PG actuales no pueden superar los máximos.':'');
    }
    if (sheetStep===2) for(let level=1;level<=9;level++) controls.get(`slot${level}_used`).control.setCustomValidity(sheet[`slot${level}_used`]>sheet[`slot${level}_total`]?'Los espacios gastados no pueden superar los totales.':'');
    const invalid=[...allPages[step].querySelectorAll('input,textarea,select')].find(control=>!control.checkValidity());
    if (invalid) { show(step); invalid.reportValidity(); feedback.textContent='Revisa el campo indicado antes de continuar.'; return false; }
    return true;
  }
  function renderReview() {
    for (const child of [...pages[3].children].slice(1)) child.remove();
    pages[3].append(element('p',`Se creará un personaje propio de ${user.username}, sin incorporarlo ni compartirlo automáticamente con ninguna campaña.`));
    const value=draft();
    if(value.portraitId) { const image=element('img',undefined,'portrait-preview'); image.src=`/api/game/portraits/${value.portraitId}`; image.alt='Retrato elegido'; pages[3].append(image); }
    for(let step=0;step<3;step++) {
      const card=box(pages[3],`Hoja ${step+1} · ${CREATOR_STEPS[step]}`,'creator-review-card');
      const edit=element('button','Editar esta hoja','secondary'); edit.type='button'; edit.addEventListener('click',()=>go(step)); card.append(edit);
      const list=element('dl',undefined,'creator-review-grid'); card.append(list);
      for(const spec of fields.filter(field=>fieldStep(field)===step)) {
        const [,key,label,type]=spec; if (/^prepared[1-9]$/.test(key) || /^atk[123]_/.test(key)) continue;
        let content=value.sheet[key];
        if(type==='attacks') content=formatAttacks(content);
        if (/^spells[1-9]$/.test(key)) content=parseSpells(content,value.sheet[`prepared${key.slice(-1)}`]).map(row=>`${row.prepared?'● Preparado · ':'○ '}${row.name||'(sin nombre)'}`).join('\n');
        if(type==='boolean') content=content?'Sí':'No';
        const item=element('div'); item.append(element('dt',label),element('dd',content===''?'Sin especificar':String(content))); list.append(item);
      }
      if(step===1) for(const [label,content] of [['Descripción compartible',value.description],['Notas privadas · solo propietario',value.notes]]) {
        const item=element('div'); item.append(element('dt',label),element('dd',content||'Sin especificar')); list.append(item);
      }
    }
  }
  function go(step) {
    if(busy||portrait.busy()||step<0||step>=allPages.length) return;
    if(!readOnly&&step>current) for(let index=0;index<step;index++) if(!validateStep(index)) return;
    if(step===3&&!npc) renderReview();
    feedback.textContent=''; show(step);
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault(); if(readOnly||busy||portrait.busy()) return;
    if(current<3&&!(npc&&!personalNpc&&current===0)) { go(current+1); return; }
    for(let index=0;index<=(npc?current:2);index++) if(!validateStep(index)) return;
    if(personalNpc&&personalSend?.checked&&!personalCampaign.reportValidity())return;
    await onCreate(draft(),create);
  });
  if(character){publicDescription.value=character.description||'';for(const control of pageHost.querySelectorAll('.creator-page input,.creator-page textarea,.creator-page select,.creator-page button'))control.disabled=true;}enhanceCheckboxes(form);updateCalculated(); show(0,false);
  return {destroy(){portrait.destroy();},setBusy(value) {busy=value;form.inert=value;form.setAttribute('aria-busy',String(value));}};
}
