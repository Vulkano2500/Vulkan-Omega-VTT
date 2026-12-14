// ============================================================
// ui-controls.js — Comportamiento de componentes reutilizables
//
// bindSizeTriple(): sincroniza tres controles que representan el
// MISMO valor numérico (tamaño de ficha, ancho/alto de objeto,
// tamaño de cuadrícula, etc.):
//   - un <input type="number"> (valor exacto)
//   - un <input type="range" class="pb-range"> (slider moderno)
//   - dos botones +/- (selector "Quantity Input")
//
// Los tres quedan siempre sincronizados y disparan un único
// callback onChange(value) en tiempo real, sin importar cuál de
// los tres controles disparó el cambio.
// ============================================================

/**
 * @param {Object} cfg
 * @param {HTMLInputElement} cfg.numberEl
 * @param {HTMLInputElement} cfg.rangeEl
 * @param {HTMLButtonElement} cfg.minusEl
 * @param {HTMLButtonElement} cfg.plusEl
 * @param {number} cfg.min
 * @param {number} cfg.max
 * @param {number} cfg.step
 * @param {(value:number, source:string)=>void} cfg.onChange
 */
export function bindSizeTriple(cfg) {
  const { numberEl, rangeEl, minusEl, plusEl, min, max, step, onChange } = cfg;

  function updateRangeFill() {
    if (!rangeEl) return;
    const pct = ((parseFloat(rangeEl.value) - min) / (max - min)) * 100;
    rangeEl.style.setProperty('--range-progress', clampPct(pct) + '%');
  }
  function clampPct(p) { return Math.max(0, Math.min(100, p)); }

  function setAll(value, source) {
    value = Math.max(min, Math.min(max, value));
    if (numberEl && document.activeElement !== numberEl) numberEl.value = round(value, step);
    if (rangeEl && document.activeElement !== rangeEl) rangeEl.value = value;
    updateRangeFill();
    onChange(value, source);
  }

  function round(v, s) {
    if (s && s < 1) return Math.round(v * (1 / s)) / (1 / s);
    return Math.round(v);
  }

  if (numberEl) {
    numberEl.addEventListener('input', () => {
      const v = parseFloat(numberEl.value);
      if (isNaN(v)) return;
      setAll(v, 'number');
    });
  }
  if (rangeEl) {
    rangeEl.addEventListener('input', () => {
      const v = parseFloat(rangeEl.value);
      if (isNaN(v)) return;
      setAll(v, 'range');
    });
  }
  if (minusEl) {
    minusEl.addEventListener('click', () => {
      const current = parseFloat((numberEl && numberEl.value) || (rangeEl && rangeEl.value) || 0);
      setAll(current - step, 'quantity');
    });
  }
  if (plusEl) {
    plusEl.addEventListener('click', () => {
      const current = parseFloat((numberEl && numberEl.value) || (rangeEl && rangeEl.value) || 0);
      setAll(current + step, 'quantity');
    });
  }

  return {
    /** Actualiza los tres controles sin disparar onChange (para sincronizar desde fuera, ej. datos remotos). */
    setSilently(value) {
      value = Math.max(min, Math.min(max, value));
      if (numberEl) numberEl.value = round(value, step);
      if (rangeEl) rangeEl.value = value;
      updateRangeFill();
    },
  };
}

/**
 * Habilita/inhabilita en bloque los tres controles de un size-triple
 * (usado cuando una ficha ajena no es editable, por ejemplo).
 */
export function setSizeTripleDisabled(cfg, disabled) {
  [cfg.numberEl, cfg.rangeEl, cfg.minusEl, cfg.plusEl].forEach(elx => {
    if (elx) elx.disabled = disabled;
  });
}
