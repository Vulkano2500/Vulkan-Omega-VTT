// ============================================================
// loading.js — Pantalla de transición entre páginas. Es puramente
// cosmética: nunca abre WebSocket, esa conexión real ocurre en
// board.js. Solo reutiliza el carrusel del landing como fondo (más
// oscurecido, ver .loading-screen::before en components.css) y
// muestra el ícono con llamas animadas mientras corre un
// temporizador fijo, bien por debajo del tope de 10s pedido, antes
// de pasar a la página siguiente.
//
// Dos orígenes posibles para esa página siguiente:
//   - 'vulkanEntry' (sessionStorage): el flujo original de
//     crear/unirse a sala. La escribió home.js y también la
//     consume board.js (trae modo/nombre/sala, no solo la ruta) —
//     aquí solo se usa para confirmar que hay algo que cargar y al
//     final siempre se navega a board.html.
//   - 'vulkanNext' (sessionStorage): una URL de destino simple,
//     para cualquier otra transición entre páginas (inicio ↔ crear
//     personaje, salir de una sala...). La escribe
//     src/utils/pageTransition.js -> goViaLoading().
// ============================================================

import { el, cacheDom } from '../../core/dom.js';
import { ROUTES } from '../../config/constants.js';
import { initBackgroundCarousel } from '../home/backgroundCarousel.js';

const DURATION_MS = 5000; // fijo, siempre muy por debajo de los 10s

export function initLoading() {
  cacheDom();

  let hasEntry = false;
  try { hasEntry = !!sessionStorage.getItem('vulkanEntry'); } catch (e) { /* ignore */ }
  let nextUrl = null;
  try { nextUrl = sessionStorage.getItem('vulkanNext'); } catch (e) { /* ignore */ }

  // Si se llegó aquí sin pasar por ninguno de los dos flujos (recarga
  // directa de la URL, enlace guardado...) no hay ninguna página
  // pendiente que cargar.
  if (!hasEntry && !nextUrl) {
    location.href = ROUTES.home;
    return;
  }

  initBackgroundCarousel(el.loadingScreen);

  if (el.loadingBarFill) {
    el.loadingBarFill.style.transitionDuration = DURATION_MS + 'ms';
    // Un frame después, para que la transición de ancho sí se dispare
    // (si se pone el 100% en el mismo tick que el 0% inicial, el
    // navegador no anima el cambio).
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { el.loadingBarFill.style.width = '100%'; });
    });
  }

  setTimeout(() => {
    if (nextUrl) {
      try { sessionStorage.removeItem('vulkanNext'); } catch (e) { /* ignore */ }
      location.href = nextUrl;
    } else {
      location.href = ROUTES.board + location.search;
    }
  }, DURATION_MS);
}
