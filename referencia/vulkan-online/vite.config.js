import { defineConfig } from 'vite';
import { resolve } from 'path';

// ============================================================
// vite.config.js — Build multipágina.
//
// Cada página de la app (ver README "Mapa de páginas") es un HTML en
// la raíz del proyecto, con su propio script de entrada bajo
// src/pages/<pagina>/. Vite las empaqueta todas por separado
// (code-splitting natural entre páginas: dashboard.html no descarga
// el código del tablero, y viceversa).
//
// En desarrollo, `npm run dev` levanta Vite en :5173 y proxea /api al
// backend Express (`npm run server`, puerto 3000, ver server.js). El
// WebSocket NO pasa por este proxy: se conecta directo al backend
// (ver src/config/constants.js -> getWsUrl()), así que en dev hace
// falta tener el backend corriendo aparte.
// ============================================================

// ============================================================
// vite.config.js — Build multipágina.
//
// Páginas: index.html (landing: crear sala/unirse), loading.html
// (transición visual, sin lógica de red), board.html (el tablero) y
// character.html (creador de hoja de personaje D&D 5e, autónomo —
// exporta un .json que luego se importa en la barra de jugador del
// tablero, ver src/pages/board/playerBar.js).
//
// En desarrollo, `npm run dev` levanta Vite en :5173 y proxea /api al
// backend Express (`npm run server`, puerto 3000, ver server.js). El
// WebSocket NO pasa por este proxy: se conecta directo al backend
// (ver src/config/constants.js -> getWsUrl()), así que en dev hace
// falta tener el backend corriendo aparte.
// ============================================================

const root = resolve(__dirname);

export default defineConfig({
  root,
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        loading: resolve(root, 'loading.html'),
        board: resolve(root, 'board.html'),
        character: resolve(root, 'character.html'),
      },
    },
  },
  server: {
    port: 5173,
  },
});
