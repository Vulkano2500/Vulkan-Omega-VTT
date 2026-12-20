import {SKILL_ABILITIES,modifier,proficiency} from './workspace-ui.mjs';
export const NPC_TYPES={ally:{label:'Aliado',color:'#132c48',chip:'#90bcff'},enemy:{label:'Enemigo',color:'#491b24',chip:'#ff8694'},common:{label:'Común',color:'#322047',chip:'#c4a2ff'},pet:{label:'Mascota',color:'#153b2c',chip:'#ff9fce'},familiar:{label:'Familiar',color:'#322047',chip:'#f4cd6b'}};
export const IMAGE_CATEGORIES={map:'Mapas',portrait:'Retratos',scene:'Escenas y handouts',cover:'Portadas',other:'Otras imágenes'};
export function sparseSheet(sheet){
 return Object.fromEntries(Object.entries(sheet).filter(([,value])=>value!==''&&value!==undefined&&value!==null&&!(typeof value==='number'&&!Number.isFinite(value))));
}
export function npcProficiency(sheet){return sheet.proficiency_bonus??(Number.isFinite(sheet.level)?proficiency(sheet.level):NaN);}
export function npcSkillBonus(sheet,key){
 const ability=key.startsWith('save_prof_')?key.slice(10):SKILL_ABILITIES[key.slice(11)];
 return modifier(sheet[`score_${ability}`])+(sheet[key]?npcProficiency(sheet):0);
}
