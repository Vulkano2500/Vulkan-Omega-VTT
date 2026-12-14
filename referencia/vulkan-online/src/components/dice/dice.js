// ============================================================
// dice.js — Selección de dados, lanzamiento y registro
//
// Arquitectura modular (pedida en el rediseño): este archivo
// concentra la LÓGICA de la tirada (estado de selección, cálculo
// de resultados, registro en el log y envío por red). El RENDERIZADO
// 3D vive aparte en dice3d.js, y la INTERFAZ es el markup de
// index.html / css/styles.css. dice.js no sabe cómo se dibuja el
// panel 3D, solo le pasa los resultados ya calculados.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { escapeHtml } from '../../utils/helpers.js';
import { rollDice3D, initDice3D } from './dice3d.js';

const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100];

// Reconstruye una expresión legible ("2d6 + 1d4 + 3") a partir de los
// datos crudos de una tirada (rolls/mod). Se usa tanto para la propia
// tirada local (donde ya se arma desde la selección de dados) como
// para tiradas de OTROS jugadores que llegan por red — el servidor
// solo envía rolls/mod/total, nunca el texto de expresión, así que
// hace falta poder derivarlo en el cliente receptor también.
export function exprFromRolls(rolls, mod) {
  const counts = {};
  rolls.forEach(({ die }) => { counts[die] = (counts[die] || 0) + 1; });
  const parts = Object.keys(counts)
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
    .map(die => `${counts[die]}d${die}`);
  let expr = parts.join(' + ');
  if (mod) expr += (expr ? ` ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}` : `${mod}`);
  return expr;
}

export function logDiceRoll(total, rolls, mod, who, label) {
  const log = el.diceLog;
  if (!log) return;
  const entry = document.createElement('div');
  const hasCrit = rolls.some(x => parseInt(x.die, 10) === 20 && x.r === 20);
  const hasFumble = !hasCrit && rolls.some(x => parseInt(x.die, 10) === 20 && x.r === 1);
  entry.className = 'dice-log-entry' + (hasCrit ? ' crit' : hasFumble ? ' fumble' : '');
  const diceStr = rolls.map(x => `d${x.die}(${x.r})`).join(' + ');
  const whoTag = ` — <i style="color:var(--text-dim)">${escapeHtml(String(who))}</i>`;
  const labelTag = label ? `<span class="dice-log-label">${escapeHtml(label)}</span> ` : '';
  entry.innerHTML = `${labelTag}<b>${total}</b> = ${diceStr}${mod !== 0 ? ` ${mod > 0 ? '+' : ''}${mod}` : ''}${whoTag}`;
  log.appendChild(entry);
  log.scrollTop = log.scrollHeight;
}

// ------------------------------------------------------------------
// Núcleo de una tirada, reutilizable por cualquier módulo (por ahora,
// el propio botón de abajo y las Hojas de Personaje: al hacer click en
// una habilidad/salvación/ataque/hechizo de la ficha). Centralizado
// aquí para que la ficha nunca duplique la lógica de RNG/registro/red
// del panel de dados — solo le pide a dice.js que tire por ella.
// `dice` es un array de { sides, count }; `mod` el modificador plano;
// `label` un texto opcional (ej. "Percepción (Sabiduría)") que viaja
// junto a la tirada para identificarla en el registro de todos.
// ------------------------------------------------------------------
export function executeRoll(diceParts, mod, label, who) {
  let rolls = [], sum = 0;
  diceParts.forEach(({ sides, count }) => {
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1;
      rolls.push({ die: String(sides), r });
      sum += r;
    }
  });
  sum += mod;

  const breakdown = rolls.map(x => `d${x.die}:${x.r}`).join('  ') + (mod !== 0 ? `  mod:${mod > 0 ? '+' : ''}${mod}` : '');
  if (el.diceTray) {
    el.diceTray.innerHTML = `<div class="roll-result">${label ? `<div class="roll-label">${escapeHtml(label)}</div>` : ''}<div class="total">${sum}</div><div class="breakdown">${breakdown}</div></div>`;
  }

  logDiceRoll(sum, rolls, mod, who || 'Tú', label);

  if (Store.isOnline) {
    Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'roll_dice', total: sum, rolls, mod, label } }));
  }

  const expr = diceParts.map(p => `${p.count}d${p.sides}`).join(' + ') + (mod !== 0 ? ` ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}` : '');
  rollDice3D({ rolls, mod, sum, expr, label });
  return { total: sum, rolls, mod };
}

// Parsea expresiones simples tipo "1d20+3", "2d6", "1d8-1" — lo que
// necesitan las Hojas de Personaje (habilidad/salvación/ataque). No
// pretende ser un parser completo de notación de dados.
export function parseSimpleExpr(expr) {
  const clean = String(expr || '1d20').replace(/\s+/g, '');
  const diceParts = [];
  let mod = 0;
  const re = /([+-]?)(\d*)d(\d+)|([+-]\d+)/gi;
  let m;
  while ((m = re.exec(clean))) {
    if (m[3]) {
      const sign = m[1] === '-' ? -1 : 1; // los dados no se "restan" en cantidad, pero se soporta el signo por completitud
      const count = Math.max(1, parseInt(m[2] || '1', 10)) * (sign < 0 ? 1 : 1);
      diceParts.push({ sides: parseInt(m[3], 10), count });
    } else if (m[4]) {
      mod += parseInt(m[4], 10);
    }
  }
  if (diceParts.length === 0) diceParts.push({ sides: 20, count: 1 });
  return { diceParts, mod };
}

export function rollFormula(expr, label, who) {
  const { diceParts, mod } = parseSimpleExpr(expr);
  return executeRoll(diceParts, mod, label, who);
}

function buildExpression() {
  const parts = [];
  DIE_SIDES.forEach(die => {
    const n = Store.diceSelection[die];
    if (n > 0) parts.push(`${n}d${die}`);
  });
  const mod = parseInt(el.modifier.value) || 0;
  let expr = parts.join(' + ');
  if (mod !== 0) expr += (expr ? ` ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}` : `${mod}`);
  return expr;
}

function updateDiceCounts() {
  document.querySelectorAll('.die-row').forEach(row => {
    const die = row.dataset.die;
    const n = Store.diceSelection[die] || 0;
    const countEl = row.querySelector('.die-row-count');
    if (countEl) {
      countEl.textContent = n;
      countEl.dataset.active = n > 0 ? '1' : '0';
    }
  });
  const expr = buildExpression();
  if (el.diceExpression) el.diceExpression.textContent = expr || 'Elige tus dados…';
}

function stepDie(die, dir) {
  const current = Store.diceSelection[die] || 0;
  const next = Math.max(0, current + dir);
  if (next === 0) delete Store.diceSelection[die];
  else Store.diceSelection[die] = next;
  updateDiceCounts();
}

export function initDiceControls() {
  // Selector permanente: cada fila de dado tiene botones -/+ que
  // suben o bajan su cantidad, con expresión actualizada en vivo.
  if (el.diceStepperList) {
    el.diceStepperList.addEventListener('click', function (e) {
      const btn = e.target.closest('.die-step-btn');
      if (!btn) return;
      stepDie(btn.dataset.die, parseInt(btn.dataset.dir, 10));
    });
  }

  if (el.modifierMinus) {
    el.modifierMinus.addEventListener('click', function () {
      el.modifier.value = (parseInt(el.modifier.value) || 0) - 1;
      updateDiceCounts();
    });
  }
  if (el.modifierPlus) {
    el.modifierPlus.addEventListener('click', function () {
      el.modifier.value = (parseInt(el.modifier.value) || 0) + 1;
      updateDiceCounts();
    });
  }
  if (el.modifier) {
    el.modifier.addEventListener('input', updateDiceCounts);
  }

  el.clearDiceBtn.addEventListener('click', function () {
    Store.diceSelection = {};
    el.modifier.value = 0;
    updateDiceCounts();
  });

  el.rollBtn.addEventListener('click', function () {
    const mod = parseInt(el.modifier.value) || 0;
    const dieKeys = Object.keys(Store.diceSelection).filter(d => Store.diceSelection[d] > 0);
    if (dieKeys.length === 0) Store.diceSelection['20'] = 1;

    const expr = buildExpression() || '1d20';

    let rolls = [], sum = 0;
    Object.keys(Store.diceSelection).forEach(die => {
      const count = Store.diceSelection[die];
      for (let i = 0; i < count; i++) {
        const r = Math.floor(Math.random() * parseInt(die)) + 1;
        rolls.push({ die, r });
        sum += r;
      }
    });
    sum += mod;

    const breakdown = rolls.map(x => `d${x.die}:${x.r}`).join('  ') + (mod !== 0 ? `  mod:${mod > 0 ? '+' : ''}${mod}` : '');
    el.diceTray.innerHTML = `<div class="roll-result"><div class="total">${sum}</div><div class="breakdown">${breakdown}</div></div>`;

    // Registro y red: idéntico al comportamiento anterior, no se toca.
    logDiceRoll(sum, rolls, mod, Store.isOnline ? 'Tú' : 'Tú');

    if (Store.isOnline) {
      Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'roll_dice', total: sum, rolls, mod } }));
    }

    // Capa puramente visual: abre el panel flotante con la animación
    // 3D. Si algo falla aquí (sin red, sin WebGL, etc.) la bandeja,
    // el log y el envío por red de arriba ya se completaron.
    rollDice3D({ rolls, mod, sum, expr });
  });

  updateDiceCounts();
  initDice3D();
}