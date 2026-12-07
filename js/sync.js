// =========================================
//  HabitX – Sincronización con Supabase
//  Todo el estado de la app (hábitos, registros y preferencias) se guarda
//  como un único JSON en la columna "Habitos" de HabitX.Habitos,
//  una fila por usuario (Id_Usuario = auth.uid()).
// =========================================
import { loadSupaBseWithAuth } from '../Scripts/Supa.js';

const SCHEMA = 'HabitX';
const TABLE  = 'Habitos';

const STORE_USER          = 'habitx_user';
const STORE_LOCAL_UPDATED = 'habitx_local_updated'; // última modificación local (ms)
const STORE_SYNCED_USER   = 'habitx_synced_user';   // usuario con el que se sincronizó este dispositivo
const STORE_LAST_SYNC     = 'habitx_last_sync';

const PUSH_DELAY_MS = 1500;

let client = null;
let user = null;
let rowId = null;
let getData = null;
let applyData = null;
let onStatus = () => {};
let pushTimer = null;
let pushing = null;
let applying = false;  // al aplicar datos de la nube no hay que marcar cambios locales

function applyRemote(d) {
  applying = true;
  try { applyData(d); } finally { applying = false; }
}

export function getStoredUser() {
  try { return JSON.parse(localStorage.getItem(STORE_USER) || 'null'); } catch { return null; }
}

export function isLoggedIn() {
  return !!user;
}

function table() {
  return client.schema(SCHEMA).from(TABLE);
}

function status(state, detail) {
  onStatus(state, detail);
}

// Une dos estados (primer login con datos locales previos): no se pierde nada
function mergeData(local, remote) {
  const byId = (a, b) => {
    const map = new Map();
    [...(a || []), ...(b || [])].forEach(x => { if (x && x.id) map.set(x.id, { ...map.get(x.id), ...x }); });
    return [...map.values()];
  };
  return {
    events: byId(remote.events, local.events),
    logs: byId(remote.logs, local.logs),
    settings: { ...(remote.settings || {}), ...(local.settings || {}) },
  };
}

function hasContent(d) {
  return !!d && ((d.events && d.events.length) || (d.logs && d.logs.length));
}

function payload() {
  const d = getData();
  return {
    app: 'HabitX',
    version: 1,
    updatedAt: Number(localStorage.getItem(STORE_LOCAL_UPDATED)) || Date.now(),
    events: d.events,
    logs: d.logs,
    settings: d.settings,
  };
}

async function fetchRemote() {
  const { data, error } = await table()
    .select('id, Habitos')
    .eq('Id_Usuario', user.id)
    .order('id', { ascending: true })
    .limit(1);
  if (error) throw error;
  const row = data && data[0];
  rowId = row ? row.id : null;
  return row ? row.Habitos : null;
}

async function pushNow() {
  if (!user) return;
  clearTimeout(pushTimer);
  pushTimer = null;
  const body = payload();
  status('syncing');

  pushing = (async () => {
    if (rowId == null) {
      const { data, error } = await table()
        .insert({ Id_Usuario: user.id, Habitos: body })
        .select('id')
        .single();
      if (error) throw error;
      rowId = data.id;
    } else {
      const { error } = await table()
        .update({ Habitos: body })
        .eq('id', rowId)
        .eq('Id_Usuario', user.id);
      if (error) throw error;
    }
    localStorage.setItem(STORE_LAST_SYNC, String(Date.now()));
    localStorage.setItem(STORE_SYNCED_USER, user.id);
  })();

  try {
    await pushing;
    status('ok');
  } catch (err) {
    console.error('Error sincronizando con Supabase:', err);
    status('error', err.message);
    throw err;
  } finally {
    pushing = null;
  }
}

// Llamar después de cualquier cambio local
export function markDirty() {
  if (applying) return;
  localStorage.setItem(STORE_LOCAL_UPDATED, String(Date.now()));
  if (!user) return;
  status('pending');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushNow().catch(() => {}); }, PUSH_DELAY_MS);
}

// Sube lo pendiente ya (antes de cerrar sesión / al ocultar la app)
export async function flush() {
  if (!user) return;
  if (pushing) await pushing.catch(() => {});
  if (pushTimer) await pushNow();
}

export async function initSync(opts) {
  ({ getData, applyData } = opts);
  onStatus = opts.onStatus || onStatus;

  if (!getStoredUser()) { status('local'); return; }

  try {
    client = await loadSupaBseWithAuth();
    const { data: { session } } = await client.auth.getSession();
    if (!session?.user) {
      // La sesión ya no es válida: vuelve a modo local
      localStorage.removeItem(STORE_USER);
      status('local');
      return;
    }
    user = session.user;
    status('syncing');

    const remote = await fetchRemote();
    const local = getData();
    const syncedBefore = localStorage.getItem(STORE_SYNCED_USER) === user.id;
    const localUpdated = Number(localStorage.getItem(STORE_LOCAL_UPDATED)) || 0;

    if (!remote) {
      await pushNow();                                   // primera vez: sube lo local
    } else if (!syncedBefore) {
      // Primer login en este dispositivo: une lo local (usuario previo) con la nube
      if (hasContent(local)) {
        applyRemote(mergeData(local, remote));
        localStorage.setItem(STORE_LOCAL_UPDATED, String(Date.now()));
        await pushNow();
      } else {
        applyRemote(remote);
        localStorage.setItem(STORE_LOCAL_UPDATED, String(remote.updatedAt || Date.now()));
        localStorage.setItem(STORE_SYNCED_USER, user.id);
        status('ok');
      }
    } else if ((remote.updatedAt || 0) > localUpdated) {
      applyRemote(remote);                               // otro dispositivo tiene datos más nuevos
      localStorage.setItem(STORE_LOCAL_UPDATED, String(remote.updatedAt));
      status('ok');
    } else if (localUpdated > (remote.updatedAt || 0)) {
      await pushNow();                                   // cambios hechos sin conexión
    } else {
      status('ok');
    }
  } catch (err) {
    console.error('Error iniciando sincronización:', err);
    status('error', err.message);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush().catch(() => {});
  });
}

function clearSyncKeys() {
  [STORE_USER, STORE_SYNCED_USER, STORE_LAST_SYNC].forEach(k => localStorage.removeItem(k));
}

// Cierra sesión. Devuelve false si no se pudieron subir los últimos cambios.
export async function logout() {
  try {
    await flush();
  } catch {
    return false;
  }
  try { await client?.auth.signOut(); } catch (err) { console.warn('signOut:', err); }
  clearSyncKeys();
  user = null;
  rowId = null;
  return true;
}

// Elimina los datos de HabitX en la nube (Netlify Edge Function) y cierra sesión
export async function deleteAccount() {
  if (!user) throw new Error('No hay sesión activa.');
  clearTimeout(pushTimer);
  pushTimer = null;
  if (pushing) await pushing.catch(() => {});

  const { data: { session } } = await client.auth.getSession();
  if (!session) throw new Error('La sesión expiró. Volvé a iniciar sesión.');

  const res = await fetch('/api/eliminar-cuenta', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error ${res.status}`);
  }

  try { await client.auth.signOut(); } catch (err) { console.warn('signOut:', err); }
  clearSyncKeys();
  user = null;
  rowId = null;
}
