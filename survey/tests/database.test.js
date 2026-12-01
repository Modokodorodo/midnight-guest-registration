import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("PostgreSQL-migraties, opslag, consent, uitnodigingen en toegangsregels", async () => {
  const db = new PGlite(),
    read = (f) => readFileSync("supabase/" + f, "utf8");
  try {
    await db.exec(
      "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;",
    );
    await db.exec(
      read("migrations/001_registration.sql").replace(
        "2027-01-01",
        "2999-01-01",
      ),
    ); // Testfixture blijft na het evenement bruikbaar.
    await db.exec(read("migrations/002_questionnaire.sql"));
    const issued = await db.exec(read("invitations.sql"));
    const codes = issued.flatMap((x) => x.rows.map((r) => r.code));
    assert.equal(codes.length, 10);
    const admin = crypto.randomUUID(),
      id = crypto.randomUUID();
    await db.query("insert into auth.users values($1)", [admin]);
    await db.query("insert into midnight_private.organizers values($1)", [
      admin,
    ]);
    const legacy = { 1: "Vroegere registratie", 13: "Nee" };
    await db.query("select public.submit_registration($1,$2,$3,false)", [
      codes[0], id, JSON.stringify(legacy),
    ]);
    await db.exec(read("migrations/003_link_registration.sql").replace("2027-01-01", "2999-01-01"));
    const send = (a, consent = false, ticket = id) =>
      db.query("select public.submit_registration($1,$2,$3) as ok", [
        ticket, JSON.stringify(a), consent,
      ]);
    await db.exec("set role anon");
    for (const sql of [
      "select answers from public.registrations",
      "update public.registrations set allergy_consent=false",
      "delete from public.registrations",
      "select * from midnight_private.invites",
      "select public.is_midnight_organizer()",
    ])
      await assert.rejects(db.exec(sql));
    const ok = {
      1: "Fictief",
      13: "Nee",
      4: "Een andere kleur",
      "4_extra": "#332211",
      14: 3,
    };
    for (const bad of [
      { ...ok, 1: " " },
      { ...ok, 13: "Ja" },
      { ...ok, 13: "Nee", "13B": "rest" },
      { ...ok, 14: 6 },
      { ...ok, 11: ["Onbekend"] },
      { ...ok, 12: ["Veganistisch", "Geen beperkingen"] },
      { ...ok, "4_extra": "invalid" },
      { ...ok, extra: true },
    ])
      await assert.rejects(send(bad));
    await assert.rejects(send(ok, true));
    assert.equal((await send(ok)).rows[0].ok, true);
    assert.equal((await send(ok)).rows[0].ok, true);
    await assert.rejects(send({ ...ok, 1: "Gewijzigd" }));
    const allergy = {
      1: "Fictief B",
      13: "Ik ben niet zeker",
      "13A": ["Sesam"],
      "13B": "Sesam",
      "13C": "Ja",
    };
    await assert.rejects(send(allergy, false, crypto.randomUUID()));
    await send(allergy, true, crypto.randomUUID());
    for (let i=0; i<8; i++) await send(ok, false, crypto.randomUUID());
    await assert.rejects(send(ok, false, crypto.randomUUID()), {code:"PT429"});
    assert.equal((await send(ok)).rows[0].ok, true);
    await db.exec("reset role; set role authenticated");
    assert.equal(
      (await db.exec("select answers from public.registrations"))[0].rows
        .length,
      0,
    );
    await db.exec("delete from public.registrations");
    await db.query("select set_config('app.uid',$1,false)", [admin]);
    assert.equal(
      (await db.query("select public.is_midnight_organizer() as ok")).rows[0]
        .ok,
      true,
    );
    assert.equal(
      (await db.query("select answers from public.registrations")).rows.length,
      11,
    );
    await assert.rejects(
      db.exec("update public.registrations set allergy_consent=true"),
    );
    await db.exec("delete from public.registrations");
    assert.equal(
      (await db.query("select answers from public.registrations")).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
