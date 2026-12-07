-- =========================================
--  HabitX – Configuración de "HabitX"."Habitos" en Supabase
--  Correr una vez en Supabase → SQL Editor.
--  Además: Project Settings → Data API → Exposed schemas → agregar "HabitX".
-- =========================================

-- Acceso al schema desde la API (usuarios logueados)
grant usage on schema "HabitX" to authenticated, service_role;
grant select, insert, update, delete on "HabitX"."Habitos" to authenticated, service_role;
grant usage, select on all sequences in schema "HabitX" to authenticated, service_role;

-- Una fila por usuario; por defecto el usuario de la sesión
alter table "HabitX"."Habitos" alter column "Id_Usuario" set default auth.uid();
alter table "HabitX"."Habitos" alter column "Id_Usuario" set not null;
create unique index if not exists habitos_id_usuario_key on "HabitX"."Habitos" ("Id_Usuario");

-- RLS: cada usuario solo ve y modifica su propia fila
alter table "HabitX"."Habitos" enable row level security;

drop policy if exists "habitos_select_own" on "HabitX"."Habitos";
create policy "habitos_select_own" on "HabitX"."Habitos"
  for select to authenticated using ((select auth.uid()) = "Id_Usuario");

drop policy if exists "habitos_insert_own" on "HabitX"."Habitos";
create policy "habitos_insert_own" on "HabitX"."Habitos"
  for insert to authenticated with check ((select auth.uid()) = "Id_Usuario");

drop policy if exists "habitos_update_own" on "HabitX"."Habitos";
create policy "habitos_update_own" on "HabitX"."Habitos"
  for update to authenticated
  using ((select auth.uid()) = "Id_Usuario")
  with check ((select auth.uid()) = "Id_Usuario");

drop policy if exists "habitos_delete_own" on "HabitX"."Habitos";
create policy "habitos_delete_own" on "HabitX"."Habitos"
  for delete to authenticated using ((select auth.uid()) = "Id_Usuario");
