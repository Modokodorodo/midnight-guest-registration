import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
// Database met dezelfde rollen en ruime standaardrechten als Supabase.
export async function openDatabase() {
  const db = new PGlite();
  const read = (f) => readFileSync(new URL("../../supabase/migrations/" + f, import.meta.url), "utf8");
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    create publication supabase_realtime;`);
  for (const f of ["001_registration.sql", "002_questionnaire.sql", "003_link_registration.sql", "004_drinks.sql", "005_drinks_seed.sql", "006_drinks_citrus.sql"]) await db.exec(read(f));
  const organizer = "00000000-0000-4000-8000-000000000001", stranger = "00000000-0000-4000-8000-000000000002";
  await db.query("insert into auth.users values($1),($2)", [organizer, stranger]);
  await db.query("insert into midnight_private.organizers values($1)", [organizer]);
  const as = (role, uid, fn) => db.transaction(async (tx) => {
    await tx.query("select set_config('app.uid',$1,true)", [uid || ""]);
    await tx.exec("set local role " + role);
    return fn(tx);
  });
  return { db, read, as, organizer, stranger };
}
