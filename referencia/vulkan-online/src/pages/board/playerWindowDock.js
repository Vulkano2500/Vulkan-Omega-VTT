// ============================================================
// playerWindowDock.js — Columna de herramientas minimizadas (jugador)
//
// Sistema genérico para gestionar los íconos circulares flotantes
// de las herramientas de la vista de jugador que se pueden
// minimizar (por ahora, la herramienta de dibujo — ver
// playerDrawTool.js). Vive en una columna vertical fija en el lado
// izquierdo de la pantalla (ver .player-window-dock en
// components.css), análoga a la columna de la derecha que ya usa
// el GM (ver gmWindowDock / gmWindows.js), pero pensada para
// reutilizarse desde cualquier herramienta del menú de jugador.
//
// Arquitectura modular (requisito del rediseño): una herramienta
// nueva no requiere tocar este archivo. Solo debe:
//   1) registrarse una vez con registerPlayerTool(key, {...}),
//      indicando su ícono, su etiqueta y cómo consultar/restaurar
//      su propio estado;
//   2) avisar con notifyPlayerToolOpened()/notifyPlayerToolClosed()
//      cuando su propia ventana se abre o se cierra del todo, y
//      llamar a updatePlayerWindowDock() cada vez que cambie si
//      está minimizada o no.
//
// El orden de la columna respeta el orden en que las herramientas
// fueron ABIERTAS (no en el que fueron minimizadas): si se abren
// Dibujo → Ficha → Exportar y luego se minimizan las tres, la
// columna las mantiene en ese mismo orden. Cerrar una herramienta
// la saca de la lista; reabrirla más tarde la reinserta al final,
// como una apertura nueva — mismo comportamiento que gmWindows.js.
// ============================================================

import { el } from '../../core/dom.js';

// key -> { icon, label, isOpen(), isMinimized(), restore() }
const tools = {};

// Orden de apertura de las herramientas registradas.
let openOrder = [];

export function registerPlayerTool(key, { icon, label, isOpen, isMinimized, restore }) {
  tools[key] = { icon, label, isOpen, isMinimized, restore };
}

// Marca una herramienta como abierta: entra (o vuelve a entrar, al
// final) en el orden que respeta la columna.
export function notifyPlayerToolOpened(key) {
  openOrder = openOrder.filter(k => k !== key);
  openOrder.push(key);
  updatePlayerWindowDock();
}

// Marca una herramienta como cerrada del todo: sale de la columna.
export function notifyPlayerToolClosed(key) {
  openOrder = openOrder.filter(k => k !== key);
  updatePlayerWindowDock();
}

// Redibuja la columna a partir del estado actual de cada
// herramienta registrada. Se llama cada vez que una herramienta
// cambia de minimizada <-> restaurada, y también al abrir/cerrar,
// para que los íconos nunca queden desincronizados ni se
// superpongan (el layout en columna, con separación uniforme, lo
// resuelve el propio flex de .player-window-dock en CSS).
export function updatePlayerWindowDock() {
  const dock = el.playerWindowDock;
  if (!dock) return;
  dock.innerHTML = '';
  openOrder.forEach(key => {
    const t = tools[key];
    if (!t || !t.isOpen() || !t.isMinimized()) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'player-window-min-btn';
    btn.title = `Restaurar: ${t.label}`;
    btn.setAttribute('aria-label', `Restaurar herramienta ${t.label}`);
    btn.textContent = t.icon;
    btn.addEventListener('click', () => t.restore());
    dock.appendChild(btn);
  });
}
