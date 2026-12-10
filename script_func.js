// =========================================
//  HabitX – Core Logic v2
// =========================================
import * as Sync from './js/sync.js';
import { setGlass, refreshGlassTheme, refreshGlassSelects } from './js/glass.js';

// ─────────────────────────────────────────
//  DATA LAYER  (localStorage)
// ─────────────────────────────────────────
const STORE_EVENTS = 'habitx_events';
const STORE_LOGS   = 'habitx_logs';

function getEvents() {
  return JSON.parse(localStorage.getItem(STORE_EVENTS) || '[]');
}

function saveEvents(events) {
  localStorage.setItem(STORE_EVENTS, JSON.stringify(events));
  Sync.markDirty();
}

function getLogs() {
  return JSON.parse(localStorage.getItem(STORE_LOGS) || '[]');
}

function saveLogs(logs) {
  localStorage.setItem(STORE_LOGS, JSON.stringify(logs));
  Sync.markDirty();
}

// Fecha local "YYYY-MM-DD" (toISOString usa UTC y adelanta el día pasadas las 21 h en UTC-3)
function toLocalDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// "noviembre de 2026" → "Noviembre de 2026" (CSS capitalize ponía "De")
function capFirst(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Bloquear zoom por pellizco en iOS Safari (ignora user-scalable=no)
['gesturestart', 'gesturechange', 'gestureend'].forEach(type =>
  document.addEventListener(type, e => e.preventDefault(), { passive: false })
);
document.addEventListener('touchmove', e => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });

// Evitar que un toque largo sobre un hábito inicie selección de texto
document.addEventListener('selectstart', e => {
  const el = e.target.nodeType === Node.TEXT_NODE ? e.target.parentElement : e.target;
  if (el && el.closest && el.closest('.habit-quick-card')) e.preventDefault();
});

function getTodayStr() {
  return toLocalDateStr(new Date());
}

function isLoggedToday(eventId) {
  return getLogs().some(l => l.eventId === eventId && l.date === getTodayStr());
}

function countLogsForDay(eventId, dateStr) {
  return getLogs().filter(l => l.eventId === eventId && l.date === dateStr).length;
}

// Adds a new log entry for eventId/dateStr. Habits can be logged more than
// once per day, so this always appends rather than toggling.
function addLog(eventId, dateStr, ts) {
  const logs = getLogs();
  const log = { id: genId(), eventId, date: dateStr, ts: ts != null ? ts : Date.now() };
  logs.push(log);
  saveLogs(logs);
  return log;
}

// Meta diaria del hábito (veces por día). Hábitos viejos no la tienen → 1.
function getGoal(ev) {
  const g = parseInt(ev && ev.goal, 10);
  return g >= 1 ? Math.min(g, 99) : 1;
}

// ─────────────────────────────────────────
//  SETTINGS (preferencias del usuario)
// ─────────────────────────────────────────
const STORE_SETTINGS = 'habitx_settings';
const DEFAULT_SETTINGS = { weekStart: 1, theme: 'dark', homeSort: 'manual', glass: false }; // weekStart: 1 = lunes, 0 = domingo · theme: dark | light | system · homeSort: manual | last | alpha · glass: efecto WebGlassFX

function getSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORE_SETTINGS) || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  localStorage.setItem(STORE_SETTINGS, JSON.stringify(settings));
  Sync.markDirty();
}

// Cantidad de celdas vacías antes del día 1, según el día en que empieza la semana
function weekOffset(year, month) {
  const firstDay = new Date(year, month, 1).getDay(); // 0 = domingo
  return (firstDay - getSettings().weekStart + 7) % 7;
}

const WEEKDAY_SHORT = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const WEEKDAY_LONG  = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Índices de getDay() en el orden en que se muestran (empieza lunes o domingo)
function weekdayOrder() {
  const start = getSettings().weekStart;
  return Array.from({ length: 7 }, (_, i) => (start + i) % 7);
}

function renderWeekdayHeaders() {
  const html = weekdayOrder().map(d => `<span>${WEEKDAY_SHORT[d]}</span>`).join('');
  document.querySelectorAll('.cal-weekdays').forEach(el => { el.innerHTML = html; });
}

// Removes the most recently created log for eventId/dateStr (undo).
function removeLastLog(eventId, dateStr) {
  const logs = getLogs();
  let lastIdx = -1, lastTs = -Infinity;
  logs.forEach((l, i) => {
    if (l.eventId === eventId && l.date === dateStr && l.ts >= lastTs) {
      lastTs = l.ts;
      lastIdx = i;
    }
  });
  if (lastIdx < 0) return false;
  logs.splice(lastIdx, 1);
  saveLogs(logs);
  return true;
}

// Removes one specific log (matched by id, falling back to identity for
// older logs saved before ids existed).
function removeLogRef(log) {
  const logs = getLogs();
  const idx = log.id
    ? logs.findIndex(l => l.id === log.id)
    : logs.findIndex(l => l.eventId === log.eventId && l.date === log.date && l.ts === log.ts);
  if (idx < 0) return false;
  logs.splice(idx, 1);
  saveLogs(logs);
  return true;
}

function getEventLogs(eventId) {
  return getLogs()
    .filter(l => l.eventId === eventId)
    .sort((a, b) => b.ts - a.ts);
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Hábitos de ejemplo que la app cargaba al inicio (ya no se cargan).
// Con la sincronización quedaron duplicados: cada dispositivo creaba los suyos con otro id.
const OLD_SAMPLE_HABITS = [
  { name: 'Meditación', desc: 'Meditar al menos 10 min cada mañana' },
  { name: 'Ejercicio',  desc: 'Salir a correr o hacer 30 min de actividad' },
  { name: 'Lectura',    desc: 'Leer al menos 20 páginas antes de dormir' },
];

// Une los duplicados de los hábitos de ejemplo: se queda con uno (el que más registros tiene)
// y le pasa los registros de las copias. Devuelve null si no había nada que limpiar.
function dedupeSampleHabits(events, logs) {
  const logCount = id => logs.filter(l => l.eventId === id).length;
  const remap = new Map(); // id duplicado → id que se conserva

  OLD_SAMPLE_HABITS.forEach(sample => {
    const copies = events.filter(e => e.name === sample.name && e.desc === sample.desc);
    if (copies.length < 2) return;
    copies.sort((a, b) => logCount(b.id) - logCount(a.id) || (a.createdAt || 0) - (b.createdAt || 0));
    copies.slice(1).forEach(dup => remap.set(dup.id, copies[0].id));
  });
  if (!remap.size) return null;

  return {
    events: events.filter(e => !remap.has(e.id)),
    logs: logs.map(l => (remap.has(l.eventId) ? { ...l, eventId: remap.get(l.eventId) } : l)),
  };
}

function cleanSampleDuplicates() {
  const fixed = dedupeSampleHabits(getEvents(), getLogs());
  if (!fixed) return false;
  saveEvents(fixed.events);
  saveLogs(fixed.logs);
  return true;
}

cleanSampleDuplicates();

// ─────────────────────────────────────────
//  SECTION NAVIGATION
// ─────────────────────────────────────────
const navBtns  = document.querySelectorAll('.nav-btn[data-section]');
const sections = document.querySelectorAll('.section');
const appMain  = document.querySelector('.app-main');

const headerTitles = {
  Home:   { title: 'Mis Hábitos',    subtitle: 'Registrá tu progreso de hoy' },
  Stats:  { title: 'Estadísticas',   subtitle: 'Análisis de tu rendimiento y constancia' },
  Config: { title: 'Configuración', subtitle: 'Personalizá tu experiencia' },
};

// ─────────────────────────────────────────
//  HEADER FLOTANTE + ANUNCIO DE CADA PÁGINA
// ─────────────────────────────────────────
// Banners horizontales (Adsterra "iframe") en el header de cada sección.
// js/chrome.js los escala para que entren en el hueco del header a la derecha
// del título; si no entran, los muestra como franja encima del dock.
// Si Home tiene banner, reemplaza al anuncio nativo (que no entra en el header).
// Por ahora se usa el banner 728x90 de TrAIner (misma cuenta de Adsterra).
const BANNER_728x90 = {
  key: '20fd356d9c7b90b05c268f07099b182f',
  host: 'www.highrevenueformat.com',
  width: 728,
  height: 90,
};
const HEADER_AD_UNITS = {
  Home:   BANNER_728x90,
  Stats:  BANNER_728x90,
  Config: BANNER_728x90,
};

const headerAdLoaded = new Set();
let headerAdQueue = Promise.resolve();

// Adsterra lee la variable global atOptions al cargar invoke.js, así que los
// banners se cargan de a uno para que no se pisen.
function loadHeaderAd(sectionId) {
  const unit = HEADER_AD_UNITS[sectionId];
  const slot = document.querySelector(`.header-ad-slot[data-ad-for="${sectionId}"]`);
  if (!unit || !unit.key || !slot || headerAdLoaded.has(sectionId)) return;
  headerAdLoaded.add(sectionId);

  const box = document.createElement('div');
  box.className = 'header-ad-banner';
  slot.dataset.adW = unit.width;
  slot.dataset.adH = unit.height;
  slot.appendChild(box);
  slot.classList.add('has-ad');
  window.HXChrome?.layoutAd();

  headerAdQueue = headerAdQueue.then(() => new Promise(resolve => {
    window.atOptions = { key: unit.key, format: 'iframe', height: unit.height, width: unit.width, params: {} };
    const script = document.createElement('script');
    script.src = `https://${unit.host || 'www.highperformanceformat.com'}/${unit.key}/invoke.js`;
    script.onload = script.onerror = () => resolve();
    box.appendChild(script);
  }));
}

// Cada sección deja arriba el espacio justo para el header (el anuncio va
// dentro del header o como franja abajo, así que no suma alto arriba)
function updateSectionOffsets() {
  const header = document.getElementById('app-header');
  if (!header) return;
  const top = header.getBoundingClientRect().top;
  const h = header.offsetHeight;
  document.documentElement.style.setProperty('--section-top', `${Math.round(top * 2 + h)}px`);
}

function initHeaderAds() {
  const homeSlot = document.querySelector('.header-ad-slot[data-ad-for="Home"]');
  if (HEADER_AD_UNITS.Home?.key) homeSlot?.querySelector('#ad-home')?.remove();
  else if (homeSlot && homeSlot.querySelector('#ad-home')) homeSlot.classList.add('has-ad');
  Object.keys(HEADER_AD_UNITS).forEach(id => {
    const unit = HEADER_AD_UNITS[id];
    const slot = document.querySelector(`.header-ad-slot[data-ad-for="${id}"]`);
    if (!unit?.key || !slot) return;
    slot.dataset.adW = unit.width;
    slot.dataset.adH = unit.height;
    slot.classList.add('has-ad');
  });
  updateSectionOffsets();
  window.HXChrome?.layoutAd();
  if ('ResizeObserver' in window) {
    new ResizeObserver(updateSectionOffsets).observe(document.getElementById('app-header'));
  }
  window.addEventListener('resize', updateSectionOffsets);
  loadHeaderAd(document.body.dataset.section || 'Home');
}

function updateHeaderInfo(sectionId) {
  loadHeaderAd(sectionId);
  const info = headerTitles[sectionId];
  if (info) {
    const titleEl    = document.getElementById('header-title');
    const subtitleEl = document.getElementById('header-subtitle');
    if (titleEl)    titleEl.textContent    = info.title;
    if (subtitleEl) subtitleEl.textContent = info.subtitle;
  }
}

function refreshSectionData(sectionId) {
  if (sectionId === 'Home') renderDashboard();
  if (sectionId === 'Stats') { if (typeof renderStats === 'function') renderStats(); }
}

let isProgrammaticScroll = false;
let programmaticScrollTimer = null;

function navigateTo(sectionId, smooth = true) {
  const target = document.getElementById(sectionId);
  if (!target) return;

  sections.forEach(s => s.classList.toggle('active', s.id === sectionId));
  navBtns.forEach(b => {
    const isCurrent = b.dataset.section === sectionId;
    b.classList.toggle('active', isCurrent);
    if (isCurrent) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });


  document.body.dataset.section = sectionId;
  updateHeaderInfo(sectionId);
  refreshSectionData(sectionId);

  if (appMain) {
    isProgrammaticScroll = true;
    if (programmaticScrollTimer) clearTimeout(programmaticScrollTimer);
    programmaticScrollTimer = setTimeout(() => {
      isProgrammaticScroll = false;
    }, 550);

    appMain.scrollTo({
      left: target.offsetLeft,
      behavior: smooth ? 'smooth' : 'auto'
    });
  }
}

navBtns.forEach(btn => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.section));
  btn.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigateTo(btn.dataset.section); }
  });
});

// Sync bottom dock and header when user scrolls/swipes horizontally
if (appMain) {
  let scrollDebounce = null;
  appMain.addEventListener('scroll', () => {
    if (isProgrammaticScroll) return;
    if (scrollDebounce) clearTimeout(scrollDebounce);
    scrollDebounce = setTimeout(() => {
      const scrollLeft = appMain.scrollLeft;
      let closest = null;
      let minDiff = Infinity;

      sections.forEach(s => {
        const diff = Math.abs(s.offsetLeft - scrollLeft);
        if (diff < minDiff) {
          minDiff = diff;
          closest = s;
        }
      });

      if (closest && document.body.dataset.section !== closest.id) {
        const sectionId = closest.id;
        document.body.dataset.section = sectionId;

        sections.forEach(s => s.classList.toggle('active', s.id === sectionId));
        navBtns.forEach(b => {
          const isCurrent = b.dataset.section === sectionId;
          b.classList.toggle('active', isCurrent);
          if (isCurrent) b.setAttribute('aria-current', 'page');
          else b.removeAttribute('aria-current');
        });

        updateHeaderInfo(sectionId);
        refreshSectionData(sectionId);
      }
    }, 50);
  }, { passive: true });
}

window.addEventListener('resize', () => {
  const currentId = document.body.dataset.section || 'Home';
  const target = document.getElementById(currentId);
  if (target && appMain) {
    appMain.scrollTo({ left: target.offsetLeft, behavior: 'auto' });
  }
  if (currentId === 'Stats' && typeof renderEvolutionChart === 'function') {
    renderEvolutionChart();
  }
});

// ─────────────────────────────────────────
//  HEADER DATE
// ─────────────────────────────────────────
function updateHeaderDate() {
  const el = document.getElementById('header-date');
  if (!el) return;
  el.textContent = new Date().toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
}
updateHeaderDate();

// ─────────────────────────────────────────
//  RENDER HOME – DASHBOARD QUICK-LOG GRID
// ─────────────────────────────────────────
// ─────────────────────────────────────────
//  REORDER HABITS (Drag & Drop)
// ─────────────────────────────────────────
function reorderEvents(fromId, toId) {
  const events = getEvents();
  const fromIdx = events.findIndex(e => e.id === fromId);
  const toIdx   = events.findIndex(e => e.id === toId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;

  const [moved] = events.splice(fromIdx, 1);
  events.splice(toIdx, 0, moved);
  saveEvents(events);
  renderDashboard();
  if (typeof renderStats === 'function') renderStats();
}

// ─────────────────────────────────────────
//  RENDER HOME – DASHBOARD QUICK-LOG GRID
// ─────────────────────────────────────────
// Orden de los mosaicos de Inicio (no cambia el orden guardado, que es el manual)
//  manual: el que armaste arrastrando · last: más tiempo sin registrar primero · alpha: A → Z
function sortEventsForHome(events, logs, mode) {
  if (mode === 'alpha') {
    return [...events].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }
  if (mode === 'last') {
    const lastTs = {};
    logs.forEach(l => {
      const t = l.ts || 0;
      if (!(l.eventId in lastTs) || t > lastTs[l.eventId]) lastTs[l.eventId] = t;
    });
    // Nunca registrados primero; después del registro más viejo al más reciente
    const key = ev => (ev.id in lastTs ? lastTs[ev.id] : -Infinity);
    return [...events].sort((a, b) => key(a) - key(b)); // sort estable: empates quedan en orden manual
  }
  return events;
}

const homeSortSelect = document.getElementById('home-sort-select');
if (homeSortSelect) {
  homeSortSelect.value = getSettings().homeSort || 'manual';
  homeSortSelect.addEventListener('change', () => {
    saveSettings({ ...getSettings(), homeSort: homeSortSelect.value });
    renderDashboard();
  });
}

function renderDashboard() {
  const grid   = document.getElementById('dashboard-grid') || document.getElementById('events-list');
  if (!grid) return;
  const logs   = getLogs();
  const today  = getTodayStr();
  const sortMode = getSettings().homeSort || 'manual';
  const isManual = sortMode === 'manual';
  const events = sortEventsForHome(getEvents(), logs, sortMode);

  grid.classList.toggle('sorted', !isManual);
  grid.innerHTML = '';

  if (events.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">🌱</div>
        <div class="empty-title">No tenés hábitos aún</div>
        <div class="empty-sub">Creá tu primer hábito para empezar a registrar tu progreso diario</div>
        <button class="empty-cta" id="empty-dash-cta-btn">+ Crear hábito</button>
      </div>`;
    document.getElementById('empty-dash-cta-btn')
      ?.addEventListener('click', openCreateHabitModal);
    updateProgress(0, 0);
    return;
  }

  // Barra de progreso: hábitos que ya cumplieron su meta de hoy
  const countToday = id => logs.filter(l => l.eventId === id && l.date === today).length;
  const total = events.length;
  const done  = events.filter(ev => countToday(ev.id) >= getGoal(ev)).length;
  updateProgress(done, total);

  events.forEach((ev, idx) => {
    const todayCount = countToday(ev.id);
    const goal       = getGoal(ev);
    const logged     = todayCount > 0;
    const goalMet    = todayCount >= goal;
    // Intensidad de la tarjeta: por cantidad (meta 1) o por avance hacia la meta
    const heatLevel  = goal > 1
      ? (goalMet ? 4 : Math.max(1, Math.ceil((todayCount / goal) * 3)))
      : Math.min(todayCount, 4);

    const evLogs = logs.filter(l => l.eventId === ev.id);
    const streak = calcStreak(evLogs);
    const lastDate = evLogs.reduce((max, l) => (l.date > max ? l.date : max), '');

    let cardClass = '';
    let counterHtml = '';

    if (goal > 1) {
      // Hábito con meta: siempre mostrar el avance de hoy
      counterHtml = `${goalMet ? '<span class="counter-check">✓</span>' : ''}<strong class="counter-num">${todayCount}</strong><span>/ ${goal} hoy</span>`;
      cardClass = goalMet ? 'recent' : '';
    } else if (logged) {
      counterHtml = `<span class="counter-check">✓</span><span>Hoy</span>${todayCount > 1 ? `<strong class="counter-num">×${todayCount}</strong>` : ''}`;
      cardClass = 'recent';
    } else if (lastDate) {
      const [y, m, d] = lastDate.split('-').map(Number);
      const [ty, tm, td] = today.split('-').map(Number);
      const daysSince = Math.round((new Date(ty, tm - 1, td) - new Date(y, m - 1, d)) / 86400000);
      counterHtml = `<span>${daysSince === 1 ? 'Ayer' : `Hace ${daysSince} d`}</span>`;
      cardClass   = daysSince === 1 ? 'recent' : daysSince >= 7 ? 'overdue' : '';
    } else {
      counterHtml = '<span>Sin registros</span>';
      cardClass   = 'never';
    }

    // Anillo de progreso alrededor del emoji (solo si hay meta > 1)
    const ringPct = Math.min(todayCount / goal, 1) * 100;
    const ringSvg = goal > 1 ? `
        <svg class="quick-card-ring" viewBox="0 0 64 64" aria-hidden="true">
          <rect class="ring-track" x="2" y="2" width="60" height="60" rx="20" pathLength="100"/>
          <rect class="ring-fill${goalMet ? ' met' : ''}" x="2" y="2" width="60" height="60" rx="20" pathLength="100"
                stroke-dasharray="${ringPct} 100"/>
        </svg>` : '';

    const card = document.createElement('div');
    card.className = `habit-quick-card${logged ? ` registered heat-${heatLevel}` : ''}${goalMet ? ' goal-met' : ''}`;
    card.dataset.id = ev.id;
    card.dataset.index = idx;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('draggable', String(isManual)); // arrastrar solo en orden manual
    const progressText = goal > 1
      ? `${todayCount} de ${goal} hoy`
      : (logged ? `Registrado ${todayCount} ${todayCount === 1 ? 'vez' : 'veces'} hoy` : 'Sin registrar hoy');
    card.setAttribute('aria-label', `${ev.name}. ${progressText}.${streak > 1 ? ` Racha de ${streak} días.` : ''} Tocá para sumar un registro, mantené presionado para opciones.`);

    card.innerHTML = `
      ${isManual ? `<div class="quick-card-drag-handle" title="Arrastrar para ordenar" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
          <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
          <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
          <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
        </svg>
      </div>` : ''}

      ${streak > 1 ? `<div class="quick-card-streak" title="Racha de ${streak} días" aria-hidden="true">🔥 ${streak}</div>` : ''}

      <div class="quick-card-emoji-wrap${goal > 1 ? ' has-ring' : ''}">
        ${ringSvg}
        <span class="quick-card-emoji">${ev.emoji || '✨'}</span>
      </div>

      <div class="quick-card-name">${escHtml(ev.name)}</div>

      <div class="quick-card-counter ${cardClass}">${counterHtml}</div>
    `;

    // ── Long press detection (~480ms) ──
    let longPressTimer = null;
    let pressVisualTimer = null;
    let didLongPress = false;
    let startX = 0, startY = 0;

    const startPress = (e) => {
      if (e.target.closest('.quick-card-drag-handle')) return;
      didLongPress = false;
      const point = e.touches ? e.touches[0] : e;
      startX = point.clientX;
      startY = point.clientY;

      pressVisualTimer = setTimeout(() => {
        card.classList.add('card-pressing');
      }, 70);

      longPressTimer = setTimeout(() => {
        didLongPress = true;
        card.classList.remove('card-pressing');
        if (navigator.vibrate) navigator.vibrate(50);
        openDetailsModal(ev.id);
      }, 480);
    };

    const cancelPress = () => {
      clearTimeout(longPressTimer);
      clearTimeout(pressVisualTimer);
      card.classList.remove('card-pressing');
    };

    const movePress = (e) => {
      const point = e.touches ? e.touches[0] : e;
      const dx = Math.abs(point.clientX - startX);
      const dy = Math.abs(point.clientY - startY);
      if (dx > 10 || dy > 10) {
        cancelPress();
      }
    };

    // Touch events for mobile
    card.addEventListener('touchstart', startPress, { passive: true });
    card.addEventListener('touchmove', movePress, { passive: true });
    card.addEventListener('touchend', (e) => {
      cancelPress();
      if (didLongPress) {
        e.preventDefault();
      }
    });
    card.addEventListener('touchcancel', cancelPress);

    // Mouse events for desktop
    card.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      startPress(e);
    });
    card.addEventListener('mousemove', movePress);
    card.addEventListener('mouseup', cancelPress);
    card.addEventListener('mouseleave', cancelPress);

    // Context menu suppression on mobile and desktop
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      cancelPress();
      openDetailsModal(ev.id);
    });

    // Quick tap to log
    card.addEventListener('click', (e) => {
      if (e.target.closest('.quick-card-drag-handle')) return;
      if (didLongPress) {
        didLongPress = false;
        return;
      }
      quickLog(ev, today);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        quickLog(ev, today);
      }
    });

    // ── Desktop Drag & Drop ──
    card.addEventListener('dragstart', (e) => {
      cancelPress();
      e.dataTransfer.setData('text/plain', ev.id);
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('is-dragging');
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('is-dragging');
      document.querySelectorAll('.habit-quick-card').forEach(c => c.classList.remove('drag-over'));
    });

    card.addEventListener('dragover', (e) => {
      if (!isManual) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      card.classList.add('drag-over');
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('drag-over');
    });

    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('drag-over');
      const fromId = e.dataTransfer.getData('text/plain');
      const toId = ev.id;
      if (fromId && toId && fromId !== toId) {
        reorderEvents(fromId, toId);
      }
    });

    // ── Mobile Touch Drag Handle ──
    const handle = card.querySelector('.quick-card-drag-handle');
    if (handle) {
      let touchDraggedCard = null;
      let currentDropTarget = null;

      handle.addEventListener('touchstart', () => {
        cancelPress();
        touchDraggedCard = card;
        card.classList.add('is-dragging');
        if (navigator.vibrate) navigator.vibrate(20);
      }, { passive: true });

      handle.addEventListener('touchmove', (e) => {
        if (!touchDraggedCard) return;
        const touch = e.touches[0];
        const elem = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetCard = elem?.closest('.habit-quick-card');
        
        document.querySelectorAll('.habit-quick-card').forEach(c => c.classList.remove('drag-over'));
        if (targetCard && targetCard !== touchDraggedCard) {
          targetCard.classList.add('drag-over');
          currentDropTarget = targetCard;
        } else {
          currentDropTarget = null;
        }
      }, { passive: true });

      handle.addEventListener('touchend', () => {
        if (touchDraggedCard) {
          touchDraggedCard.classList.remove('is-dragging');
          if (currentDropTarget) {
            currentDropTarget.classList.remove('drag-over');
            const fromId = touchDraggedCard.dataset.id;
            const toId = currentDropTarget.dataset.id;
            if (fromId && toId && fromId !== toId) {
              reorderEvents(fromId, toId);
            }
          }
          touchDraggedCard = null;
          currentDropTarget = null;
        }
      });

      handle.addEventListener('touchcancel', () => {
        if (touchDraggedCard) {
          touchDraggedCard.classList.remove('is-dragging');
          touchDraggedCard = null;
        }
        if (currentDropTarget) {
          currentDropTarget.classList.remove('drag-over');
          currentDropTarget = null;
        }
      });
    }

    grid.appendChild(card);
  });
}

// Registra un toque en la tarjeta y ofrece deshacerlo desde el aviso inferior
function quickLog(ev, dateStr) {
  const log = addLog(ev.id, dateStr);
  renderEvents();
  if (typeof renderStats === 'function') renderStats();

  const count = countLogsForDay(ev.id, dateStr);
  const goal  = getGoal(ev);
  let msg = `${ev.emoji || '✨'} ${ev.name}`;
  if (goal > 1) msg += count >= goal ? ` · ¡Meta cumplida! (${count}/${goal})` : ` · ${count}/${goal}`;
  else msg += count > 1 ? ` · ×${count} hoy` : ' · registrado';

  showToast(msg, {
    actionText: 'Deshacer',
    onAction: () => {
      removeLogRef(log);
      renderEvents();
      if (typeof renderStats === 'function') renderStats();
      showToast('Registro deshecho');
    },
  });
}

// ─────────────────────────────────────────
//  TOAST (aviso temporal con acción opcional)
// ─────────────────────────────────────────
let toastTimer = null;

function showToast(message, { actionText = null, onAction = null, duration = 4000 } = {}) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  const msgEl = toast.querySelector('.toast-msg');
  const btn   = toast.querySelector('.toast-action');

  msgEl.textContent = message;
  if (actionText && onAction) {
    btn.textContent = actionText;
    btn.hidden = false;
    btn.onclick = () => { hideToast(); onAction(); };
  } else {
    btn.hidden = true;
    btn.onclick = null;
  }

  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration);
}

function hideToast() {
  const toast = document.getElementById('toast');
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  setTimeout(() => { if (!toast.classList.contains('show')) toast.hidden = true; }, 250);
}

// ─────────────────────────────────────────
//  HINT (ayuda de gestos: solo las primeras veces)
// ─────────────────────────────────────────
const STORE_HINT = 'habitx_hint_views';
const HINT_MAX_VIEWS = 3;

function initHint() {
  const hint = document.getElementById('habits-hint');
  if (!hint) return;
  const views = parseInt(localStorage.getItem(STORE_HINT) || '0', 10);
  if (views >= HINT_MAX_VIEWS) { hint.hidden = true; return; }
  localStorage.setItem(STORE_HINT, String(views + 1));
  hint.hidden = false;
  document.getElementById('habits-hint-close')?.addEventListener('click', () => {
    localStorage.setItem(STORE_HINT, String(HINT_MAX_VIEWS));
    hint.hidden = true;
  });
}

function renderHabits() {
  // Consolidado en renderDashboard
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateStr(d);
}

function renderEvents() {
  renderDashboard();
}

function updateProgress(done, total) {
  const bar = document.getElementById('progress-bar');
  const val = document.getElementById('progress-value');
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  if (bar) bar.style.width = pct + '%';
  if (val) val.textContent = `${done} / ${total}`;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

// ─────────────────────────────────────────
//  DETAILS MODAL
// ─────────────────────────────────────────
const detailsModal    = document.getElementById('event-details-modal');
const detailsEmoji    = document.getElementById('details-emoji');
const detailsName     = document.getElementById('details-name');
const detailsDesc     = document.getElementById('details-desc');
let activeDetailsId   = null;

function openDetailsModal(eventId) {
  const events = getEvents();
  const ev = events.find(e => e.id === eventId);
  if (!ev) return;

  activeDetailsId = eventId;
  detailsEmoji.textContent = ev.emoji || '✨';
  detailsName.textContent  = ev.name;
  detailsDesc.textContent  = ev.desc || 'Sin descripción';
  renderDetailsMeta(ev);

  detailsModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

// Línea de resumen del detalle: hoy, meta y racha
function renderDetailsMeta(ev) {
  const metaEl  = document.getElementById('details-meta');
  const undoBtn = document.getElementById('details-undo-btn');
  const today   = getTodayStr();
  const count   = countLogsForDay(ev.id, today);
  const goal    = getGoal(ev);
  const streak  = calcStreak(getEventLogs(ev.id));

  if (metaEl) {
    metaEl.innerHTML = `
      <span class="details-chip">Hoy: <strong>${count}${goal > 1 ? ` / ${goal}` : ''}</strong></span>
      <span class="details-chip">Meta: <strong>${goal} por día</strong></span>
      <span class="details-chip">🔥 Racha: <strong>${streak} ${streak === 1 ? 'día' : 'días'}</strong></span>`;
  }
  if (undoBtn) undoBtn.hidden = count === 0;
}

function closeDetailsModal() {
  detailsModal.hidden = true;
  document.body.style.overflow = '';
}

document.getElementById('event-details-close').addEventListener('click', closeDetailsModal);
detailsModal.addEventListener('click', e => { if (e.target === detailsModal) closeDetailsModal(); });

document.getElementById('details-edit-btn').addEventListener('click', () => {
  closeDetailsModal();
  openConfigModal(activeDetailsId);
});

document.getElementById('details-undo-btn')?.addEventListener('click', () => {
  const ev = getEvents().find(e => e.id === activeDetailsId);
  if (!ev || !removeLastLog(ev.id, getTodayStr())) return;
  renderEvents();
  if (typeof renderStats === 'function') renderStats();
  renderDetailsMeta(ev);
  showToast(`${ev.emoji || '✨'} ${ev.name} · se quitó un registro de hoy`);
});

document.getElementById('details-history-btn').addEventListener('click', () => {
  closeDetailsModal();
  openHistoryModal(activeDetailsId);
});

document.getElementById('details-delete-btn').addEventListener('click', async () => {
  const eventId = activeDetailsId;
  const ok = await showConfirm({
    icon:        '🗑️',
    title:       'Eliminar evento',
    message:     'Se borrarán todos los registros de este evento. Esta acción no se puede deshacer.',
    confirmText: 'Eliminar',
  });
  if (!ok) return;
  const events = getEvents().filter(e => e.id !== eventId);
  saveEvents(events);
  const logs = getLogs().filter(l => l.eventId !== eventId);
  saveLogs(logs);
  closeDetailsModal();
  renderEvents();
});

// ─────────────────────────────────────────
//  CONFIG MODAL
// ─────────────────────────────────────────
const configModal    = document.getElementById('event-config-modal');
const cfgNameInput   = document.getElementById('cfg-name-input');
const cfgDescInput   = document.getElementById('cfg-desc-input');
const cfgEmojiDisp   = document.getElementById('cfg-emoji-display');
const cfgPickerWrap  = document.getElementById('cfg-emoji-picker-wrapper');
const cfgPicker      = document.getElementById('cfg-emoji-picker');

let activeConfigId   = null;
let cfgSelectedEmoji = '✨';

function openConfigModal(eventId) {
  const events = getEvents();
  const ev = events.find(e => e.id === eventId);
  if (!ev) return;

  activeConfigId       = eventId;
  cfgSelectedEmoji     = ev.emoji || '✨';
  cfgEmojiDisp.textContent = cfgSelectedEmoji;
  cfgNameInput.value   = ev.name;
  cfgDescInput.value   = ev.desc || '';
  const cfgGoal = document.getElementById('cfg-goal-input');
  if (cfgGoal) cfgGoal.value = getGoal(ev);

  // Hide emoji picker
  cfgPickerWrap.hidden = true;

  configModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeConfigModal() {
  configModal.hidden = true;
  document.body.style.overflow = '';
  activeConfigId = null;
  cfgPickerWrap.hidden = true;
}

// Toggle emoji picker (config modal)
document.getElementById('cfg-emoji-trigger').addEventListener('click', () => {
  cfgPickerWrap.hidden = !cfgPickerWrap.hidden;
});

cfgPicker?.addEventListener('emoji-click', e => {
  cfgSelectedEmoji = e.detail.unicode;
  cfgEmojiDisp.textContent = cfgSelectedEmoji;
  cfgPickerWrap.hidden = true;
});

// Save
document.getElementById('cfg-save-btn').addEventListener('click', () => {
  const name = cfgNameInput.value.trim();
  if (!name) { cfgNameInput.focus(); cfgNameInput.classList.add('shake'); setTimeout(()=>cfgNameInput.classList.remove('shake'),400); return; }

  const events = getEvents();
  const idx = events.findIndex(e => e.id === activeConfigId);
  if (idx >= 0) {
    events[idx].emoji = cfgSelectedEmoji;
    events[idx].name  = name;
    events[idx].desc  = cfgDescInput.value.trim();
    events[idx].goal  = readGoalInput('cfg-goal-input');
    saveEvents(events);
  }
  closeConfigModal();
  renderEvents();
});

// Back & Close
function closeConfigAndBack() {
  const currentId = activeConfigId;
  closeConfigModal();
  if (currentId) {
    openDetailsModal(currentId);
  }
}

document.getElementById('event-config-back').addEventListener('click', closeConfigAndBack);
document.getElementById('event-config-close').addEventListener('click', closeConfigModal);
configModal.addEventListener('click', e => { if (e.target === configModal) closeConfigModal(); });

// ─────────────────────────────────────────
//  HISTORY MODAL
// ─────────────────────────────────────────
const historyModal  = document.getElementById('history-modal');
let historyEventId  = null; // track which event is open in history

function renderHistoryContent(eventId) {
  const events = getEvents();
  const ev     = events.find(e => e.id === eventId);
  if (!ev) return;

  document.getElementById('history-title').textContent = `${ev.emoji} ${ev.name}`;

  const logs   = getEventLogs(eventId);
  const streak = calcStreak(logs);

  // Stats
  document.getElementById('history-stats').innerHTML = `
    <div class="history-stat-card">
      <div class="history-stat-value">${logs.length}</div>
      <div class="history-stat-label">Total</div>
    </div>
    <div class="history-stat-card">
      <div class="history-stat-value">${streak}</div>
      <div class="history-stat-label">Racha actual</div>
    </div>
    <div class="history-stat-card">
      <div class="history-stat-value">${logs.length > 0 ? calcMaxStreak(logs) : 0}</div>
      <div class="history-stat-label">Racha máxima</div>
    </div>`;

  // Log list
  const listEl = document.getElementById('history-list');
  if (logs.length === 0) {
    listEl.innerHTML = '<div class="history-empty">Sin registros todavía 📭</div>';
  } else {
    listEl.innerHTML = logs.map((log, i) => {
      const d   = new Date(log.date + 'T12:00:00');
      const fmt = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const rel = relativeTime(d);
      return `<div class="history-item">
        <div class="history-item-dot"></div>
        <div class="history-item-date">${fmt}</div>
        <div class="history-item-rel">${rel}</div>
        <button type="button" class="history-item-delete" data-idx="${i}" aria-label="Eliminar este registro" title="Eliminar este registro">×</button>
      </div>`;
    }).join('');

    listEl.querySelectorAll('.history-item-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const log = logs[Number(btn.dataset.idx)];
        if (!log || !removeLogRef(log)) return;
        renderHistoryContent(eventId);
        renderHistCal();
        renderEvents(); // keep home & stats in sync
      });
    });
  }
}

function openHistoryModal(eventId) {
  historyEventId = eventId;
  renderHistoryContent(eventId);

  // Reset history calendar to current month
  histCalYear  = new Date().getFullYear();
  histCalMonth = new Date().getMonth();

  // Hide config, show history
  configModal.hidden    = true;
  historyModal.hidden   = false;
  document.body.style.overflow = 'hidden';

  // Render the per-event calendar
  renderHistCal();
}

function closeHistoryModal() {
  historyModal.hidden = true;
  document.body.style.overflow = '';
}

function closeHistoryAndBack() {
  historyModal.hidden = true;
  if (historyEventId) {
    openDetailsModal(historyEventId);
  } else {
    document.body.style.overflow = '';
  }
}

document.getElementById('history-back').addEventListener('click', closeHistoryAndBack);
document.getElementById('history-close').addEventListener('click', () => { closeHistoryModal(); });
historyModal.addEventListener('click', e => { if (e.target === historyModal) { closeHistoryModal(); } });

// ─────────────────────────────────────────
//  HISTORY CALENDAR – per-event toggle
// ─────────────────────────────────────────
let histCalYear  = new Date().getFullYear();
let histCalMonth = new Date().getMonth();

function renderHistCal() {
  const grid  = document.getElementById('hist-cal-grid');
  const label = document.getElementById('hist-cal-month-label');
  if (!grid || !label || !historyEventId) return;

  const today = getTodayStr();
  const logs  = getLogs();
  const countByDate = {};
  logs.forEach(l => {
    if (l.eventId !== historyEventId) return;
    countByDate[l.date] = (countByDate[l.date] || 0) + 1;
  });

  const monthDate = new Date(histCalYear, histCalMonth, 1);
  label.textContent = capFirst(monthDate.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));

  const startOffset = weekOffset(histCalYear, histCalMonth);
  const daysInMonth = new Date(histCalYear, histCalMonth + 1, 0).getDate();

  grid.innerHTML = '';

  for (let i = 0; i < startOffset; i++) {
    const e = document.createElement('div');
    e.className = 'cal-day empty';
    grid.appendChild(e);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${histCalYear}-${String(histCalMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const count   = countByDate[dateStr] || 0;
    const logged  = count > 0;
    const isFuture = dateStr > today;

    const cell = document.createElement('div');
    cell.className = 'cal-day' +
      (dateStr === today ? ' today' : '') +
      (logged ? ' hist-logged' : '') +
      (isFuture ? ' cal-future' : '');
    cell.dataset.date = dateStr;
    cell.title = logged
      ? `${count} registro${count === 1 ? '' : 's'} — tocá para sumar, mantené presionado para quitar uno`
      : 'Tocá para registrar este día';

    const num = document.createElement('div');
    num.className = 'cal-day-num';
    num.textContent = d;
    cell.appendChild(num);

    if (logged) {
      const dots = document.createElement('div');
      dots.className = 'cal-dots';
      const maxDots = Math.min(count, 3);
      for (let i = 0; i < maxDots; i++) {
        const dot = document.createElement('div');
        dot.className = 'cal-dot';
        dots.appendChild(dot);
      }
      if (count > 3) {
        const more = document.createElement('div');
        more.className = 'cal-dot-more';
        dots.appendChild(more);
      }
      cell.appendChild(dots);
    }

    if (!isFuture) {
      let holdTimer = null;
      let didHold   = false;
      const startHold = () => {
        didHold = false;
        holdTimer = setTimeout(() => {
          didHold = true;
          removeHistCalLog(dateStr);
        }, 550);
      };
      const cancelHold = () => {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      };
      cell.addEventListener('pointerdown', startHold);
      cell.addEventListener('pointerup', cancelHold);
      cell.addEventListener('pointerleave', cancelHold);
      cell.addEventListener('pointercancel', cancelHold);
      cell.addEventListener('click', () => {
        if (didHold) { didHold = false; return; }
        addHistCalLog(dateStr);
      });
    }
    grid.appendChild(cell);
  }
}

function fmtHistCalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
}

function showHistCalFeedback(text, kind) {
  const fb = document.getElementById('hist-cal-feedback');
  if (!fb) return;
  fb.textContent = text;
  fb.className   = 'hist-cal-feedback ' + kind;
  fb.hidden      = false;
  setTimeout(() => { fb.hidden = true; }, 2000);
}

// Tapping a day always adds a new log (a habit can be logged more than once
// per day); holding a day removes the most recently added log for it.
function addHistCalLog(dateStr) {
  addLog(historyEventId, dateStr, new Date(dateStr + 'T12:00:00').getTime());
  showHistCalFeedback(`✓ Registro agregado para el ${fmtHistCalDate(dateStr)}`, 'success');
  renderHistCal();
  renderHistoryContent(historyEventId);
  renderEvents(); // keep home in sync
}

function removeHistCalLog(dateStr) {
  const removed = removeLastLog(historyEventId, dateStr);
  if (removed) {
    showHistCalFeedback(`✕ Registro del ${fmtHistCalDate(dateStr)} eliminado`, 'error');
    renderHistCal();
    renderHistoryContent(historyEventId);
    renderEvents(); // keep home in sync
  }
}

document.getElementById('hist-cal-prev')?.addEventListener('click', () => {
  histCalMonth--;
  if (histCalMonth < 0) { histCalMonth = 11; histCalYear--; }
  renderHistCal();
});
document.getElementById('hist-cal-next')?.addEventListener('click', () => {
  histCalMonth++;
  if (histCalMonth > 11) { histCalMonth = 0; histCalYear++; }
  renderHistCal();
});


// ─────────────────────────────────────────
//  HELPERS – Streak & Time
// ─────────────────────────────────────────
// Racha actual: días seguidos con al menos un registro. Si hoy todavía no se
// registró, la racha sigue viva y se cuenta desde ayer.
function calcStreak(logs) {
  if (!logs.length) return 0;
  const dates = new Set(logs.map(l => l.date));
  let cursor = getTodayStr();
  if (!dates.has(cursor)) cursor = prevDay(cursor);
  let streak = 0;
  while (dates.has(cursor)) { streak++; cursor = prevDay(cursor); }
  return streak;
}

function calcMaxStreak(logs) {
  if (!logs.length) return 0;
  const dates = [...new Set(logs.map(l => l.date))].sort();
  let max = 1, cur = 1;
  for (let i = 1; i < dates.length; i++) {
    if (nextDay(dates[i-1]) === dates[i]) { cur++; max = Math.max(max, cur); }
    else cur = 1;
  }
  return max;
}

function prevDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return toLocalDateStr(d);
}

function nextDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  return toLocalDateStr(d);
}

function relativeTime(date) {
  const diff = Date.now() - date.getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7)  return `hace ${days} días`;
  if (days < 30) return `hace ${Math.floor(days/7)} sem.`;
  return `hace ${Math.floor(days/30)} mes.`;
}

// ─────────────────────────────────────────
//  ADD FORM – Emoji Picker
// ─────────────────────────────────────────
let addSelectedEmoji = '✨';

const addEmojiTrigger = document.getElementById('add-emoji-trigger');
const addEmojiDisp    = document.getElementById('add-emoji-display');
const addPickerWrap   = document.getElementById('add-emoji-picker-wrapper');
const addPicker       = document.getElementById('add-emoji-picker');

addEmojiTrigger?.addEventListener('click', () => {
  addPickerWrap.hidden = !addPickerWrap.hidden;
});

addPicker?.addEventListener('emoji-click', e => {
  addSelectedEmoji = e.detail.unicode;
  addEmojiDisp.textContent = addSelectedEmoji;
  addPickerWrap.hidden = true;
});

// ─────────────────────────────────────────
//  ADD CAL – pre-selected dates for new event
// ─────────────────────────────────────────
let addCalYear   = new Date().getFullYear();
let addCalMonth  = new Date().getMonth();
let addCalDates  = new Set(); // selected 'YYYY-MM-DD' strings

function renderAddCal() {
  const grid  = document.getElementById('add-cal-grid');
  const label = document.getElementById('add-cal-month-label');
  const badge = document.getElementById('add-cal-badge');
  if (!grid || !label) return;

  const today = getTodayStr();
  const monthDate = new Date(addCalYear, addCalMonth, 1);
  const formattedMonth = capFirst(monthDate.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  label.textContent = formattedMonth;

  const monthBadge = document.getElementById('add-cal-month-badge');
  if (monthBadge) monthBadge.textContent = formattedMonth;

  if (badge) badge.textContent = addCalDates.size;

  const startOffset = weekOffset(addCalYear, addCalMonth);
  const daysInMonth = new Date(addCalYear, addCalMonth + 1, 0).getDate();

  grid.innerHTML = '';

  for (let i = 0; i < startOffset; i++) {
    const e = document.createElement('div');
    e.className = 'cal-day empty';
    grid.appendChild(e);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr  = `${addCalYear}-${String(addCalMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const selected = addCalDates.has(dateStr);
    const isFuture = dateStr > today;

    const cell = document.createElement('div');
    cell.className = 'cal-day' +
      (dateStr === today ? ' today' : '') +
      (selected ? ' add-cal-selected' : '') +
      (isFuture ? ' cal-future' : '');
    cell.dataset.date = dateStr;

    const num = document.createElement('div');
    num.className = 'cal-day-num';
    num.textContent = d;
    cell.appendChild(num);

    if (selected) {
      const dot = document.createElement('div');
      dot.className = 'cal-dots';
      dot.innerHTML = '<div class="cal-dot"></div>';
      cell.appendChild(dot);
    }

    if (!isFuture) {
      cell.addEventListener('click', () => {
        if (addCalDates.has(dateStr)) addCalDates.delete(dateStr);
        else addCalDates.add(dateStr);
        renderAddCal();
      });
    }
    grid.appendChild(cell);
  }
}

document.getElementById('add-cal-prev')?.addEventListener('click', () => {
  addCalMonth--;
  if (addCalMonth < 0) { addCalMonth = 11; addCalYear--; }
  renderAddCal();
});
document.getElementById('add-cal-next')?.addEventListener('click', () => {
  addCalMonth++;
  if (addCalMonth > 11) { addCalMonth = 0; addCalYear++; }
  renderAddCal();
});

const addCalToggleBtn = document.getElementById('add-cal-toggle-btn');
const addCalBody = document.getElementById('add-cal-body');

if (addCalToggleBtn && addCalBody) {
  addCalToggleBtn.addEventListener('click', () => {
    const isExpanded = addCalToggleBtn.getAttribute('aria-expanded') === 'true';
    addCalToggleBtn.setAttribute('aria-expanded', !isExpanded);
    addCalBody.hidden = isExpanded;
  });
}

// ─────────────────────────────────────────
//  ADD FORM – Submit
// ─────────────────────────────────────────
document.getElementById('add-form')?.addEventListener('submit', e => {
  e.preventDefault();

  const name = document.getElementById('add-name-input')?.value.trim();
  const desc = document.getElementById('add-desc-input')?.value.trim();

  if (!name) {
    const inp = document.getElementById('add-name-input');
    inp?.focus();
    return;
  }

  const newId = genId();
  const events = getEvents();
  events.push({ id: newId, emoji: addSelectedEmoji, name, desc: desc || '', goal: readGoalInput('add-goal-input'), createdAt: Date.now() });
  saveEvents(events);

  // Save pre-selected calendar days as logs
  if (addCalDates.size > 0) {
    const logs = getLogs();
    addCalDates.forEach(dateStr => {
      if (!logs.some(l => l.eventId === newId && l.date === dateStr)) {
        logs.push({ eventId: newId, date: dateStr, ts: new Date(dateStr + 'T12:00:00').getTime() });
      }
    });
    saveLogs(logs);
  }

  // Reset form
  document.getElementById('add-form').reset();
  addSelectedEmoji = '✨';
  if (addEmojiDisp) addEmojiDisp.textContent = '✨';
  if (addPickerWrap) addPickerWrap.hidden = true;

  // Reset add calendar
  addCalDates.clear();
  addCalYear  = new Date().getFullYear();
  addCalMonth = new Date().getMonth();
  renderAddCal();

  closeCreateHabitModal();
  renderDashboard();
  renderHabits();
  if (typeof renderStats === 'function') renderStats();
});

// ─────────────────────────────────────────
//  META DIARIA – selector − / +
// ─────────────────────────────────────────
function readGoalInput(id) {
  const v = parseInt(document.getElementById(id)?.value, 10);
  return v >= 1 ? Math.min(v, 99) : 1;
}

document.querySelectorAll('.goal-stepper').forEach(stepper => {
  const input = stepper.querySelector('input');
  stepper.querySelectorAll('.goal-step').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = (parseInt(input.value, 10) || 1) + Number(btn.dataset.delta);
      input.value = Math.max(1, Math.min(99, next));
    });
  });
  input.addEventListener('blur', () => { input.value = readGoalInput(input.id); });
});

// ─────────────────────────────────────────
//  CREATE HABIT MODAL
// ─────────────────────────────────────────
const createHabitModal = document.getElementById('create-habit-modal');
const createHabitBtn   = document.getElementById('habits-create-btn');
const createHabitClose = document.getElementById('create-habit-close');

function openCreateHabitModal() {
  if (!createHabitModal) return;
  document.getElementById('add-form')?.reset();
  addSelectedEmoji = '✨';
  if (addEmojiDisp) addEmojiDisp.textContent = '✨';
  if (addPickerWrap) addPickerWrap.hidden = true;
  addCalDates.clear();
  addCalYear  = new Date().getFullYear();
  addCalMonth = new Date().getMonth();
  renderAddCal();

  createHabitModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeCreateHabitModal() {
  if (!createHabitModal) return;
  createHabitModal.hidden = true;
  document.body.style.overflow = '';
}

createHabitBtn?.addEventListener('click', openCreateHabitModal);
createHabitClose?.addEventListener('click', closeCreateHabitModal);
createHabitModal?.addEventListener('click', e => {
  if (e.target === createHabitModal) closeCreateHabitModal();
});


// ─────────────────────────────────────────
//  CUSTOM CONFIRM DIALOG – Helper
// ─────────────────────────────────────────
const confirmOverlay = document.getElementById('confirm-overlay');
const confirmOkBtn   = document.getElementById('confirm-ok');
const confirmCancelBtn = document.getElementById('confirm-cancel');

function showConfirm({ icon = '⚠️', title, message, confirmText = 'Confirmar', cancelText = 'Cancelar' }) {
  return new Promise(resolve => {
    // Populate
    document.getElementById('confirm-icon').textContent    = icon;
    document.getElementById('confirm-title').textContent   = title;
    document.getElementById('confirm-message').textContent = message;
    confirmOkBtn.textContent     = confirmText;
    confirmCancelBtn.textContent = cancelText;

    // Show
    confirmOverlay.hidden = false;
    document.body.style.overflow = 'hidden';

    // Re-trigger card animation
    const dialog = document.getElementById('confirm-dialog');
    dialog.style.animation = 'none';
    dialog.offsetHeight;
    dialog.style.animation = '';

    function cleanup(result) {
      confirmOverlay.hidden = true;
      document.body.style.overflow = '';
      confirmOkBtn.removeEventListener('click', onOk);
      confirmCancelBtn.removeEventListener('click', onCancel);
      confirmOverlay.removeEventListener('click', onBackdrop);
      resolve(result);
    }

    function onOk()      { cleanup(true);  }
    function onCancel()  { cleanup(false); }
    function onBackdrop(e) { if (e.target === confirmOverlay) cleanup(false); }

    confirmOkBtn.addEventListener('click', onOk);
    confirmCancelBtn.addEventListener('click', onCancel);
    confirmOverlay.addEventListener('click', onBackdrop);
  });
}

// ─────────────────────────────────────────
//  CONFIG SECTION
// ─────────────────────────────────────────

// Age Toggle (Adult Ads)
const STORE_OVER18 = 'habitx_over18';
const configAgeItem = document.getElementById('config-age');
const ageToggle = document.getElementById('age-toggle');

function loadAdultAds() {
  if (document.getElementById('adult-ads-script')) return;
  const script = document.createElement('script');
  script.src = "https://pl30537350.effectivecpmnetwork.com/52/85/57/528557c52adbd4e32c07d63caf6f19c8.js";
  script.id = 'adult-ads-script';
  document.body.appendChild(script);
}

if (configAgeItem && ageToggle) {
  // Init state
  const isOver18 = localStorage.getItem(STORE_OVER18) === 'true';
  if (isOver18) {
    ageToggle.classList.add('active');
    loadAdultAds();
  }

  // Handle click
  configAgeItem.addEventListener('click', () => {
    const isActive = ageToggle.classList.toggle('active');
    localStorage.setItem(STORE_OVER18, isActive);
    if (isActive) {
      loadAdultAds();
    } else {
      // Recargar la página para limpiar los scripts de ads ya inyectados
      window.location.reload();
    }
  });
}

// ── Copia de seguridad: exportar / importar ──
const STORE_LAST_BACKUP = 'habitx_last_backup';

function renderBackupNote() {
  const note = document.getElementById('config-backup-note');
  if (!note) return;
  const last = localStorage.getItem(STORE_LAST_BACKUP);
  note.textContent = last
    ? `Última copia exportada: ${new Date(Number(last)).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : 'Tus datos solo se guardan en este dispositivo. Exportá una copia de vez en cuando.';
}

document.getElementById('config-export')?.addEventListener('click', () => {
  const data = {
    app: 'HabitX',
    version: 1,
    exportedAt: new Date().toISOString(),
    events: getEvents(),
    logs: getLogs(),
    settings: getSettings(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `habitx-copia-${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  localStorage.setItem(STORE_LAST_BACKUP, String(Date.now()));
  renderBackupNote();
  showToast(`📤 Copia exportada (${data.events.length} hábitos, ${data.logs.length} registros)`);
});

// Valida el contenido de un archivo exportado; devuelve null si no sirve
function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || !Array.isArray(data.events) || !Array.isArray(data.logs)) return null;

  const events = data.events.filter(e => e && typeof e.id === 'string' && typeof e.name === 'string');
  const ids    = new Set(events.map(e => e.id));
  const logs   = data.logs.filter(l => l && ids.has(l.eventId) && /^\d{4}-\d{2}-\d{2}$/.test(l.date));
  return { events, logs, settings: data.settings && typeof data.settings === 'object' ? data.settings : null };
}

// Vuelve a dibujar todo después de reemplazar los datos (importar copia / datos de la nube)
function refreshAllUI() {
  applyTheme();
  applyWeekStartUI();
  if (homeSortSelect) {
    homeSortSelect.value = getSettings().homeSort || 'manual';
    renderCustomSelectOptions(homeSortSelect);
  }
  renderEvents();
  if (typeof renderStats === 'function') renderStats();
}

const importFileInput = document.getElementById('config-import-file');

document.getElementById('config-import')?.addEventListener('click', () => {
  importFileInput.value = '';
  importFileInput.click();
});

importFileInput?.addEventListener('change', async () => {
  const file = importFileInput.files && importFileInput.files[0];
  if (!file) return;
  const backup = parseBackup(await file.text());
  if (!backup) {
    showToast('⚠️ El archivo no es una copia válida de HabitX');
    return;
  }

  const ok = await showConfirm({
    icon:        '📥',
    title:       'Importar copia',
    message:     `Se reemplazarán tus datos actuales por ${backup.events.length} hábitos y ${backup.logs.length} registros del archivo.`,
    confirmText: 'Importar',
  });
  if (!ok) return;

  saveEvents(backup.events);
  saveLogs(backup.logs);
  if (backup.settings) saveSettings({ ...getSettings(), ...backup.settings });

  refreshAllUI();
  showToast('✓ Copia importada');
});

// ── Tema: oscuro / claro / sistema ──
const systemLightQuery = window.matchMedia('(prefers-color-scheme: light)');

function resolvedTheme() {
  const theme = getSettings().theme || 'dark';
  return theme === 'system' ? (systemLightQuery.matches ? 'light' : 'dark') : theme;
}

function applyTheme() {
  const theme = getSettings().theme || 'dark';
  const isLight = resolvedTheme() === 'light';
  document.documentElement.dataset.theme = theme;

  // Barra del navegador / PWA y selector de emojis acompañan al tema
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isLight ? '#eef0f5' : '#0e1015');
  document.querySelectorAll('emoji-picker').forEach(p => {
    p.classList.toggle('dark', !isLight);
    p.classList.toggle('light', isLight);
  });

  document.querySelectorAll('[data-theme-option]').forEach(btn => {
    const active = btn.dataset.themeOption === theme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
  refreshGlassTheme(); // el fondo de burbujas cambia de paleta con el tema
}

document.querySelectorAll('[data-theme-option]').forEach(btn => {
  btn.addEventListener('click', () => {
    saveSettings({ ...getSettings(), theme: btn.dataset.themeOption });
    applyTheme();
    if (typeof renderStats === 'function') renderStats(); // los gráficos SVG leen colores al dibujarse
  });
});

systemLightQuery.addEventListener?.('change', () => {
  if (getSettings().theme === 'system') applyTheme();
});

// ── Efecto glass (WebGlassFX) ──
const glassToggle = document.getElementById('config-glass-toggle');

function applyGlass() {
  const on = getSettings().glass === true;
  glassToggle?.classList.toggle('active', on);
  glassToggle?.setAttribute('aria-checked', String(on));
  setGlass(on);
}

glassToggle?.addEventListener('click', () => {
  saveSettings({ ...getSettings(), glass: !getSettings().glass });
  applyGlass();
});

// ── Primer día de la semana ──
function applyWeekStartUI() {
  const start = getSettings().weekStart;
  document.querySelectorAll('[data-week-start]').forEach(btn => {
    const active = Number(btn.dataset.weekStart) === start;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
  renderWeekdayHeaders();
}

document.querySelectorAll('[data-week-start]').forEach(btn => {
  btn.addEventListener('click', () => {
    saveSettings({ ...getSettings(), weekStart: Number(btn.dataset.weekStart) });
    applyWeekStartUI();
    renderCalendar();
    renderAddCal();
    if (typeof renderStats === 'function') renderStats();
  });
});

document.getElementById('config-reset')?.addEventListener('click', async () => {
  const ok = await showConfirm({
    icon:        '🗑️',
    title:       'Reiniciar todo',
    message:     'Se eliminarán todos los eventos y registros. Esta acción no se puede deshacer.',
    confirmText: 'Reiniciar',
  });
  if (!ok) return;
  localStorage.removeItem(STORE_EVENTS);
  localStorage.removeItem(STORE_LOGS);
  Sync.markDirty();
  renderEvents();
  navigateTo('Home');
});

// ── Cuenta: sincronización con Supabase, cerrar sesión y eliminar cuenta ──
const SYNC_STATUS_TEXT = {
  local:   'Sin sesión',
  syncing: 'Sincronizando…',
  pending: 'Cambios sin sincronizar',
  ok:      'Sincronizado',
  error:   '⚠️ Error al sincronizar',
};

function renderAccount(syncState) {
  const user = Sync.getStoredUser();
  const show = (id, visible) => { const el = document.getElementById(id); if (el) el.hidden = !visible; };
  show('config-login', !user);
  show('config-account-info', !!user);
  show('config-logout', !!user);
  show('config-delete-account', !!user);
  if (!user) return;

  const nameEl = document.getElementById('config-account-name');
  if (nameEl) nameEl.textContent = user.name || user.email;
  const avatar = document.getElementById('config-account-avatar');
  if (avatar && user.photo && !avatar.querySelector('img')) {
    const img = document.createElement('img');
    img.src = user.photo;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.className = 'config-account-photo';
    avatar.replaceChildren(img);
  }
  const statusEl = document.getElementById('config-sync-status');
  if (statusEl && syncState) {
    const last = localStorage.getItem('habitx_last_sync');
    statusEl.textContent = syncState === 'ok' && last
      ? `${SYNC_STATUS_TEXT.ok} · ${new Date(Number(last)).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`
      : (SYNC_STATUS_TEXT[syncState] || '');
  }
}

function initAccount() {
  renderAccount('syncing');
  Sync.initSync({
    getData: () => ({ events: getEvents(), logs: getLogs(), settings: getSettings() }),
    applyData: (data) => {
      saveEvents(Array.isArray(data.events) ? data.events : []);
      saveLogs(Array.isArray(data.logs) ? data.logs : []);
      if (data.settings && typeof data.settings === 'object') saveSettings({ ...getSettings(), ...data.settings });
      refreshAllUI();
      // Si la nube trae hábitos de ejemplo duplicados, se limpian y la versión limpia se vuelve a subir
      // (en un microtask, cuando ya terminó de aplicar los datos remotos y los cambios cuentan como locales)
      queueMicrotask(() => { if (cleanSampleDuplicates()) refreshAllUI(); });
    },
    onStatus: (state) => renderAccount(state),
  });
}

document.getElementById('config-logout')?.addEventListener('click', async () => {
  const ok = await showConfirm({
    icon:        '🚪',
    title:       'Cerrar sesión',
    message:     'Tus hábitos quedan guardados en la nube y se borran de este dispositivo.',
    confirmText: 'Cerrar sesión',
  });
  if (!ok) return;
  if (!(await Sync.logout())) {
    showToast('⚠️ No se pudieron subir los últimos cambios. Revisá tu conexión e intentá de nuevo.');
    return;
  }
  [STORE_EVENTS, STORE_LOGS, 'habitx_local_updated'].forEach(k => localStorage.removeItem(k));
  window.location.replace('index.html');
});

document.getElementById('config-delete-account')?.addEventListener('click', async () => {
  const ok = await showConfirm({
    icon:        '❌',
    title:       'Eliminar cuenta',
    message:     'Se borrarán tus datos de HabitX guardados en la nube y se cerrará la sesión. Los datos de este dispositivo se conservan. Esta acción no se puede deshacer.',
    confirmText: 'Eliminar',
  });
  if (!ok) return;
  try {
    await Sync.deleteAccount();
    localStorage.setItem('habitx_local_mode', '1');
    renderAccount('local');
    showToast('✓ Cuenta eliminada. Seguís usando HabitX sin cuenta.');
  } catch (err) {
    showToast('⚠️ No se pudo eliminar la cuenta: ' + err.message);
  }
});

// ─────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────
document.body.dataset.section = 'Home'; // sync initial state
initHeaderAds();
applyTheme();
applyWeekStartUI();
applyGlass();
renderBackupNote();
initHint();
renderEvents();
initAccount();

window.addEventListener('load', () => {
  const splash = document.getElementById('splash-screen');
  if (splash) {
    // Slight simulated delay for effect
    setTimeout(() => {
      splash.classList.add('hidden');
      setTimeout(() => splash.remove(), 400); // remove from DOM after fade out
    }, 800);
  }
});

// ─────────────────────────────────────────
//  CALENDAR
// ─────────────────────────────────────────
let calYear  = new Date().getFullYear();
let calMonth = new Date().getMonth(); // 0-indexed
let calSelectedDate = null; // 'YYYY-MM-DD' | null

function renderCalendar() {
  const grid      = document.getElementById('cal-grid');
  const label     = document.getElementById('cal-month-label');
  if (!grid || !label) return;

  const today     = getTodayStr();
  const logs      = getLogs();
  const events    = getEvents();

  // Month label
  const monthDate = new Date(calYear, calMonth, 1);
  const formattedMonth = capFirst(monthDate.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  label.textContent = formattedMonth;
  const badge = document.getElementById('cal-month-badge');
  if (badge) badge.textContent = formattedMonth;

  // Build set: dateStr -> count of logs
  const logCountByDay = {};
  logs.forEach(l => {
    if (!logCountByDay[l.date]) logCountByDay[l.date] = 0;
    logCountByDay[l.date]++;
  });

  // Grid: first day of month (Mon=0 … Sun=6)
  const startOffset = weekOffset(calYear, calMonth);
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  grid.innerHTML = '';

  // Empty cells before first day
  for (let i = 0; i < startOffset; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-day empty';
    grid.appendChild(empty);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const count   = logCountByDay[dateStr] || 0;
    const level   = heatLevel(count);
    const isToday = dateStr === today;
    const isSel   = dateStr === calSelectedDate;

    const cell = document.createElement('div');
    cell.className = 'cal-day heat-' + level +
      (isToday ? ' today' : '') +
      (isSel   ? ' selected' : '');
    cell.dataset.date = dateStr;
    cell.title = count > 0 ? `${count} registro${count === 1 ? '' : 's'}` : 'Sin registros';

    // Number
    const num = document.createElement('div');
    num.className = 'cal-day-num';
    num.textContent = d;
    cell.appendChild(num);

    // Heat count label
    if (count > 0) {
      const cnt = document.createElement('div');
      cnt.className = 'cal-heat-count';
      cnt.textContent = count;
      cell.appendChild(cnt);
    }

    cell.addEventListener('click', () => selectCalDay(dateStr));
    grid.appendChild(cell);
  }
}

// Buckets a day's log count into a heat intensity level (0-4), GitHub-style.
function heatLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

function selectCalDay(dateStr) {
  // Toggle off if same day clicked again
  if (calSelectedDate === dateStr) {
    calSelectedDate = null;
    closeCalPanel();
    renderCalendar();
    return;
  }
  calSelectedDate = dateStr;
  renderCalendar();
  openCalPanel(dateStr);
}

function openCalPanel(dateStr) {
  const panel     = document.getElementById('cal-day-panel');
  const panelDate = document.getElementById('cal-day-panel-date');
  const panelEvs  = document.getElementById('cal-day-events');
  if (!panel) return;

  // Format date label
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  panelDate.textContent = capFirst(date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }));

  // Build event rows
  const logs = getLogs();
  const events = getEvents();
  const countByEvent = {};
  logs.forEach(l => {
    if (l.date !== dateStr) return;
    countByEvent[l.eventId] = (countByEvent[l.eventId] || 0) + 1;
  });

  panelEvs.innerHTML = '';

  const loggedEvents = events.filter(ev => countByEvent[ev.id]);

  if (loggedEvents.length === 0) {
    panelEvs.innerHTML = '<p class="cal-empty-day">Sin registros este día.</p>';
  } else {
    loggedEvents.forEach(ev => {
      const count = countByEvent[ev.id];
      const row = document.createElement('div');
      row.className = 'cal-event-row logged';
      row.innerHTML = `
        <span class="cal-event-emoji">${ev.emoji || '✨'}</span>
        <span class="cal-event-name">${escHtml(ev.name)}</span>
        <span class="cal-event-badge done">${count > 1 ? `✓ ×${count}` : '✓ Hecho'}</span>
      `;
      panelEvs.appendChild(row);
    });
  }

  panel.hidden = false;
  // Scroll panel into view smoothly
  setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
}

function closeCalPanel() {
  const panel = document.getElementById('cal-day-panel');
  if (panel) panel.hidden = true;
}

// Nav buttons
document.getElementById('cal-prev')?.addEventListener('click', () => {
  calMonth--;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  calSelectedDate = null;
  closeCalPanel();
  renderCalendar();
});

document.getElementById('cal-next')?.addEventListener('click', () => {
  calMonth++;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  calSelectedDate = null;
  closeCalPanel();
  renderCalendar();
});

document.getElementById('cal-day-panel-close')?.addEventListener('click', () => {
  calSelectedDate = null;
  closeCalPanel();
  renderCalendar();
});

// Heatmap calendar body is permanently visible and non-reducible
const calBody = document.getElementById('cal-body');
if (calBody) {
  calBody.hidden = false;
}

// Initial render + refresh after toggle
const _origRenderEvents = renderEvents;
renderEvents = function() {
  _origRenderEvents();
  renderCalendar();
};

renderCalendar();

// ─────────────────────────────────────────
//  STATS SECTION – CHARTS & ANALYTICS
// ─────────────────────────────────────────
// ─────────────────────────────────────────
//  PERÍODO GLOBAL DE ESTADÍSTICAS
// ─────────────────────────────────────────
// Valores: '7' | '30' (últimos N días) | 'YYYY-MM' (un mes) | 'all' (todo)
const STORE_STATS_PERIOD = 'habitx_stats_period';

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getStatsAvailableMonths(logs) {
  const keysSet = new Set([currentMonthKey()]);
  (logs || []).forEach(l => {
    if (l.date && l.date.length >= 7) keysSet.add(l.date.substring(0, 7));
  });
  return Array.from(keysSet).sort().reverse();
}

function formatStatsMonthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const label = capFirst(new Date(y, m - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  return key === currentMonthKey() ? `Este mes (${label})` : label;
}

function getStatsPeriod() {
  return document.getElementById('stats-period-select')?.value
    || localStorage.getItem(STORE_STATS_PERIOD) || '30';
}

// Devuelve { start, end, days[] } con fechas 'YYYY-MM-DD' (end nunca pasa de hoy)
function getPeriodRange(period, logs) {
  const today = getTodayStr();
  let start, end = today;

  if (period === '7' || period === '30') {
    start = today;
    for (let i = 1; i < Number(period); i++) start = prevDay(start);
  } else if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split('-').map(Number);
    start = `${period}-01`;
    const last = `${period}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
    end = last < today ? last : today;
  } else {
    // Todo: desde el primer registro
    start = (logs || []).reduce((min, l) => (l.date && l.date < min ? l.date : min), today);
  }

  const days = [];
  for (let d = start; d <= end; d = nextDay(d)) days.push(d);
  return { start, end, days };
}

function logsInRange(logs, range) {
  return logs.filter(l => l.date >= range.start && l.date <= range.end);
}

function periodLabel(period) {
  if (period === '7')   return 'Últimos 7 días';
  if (period === '30')  return 'Últimos 30 días';
  if (period === 'all') return 'Todo';
  return formatStatsMonthLabel(period);
}

function updatePeriodSelect(logs) {
  const select = document.getElementById('stats-period-select');
  if (!select) return;
  const saved = select.value || localStorage.getItem(STORE_STATS_PERIOD) || '30';
  const months = getStatsAvailableMonths(logs);
  const values = ['7', '30', ...months, 'all'];

  select.innerHTML = values.map(v => `<option value="${v}">${periodLabel(v)}</option>`).join('');
  select.value = values.includes(saved) ? saved : '30';
  renderCustomSelectOptions(select);
}

function setupCustomSelects() {
  document.querySelectorAll('select.stats-select').forEach(select => {
    let wrapper = select.closest('.custom-select-wrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.className = 'custom-select-wrapper';
      select.parentNode.insertBefore(wrapper, select);
      wrapper.appendChild(select);

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'custom-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');

      const label = document.createElement('span');
      label.className = 'custom-select-label';

      const arrow = document.createElement('span');
      arrow.className = 'custom-select-arrow';
      arrow.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="12" height="12"><polyline points="6 9 12 15 18 9"/></svg>`;

      trigger.appendChild(label);
      trigger.appendChild(arrow);
      wrapper.appendChild(trigger);

      const menu = document.createElement('div');
      menu.className = 'custom-select-menu';
      menu.setAttribute('role', 'listbox');
      wrapper.appendChild(menu);

      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = wrapper.classList.contains('open');
        document.querySelectorAll('.custom-select-wrapper.open').forEach(w => {
          if (w !== wrapper) {
            w.classList.remove('open');
            w.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
          }
        });
        if (isOpen) {
          wrapper.classList.remove('open');
          trigger.setAttribute('aria-expanded', 'false');
        } else {
          wrapper.classList.add('open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    }

    renderCustomSelectOptions(select);
  });
}

function renderCustomSelectOptions(select) {
  if (!select) return;
  const wrapper = select.closest('.custom-select-wrapper');
  if (!wrapper) return;

  const trigger = wrapper.querySelector('.custom-select-trigger');
  const label = wrapper.querySelector('.custom-select-label');
  const menu = wrapper.querySelector('.custom-select-menu');
  if (!trigger || !label || !menu) return;

  menu.innerHTML = '';
  const options = Array.from(select.options);
  const selectedOption = select.options[select.selectedIndex] || options[0];

  label.textContent = selectedOption ? selectedOption.text : '';

  options.forEach(opt => {
    const item = document.createElement('div');
    item.className = 'custom-select-option' + (opt.value === select.value ? ' selected' : '');
    item.setAttribute('role', 'option');
    item.setAttribute('data-value', opt.value);

    const textSpan = document.createElement('span');
    textSpan.textContent = opt.text;

    const checkSvg = document.createElement('span');
    checkSvg.className = 'option-check';
    checkSvg.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" width="13" height="13"><polyline points="20 6 9 17 4 12"/></svg>`;

    item.appendChild(textSpan);
    item.appendChild(checkSvg);

    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevVal = select.value;
      select.value = opt.value;
      label.textContent = opt.text;
      menu.querySelectorAll('.custom-select-option').forEach(el => el.classList.remove('selected'));
      item.classList.add('selected');
      wrapper.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');

      if (prevVal !== opt.value) {
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    menu.appendChild(item);
  });

  refreshGlassSelects(); // en modo glass, el menú de WebGlassFX refleja el mismo valor
}

function initStatsCollapsibles() {
  // Los contenedores de estadísticas no se pueden contraer
  document.querySelectorAll('.stats-chart-body').forEach(b => {
    b.hidden = false;
  });
}

function renderStats() {
  const logs = getLogs();

  updatePeriodSelect(logs);
  setupCustomSelects();
  initStatsCollapsibles();

  renderStatsSummary();
  renderCalendar();
  renderEvolutionChart();
  renderDonutChart();
  renderWeekdayChart();
  renderBreakdownList();
}

// Tarjetas de resumen: total del período, racha actual, mejor racha, día más constante
function renderStatsSummary() {
  const logs   = getLogs();
  const period = getStatsPeriod();
  const range  = getPeriodRange(period, logs);
  const inRange = logsInRange(logs, range);

  const set = (id, value, sub) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelector('.stats-sum-value').textContent = value;
    if (sub != null) el.querySelector('.stats-sum-sub').textContent = sub;
  };

  set('stats-sum-total', inRange.length, periodLabel(period));

  const streak = calcStreak(logs);
  set('stats-sum-streak', `🔥 ${streak}`, streak === 1 ? 'día seguido' : 'días seguidos');

  const best = calcMaxStreak(logs);
  set('stats-sum-best', best, best === 1 ? 'día' : 'días');

  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  inRange.forEach(l => {
    const [y, m, d] = l.date.split('-').map(Number);
    byWeekday[new Date(y, m - 1, d).getDay()]++;
  });
  const max = Math.max(...byWeekday);
  if (max > 0) {
    const day = byWeekday.indexOf(max);
    set('stats-sum-weekday', WEEKDAY_LONG[day], `${max} registro${max === 1 ? '' : 's'}`);
  } else {
    set('stats-sum-weekday', '—', 'Sin registros');
  }
}

function renderEvolutionChart() {
  const container = document.getElementById('stats-evolution-chart-container');
  if (!container) return;

  const logs  = getLogs();
  const range = getPeriodRange(getStatsPeriod(), logs);

  const perDay = {};
  logsInRange(logs, range).forEach(l => { perDay[l.date] = (perDay[l.date] || 0) + 1; });

  // Períodos largos: agrupar por semana para que el gráfico se lea
  const weekly = range.days.length > 62;
  const subtitle = document.getElementById('stats-evolution-unit');
  if (subtitle) subtitle.textContent = weekly ? 'Registros por semana' : 'Registros por día';

  let days = range.days;
  let counts;
  if (weekly) {
    days = [];
    counts = [];
    for (let i = 0; i < range.days.length; i += 7) {
      const chunk = range.days.slice(i, i + 7);
      days.push(chunk[0]);
      counts.push(chunk.reduce((acc, d) => acc + (perDay[d] || 0), 0));
    }
  } else {
    counts = days.map(d => perDay[d] || 0);
  }
  if (days.length < 2) {
    // Un solo punto no forma línea: sumar el día anterior en 0
    days = [prevDay(days[0]), ...days];
    counts = [0, ...counts];
  }
  const maxVal = Math.max(...counts, 4);

  // Dimensions
  const svgWidth  = Math.max(container.clientWidth || 320, 320);
  const svgHeight = 160;
  const paddingX  = 24;
  const paddingTop = 24;
  const paddingBottom = 30;

  const chartW = svgWidth - paddingX * 2;
  const chartH = svgHeight - paddingTop - paddingBottom;

  const stepX = days.length > 1 ? chartW / (days.length - 1) : chartW;

  const points = counts.map((c, i) => {
    const x = paddingX + i * stepX;
    const y = paddingTop + chartH - (c / maxVal) * chartH;
    return { x, y, val: c, date: days[i] };
  });

  // Path data
  let dPath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = (prev.x + curr.x) / 2;
    dPath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  const dArea = `${dPath} L ${points[points.length - 1].x} ${svgHeight - paddingBottom} L ${points[0].x} ${svgHeight - paddingBottom} Z`;

  // Unas 7 etiquetas como máximo en el eje X
  const labelStep = Math.max(1, Math.ceil(points.length / 7));

  let labelsSvg = '';
  points.forEach((p, i) => {
    const isLast = i === points.length - 1;
    // Omitir etiquetas demasiado cerca de la última para que no se pisen
    const tooCloseToLast = !isLast && (points.length - 1 - i) < labelStep;
    if ((i % labelStep === 0 && !tooCloseToLast) || isLast) {
      const [y, m, d] = p.date.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      const fmtStr = dateObj.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.','');
      labelsSvg += `<text x="${p.x}" y="${svgHeight - 8}" text-anchor="middle" font-size="10" fill="var(--text-muted)">${fmtStr}</text>`;
    }
  });

  let dotsSvg = '';
  points.forEach(p => {
    dotsSvg += `
      <circle cx="${p.x}" cy="${p.y}" r="${points.length > 31 ? 2.5 : 4}" fill="var(--accent)" stroke="#ffffff" stroke-width="1.5" />
      ${p.val > 0 && points.length <= 31 ? `<text x="${p.x}" y="${p.y - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--accent-light)">${p.val}</text>` : ''}
    `;
  });

  container.innerHTML = `
    <svg width="100%" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" style="overflow: visible;">
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <line x1="${paddingX}" y1="${paddingTop + chartH}" x2="${svgWidth - paddingX}" y2="${paddingTop + chartH}" stroke="var(--border)" stroke-width="1"/>
      <path d="${dArea}" fill="url(#chartGrad)" />
      <path d="${dPath}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/>
      ${dotsSvg}
      ${labelsSvg}
    </svg>
  `;
}

function renderDonutChart() {
  const container = document.getElementById('stats-donut-container');
  const legend = document.getElementById('stats-donut-legend');
  if (!container || !legend) return;

  const events = getEvents();
  const logs   = getLogs();
  const filteredLogs = logsInRange(logs, getPeriodRange(getStatsPeriod(), logs));

  if (events.length === 0 || filteredLogs.length === 0) {
    container.innerHTML = `<div class="history-empty" style="padding:20px 0;">Sin registros en este período 📭</div>`;
    legend.innerHTML = '';
    return;
  }

  const colors = ['#7c5cfc', '#34d399', '#f59e0b', '#ec4899', '#3b82f6', '#a855f7', '#6366f1', '#10b981'];

  const eventCounts = events.map((ev, i) => {
    const cnt = filteredLogs.filter(l => l.eventId === ev.id).length;
    return { ...ev, count: cnt, color: colors[i % colors.length] };
  }).filter(ev => ev.count > 0);

  const total = eventCounts.reduce((acc, ev) => acc + ev.count, 0);

  if (total === 0) {
    container.innerHTML = `<div class="history-empty" style="padding:20px 0;">Sin registros en este período 📭</div>`;
    legend.innerHTML = '';
    return;
  }

  // SVG Donut
  const size = 140;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  let circlesSvg = '';

  eventCounts.forEach(ev => {
    const pct = ev.count / total;
    const strokeDasharray = `${pct * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativeOffset;
    cumulativeOffset += pct * circumference;

    circlesSvg += `
      <circle
        cx="${size/2}" cy="${size/2}" r="${radius}"
        fill="transparent"
        stroke="${ev.color}"
        stroke-width="${strokeWidth}"
        stroke-dasharray="${strokeDasharray}"
        stroke-dashoffset="${strokeDashoffset}"
        style="transition: stroke-dasharray 0.6s var(--ease);"
      />
    `;
  });

  container.innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform: rotate(-90deg);">
      <circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="transparent" stroke="var(--bg-elevated)" stroke-width="${strokeWidth}" />
      ${circlesSvg}
    </svg>
    <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
      <span style="font-size:1.1rem; font-weight:800; color:var(--text-primary); line-height:1;">${total}</span>
      <span style="font-size:0.65rem; color:var(--text-muted); font-weight:600; text-transform:uppercase;">Registros</span>
    </div>
  `;

  legend.innerHTML = eventCounts.map(ev => {
    const pct = Math.round((ev.count / total) * 100);
    return `
      <div class="stats-legend-item">
        <div class="stats-legend-left">
          <div class="stats-legend-dot" style="background:${ev.color};"></div>
          <span class="stats-legend-name">${ev.emoji || '✨'} ${escHtml(ev.name)}</span>
        </div>
        <span class="stats-legend-pct">${pct}% (${ev.count})</span>
      </div>
    `;
  }).join('');
}

function renderWeekdayChart() {
  const container = document.getElementById('stats-weekday-chart');
  if (!container) return;

  const allLogs = getLogs();
  const logs = logsInRange(allLogs, getPeriodRange(getStatsPeriod(), allLogs));
  const countsByDay = [0, 0, 0, 0, 0, 0, 0]; // índice = getDay() (0 = domingo)

  logs.forEach(l => {
    const [y, m, d] = l.date.split('-').map(Number);
    countsByDay[new Date(y, m - 1, d).getDay()]++;
  });

  const maxVal = Math.max(...countsByDay, 1);

  container.innerHTML = weekdayOrder().map(dayIdx => {
    const dayLabel = WEEKDAY_SHORT[dayIdx];
    const cnt = countsByDay[dayIdx];
    const pct = Math.round((cnt / maxVal) * 100);
    return `
      <div class="stats-bar-col">
        <span class="stats-bar-val">${cnt > 0 ? cnt : ''}</span>
        <div class="stats-bar-track">
          <div class="stats-bar-fill" style="height: ${pct}%;"></div>
        </div>
        <span class="stats-bar-lbl">${dayLabel}</span>
      </div>
    `;
  }).join('');
}

function renderBreakdownList() {
  const listEl = document.getElementById('stats-breakdown-list');
  if (!listEl) return;

  const events = getEvents();
  const logs   = getLogs();
  const range  = getPeriodRange(getStatsPeriod(), logs);
  const inRange = logsInRange(logs, range);
  const totalDays = range.days.length;

  if (events.length === 0) {
    listEl.innerHTML = `<div class="history-empty">Sin hábitos aún 📭</div>`;
    return;
  }

  listEl.innerHTML = events.map(ev => {
    const goal = getGoal(ev);
    const perDay = {};
    let cnt = 0;
    inRange.forEach(l => {
      if (l.eventId !== ev.id) return;
      cnt++;
      perDay[l.date] = (perDay[l.date] || 0) + 1;
    });
    const metDays = Object.values(perDay).filter(n => n >= goal).length;
    const pct = totalDays > 0 ? Math.round((metDays / totalDays) * 100) : 0;

    return `
      <div class="stats-breakdown-item">
        <div class="stats-breakdown-emoji">${ev.emoji || '✨'}</div>
        <div class="stats-breakdown-info">
          <div class="stats-breakdown-name">${escHtml(ev.name)}</div>
          <div class="stats-breakdown-progress-track">
            <div class="stats-breakdown-progress-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
        <div class="stats-breakdown-stats">
          <span class="stats-breakdown-count">${cnt} reg.</span>
          <span class="stats-breakdown-pct">${metDays}/${totalDays} días${goal > 1 ? ` (meta ${goal})` : ''}</span>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('stats-period-select')?.addEventListener('change', (e) => {
  localStorage.setItem(STORE_STATS_PERIOD, e.target.value);
  renderStatsSummary();
  renderEvolutionChart();
  renderDonutChart();
  renderWeekdayChart();
  renderBreakdownList();
});

// Cerrar menús desplegables personalizados al hacer click fuera o presionar Escape
document.addEventListener('click', () => {
  document.querySelectorAll('.custom-select-wrapper.open').forEach(w => {
    w.classList.remove('open');
    w.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.custom-select-wrapper.open').forEach(w => {
      w.classList.remove('open');
      w.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
    });
  }
});

// Inicialización de selectores personalizados al cargar el script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupCustomSelects);
} else {
  setupCustomSelects();
}
