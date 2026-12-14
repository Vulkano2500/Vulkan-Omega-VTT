// ============================================================
// utils.js — Utilidades genéricas reutilizables en toda la app
// ============================================================

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

export function initials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

export function pointsToAttr(points) {
  return points.map(p => `${p.x},${p.y}`).join(' ');
}
