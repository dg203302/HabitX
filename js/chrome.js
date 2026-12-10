/* =========================================
   HabitX – Header compacto, dock plegable y anuncio fijo
   (mismo comportamiento que TrAIner: ui_scroll_chrome.js + anuncio_fijo.js)

   - El header se muestra siempre compacto (solo el título y el anuncio).
   - La barra inferior se muestra como un círculo con el ícono de la sección
     actual; al tocarlo se abre la barra completa. Se cierra al elegir una
     sección, al tocar fuera, con Escape o al scrollear.
   - El anuncio de la sección activa se ubica en el hueco del header entre el
     título y el borde derecho si entra; si no, queda como franja encima del dock.
     El nodo del anuncio no se mueve en el DOM (recargaría el iframe): solo
     cambia su posición y su escala.

   Se carga sin defer en el <head> para que el dock ya pinte plegado.
   La animación usa solo opacity, translate y scale (propiedades sueltas, así
   no pisan el transform que usan el centrado y el modo glass).
   ========================================= */
(function () {
  'use strict';
  if (window.HXChrome) return;

  const root = document.documentElement;
  root.classList.add('hx-sc');

  const CLOSE_SCROLL = 24;   // px de scroll que cierran la barra abierta
  const CLOSE_AFTER_PICK = 180; // ms para ver la sección elegida antes de plegar
  const MIN_HEADER_AD_W = 120; // ancho mínimo del hueco del header para el anuncio
  const AD_GAP = 10;         // separación con el título y el dock
  const STRIP_AD_H = 64;     // alto de la franja para anuncios nativos

  // ─────────────────────────────────────────
  //  DOCK PLEGABLE
  // ─────────────────────────────────────────
  let nav = null, fab = null, open = false;
  let scrollStart = new WeakMap();

  function pulse(el) {
    if (!el) return;
    el.classList.add('hx-nav-animating');
    clearTimeout(el._hxAnim);
    el._hxAnim = setTimeout(() => el.classList.remove('hx-nav-animating'), 320);
  }

  function setOpen(on) {
    if (on === open || !nav || !fab) return;
    open = on;
    scrollStart = new WeakMap();
    if (on) {
      // Posición de partida de cada contenedor que scrollea (secciones y slider).
      const scrollers = [document.scrollingElement, ...document.querySelectorAll('.app-main, .section')];
      scrollers.forEach(el => el && scrollStart.set(el, el.scrollTop + el.scrollLeft));
    }
    pulse(nav); pulse(fab);
    root.classList.toggle('hx-nav-open', on);
    fab.setAttribute('aria-expanded', on ? 'true' : 'false');
    nav.toggleAttribute('inert', !on);
    if (on) {
      const first = nav.querySelector('.nav-btn.active') || nav.querySelector('.nav-btn');
      // Foco solo si se abrió con teclado, para no mostrar el anillo al tocar.
      if (first && fab.matches(':focus-visible')) first.focus({ preventScroll: true });
    }
  }

  function refreshFab() {
    if (!fab) return;
    const active = nav.querySelector('.nav-btn.active');
    const label = active ? (active.getAttribute('aria-label') || '') : '';
    fab.setAttribute('aria-label', label ? `Navegación: ${label}` : 'Abrir navegación');
    const svg = active && active.querySelector('svg');
    const html = svg ? svg.outerHTML : '';
    if (fab._hxIcon !== html) {
      fab._hxIcon = html;
      let icon = fab.querySelector('.hx-fab-icon');
      if (!icon) {
        icon = document.createElement('span');
        icon.className = 'hx-fab-icon';
        icon.setAttribute('aria-hidden', 'true');
        fab.appendChild(icon);
      }
      icon.innerHTML = html;
    }
  }

  function initDock() {
    nav = document.querySelector('.bottom-nav:not(.hx-nav-fab)');
    if (!nav || document.querySelector('.hx-nav-fab')) return;

    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'bottom-nav hx-nav-fab';
    fab.setAttribute('aria-expanded', 'false');
    nav.after(fab);
    nav.setAttribute('inert', '');
    refreshFab();

    fab.addEventListener('click', () => setOpen(true));

    // Al elegir una sección, la barra se vuelve a plegar.
    nav.addEventListener('click', (e) => {
      if (!open || !e.target.closest('.nav-btn')) return;
      setTimeout(() => setOpen(false), CLOSE_AFTER_PICK);
    });

    // La sección activa también cambia al deslizar entre secciones.
    new MutationObserver(refreshFab)
      .observe(nav, { attributes: true, subtree: true, attributeFilter: ['class'] });

    // Tocar fuera de la barra solo la cierra: ese toque no activa lo que hay debajo.
    let swallowClick = false;
    document.addEventListener('pointerdown', (e) => {
      if (!open) return;
      if (nav.contains(e.target) || fab.contains(e.target)) return;
      setOpen(false);
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 600);
    }, true);
    document.addEventListener('click', (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    document.addEventListener('keydown', (e) => {
      if (open && e.key === 'Escape') { setOpen(false); fab.focus({ preventScroll: true }); }
    });

    // En HabitX cada sección scrollea por su cuenta (y el slider en horizontal),
    // así que se escucha el scroll de cualquier contenedor.
    document.addEventListener('scroll', (e) => {
      if (!open) return;
      const t = e.target === document ? document.scrollingElement : e.target;
      if (!t) return;
      const pos = t.scrollTop + t.scrollLeft;
      if (!scrollStart.has(t)) { scrollStart.set(t, pos); return; }
      if (Math.abs(pos - scrollStart.get(t)) > CLOSE_SCROLL) setOpen(false);
    }, { capture: true, passive: true });

    // Al volver con el botón "atrás" (bfcache) la barra debe estar cerrada.
    window.addEventListener('pageshow', () => setOpen(false));
  }

  // ─────────────────────────────────────────
  //  ANUNCIO FIJO (header o franja sobre el dock)
  // ─────────────────────────────────────────
  let header = null, adDock = null;

  function activeSlot() {
    const id = document.body.dataset.section || 'Home';
    return document.querySelector(`.header-ad-slot.has-ad[data-ad-for="${id}"]`);
  }

  // Lugar para el anuncio en el header: desde el texto del título hasta el
  // borde derecho del header (respetando su padding).
  function headerGap() {
    const title = header.querySelector('.header-section-title');
    if (!title) return null;
    const content = header.querySelector('.header-content') || header;
    const cr = content.getBoundingClientRect();
    if (cr.height <= 0) return null;
    const range = document.createRange();
    range.selectNodeContents(title);
    const tr = range.getBoundingClientRect();
    const right = cr.right - parseFloat(getComputedStyle(content).paddingRight);
    const left = Math.ceil(tr.right) + AD_GAP;
    const width = Math.floor(right) - left;
    return { left, width, top: cr.top + 6, height: cr.height - 12 };
  }

  function layoutAd() {
    if (!header || !adDock) return;
    const slot = activeSlot();
    let inHeader = false;
    let stripH = 0;

    if (slot) {
      const bw = Number(slot.dataset.adW) || 0;
      const bh = Number(slot.dataset.adH) || 0;
      const gap = bw && bh ? headerGap() : null;
      if (bw && bh) {
        slot.style.setProperty('--hx-bn-w', `${bw}px`);
        slot.style.setProperty('--hx-bn-h', `${bh}px`);
      }

      if (gap && gap.width >= MIN_HEADER_AD_W && gap.height > 0) {
        // Banner: se escala para ocupar el hueco; el alto sale de esa escala.
        inHeader = true;
        const maxW = Math.floor(gap.height * bw / bh);
        const width = Math.min(gap.width, maxW);
        const scale = width / bw;
        const h = Math.round(bh * scale);
        root.style.setProperty('--hx-adh-left', `${Math.round(gap.left + (gap.width - width) / 2)}px`);
        root.style.setProperty('--hx-adh-top', `${Math.round(gap.top + (gap.height - h) / 2)}px`);
        root.style.setProperty('--hx-adh-w', `${width}px`);
        slot.style.setProperty('--hx-ad-scale', scale.toFixed(4));
        slot.style.setProperty('--hx-ad-slot-h', `${h}px`);
      } else if (bw && bh) {
        // Banner en la franja: ocupa el ancho de la franja.
        const w = adDock.clientWidth - 12 || 320;
        const scale = Math.min(1, w / bw);
        slot.style.setProperty('--hx-ad-scale', scale.toFixed(4));
        slot.style.setProperty('--hx-ad-slot-h', `${Math.round(bh * scale)}px`);
      } else {
        // Anuncio nativo (sin tamaño fijo): siempre en la franja, recortado.
        slot.style.setProperty('--hx-ad-slot-h', `${STRIP_AD_H}px`);
      }
    }

    root.classList.toggle('hx-ad-in-header', inHeader);
    root.classList.toggle('hx-ad-strip', !!slot && !inHeader);

    if (slot && !inHeader) {
      // La franja va justo encima del dock.
      const dock = fab || nav;
      const dr = dock ? dock.getBoundingClientRect() : null;
      const bottom = dr && dr.height ? window.innerHeight - dr.top + AD_GAP : 96;
      root.style.setProperty('--hx-ad-bottom', `${Math.round(bottom)}px`);
      stripH = Math.ceil(adDock.getBoundingClientRect().height) + AD_GAP;
    }
    // Espacio libre al final de cada sección para que la franja no tape nada.
    root.style.setProperty('--hx-ad-h', `${stripH}px`);
  }

  let raf = 0;
  function scheduleAd() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(layoutAd);
  }

  function initAd() {
    header = document.getElementById('app-header');
    adDock = document.querySelector('.header-ads');
    if (!header || !adDock) return;
    scheduleAd();

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(scheduleAd);
      ro.observe(header);
      ro.observe(adDock);
      adDock.querySelectorAll('.header-ad-slot').forEach(s => ro.observe(s));
    }
    // El título cambia con cada sección; los anuncios se agregan más tarde.
    const mo = new MutationObserver(scheduleAd);
    mo.observe(header, { childList: true, subtree: true, characterData: true });
    mo.observe(adDock, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-section'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleAd).catch(() => {});
    window.addEventListener('resize', scheduleAd, { passive: true });
    window.addEventListener('orientationchange', scheduleAd, { passive: true });
  }

  function init() {
    initDock();
    initAd();
  }

  window.HXChrome = {
    open: () => setOpen(true),
    close: () => setOpen(false),
    get isOpen() { return open; },
    layoutAd: scheduleAd,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
