// =========================================
//  HabitX – Login (Supabase + Google)
//  Login opcional: con cuenta de Google o usando la app localmente.
// =========================================
import { loadSupaBseWithAuth } from '../Scripts/Supa.js';
import { setGlass, readGlassSetting } from './glass.js';

const APP_URL = 'main.html';

const STORE_USER       = 'habitx_user';        // datos del usuario logueado
const STORE_LOCAL_MODE = 'habitx_local_mode';  // eligió usar la app sin cuenta
const STORE_SKIP_LOGIN = 'habitx_skip_login';  // "no volver a preguntar"

const $loading   = document.getElementById('login-loading');
const $main      = document.getElementById('login-main');
const $localUser = document.getElementById('login-local-user');

let client = null;

function show(section) {
    [$loading, $main, $localUser].forEach(s => { s.hidden = s !== section; });
}

function setError(msg) {
    document.querySelectorAll('.login-error').forEach(el => { el.textContent = msg || ''; });
}

function goToApp() {
    window.location.replace(APP_URL);
}

// Usuario que ya usaba la app localmente (eligió "sin cuenta" o tiene datos guardados de antes)
function isPreviousLocalUser() {
    if (localStorage.getItem(STORE_LOCAL_MODE) === '1') return true;
    try {
        const events = JSON.parse(localStorage.getItem('habitx_events') || '[]');
        const logs   = JSON.parse(localStorage.getItem('habitx_logs') || '[]');
        return events.length > 0 || logs.length > 0;
    } catch {
        return false;
    }
}

function saveUser(user) {
    const meta = user.user_metadata || {};
    localStorage.setItem(STORE_USER, JSON.stringify({
        id: user.id,
        email: user.email || '',
        name: meta.full_name || meta.name || user.email || '',
        photo: meta.avatar_url || meta.picture || ''
    }));
    localStorage.removeItem(STORE_LOCAL_MODE);
    localStorage.removeItem(STORE_SKIP_LOGIN);
}

// Error devuelto por Supabase/Google en el redirect (?error=... o #error=...)
function readOAuthError() {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const desc = params.get('error_description') || hash.get('error_description');
    if (!desc && !params.get('error') && !hash.get('error')) return null;
    history.replaceState(null, '', window.location.pathname);
    return desc || 'No se pudo iniciar sesión con Google.';
}

async function getSession() {
    if (!client) client = await loadSupaBseWithAuth();
    // getSession() espera a que el cliente procese el token de la URL al volver de Google
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    return session;
}

async function loginWithGoogle(btn) {
    setError('');
    const original = btn.innerHTML;
    document.querySelectorAll('[data-action]').forEach(b => { b.disabled = true; });
    btn.innerHTML = '<div class="login-spinner"></div><span>Conectando con Google…</span>';

    try {
        if (!client) client = await loadSupaBseWithAuth();
        // Vuelve a esta misma página (funciona en Netlify y en local)
        const redirectTo = window.location.origin + window.location.pathname;
        const { error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo,
                queryParams: { prompt: 'select_account' }
            }
        });
        if (error) throw error;
        // Si no hubo error, el navegador ya está redirigiendo a Google
    } catch (err) {
        console.error('Error en login con Google:', err);
        setError('Error al conectar con Google: ' + (err.message || 'intentá nuevamente.'));
        btn.innerHTML = original;
        document.querySelectorAll('[data-action]').forEach(b => { b.disabled = false; });
    }
}

function useLocally() {
    localStorage.setItem(STORE_LOCAL_MODE, '1');
    const noPreguntar = document.getElementById('login-no-preguntar');
    if (noPreguntar?.checked) localStorage.setItem(STORE_SKIP_LOGIN, '1');
    goToApp();
}

function bindButtons() {
    document.querySelectorAll('[data-action="google"]').forEach(btn =>
        btn.addEventListener('click', () => loginWithGoogle(btn)));
    document.querySelectorAll('[data-action="local"]').forEach(btn =>
        btn.addEventListener('click', useLocally));
}

async function initLogin() {
    bindButtons();
    const oauthError = readOAuthError();

    // 1) ¿Hay sesión activa (o recién volvemos de Google)? → a la app
    try {
        const session = await getSession();
        if (session?.user) {
            saveUser(session.user);
            goToApp();
            return;
        }
    } catch (err) {
        console.warn('No se pudo verificar la sesión de Supabase:', err);
    }

    // Sin sesión válida: limpiar datos de usuario viejos
    localStorage.removeItem(STORE_USER);

    // 2) Usuario local que pidió no volver a preguntar → directo a la app
    //    (salvo que venga desde Configuración → "Iniciar sesión", con ?login=1)
    const pidioLogin = new URLSearchParams(window.location.search).has('login');
    if (!oauthError && !pidioLogin && localStorage.getItem(STORE_SKIP_LOGIN) === '1') {
        goToApp();
        return;
    }

    // 3) Usuario previo local → preguntar si desea iniciar sesión; si no, login opcional
    show(isPreviousLocalUser() ? $localUser : $main);
    if (oauthError) setError(oauthError);
}

// Efecto glass (si está activado en Ajustes)
setGlass(readGlassSetting(), { page: 'login' });

initLogin();
