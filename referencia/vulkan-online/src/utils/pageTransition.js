// ============================================================
// pageTransition.js — Navegar a otra página pasando siempre por
// loading.html (la pantalla de transición animada), para que
// cambiar de pantalla (inicio ↔ crear personaje, salir de una
// sala...) se sienta consistente en toda la app.
//
// Funciona guardando el destino final en sessionStorage bajo
// 'vulkanNext'; loading.js lo lee, corre su animación de siempre y
// al terminar navega ahí.
//
// El flujo de crear/unirse a sala (home.js -> loading.html ->
// board.html) NO pasa por aquí: ya tenía su propio mecanismo
// ('vulkanEntry'), que además de disparar la transición le dice a
// board.js CÓMO conectarse (modo, nombre, sala) — eso sigue igual.
// ============================================================

import { ROUTES } from '../config/constants.js';

export function goViaLoading(destinationUrl) {
  try { sessionStorage.setItem('vulkanNext', destinationUrl); } catch (e) { /* ignore */ }
  location.href = ROUTES.loading;
}
