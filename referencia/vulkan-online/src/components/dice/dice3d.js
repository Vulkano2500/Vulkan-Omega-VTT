// ============================================================
// dice3d.js — Panel flotante de dados 3D
//
// Responsabilidad única: renderizado y animación. No calcula
// tiradas (eso sigue en dice.js) ni conoce el estado de selección.
// Recibe los resultados ya calculados y los anima con una física
// simplificada (gravedad, rebotes, fricción angular) usando
// Three.js, cargado vía CDN a través del import map de index.html.
//
// Si Three.js no está disponible (sin red, CDN caído, etc.) el
// panel simplemente no se muestra: el resto del flujo de dados
// (bandeja, log, red) sigue funcionando exactamente igual, porque
// esa lógica vive en dice.js y no depende de este módulo.
// ============================================================

import { el } from '../../core/dom.js';

// Skins de material — cosmético puro y 100% del lado del cliente: no
// viaja por red ni se guarda en el estado de la sala, cada jugador
// elige el suyo (persistido en localStorage) y ve sus propios dados
// con ese acabado. Los demás jugadores siguen viendo los suyos con
// el skin que ELLOS tengan elegido — la tirada en sí (rolls/mod/sum)
// es siempre la misma para todos.
//
// Cada skin cubre los 7 "modelos" de dado (4/6/8/10/12/20/100) con su
// propia paleta, más rugosidad/metalicidad, un tono de emisión sutil
// (brillo interior tipo gema) y colores de borde/luz de relleno a
// juego. Los degradados de los botones en components.css
// (.dice-skin-swatch[data-skin=...]) usan estos mismos tonos.
const SKINS = {
  escarlata: {
    label: 'Escarlata',
    colors: { 4: 0x980100, 6: 0xB51128, 8: 0xD21C36, 10: 0x5D0810, 12: 0x4B0208, 20: 0xD21C36, 100: 0xF0AE3C },
    roughness: 0.35, metalness: 0.28,
    emissive: 0x000000, emissiveIntensity: 0,
    edgeColor: 0xF7F3F4, edgeOpacity: 0.32,
    rimColor: 0xD21C36,
  },
  obsidiana: {
    label: 'Obsidiana',
    colors: { 4: 0x0C0C12, 6: 0x14141C, 8: 0x1C1C26, 10: 0x0A0A10, 12: 0x080810, 20: 0x1C1C26, 100: 0x2A2A3A },
    roughness: 0.15, metalness: 0.75,
    emissive: 0x2A1A4A, emissiveIntensity: 0.35,
    edgeColor: 0x8F7BFF, edgeOpacity: 0.4,
    rimColor: 0x6A4CFF,
  },
  esmeralda: {
    label: 'Esmeralda',
    colors: { 4: 0x0B3D24, 6: 0x0F5C34, 8: 0x158049, 10: 0x0A2E1C, 12: 0x082418, 20: 0x158049, 100: 0xCBA135 },
    roughness: 0.3, metalness: 0.4,
    emissive: 0x0E6B3A, emissiveIntensity: 0.3,
    edgeColor: 0xBFFFDA, edgeOpacity: 0.36,
    rimColor: 0x1FAE63,
  },
  zafiro: {
    label: 'Zafiro',
    colors: { 4: 0x0C2340, 6: 0x123A66, 8: 0x1A4F8C, 10: 0x081A30, 12: 0x061527, 20: 0x1A4F8C, 100: 0xE8C463 },
    roughness: 0.25, metalness: 0.5,
    emissive: 0x1450A0, emissiveIntensity: 0.3,
    edgeColor: 0x9FD2FF, edgeOpacity: 0.4,
    rimColor: 0x2F7FE0,
  },
  marfil: {
    label: 'Marfil',
    colors: { 4: 0xEDE3C8, 6: 0xE7DAB8, 8: 0xF2E8CE, 10: 0xDCCFA8, 12: 0xD3C494, 20: 0xF2E8CE, 100: 0xB8860B },
    roughness: 0.5, metalness: 0.08,
    emissive: 0x000000, emissiveIntensity: 0,
    edgeColor: 0x3A2F1F, edgeOpacity: 0.5,
    rimColor: 0xCBB273,
  },
};
const DEFAULT_SKIN = 'escarlata';
const SKIN_STORAGE_KEY = 'vulkanDiceSkin';

function loadSkinPref() {
  try {
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    if (saved && SKINS[saved]) return saved;
  } catch (e) { /* ignore, ej. almacenamiento bloqueado */ }
  return DEFAULT_SKIN;
}

let activeSkinId = loadSkinPref();

const GRAVITY = 9.2;
const FLOOR_Y = -1.05;
const BOUND = 2.7;
const MAX_RENDERED_DICE = 24; // optimización: no animar pools enormes, solo mostrar resultado real

let THREE = null;
let threeLoadFailed = false;
let renderer = null, scene = null, camera = null;
let rimLight = null;
let animId = null;
let resizeObserver = null;
let closeTimer = null;
let hideTimer = null;
let activeDice = [];
const GEOM_CACHE = {};
const MAT_CACHE = {};

async function ensureThree() {
  if (THREE || threeLoadFailed) return THREE;
  try {
    THREE = await import('three');
  } catch (err) {
    console.warn('[dice3d] No se pudo cargar three.js, el panel 3D se omite:', err);
    threeLoadFailed = true;
  }
  return THREE;
}

function getGeom(key) {
  if (GEOM_CACHE[key]) return GEOM_CACHE[key];
  let geo;
  switch (key) {
    case 4: geo = new THREE.TetrahedronGeometry(0.95); break;
    case 6: geo = new THREE.BoxGeometry(1.2, 1.2, 1.2); break;
    case 8: geo = new THREE.OctahedronGeometry(1.05); break;
    case 12: geo = new THREE.DodecahedronGeometry(0.95); break;
    case 20: geo = new THREE.IcosahedronGeometry(1.0); break;
    case 'cone10': geo = new THREE.ConeGeometry(0.85, 1.0, 5); break;
    default: geo = new THREE.IcosahedronGeometry(1.0);
  }
  GEOM_CACHE[key] = geo;
  return geo;
}

function getMaterial(sides) {
  const cacheKey = `${activeSkinId}:${sides}`;
  if (MAT_CACHE[cacheKey]) return MAT_CACHE[cacheKey];
  const skin = SKINS[activeSkinId] || SKINS[DEFAULT_SKIN];
  const mat = new THREE.MeshStandardMaterial({
    color: skin.colors[sides] || skin.colors[20],
    roughness: skin.roughness, metalness: skin.metalness, flatShading: true,
    emissive: skin.emissive, emissiveIntensity: skin.emissiveIntensity,
  });
  MAT_CACHE[cacheKey] = mat;
  return mat;
}

function getEdgeMaterial() {
  const cacheKey = `edges:${activeSkinId}`;
  if (MAT_CACHE[cacheKey]) return MAT_CACHE[cacheKey];
  const skin = SKINS[activeSkinId] || SKINS[DEFAULT_SKIN];
  MAT_CACHE[cacheKey] = new THREE.LineBasicMaterial({ color: skin.edgeColor, transparent: true, opacity: skin.edgeOpacity });
  return MAT_CACHE[cacheKey];
}

function makeDieObject(sides) {
  const mat = getMaterial(sides);
  const edgeMat = getEdgeMaterial();

  if (sides === 10 || sides === 100) {
    const group = new THREE.Group();
    const coneGeo = getGeom('cone10');
    const top = new THREE.Mesh(coneGeo, mat);
    top.position.y = 0.5;
    const bottom = new THREE.Mesh(coneGeo, mat);
    bottom.position.y = -0.5;
    bottom.rotation.x = Math.PI;
    bottom.rotation.y = Math.PI / 5;
    group.add(top, bottom);
    [top, bottom].forEach(m => {
      const edges = new THREE.EdgesGeometry(m.geometry);
      m.add(new THREE.LineSegments(edges, edgeMat));
    });
    return group;
  }

  const geo = getGeom(sides);
  const mesh = new THREE.Mesh(geo, mat);
  const edges = new THREE.EdgesGeometry(geo);
  mesh.add(new THREE.LineSegments(edges, edgeMat));
  return mesh;
}

function lerp(a, b, t) { return a + (b - a) * t; }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function lerpAngle(a, b, t) {
  const diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

function computeLayout(count) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const spacing = 1.45;
  const offset = (cols - 1) * spacing / 2;
  const positions = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    positions.push({
      x: col * spacing - offset + (Math.random() - 0.5) * 0.25,
      y: FLOOR_Y + 0.55,
      z: row * spacing - offset + (Math.random() - 0.5) * 0.25,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
    });
  }
  return positions;
}

function randomStartPos() {
  return { x: (Math.random() - 0.5) * 3, y: 4 + Math.random() * 1.4, z: (Math.random() - 0.5) * 3 };
}
function randomVel() { return { x: (Math.random() - 0.5) * 2.2, y: -0.6 - Math.random(), z: (Math.random() - 0.5) * 2.2 }; }
function randomAngVel() { return { x: (Math.random() - 0.5) * 11, y: (Math.random() - 0.5) * 11, z: (Math.random() - 0.5) * 11 }; }

function dieBadgeClass(sides, value) {
  if (sides === 20) {
    if (value === 20) return 'crit';
    if (value === 1) return 'fumble';
  }
  return '';
}

function initSceneIfNeeded() {
  if (renderer) { resizeRenderer(); return; }

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 5.4, 6.2);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 6, 4);
  scene.add(key);
  const skin = SKINS[activeSkinId] || SKINS[DEFAULT_SKIN];
  rimLight = new THREE.PointLight(skin.rimColor, 0.7, 20);
  rimLight.position.set(-3, 2, -3);
  scene.add(rimLight);

  const floorGeo = new THREE.CircleGeometry(4.2, 48);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a0810, roughness: 0.9, metalness: 0.05, transparent: true, opacity: 0.5 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y - 0.01;
  scene.add(floor);

  renderer = new THREE.WebGLRenderer({ canvas: el.dice3dCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  resizeRenderer();

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => resizeRenderer());
    resizeObserver.observe(el.dice3dStage);
  } else {
    window.addEventListener('resize', resizeRenderer);
  }
}

function resizeRenderer() {
  if (!renderer || !el.dice3dStage) return;
  const w = el.dice3dStage.clientWidth || 1;
  const h = el.dice3dStage.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function toScreenPosition(obj) {
  const vector = new THREE.Vector3();
  obj.getWorldPosition(vector);
  vector.project(camera);
  const rect = el.dice3dStage.getBoundingClientRect();
  return {
    x: (vector.x * 0.5 + 0.5) * rect.width,
    y: (-vector.y * 0.5 + 0.5) * rect.height,
  };
}

function spawnShockwave(x, y, isFumble) {
  const ring = document.createElement('span');
  ring.className = 'dice3d-shockwave' + (isFumble ? ' fumble' : '');
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  el.dice3dBadges.appendChild(ring);
  setTimeout(() => ring.remove(), 720);
}

function flashPanel(isFumble) {
  if (!el.dice3dPanel) return;
  const cls = isFumble ? 'fumble-flash' : 'crit-flash';
  el.dice3dPanel.classList.remove('crit-flash', 'fumble-flash');
  void el.dice3dPanel.offsetWidth; // reflow, para poder re-disparar la animación en tiradas seguidas
  el.dice3dPanel.classList.add(cls);
  setTimeout(() => el.dice3dPanel.classList.remove(cls), 720);
}

function revealBadge(d) {
  const { x, y } = toScreenPosition(d.obj);
  const badge = document.createElement('div');
  const cls = dieBadgeClass(d.sides, d.r);
  badge.className = 'dice3d-die-badge' + (cls ? ' ' + cls : '');
  badge.textContent = d.r;
  badge.style.left = x + 'px';
  badge.style.top = y + 'px';
  el.dice3dBadges.appendChild(badge);
  requestAnimationFrame(() => badge.classList.add('show'));
  d.badgeEl = badge;

  // 20 natural (éxito crítico) o 1 natural (pifia) en un d20: además de
  // la burbuja normal, un anillo expansivo desde ese punto y un
  // destello en todo el panel — puramente decorativo, no cambia el
  // resultado ni el flujo de datos.
  if (cls === 'crit' || cls === 'fumble') {
    spawnShockwave(x, y, cls === 'fumble');
    flashPanel(cls === 'fumble');
  }
}

function stepDie(d, now, dt) {
  if (d.revealed) return;
  const remaining = d.settleAt - now;
  if (remaining <= 0) {
    d.obj.position.set(d.target.x, d.target.y, d.target.z);
    d.obj.rotation.set(d.target.rx, d.target.ry, d.target.rz);
    d.revealed = true;
    revealBadge(d);
    return;
  }

  const t = 1 - remaining / d.totalDuration;
  if (t < 0.62) {
    d.vel.y -= GRAVITY * dt;
    d.pos.x += d.vel.x * dt;
    d.pos.y += d.vel.y * dt;
    d.pos.z += d.vel.z * dt;
    if (d.pos.y < FLOOR_Y) { d.pos.y = FLOOR_Y; d.vel.y = Math.abs(d.vel.y) * 0.42; d.vel.x *= 0.8; d.vel.z *= 0.8; }
    if (d.pos.x > BOUND) { d.pos.x = BOUND; d.vel.x *= -0.6; }
    if (d.pos.x < -BOUND) { d.pos.x = -BOUND; d.vel.x *= -0.6; }
    if (d.pos.z > BOUND) { d.pos.z = BOUND; d.vel.z *= -0.6; }
    if (d.pos.z < -BOUND) { d.pos.z = -BOUND; d.vel.z *= -0.6; }
    d.obj.rotation.x += d.angVel.x * dt;
    d.obj.rotation.y += d.angVel.y * dt;
    d.obj.rotation.z += d.angVel.z * dt;
    d.angVel.x *= 0.988; d.angVel.y *= 0.988; d.angVel.z *= 0.988;
    d.obj.position.set(d.pos.x, d.pos.y, d.pos.z);
  } else {
    const k = easeOutCubic((t - 0.62) / 0.38);
    d.obj.position.set(
      lerp(d.pos.x, d.target.x, k),
      lerp(d.pos.y, d.target.y, k),
      lerp(d.pos.z, d.target.z, k)
    );
    d.obj.rotation.x = lerpAngle(d.obj.rotation.x, d.target.rx, k);
    d.obj.rotation.y = lerpAngle(d.obj.rotation.y, d.target.ry, k);
    d.obj.rotation.z = lerpAngle(d.obj.rotation.z, d.target.rz, k);
  }
}

function updateBadgePositions() {
  activeDice.forEach(d => {
    if (d.badgeEl) {
      const { x, y } = toScreenPosition(d.obj);
      d.badgeEl.style.left = x + 'px';
      d.badgeEl.style.top = y + 'px';
    }
  });
}

function startLoop() {
  if (animId) cancelAnimationFrame(animId);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.033);
    last = now;
    activeDice.forEach(d => stepDie(d, now, dt));
    if (renderer) renderer.render(scene, camera);
    updateBadgePositions();
    animId = requestAnimationFrame(frame);
  }
  animId = requestAnimationFrame(frame);
}

function stopLoop() {
  if (animId) { cancelAnimationFrame(animId); animId = null; }
}

function clearScene() {
  activeDice.forEach(d => scene && scene.remove(d.obj));
  activeDice = [];
  if (el.dice3dBadges) el.dice3dBadges.innerHTML = '';
}

function openPanel() {
  clearTimeout(hideTimer);
  el.dice3dPanel.classList.remove('hidden');
  // Forzar reflow para que la transición de apertura se aplique.
  void el.dice3dPanel.offsetWidth;
  el.dice3dBackdrop.classList.add('show');
  el.dice3dPanel.classList.add('show');
}

function closePanel() {
  clearTimeout(closeTimer);
  el.dice3dBackdrop.classList.remove('show');
  el.dice3dPanel.classList.remove('show');
  hideTimer = setTimeout(() => {
    el.dice3dPanel.classList.add('hidden');
    stopLoop();
    clearScene();
  }, 260);
}

// Antes esto armaba un solo string plano ("d20:14  mod:+3"). Ahora
// arma los mismos datos (rolls/mod, sin tocar de dónde vienen) como
// chips separados — es puramente el render de la tarjeta tipo BG3,
// el dato que representa cada chip es exactamente el mismo de antes.
function renderBreakdownChips(container, rolls, mod) {
  container.innerHTML = '';
  rolls.forEach(x => {
    const isCrit = parseInt(x.die, 10) === 20 && x.r === 20;
    const isFumble = !isCrit && parseInt(x.die, 10) === 20 && x.r === 1;
    const chip = document.createElement('span');
    chip.className = 'dice3d-chip die' + (isCrit ? ' crit' : isFumble ? ' fumble' : '');
    chip.textContent = `d${x.die} · ${x.r}`;
    container.appendChild(chip);
  });
  if (mod !== 0) {
    const chip = document.createElement('span');
    chip.className = 'dice3d-chip mod';
    chip.textContent = `${mod > 0 ? '+' : ''}${mod}`;
    container.appendChild(chip);
  }
}

function overallResultClass(rolls) {
  const hasCrit = rolls.some(x => parseInt(x.die, 10) === 20 && x.r === 20);
  if (hasCrit) return 'crit';
  const hasFumble = rolls.some(x => parseInt(x.die, 10) === 20 && x.r === 1);
  if (hasFumble) return 'fumble';
  return '';
}

// Cambia el skin activo: se aplica a los PRÓXIMOS dados que se creen
// (los materiales van cacheados por skin, no se re-pintan los dados
// ya en pantalla) y a la luz de relleno, que sí es inmediata. Se
// persiste en localStorage para que quede elegido la próxima vez.
function setDiceSkin(skinId) {
  if (!SKINS[skinId] || skinId === activeSkinId) return;
  activeSkinId = skinId;
  try { localStorage.setItem(SKIN_STORAGE_KEY, skinId); } catch (e) { /* ignore */ }
  if (rimLight) rimLight.color.setHex(SKINS[skinId].rimColor);
}

function initDiceSkinPicker() {
  if (!el.diceSkinPicker) return;
  const buttons = el.diceSkinPicker.querySelectorAll('.dice-skin-swatch[data-skin]');
  buttons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.skin === activeSkinId);
  });
  el.diceSkinPicker.addEventListener('click', function (e) {
    const btn = e.target.closest('.dice-skin-swatch[data-skin]');
    if (!btn) return;
    setDiceSkin(btn.dataset.skin);
    buttons.forEach(b => b.classList.toggle('active', b === btn));
  });
}

export function initDice3D() {
  initDiceSkinPicker();
  if (!el.dice3dClose || !el.dice3dBackdrop) return;
  el.dice3dClose.addEventListener('click', closePanel);
  el.dice3dBackdrop.addEventListener('click', closePanel);
}

// rolls: [{die, r}], mod: number, sum: number, expr: string (solo para mostrar)
// who: opcional — nombre de quien tiró. Se omite para la propia tirada
// local (el título por defecto ya deja claro que es la tuya); se pasa
// cuando la tirada llega por red desde otro jugador/GM, para que quien
// mira sepa de quién son los dados que están rodando.
export async function rollDice3D({ rolls, mod, sum, expr, label, who }) {
  if (!el.dice3dPanel || !el.dice3dCanvas) return; // markup no disponible, no rompe el flujo normal

  const threeMod = await ensureThree();
  if (!threeMod) return; // sin three.js disponible: la bandeja/log/red ya se actualizaron en dice.js

  try {
    initSceneIfNeeded();
    clearScene();
    openPanel();

    if (el.dice3dTitle) {
      el.dice3dTitle.textContent = who ? `🎲 ${who} está tirando…` : '🎲 Tirada en curso…';
    }
    el.dice3dExpr.textContent = expr || '';
    el.dice3dResult.classList.remove('show');
    el.dice3dTotal.className = 'total';

    const capped = rolls.slice(0, MAX_RENDERED_DICE);
    const layout = computeLayout(capped.length);
    const now0 = performance.now();

    activeDice = capped.map((roll, i) => {
      const sides = parseInt(roll.die, 10);
      const obj = makeDieObject(sides);
      const start = randomStartPos();
      obj.position.set(start.x, start.y, start.z);
      scene.add(obj);
      const totalDuration = 900 + Math.random() * 500 + i * 45;
      return {
        obj, sides, r: roll.r,
        pos: { ...start },
        vel: randomVel(),
        angVel: randomAngVel(),
        target: layout[i],
        totalDuration,
        settleAt: now0 + totalDuration,
        revealed: false,
      };
    });

    if (rolls.length > capped.length) {
      el.dice3dExpr.textContent = `${expr || ''}  (+${rolls.length - capped.length} dados más)`;
    }

    startLoop();

    const maxSettle = activeDice.length ? Math.max(...activeDice.map(d => d.settleAt)) : now0;
    clearTimeout(closeTimer);
    const revealDelay = Math.max(0, maxSettle - performance.now()) + 200;
    setTimeout(() => {
      el.dice3dTotal.textContent = sum;
      el.dice3dTotal.className = 'total ' + overallResultClass(rolls);
      renderBreakdownChips(el.dice3dBreakdown, rolls, mod);
      el.dice3dResult.classList.add('show');
      closeTimer = setTimeout(closePanel, 2600);
    }, revealDelay);
  } catch (err) {
    // Cualquier fallo en el renderizado 3D no debe afectar el resto
    // del sistema de dados (bandeja, log y red ya se actualizaron).
    console.warn('[dice3d] Error animando la tirada:', err);
    closePanel();
  }
}
