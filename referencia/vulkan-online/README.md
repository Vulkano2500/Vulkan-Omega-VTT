# Vulkan Virtual Tabletop — versión simple (para jugar entre amigos)

> Documentación de la evolución a cuentas, campañas y varios personajes:
> [índice y plan de trabajo](docs/README.md). El paquete distingue el estado
> actual de las funciones propuestas. Primera versión objetivo: D&D 5e 2014
> con ajustes manuales, para un grupo privado de amigos. El resto de este
> README es la descripción histórica y contiene apartados desactualizados.

Mesa de rol online (mapa, dibujo, fichas/tokens, objetos, dados 3D,
niebla de guerra vía visibilidad de fichas/objetos) en tiempo real.

Esta es una versión **deliberadamente simplificada**: sin cuentas,
sin login, sin fichas de personaje persistentes. Se entra a una sala
eligiendo un nombre, nada más. La versión con cuentas, personajes
guardados y sistemas de reglas (D&D 2014/2024, Soulbound) sigue
existiendo como respaldo aparte, pensada para una futura versión
comercial — este repo ya no la contiene.

## Mapa de páginas

Son tres:

- **`index.html`** (landing) — elegir "Crear sala" (entras como GM) o
  "Unirse a una sala" (código de sala + tu nombre). Ver `src/pages/home/home.js`.
- **`loading.html`** (pantalla de carga) — transición puramente visual
  entre el landing y el tablero (ícono con llamas animadas sobre el
  mismo carrusel de fondo, bien oscurecido). No abre conexión alguna.
  Ver `src/pages/loading/loading.js`.
- **`board.html`** (tablero) — la mesa en sí. Ver `src/pages/board/board.js`.

## Identidad sin cuentas

- Al entrar, cada quien elige un nombre. El servidor solo exige que
  ese nombre no esté ya en uso **dentro de esa sala** (ni por otro
  jugador ni por el GM) — ver `dropExistingConnection` / la validación
  de nombre en `server.js`.
- Cada pestaña del navegador genera un `clientSecret` aleatorio (ver
  `getClientSecret()` en `src/services/network.js`), guardado en
  `sessionStorage`. Sirve para que esa misma pestaña pueda
  reconectarse (recarga, red intermitente, cambio de wifi a datos...)
  reclamando su propio lugar en la sala, sin necesitar contraseña ni
  duplicar su entrada en la lista de jugadores.
- La sala recuerda con qué `clientSecret` se creó
  (`room.gmSecret`); solo esa pestaña puede reconectar como GM.
  Cualquier otra pestaña que entre a esa sala (código correcto) entra
  como jugador.
- No hay contraseñas, no hay base de datos: todo el estado de una
  sala (mapa, fichas, objetos, dibujo) vive solo en memoria del
  servidor mientras haya alguien conectado. Si el servidor se
  reinicia, las salas se pierden — es intencional para esta versión.

## Reconexión automática (móvil-friendly)

Pensado para partidas donde alguien cambia de dispositivo o su
conexión se cae a medio jugar (ver `src/services/network.js`):

- El servidor hace *heartbeat* (ping/pong) cada 20s para detectar
  conexiones "zombis" (típico al poner el navegador en segundo plano
  en móvil) y liberarlas rápido en vez de esperar a que el sistema
  operativo lo note.
- El cliente reintenta conectar solo, con backoff, si la conexión se
  cae — y además revisa el estado real del socket al volver a primer
  plano (`visibilitychange`, `pageshow`, evento `online`) en vez de
  esperar pasivamente.
- Los datos para volver a entrar a la sala se guardan en
  `sessionStorage` (no solo en memoria), así que hasta una recarga
  dura de la pestaña (el móvil la descartó en segundo plano) se
  recupera sola, sin volver al landing.

## Cómo correrlo

Dos procesos en desarrollo:

```bash
npm install

# Terminal 1 — API + WebSocket (puerto 3000)
npm run server

# Terminal 2 — Vite (puerto 5173)
npm run dev
```

Abre `http://localhost:5173`.

En producción es un solo proceso:

```bash
npm run build   # genera dist/ (index.html + loading.html + board.html)
npm start        # build + node server.js sirviendo dist/
```

## Estructura

```
src/
  core/        estado (state.js) y caché de referencias al DOM (dom.js)
  services/    network.js — toda la comunicación WebSocket
  components/  dice/ — dados (2D y 3D con Three.js)
  pages/
    home/      landing (elegir sala)
    board/     tablero: viewport, mapa, dibujo, fichas, objetos, import/export
  config/      constants.js (rutas, URL del WebSocket)
  utils/       helpers varios
  styles/      CSS compartido
server.js      Express (estático) + WebSocket (salas en memoria)
```
