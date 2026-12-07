// =========================================
//  Netlify Edge Function – Eliminar cuenta de HabitX
//  POST /api/eliminar-cuenta   (Authorization: Bearer <access_token de Supabase>)
//
//  Borra SOLO los datos de HabitX del usuario (fila en "HabitX"."Habitos").
//  El usuario de Supabase Auth NO se elimina: se comparte con otras webs.
//
//  Variables de entorno (Netlify → Site configuration → Environment variables):
//    SUPABASE_URL               https://mypinjltofzmlscantol.supabase.co
//    SUPABASE_ANON_KEY          anon key (la misma que usa el front)
//    SUPABASE_SERVICE_ROLE_KEY  service_role key (secreta, solo en Netlify)
// =========================================
import type { Context } from "https://edge.netlify.com";
// La ruta (/api/eliminar-cuenta) se declara en netlify.toml

const SCHEMA = "HabitX";
const TABLE = "Habitos";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export default async (request: Request, _context: Context) => {
  if (request.method !== "POST") {
    return json({ error: "Método no permitido" }, 405);
  }

  const SUPABASE_URL = Netlify.env.get("SUPABASE_URL");
  const ANON_KEY = Netlify.env.get("SUPABASE_ANON_KEY");
  const SERVICE_KEY = Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
    console.error("Faltan variables de entorno de Supabase");
    return json({ error: "Servidor mal configurado" }, 500);
  }

  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return json({ error: "Falta el token de sesión" }, 401);

  // 1) Validar el token con Supabase y obtener el usuario real (no confiamos en el cliente)
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) return json({ error: "Sesión inválida o expirada" }, 401);
  const user = await userRes.json();
  if (!user?.id) return json({ error: "Sesión inválida" }, 401);

  // 2) Borrar los datos de HabitX de ese usuario (service role, filtrado por su id)
  const delRes = await fetch(
    `${SUPABASE_URL}/rest/v1/${TABLE}?Id_Usuario=eq.${encodeURIComponent(user.id)}`,
    {
      method: "DELETE",
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Profile": SCHEMA, // schema "HabitX"
        Prefer: "return=minimal",
      },
    },
  );
  if (!delRes.ok) {
    console.error("Error borrando datos:", delRes.status, await delRes.text());
    return json({ error: "No se pudieron borrar los datos" }, 502);
  }

  return json({ ok: true });
};
