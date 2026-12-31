import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "./db.js";
import { publicMenu, summary } from "../src/engine.js";
import { defaults } from "../src/data.js";

test("Drankendatabase: rechten, kaart, voorraad en herhaalde seed", async (t) => {
  const { db, read, as, organizer, stranger } = await openDatabase();
  const anon = (sql, p) => as("anon", null, (x) => x.query(sql, p));
  const org = (sql, p) => as("authenticated", organizer, (x) => x.query(sql, p));
  const other = (sql, p) => as("authenticated", stranger, (x) => x.query(sql, p));
  const qty = async (id) => Number((await org("select quantity from public.bar_ingredients where id=$1", [id])).rows[0].quantity);
  const uuid = () => crypto.randomUUID();
  const tables = ["bar_categories", "bar_ingredients", "bar_recipes", "bar_recipe_ingredients", "bar_settings", "bar_stock_movements"];

  await t.test("publiek leest alleen de kaart en het revisienummer", async () => {
    const menu = (await anon("select public.bar_menu() m")).rows[0].m;
    assert.deepEqual(publicMenu(menu).map((c) => c.drinks.map((d) => d.id)), publicMenu(defaults()).map((c) => c.drinks.map((d) => d.id)));
    assert.ok(!("note" in menu.ingredients[0]) && menu.ingredients.every((i) => i.quantity === null));
    assert.ok(!menu.ingredients.some((i) => i.id === "apple"));
    assert.equal((await anon("select revision from public.bar_revision")).rows.length, 1);
    for (const x of tables) {
      await assert.rejects(anon("select * from public." + x), /permission denied/);
      await assert.rejects(anon("delete from public." + x), /permission denied/);
    }
    await assert.rejects(anon("update public.bar_revision set revision=0"), /permission denied/);
    await assert.rejects(anon("update public.bar_ingredients set status='op'"), /permission denied/);
    await assert.rejects(anon("select answers from public.registrations"), /permission denied/);
  });
  await t.test("alle migraties samen geven precies data.js", async () => {
    const s = (await org("select public.bar_admin_state() m")).rows[0].m, d = defaults();
    const sorted = (l) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
    assert.deepEqual(sorted(s.recipes), sorted(d.recipes));
    assert.deepEqual(sorted(s.ingredients), sorted(d.ingredients));
  });
  const calls = ["bar_admin_state()", "bar_set_settings('{}')", "bar_set_order('{}')", "bar_save_recipe('{}')", `bar_stock('gin','empty',0,'${uuid()}')`, `bar_made('x','[]','${uuid()}')`, "bar_reset()"];
  await t.test("gasten en gewone accounts kunnen niets beheren", async () => {
    for (const c of calls) {
      await assert.rejects(anon("select public." + c), /permission denied/, c);
      await assert.rejects(other("select public." + c), /organisator/, c);
    }
    for (const x of tables) assert.equal((await other("select * from public." + x)).rows.length, 0);
    assert.equal((await other("update public.bar_ingredients set status='op' returning id")).rows.length, 0);
    await assert.rejects(other("insert into public.bar_ingredients(id,name,category) values('x','x','x')"), /row-level security/);
  });
  await t.test("organisator wijzigt status en de revisie loopt op", async () => {
    const rev = async () => Number((await anon("select revision from public.bar_revision")).rows[0].revision);
    const r = await rev();
    assert.equal((await org("update public.bar_ingredients set status='op' where id='gin' returning id")).rows.length, 1);
    assert.ok((await rev()) > r);
    const names = publicMenu((await anon("select public.bar_menu() m")).rows[0].m).flatMap((c) => c.drinks.map((d) => d.id));
    assert.ok(!names.includes("gin-tonic") && names.includes("mojito"));
    await org("update public.bar_ingredients set status='beschikbaar' where id='gin'");
    await assert.rejects(org("update public.bar_ingredients set quantity=1"), /permission denied/);
    await assert.rejects(org("update public.bar_ingredients set status='weg' where id='gin'"), /check constraint/);
    await org("update public.bar_recipes set enabled=false where id='daiquiri'");
    assert.ok(!(await anon("select public.bar_menu() m")).rows[0].m.recipes.some((x) => x.id === "daiquiri"));
    await org("update public.bar_recipes set enabled=true where id='daiquiri'");
  });
  await t.test("voorraad: atomair, herhaalbaar en nooit negatief", async () => {
    const uses = JSON.stringify([{ id: "gin", amount: 50 }, { id: "tonic", amount: 150 }]), id = uuid();
    await org("select public.bar_made('gin-tonic',$1,$2)", [uses, id]);
    await org("select public.bar_made('gin-tonic',$1,$2)", [uses, id]);
    assert.equal(await qty("gin"), 650);
    await Promise.all(Array.from({ length: 5 }, () => org("select public.bar_made('gin-tonic',$1,$2)", [uses, uuid()])));
    assert.equal(await qty("gin"), 400);
    assert.equal(await qty("tonic"), 5100);
    await assert.rejects(org("select public.bar_made('x',$1,$2)", [JSON.stringify([{ id: "aperol", amount: 60 }, { id: "gin", amount: 401 }]), uuid()]), /Onvoldoende/);
    assert.equal(await qty("aperol"), 1000);
    const refill = uuid();
    await org("select public.bar_stock('gin','refill',700,$1)", [refill]);
    await org("select public.bar_stock('gin','refill',700,$1)", [refill]);
    assert.equal(await qty("gin"), 1100);
    await org("select public.bar_stock('gin','empty',0,$1)", [uuid()]);
    const state = (await org("select public.bar_admin_state() m")).rows[0].m;
    assert.equal(state.ingredients.find((i) => i.id === "gin").status, "op");
    await org("select public.bar_reset()");
    assert.equal(await qty("gin"), 700);
  });
  await t.test("recepten bewaren, toevoegen en ordenen", async () => {
    const get = async () => (await org("select public.bar_admin_state() m")).rows[0].m;
    let s = await get();
    const r = { ...s.recipes.find((x) => x.id === "gimlet"), name: "Gimlet Deluxe" };
    await org("select public.bar_save_recipe($1)", [JSON.stringify(r)]);
    await org("select public.bar_save_recipe($1)", [JSON.stringify({ ...r, id: "nieuw", name: "Nieuw", sort: 999 })]);
    s = await get();
    assert.deepEqual(s.recipes.find((x) => x.id === "gimlet"), r);
    assert.equal(summary(s).cocktails, 21);
    await assert.rejects(org("select public.bar_save_recipe($1)", [JSON.stringify({ ...r, ingredients: [{ ingredient_id: "bestaat-niet" }] })]));
    assert.equal((await get()).recipes.find((x) => x.id === "gimlet").ingredients.length, 4);
    await org("select public.bar_set_order($1)", [["gimlet", "gin-fizz"]]);
    s = await get();
    assert.ok(s.recipes.findIndex((x) => x.id === "gimlet") < s.recipes.findIndex((x) => x.id === "gin-fizz"));
  });
  await t.test("seed opnieuw uitvoeren overschrijft niets", async () => {
    await org("update public.bar_ingredients set status='op' where id='mint'");
    await org("select public.bar_set_settings('{\"idle_seconds\":45}')");
    await db.exec(read("005_drinks_seed.sql"));
    const s = (await org("select public.bar_admin_state() m")).rows[0].m;
    assert.equal(s.ingredients.find((i) => i.id === "mint").status, "op");
    assert.equal(s.recipes.find((x) => x.id === "gimlet").name, "Gimlet Deluxe");
    assert.equal(s.settings.idle_seconds, 45);
    assert.equal(s.settings.rotate_seconds, 14);
  });
  await db.close();
});
