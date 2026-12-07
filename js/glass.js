// =========================================
//  HabitX – Modo Glass (WebGlassFX)
//  Vidrio esmerilado / líquido con animaciones sobre un fondo de burbujas.
//  Se activa desde Ajustes → Preferencias → "Efecto glass".
//  La librería se carga solo cuando el modo está activo.
// =========================================

const LIB_URL = new URL('../vendor/webglassfx/webglassfx.module.js', import.meta.url).href;
const STORE_SETTINGS = 'habitx_settings';

// Qué elementos se vuelven vidrio y con qué efectos.
// Las piezas que ya usan transform para posicionarse (header, toast, hojas modales)
// van sin animaciones de puntero para no pisar su transform.
const APP_TARGETS = [
  { sel: '.app-header',        opts: { liquid: { refraction: 0.45, aberration: 0.2 } } },
  { sel: '.bottom-nav',        opts: { liquid: { refraction: 0.7, aberration: 0.3 }, animate: { highlight: true, press: 0.03 } } },
  { sel: '.btn-create-habit',  opts: { liquid: { refraction: 0.6, aberration: 0.25 }, animate: { highlight: true, press: 0.08, ripple: true } } },
  { sel: '.habit-quick-card',  opts: { animate: { highlight: true, tilt: 7, press: 0.05 } } },
  { sel: '.progress-inline',   opts: { animate: { highlight: true } } },
  { sel: '.stats-sum-card',    opts: { animate: { highlight: true, tilt: 5, press: 0.03 } } },
  { sel: '.stats-chart-card',  opts: { animate: { highlight: true } } },
  { sel: '#Stats .cal-section, #Home .cal-section', opts: { animate: { highlight: true } } },
  { sel: '.config-item',       opts: { animate: { highlight: true, press: 0.025 } } },
  { sel: '.config-logo-block', opts: { animate: { highlight: true, tilt: 6 } } },
  { sel: '.toast',             opts: {} },
];

// En el login solo la tarjeta es vidrio: un vidrio dentro de otro no ve el fondo
// (el padre con backdrop-filter lo "ciega"), así que lo de adentro va con CSS.
const LOGIN_TARGETS = [
  { sel: '.login-card', opts: { liquid: { refraction: 0.55, aberration: 0.25, bezel: 30 }, animate: { highlight: true, tilt: 4 } } },
];

// Paletas de burbujas: solo el violeta de la X del logo (--accent-light de cada tema)
const PALETTES = {
  dark:  { background: ['#090b14', '#140f26'], colors: ['#8d70ff'] },
  light: { background: ['#eef0f5', '#ebe7fb'], colors: ['#5b3df0'], light: true },
};

let lib = null;
let libPromise = null;
let active = false;
let targets = APP_TARGETS;
let observer = null;
let navObserver = null;
let scanQueued = false;
let bubbles = null;
let bgEl = null;
const instances = new Map(); // element → instancia de glass()
const selects = new Map();   // <select> → menú expandible (glassExpand)

// Menús desplegables de HabitX (Ordenar, Período): en modo glass el botón se
// expande en un panel de vidrio líquido con las opciones, como la tarjeta de
// Wi-Fi de la demo de WebGlassFX. El <select> real sigue siendo la fuente de verdad.
const SELECT_SEL = '.custom-select-wrapper select.stats-select';
const SELECT_TEXT = {
  'stats-period-select': { title: 'Período', sub: 'Elegí qué rango de días muestran tus estadísticas.', icon: '📅' },
  'home-sort-select':    { title: 'Ordenar hábitos', sub: 'Elegí cómo se acomodan las tarjetas en Inicio.', icon: '↕️' },
};
const CHEVRON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="12" height="12" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" width="15" height="15" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function createExpandSelect(select) {
  const wrapper = select.closest('.custom-select-wrapper');
  const text = SELECT_TEXT[select.id] || { title: select.getAttribute('aria-label') || 'Opciones', sub: '', icon: '☰' };

  // Botón que reemplaza al del menú propio
  const trigger = el('button', 'gx-select-trigger');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog');
  const value = el('span', 'gx-select-value');
  const chevron = el('span', 'gx-select-chevron');
  chevron.innerHTML = CHEVRON_SVG;
  trigger.append(value, chevron);
  wrapper.append(trigger);

  // Contenido del panel
  const sheet = el('div', 'gx-sheet');
  const head = el('div', 'gx-sheet-head');
  head.append(el('span', 'gx-sheet-icon', text.icon), el('h3', null, text.title));
  const list = el('div', 'gx-option-list');
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', text.title);
  const actions = el('div', 'gx-sheet-actions');
  const cancel = el('button', 'gx-sheet-btn', 'Cancelar');
  cancel.type = 'button';
  cancel.setAttribute('data-wgfx-close', '');
  actions.append(cancel);
  sheet.append(head);
  if (text.sub) sheet.append(el('p', 'gx-sheet-sub', text.sub));
  sheet.append(list, actions);

  const triggerGlass = lib.glass(trigger, { animate: { highlight: true, press: 0.05 } });
  const expand = lib.glassExpand(trigger, {
    content: sheet,
    glass: { liquid: { refraction: 0.5, aberration: 0.2 }, radius: 30, animate: { highlight: true } },
    tilt: 18,
  });

  function render() {
    const current = select.options[select.selectedIndex];
    value.textContent = current ? current.text : '';
    trigger.setAttribute('aria-label', `${text.title}: ${value.textContent}`);
    list.replaceChildren(...Array.from(select.options, opt => {
      const on = opt.value === select.value;
      const row = el('button', 'gx-option' + (on ? ' selected' : ''));
      row.type = 'button';
      row.setAttribute('role', 'radio');
      row.setAttribute('aria-checked', String(on));
      row.dataset.value = opt.value;
      const check = el('span', 'gx-option-check');
      check.innerHTML = CHECK_SVG;
      row.append(el('span', 'gx-option-label', opt.text), check);
      return row;
    }));
  }

  list.addEventListener('click', e => {
    const row = e.target.closest('.gx-option');
    if (!row) return;
    const changed = select.value !== row.dataset.value;
    select.value = row.dataset.value;
    render();
    if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
    setTimeout(() => expand.close(), 140); // que se vea el check antes de cerrar
  });

  select.addEventListener('change', render); // cambios desde otro lado (sincronización, importar)
  render();
  wrapper.classList.add('has-glass-select');

  return {
    refresh: render,
    destroy() {
      select.removeEventListener('change', render);
      expand.destroy();
      triggerGlass.destroy();
      trigger.remove();
      sheet.remove();
      wrapper.classList.remove('has-glass-select');
    },
  };
}

export function readGlassSetting() {
  try { return JSON.parse(localStorage.getItem(STORE_SETTINGS) || '{}').glass === true; }
  catch { return false; }
}

function loadLib() {
  libPromise ??= import(LIB_URL).then(m => (lib = m));
  return libPromise;
}

function isLightTheme() {
  const t = document.documentElement.dataset.theme;
  if (t === 'light') return true;
  if (t === 'system') return window.matchMedia('(prefers-color-scheme: light)').matches;
  return false;
}

// ── Fondo de burbujas ──
function mountBackground() {
  if (!bgEl) {
    bgEl = document.createElement('div');
    bgEl.id = 'glass-bg';
    bgEl.setAttribute('aria-hidden', 'true');
    document.body.prepend(bgEl);
  }
  const palette = isLightTheme() ? PALETTES.light : PALETTES.dark;
  if (bubbles) bubbles.update({ palette });
  else bubbles = lib.glassBubbles(bgEl, { palette, count: 3, speed: 0.4, parallax: 0.6, size: 1.4, seed: 20 });
}

function unmountBackground() {
  bubbles?.destroy();
  bubbles = null;
  bgEl?.remove();
  bgEl = null;
}

// ── Aplicar vidrio a los elementos (también a los que se crean después) ──
function scan() {
  scanQueued = false;
  if (!active || !lib) return;

  for (const [el, inst] of instances) {
    if (!el.isConnected) { inst.destroy(); instances.delete(el); }
  }
  for (const [select, inst] of selects) {
    if (!select.isConnected) { inst.destroy(); selects.delete(select); }
  }
  document.querySelectorAll(SELECT_SEL).forEach(select => {
    if (selects.has(select)) return;
    try { selects.set(select, createExpandSelect(select)); }
    catch (err) { console.warn('[HabitX glass]', err); }
  });

  for (const { sel, opts } of targets) {
    document.querySelectorAll(sel).forEach(el => {
      if (instances.has(el)) return;
      try { instances.set(el, lib.glass(el, opts)); }
      catch (err) { console.warn('[HabitX glass]', err); }
    });
  }
  updateNavPill();
}

function queueScan() {
  if (scanQueued) return;
  scanQueued = true;
  requestAnimationFrame(scan);
}

// ── Ventanas (Detalles, Crear, Editar, Historial, Confirmar) ──
// En modo glass se muestran en el mismo panel que los menús Período / Ordenar:
// un glassExpand que crece desde lo que tocaste. La app sigue abriéndolas y
// cerrándolas con overlay.hidden; acá solo se "hospeda" su contenido en el panel.
const OVERLAY_SEL = '.modal-overlay, .confirm-overlay';
const PANEL_GLASS = { liquid: { refraction: 0.5, aberration: 0.2 }, radius: 30, animate: { highlight: true } };
const hosted = new Map();   // overlay → { expand, proxy }
const unhosting = new Map(); // overlay → promesa del cierre en curso
let overlayObserver = null;
let lastPress = null;

function rememberPress(e) {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const el = target.closest('.habit-quick-card, button, a, .config-item, [role="button"]') || target;
  lastPress = { rect: el.getBoundingClientRect(), radius: getComputedStyle(el).borderRadius, x: e.clientX, y: e.clientY, t: performance.now() };
}

// Un elemento invisible en el lugar de lo que se tocó: el panel crece desde ahí
// y vuelve ahí al cerrarse, aunque la app redibuje la tarjeta mientras tanto.
function makeProxy() {
  const recent = lastPress && performance.now() - lastPress.t < 4000 ? lastPress : null;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const r = recent?.rect ?? { left: vw / 2 - 40, top: vh / 2 - 40, width: 80, height: 80 };
  const proxy = el('div', 'gx-expand-proxy');
  proxy.setAttribute('aria-hidden', 'true');
  Object.assign(proxy.style, {
    left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    borderRadius: recent?.radius || '20px',
  });
  document.body.append(proxy);
  return { proxy, point: recent ? { x: recent.x, y: recent.y } : undefined };
}

function requestAppClose(overlay) {
  const btn = overlay.classList.contains('confirm-overlay')
    ? document.getElementById('confirm-cancel')
    : document.querySelector(`[data-gx-host="${overlay.id}"] .modal-close-btn`);
  btn?.click();
}

async function hostOverlay(overlay) {
  await unhosting.get(overlay); // si se estaba cerrando, esperar
  if (!active || overlay.hidden || hosted.has(overlay)) return;
  const content = overlay.querySelector(':scope > .modal-sheet, :scope > .confirm-dialog');
  if (!content) return;

  const { proxy, point } = makeProxy();
  const isConfirm = overlay.classList.contains('confirm-overlay');
  const expand = lib.glassExpand(proxy, {
    content,
    glass: PANEL_GLASS,
    tilt: 18,
    closeButton: false, // cada ventana ya tiene su × o sus botones
    label: overlay.getAttribute('aria-label') || undefined,
  });
  expand.panel.classList.add('gx-host-panel');
  if (isConfirm) expand.panel.classList.add('gx-host-confirm');
  expand.panel.dataset.gxHost = overlay.id;
  overlay.classList.add('gx-hosted');

  // Escape o tocar afuera cierran el panel: avisarle a la app para que cierre la ventana
  proxy.addEventListener('wgfx-close', () => {
    if (!overlay.hidden) requestAppClose(overlay);
  });

  hosted.set(overlay, { expand, proxy });
  expand.open(point);
}

function unhostOverlay(overlay, { animate = true } = {}) {
  const h = hosted.get(overlay);
  if (!h) return;
  hosted.delete(overlay);
  const done = (async () => {
    if (animate) await h.expand.close();
    h.expand.destroy(); // devuelve el contenido al overlay
    h.proxy.remove();
    overlay.classList.remove('gx-hosted');
  })();
  unhosting.set(overlay, done);
  done.finally(() => { if (unhosting.get(overlay) === done) unhosting.delete(overlay); });
}

function syncOverlay(overlay) {
  if (!overlay.hidden && !hosted.has(overlay)) hostOverlay(overlay);
  else if (overlay.hidden && hosted.has(overlay)) unhostOverlay(overlay);
}

// ── Píldora de vidrio que se desliza al botón activo del dock ──
function updateNavPill() {
  const nav = document.querySelector('.bottom-nav');
  if (!nav) return;
  let pill = nav.querySelector('.nav-pill');
  if (!active) { pill?.remove(); return; }
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
  }
  const btn = nav.querySelector('.nav-btn.active');
  if (!btn) { pill.style.opacity = '0'; return; }
  pill.style.opacity = '1';
  pill.style.setProperty('--pill-x', `${btn.offsetLeft}px`);
  pill.style.setProperty('--pill-w', `${btn.offsetWidth}px`);
}

function watch() {
  observer = new MutationObserver(queueScan);
  observer.observe(document.body, { childList: true, subtree: true });

  const nav = document.querySelector('.bottom-nav');
  if (nav) {
    navObserver = new MutationObserver(updateNavPill);
    navObserver.observe(nav, { attributes: true, subtree: true, attributeFilter: ['class'] });
  }
  window.addEventListener('resize', updateNavPill);

  overlayObserver = new MutationObserver(records => records.forEach(r => syncOverlay(r.target)));
  document.querySelectorAll(OVERLAY_SEL).forEach(ov => {
    overlayObserver.observe(ov, { attributes: true, attributeFilter: ['hidden'] });
    syncOverlay(ov);
  });
  document.addEventListener('pointerdown', rememberPress, true);
}

function unwatch() {
  observer?.disconnect();
  navObserver?.disconnect();
  overlayObserver?.disconnect();
  observer = navObserver = overlayObserver = null;
  window.removeEventListener('resize', updateNavPill);
  document.removeEventListener('pointerdown', rememberPress, true);
  for (const overlay of [...hosted.keys()]) unhostOverlay(overlay, { animate: false });
}

/**
 * Activa o desactiva el modo glass.
 * @param {boolean} on
 * @param {{ page?: 'app' | 'login' }} [opts]
 */
export async function setGlass(on, { page = 'app' } = {}) {
  targets = page === 'login' ? LOGIN_TARGETS : APP_TARGETS;
  document.documentElement.dataset.glass = on ? 'on' : 'off';

  if (!on) {
    if (!active) return;
    active = false;
    unwatch();
    for (const inst of instances.values()) inst.destroy();
    instances.clear();
    for (const inst of selects.values()) inst.destroy();
    selects.clear();
    unmountBackground();
    updateNavPill();
    return;
  }

  if (active) return;
  active = true;
  try {
    await loadLib();
  } catch (err) {
    console.warn('[HabitX glass] No se pudo cargar WebGlassFX:', err);
    active = false;
    document.documentElement.dataset.glass = 'off';
    return;
  }
  if (!active) return; // se desactivó mientras cargaba
  mountBackground();
  scan();
  watch();
}

/** Sincroniza los menús glass cuando el <select> cambia desde código (sin evento change). */
export function refreshGlassSelects() {
  for (const inst of selects.values()) inst.refresh();
}

/** Llamar cuando cambia el tema: ajusta la paleta del fondo. */
export function refreshGlassTheme() {
  if (active && lib) mountBackground();
}

export function isGlassActive() {
  return active;
}
