export const SHEET_PAGES = [
  { id: 'overview', label: 'Resumen', sections: ['Identidad', 'Atributos'] },
  { id: 'combat', label: 'Combate', sections: ['Combate'] },
  { id: 'skills', label: 'Competencias', sections: ['Competencias'] },
  { id: 'equipment', label: 'Equipo y recursos', sections: ['Equipo y recursos'] },
  { id: 'spells', label: 'Conjuros', sections: ['Conjuros'] },
  { id: 'story', label: 'Historia', sections: ['Rasgos e historia', 'Apariencia'] },
];
export const SKILL_ABILITIES = {
  acrobacias: 'dex', trato_animales: 'wis', arcanos: 'int', atletismo: 'str', engano: 'cha',
  historia: 'int', perspicacia: 'wis', intimidacion: 'cha', investigacion: 'int', medicina: 'wis',
  naturaleza: 'int', percepcion: 'wis', interpretacion: 'cha', persuasion: 'cha', religion: 'int',
  juego_manos: 'dex', sigilo: 'dex', supervivencia: 'wis',
};
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function searchEntries(home, query, scope = 'all') {
  // home ya procede de una consulta autorizada. Esta función solo filtra esa lista.
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  const entries = [];
  if (scope !== 'characters') for (const c of home.campaigns || []) {
    entries.push({ type: 'campaign', id: c.id, name: c.name,
      detail: `${c.is_gm ? 'GM' : 'Jugador'} · ${c.archived ? 'Archivada' : 'Activa'}`, search: `${c.name} ${c.description}` });
  }
  if (scope !== 'campaigns') for (const c of home.characters || []) {
    entries.push({ type: 'character', id: c.id, name: c.name,
      detail: `${c.class_level || 'Sin clase'} · Nivel ${c.level} · ${c.campaign_name || 'Sin campaña'}`, search: `${c.name} ${c.class_level} ${c.campaign_name || ''}` });
  }
  return entries.filter(entry => words.every(word => normalize(entry.search).includes(word)))
    .slice(0, 24).map(({ search, ...entry }) => entry);
}
export function modifier(score) { return Math.floor((Number(score) - 10) / 2); }
export function proficiency(level) { return 2 + Math.floor((Math.max(1, Math.min(20, Number(level) || 1)) - 1) / 4); }
export function skillBonus(sheet, key) {
  const ability = key.startsWith('save_prof_') ? key.slice('save_prof_'.length) : SKILL_ABILITIES[key.slice('skill_prof_'.length)];
  return modifier(sheet[`score_${ability}`]) + (sheet[key] ? proficiency(sheet.level) : 0);
}
