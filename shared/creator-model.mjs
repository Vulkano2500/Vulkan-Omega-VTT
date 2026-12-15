export const CREATOR_STEPS = ['Identidad y aventura', 'Apariencia e historia', 'Conjuros', 'Revisar y crear'];
export const ABILITIES = ['str','dex','con','int','wis','cha'];
export const PAPER_GROUPS = {
  identity: ['char_name','class_level','level','background','player_name','race','alignment','xp'],
  abilities: ABILITIES.map(key => `score_${key}`),
  saves: ABILITIES.map(key => `save_prof_${key}`),
  skills: ['acrobacias','arcanos','atletismo','engano','historia','interpretacion','intimidacion','investigacion','juego_manos','medicina','naturaleza','percepcion','perspicacia','persuasion','religion','sigilo','supervivencia','trato_animales'].map(key => `skill_prof_${key}`),
  left: ['inspiration','passive_perception','other_prof_lang'],
  combat: ['ac','initiative','speed','hp_max','hp_current','hp_temp','hit_dice','hit_dice_total','death_saves'],
  death: ['death_success_1','death_success_2','death_success_3','death_fail_1','death_fail_2','death_fail_3'],
  attacks: [1,2,3].flatMap(row => [`atk${row}_name`,`atk${row}_bonus`,`atk${row}_dmg`]).concat('attacks_notes','attacks'),
  equipment: ['coin_pc','coin_pp','coin_pe','coin_po','coin_ppi','equipment','resources'],
  traits: ['personality_traits','ideals','bonds','flaws','features'],
  appearance: ['age','height','weight','eyes','skin','hair','appearance_description'],
  history: ['backstory','allies_orgs','symbol_name','symbol','additional_features','treasure'],
  casting: ['spell_class','spell_ability','spell_dc','spell_attack','cantrips','spells'],
  levels: Array.from({length:9},(_,index) => { const level = index+1; return [`slot${level}_total`,`slot${level}_used`,`spells${level}`,`prepared${level}`]; }).flat(),
};
export function fieldStep(field) {
  const [section,key] = field;
  if (section === 'Conjuros') return 2;
  if (section === 'Apariencia' || ['backstory','additional_features','allies_orgs','treasure'].includes(key)) return 1;
  return 0;
}
export function defaults(fields, username = '') {
  return Object.fromEntries(fields.map(([,key,,type,,,initial]) => [key,key === 'player_name' ? username : type === 'number' ? initial : type === 'boolean' ? false : type === 'attacks' ? [] : '']));
}
export function serializeSpells(rows) {
  let length = rows.length;
  while (length > 0 && !rows[length-1].name.trim() && !rows[length-1].prepared) length--;
  return { names: rows.slice(0,length).map(row => row.name).join('\n'), prepared: rows.slice(0,length).map(row => row.prepared ? '1' : '0').join('') };
}
export function parseSpells(names, flags) {
  if (!names && !flags) return [];
  return names.split('\n').map((name,index) => ({ name, prepared: flags[index] === '1' }));
}
