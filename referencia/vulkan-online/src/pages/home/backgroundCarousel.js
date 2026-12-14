// ============================================================
// backgroundCarousel.js — Fondo del landing: va rotando entre varias
// ilustraciones con un fundido suave, cada 4 segundos.
//
// Usa dos capas (.landing-bg-layer) que se turnan en opacidad — nunca
// se ve un salto brusco entre una imagen y otra, ni un cuadro en
// blanco mientras la siguiente termina de descargar.
// ============================================================

import bg1 from '../../assets/images/landing/landing-1.jpg';
import bg2 from '../../assets/images/landing/landing-2.jpg';
import bg3 from '../../assets/images/landing/landing-3.jpg';
import bg4 from '../../assets/images/landing/landing-4.jpg';
import bg5 from '../../assets/images/landing/landing-5.jpg';
import bg6 from '../../assets/images/landing/landing-6.jpg';
import bg7 from '../../assets/images/landing/landing-7.jpg';
import bg8 from '../../assets/images/landing/landing-8.jpg';
import bg9 from '../../assets/images/landing/landing-9.jpg';
import bg10 from '../../assets/images/landing/landing-10.jpg';
import bg11 from '../../assets/images/landing/landing-11.jpg';
import bg12 from '../../assets/images/landing/landing-12.jpg';
import bg13 from '../../assets/images/landing/landing-13.jpg';
import bg14 from '../../assets/images/landing/landing-14.jpg';
import bg15 from '../../assets/images/landing/landing-15.jpg';
import bg16 from '../../assets/images/landing/landing-16.jpg';

const IMAGES = [bg1, bg2, bg3, bg4, bg5, bg6, bg7, bg8, bg9, bg10, bg11, bg12, bg13, bg14, bg15, bg16];
const INTERVAL_MS = 4000;
const FADE_MS = 600; // debe coincidir con la transición de .landing-bg-layer en components.css

function preload(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = resolve; // si una imagen falla, seguimos con la rotación igual
    img.src = src;
  });
}

// containerEl: el nodo donde se insertan las capas (debe ser
// position:fixed/relative — aquí siempre es #homeScreen, la propia
// .landing). Las capas se insertan al principio para quedar detrás
// del resto del contenido (ver z-index en components.css).
export function initBackgroundCarousel(containerEl) {
  if (!containerEl || IMAGES.length === 0) return;

  const layerA = document.createElement('div');
  const layerB = document.createElement('div');
  layerA.className = 'landing-bg-layer';
  layerB.className = 'landing-bg-layer';
  containerEl.prepend(layerB);
  containerEl.prepend(layerA);

  let index = 0;
  let showingA = true;
  layerA.style.backgroundImage = `url(${IMAGES[index]})`;
  layerA.classList.add('visible');

  // Deja lista la siguiente imagen bastante antes de que le toque
  // salir, para que el fundido nunca tenga que esperar una descarga.
  preload(IMAGES[(index + 1) % IMAGES.length]);

  async function showNext() {
    index = (index + 1) % IMAGES.length;
    const src = IMAGES[index];
    await preload(src);
    const incoming = showingA ? layerB : layerA;
    const outgoing = showingA ? layerA : layerB;
    incoming.style.backgroundImage = `url(${src})`;
    incoming.classList.add('visible');
    outgoing.classList.remove('visible');
    showingA = !showingA;
    // Precarga la que viene después, con margen de sobra antes de
    // que el próximo intervalo la necesite.
    setTimeout(() => preload(IMAGES[(index + 1) % IMAGES.length]), FADE_MS);
  }

  setInterval(showNext, INTERVAL_MS);
}
