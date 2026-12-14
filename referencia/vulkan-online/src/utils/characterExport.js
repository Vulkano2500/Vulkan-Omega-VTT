// ============================================================
// characterExport.js — Formato común del .json de personaje
//
// Antes esta lógica vivía duplicada en character.js (exportación
// manual desde el creador de fichas). Ahora también la usa
// characterSheet.js, que exporta automáticamente al pulsar Guardar
// en el panel de ficha del tablero — así que se centraliza aquí para
// que ambos flujos generen siempre el mismo formato de archivo (el
// que playerBar.js sabe leer al importar).
// ============================================================

export function toNum(v) {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

export function slugify(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'personaje';
}

// raw: volcado plano de campos data-field (mismas claves que usa
// character.html y que se guardan en t.sheet en el tablero).
// overrides (opcional): valores a preferir por sobre los de "raw".
// characterSheet.js lo usa para priorizar los campos "vivos" del
// token en el tablero (nombre, imagen, PG) por si difieren de lo
// último grabado en el volcado plano.
export function buildBoardExport(raw, overrides) {
  const o = overrides || {};
  const name = o.name || raw.char_name || 'Personaje';
  const image = o.image !== undefined ? o.image : (raw.appearance_image || null);
  const hpCurrent = o.hpCurrent !== undefined ? o.hpCurrent : toNum(raw.hp_current);
  const hpMax = o.hpMax !== undefined ? o.hpMax : toNum(raw.hp_max);
  return {
    name,
    image,
    hp: {
      current: hpCurrent,
      max: hpMax,
      temp: toNum(raw.hp_temp),
    },
    class_level: raw.class_level || '',
    race: raw.race || '',
    background: raw.background || '',
    alignment: raw.alignment || '',
    level: parseInt(raw.level) || 1,
    ac: raw.ac || '',
    speed: raw.speed || '',
    exportedAt: new Date().toISOString(),
    sheet: raw,
  };
}

// Descarga el payload como archivo .json (mismo patrón que ya usaba
// character.html: Blob + <a download> + revocar el object URL).
export function downloadCharacterJson(payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = slugify(payload.name) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
