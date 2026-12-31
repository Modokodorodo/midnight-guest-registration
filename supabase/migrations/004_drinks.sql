-- Drankkaart. Uitvoeren na 001 t/m 003, gevolgd door 005_drinks_seed.sql.
-- Raakt geen registratietabellen aan. Hergebruikt public.is_midnight_organizer().
begin;

create table public.bar_categories (
 id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
 name text not null check (length(name) between 1 and 80),
 tagline text not null default '',
 sort int not null default 0,
 hidden boolean not null default false
);
create table public.bar_ingredients (
 id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
 name text not null check (length(name) between 1 and 120),
 category text not null,
 sort int not null default 0,
 status text not null default 'beschikbaar' check (status in ('beschikbaar','bijna_op','op')),
 default_status text not null default 'beschikbaar' check (default_status in ('beschikbaar','bijna_op','op')),
 confirmed boolean not null default true,
 tracked boolean not null default false,
 quantity numeric check (quantity >= 0),
 start_quantity numeric check (start_quantity >= 0),
 unit text,
 low_threshold numeric check (low_threshold >= 0),
 conversion numeric check (conversion > 0),
 alcohol_free boolean,
 allergens text[] not null default '{}',
 allergens_verified boolean not null default false,
 note text not null default '',
 check (not tracked or (quantity is not null and unit is not null))
);
create table public.bar_recipes (
 id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
 number text not null default '',
 name text not null check (length(name) between 1 and 120),
 category text not null references public.bar_categories(id),
 kind text not null check (kind in ('cocktail','mocktail','drink')),
 description text not null default '',
 flavours text[] not null default '{}',
 alcoholic boolean not null,
 glass text not null,
 colour text not null check (colour ~ '^#[0-9a-fA-F]{6}$'),
 tone text not null check (tone in ('red','olive','gold')),
 art text[] not null default '{}',
 method text not null check (method in ('shake','muddle','build','serve')),
 difficulty int not null check (difficulty between 1 and 3),
 minutes int not null check (minutes between 1 and 60),
 equipment text[] not null default '{}',
 ice text not null default '',
 tip text not null default '',
 steps text[] not null default '{}',
 enabled boolean not null default true,
 featured boolean not null default false,
 print boolean not null default false,
 sort int not null default 0
);
create table public.bar_recipe_ingredients (
 recipe_id text not null references public.bar_recipes(id) on delete cascade,
 position int not null,
 ingredient_id text not null references public.bar_ingredients(id),
 quantity numeric check (quantity > 0),
 unit text,
 required boolean not null default true,
 label text,
 scale boolean not null default true,
 needs_alcohol_free boolean not null default false,
 alternatives jsonb not null default '[]' check (jsonb_typeof(alternatives) = 'array'),
 primary key (recipe_id, position)
);
create index bar_recipe_ingredients_ingredient on public.bar_recipe_ingredients(ingredient_id);
create table public.bar_settings (
 id int primary key default 1 check (id = 1),
 data jsonb not null check (jsonb_typeof(data) = 'object')
);
create table public.bar_stock_movements (
 id bigint generated always as identity primary key,
 created_at timestamptz not null default now(),
 request_id uuid not null,
 ingredient_id text not null references public.bar_ingredients(id),
 kind text not null check (kind in ('refill','set','empty','made')),
 change numeric not null,
 remaining numeric not null,
 recipe_id text,
 user_id uuid,
 unique (request_id, ingredient_id)
);
create index bar_stock_movements_ingredient on public.bar_stock_movements(ingredient_id);

-- Eén publiek leesbaar getal. Schermen volgen dit via Realtime of polling en
-- halen daarna de kaart op. De overige tabellen blijven gesloten voor gasten.
create table public.bar_revision (
 id int primary key default 1 check (id = 1),
 revision bigint not null default 1
);
insert into public.bar_revision default values;

create function midnight_private.bar_bump() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.bar_revision set revision = revision + 1 where id = 1;
 return null;
end $$;
revoke all on function midnight_private.bar_bump() from public;

do $$
declare t text;
begin
 foreach t in array array['bar_categories','bar_ingredients','bar_recipes','bar_recipe_ingredients','bar_settings'] loop
  execute format('create trigger bump after insert or update or delete on public.%I for each statement execute function midnight_private.bar_bump()', t);
 end loop;
 foreach t in array array['bar_categories','bar_ingredients','bar_recipes','bar_recipe_ingredients','bar_settings','bar_stock_movements','bar_revision'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
 end loop;
 foreach t in array array['bar_categories','bar_ingredients','bar_recipes','bar_recipe_ingredients','bar_settings','bar_stock_movements'] loop
  execute format('grant select on public.%I to authenticated', t);
  execute format('create policy organizer_reads on public.%I for select to authenticated using ((select public.is_midnight_organizer()))', t);
 end loop;
end $$;

grant select on public.bar_revision to anon, authenticated;
create policy everyone_reads on public.bar_revision for select to anon, authenticated using (true);

-- Organisatoren schrijven rechtstreeks naar eenvoudige velden. De voorraad
-- (quantity) en recepten lopen uitsluitend via de functies hieronder.
grant update (hidden, name, tagline, sort) on public.bar_categories to authenticated;
grant insert on public.bar_ingredients to authenticated;
grant update (name, category, sort, status, default_status, confirmed, tracked, unit, start_quantity, low_threshold,
 conversion, alcohol_free, allergens, allergens_verified, note) on public.bar_ingredients to authenticated;
grant update (enabled, featured, print, sort) on public.bar_recipes to authenticated;
create policy organizer_updates on public.bar_categories for update to authenticated
 using ((select public.is_midnight_organizer())) with check ((select public.is_midnight_organizer()));
create policy organizer_inserts on public.bar_ingredients for insert to authenticated
 with check ((select public.is_midnight_organizer()));
create policy organizer_updates on public.bar_ingredients for update to authenticated
 using ((select public.is_midnight_organizer())) with check ((select public.is_midnight_organizer()));
create policy organizer_updates on public.bar_recipes for update to authenticated
 using ((select public.is_midnight_organizer())) with check ((select public.is_midnight_organizer()));

create function midnight_private.bar_guard() returns void language plpgsql stable set search_path='' as $$
begin
 if public.is_midnight_organizer() is not true then
  raise exception 'Alleen toegankelijk voor de organisator' using errcode = '42501';
 end if;
end $$;
revoke all on function midnight_private.bar_guard() from public;

create function midnight_private.bar_recipe_json(r public.bar_recipes) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(r) || jsonb_build_object('ingredients', coalesce(
  (select jsonb_agg(to_jsonb(l) - 'recipe_id' - 'position' order by l.position)
   from public.bar_recipe_ingredients l where l.recipe_id = r.id), '[]'::jsonb))
$$;
revoke all on function midnight_private.bar_recipe_json(public.bar_recipes) from public;

-- Publieke kaart: alleen gepubliceerde drankjes en de ingrediënten die ze
-- gebruiken. Voorraadcijfers gaan alleen mee als voorraadopvolging aanstaat.
create function public.bar_menu() returns jsonb language sql stable security definer set search_path='' as $$
 with cfg as (select data from public.bar_settings where id = 1),
 shown as (
  select r.* from public.bar_recipes r join public.bar_categories c on c.id = r.category
  where r.enabled and not c.hidden
 ),
 used as (
  select l.ingredient_id as id from public.bar_recipe_ingredients l join shown s on s.id = l.recipe_id
  union
  select a->>'id' from public.bar_recipe_ingredients l join shown s on s.id = l.recipe_id,
   jsonb_array_elements(l.alternatives) a
 )
 select jsonb_build_object(
  'revision', (select revision from public.bar_revision where id = 1),
  'settings', (select data from cfg),
  'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.sort) from public.bar_categories c where not c.hidden), '[]'::jsonb),
  'recipes', coalesce((select jsonb_agg(midnight_private.bar_recipe_json(r) order by r.sort)
    from public.bar_recipes r where r.id in (select id from shown)), '[]'::jsonb),
  'ingredients', coalesce((select jsonb_agg(jsonb_build_object(
    'id', i.id, 'name', i.name, 'category', i.category, 'sort', i.sort, 'status', i.status, 'tracked', i.tracked,
    'quantity', case when i.tracked and (select (data->>'stock_tracking')::boolean from cfg) then i.quantity end,
    'unit', i.unit, 'conversion', i.conversion, 'alcohol_free', i.alcohol_free,
    'allergens', i.allergens, 'allergens_verified', i.allergens_verified) order by i.sort)
    from public.bar_ingredients i where i.id in (select id from used)), '[]'::jsonb))
$$;

create function public.bar_admin_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform midnight_private.bar_guard();
 return jsonb_build_object(
  'revision', (select revision from public.bar_revision where id = 1),
  'settings', (select data from public.bar_settings where id = 1),
  'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.sort) from public.bar_categories c), '[]'::jsonb),
  'recipes', coalesce((select jsonb_agg(midnight_private.bar_recipe_json(r) order by r.sort) from public.bar_recipes r), '[]'::jsonb),
  'ingredients', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort) from public.bar_ingredients i), '[]'::jsonb));
end $$;

create function public.bar_set_settings(patch jsonb) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform midnight_private.bar_guard();
 if patch is null or jsonb_typeof(patch) <> 'object' or octet_length(patch::text) > 5000 then raise exception 'Ongeldige instellingen'; end if;
 update public.bar_settings set data = data || patch where id = 1;
 return true;
end $$;

create function public.bar_set_order(ids text[]) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform midnight_private.bar_guard();
 -- De bestaande sorteerwaarden worden herverdeeld, andere categorieën schuiven niet mee.
 with wanted as (select id, o from unnest(ids) with ordinality u(id, o)),
 slots as (select sort, row_number() over (order by sort, id) o from public.bar_recipes where id = any(ids))
 update public.bar_recipes r set sort = s.sort from wanted w join slots s using (o) where r.id = w.id;
 return true;
end $$;

create function public.bar_save_recipe(recipe jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.bar_recipes; l jsonb; i int := 0;
begin
 perform midnight_private.bar_guard();
 if recipe is null or octet_length(recipe::text) > 40000 or jsonb_typeof(recipe->'ingredients') is distinct from 'array'
  or jsonb_array_length(recipe->'ingredients') not between 1 and 30 then raise exception 'Ongeldig recept'; end if;
 r := jsonb_populate_record(null::public.bar_recipes, recipe - 'ingredients');
 if exists(select from public.bar_recipes where id = r.id) then
  delete from public.bar_recipe_ingredients where recipe_id = r.id;
  update public.bar_recipes set (number,name,category,kind,description,flavours,alcoholic,glass,colour,tone,art,method,difficulty,minutes,equipment,ice,tip,steps,enabled,featured,print,sort)
   = (r.number,r.name,r.category,r.kind,r.description,r.flavours,r.alcoholic,r.glass,r.colour,r.tone,r.art,r.method,r.difficulty,r.minutes,r.equipment,r.ice,r.tip,r.steps,r.enabled,r.featured,r.print,r.sort)
   where id = r.id;
 else
  insert into public.bar_recipes select r.*;
 end if;
 for l in select value from jsonb_array_elements(recipe->'ingredients') loop
  i := i + 1;
  insert into public.bar_recipe_ingredients(recipe_id,position,ingredient_id,quantity,unit,required,label,scale,needs_alcohol_free,alternatives)
  values (r.id, i, l->>'ingredient_id', (l->>'quantity')::numeric, l->>'unit', coalesce((l->>'required')::boolean,true),
   l->>'label', coalesce((l->>'scale')::boolean,true), coalesce((l->>'needs_alcohol_free')::boolean,false), coalesce(l->'alternatives','[]'::jsonb));
 end loop;
 return true;
end $$;

-- Voorraadcorrectie. Elke actie heeft een aanvraag-ID: herhalen telt niet dubbel.
create function public.bar_stock(ingredient text, kind text, amount numeric, request_id uuid)
returns numeric language plpgsql security definer set search_path='' as $$
declare before numeric; after numeric; done numeric;
begin
 perform midnight_private.bar_guard();
 if request_id is null or amount is null or amount < 0 or amount > 1000000 or kind is null or kind not in ('refill','set','empty') then raise exception 'Ongeldige voorraadactie'; end if;
 select coalesce(i.quantity,0) into before from public.bar_ingredients i where i.id = ingredient and i.unit is not null for update;
 if not found then raise exception 'Onbekend ingrediënt'; end if;
 select m.remaining into done from public.bar_stock_movements m where m.request_id = bar_stock.request_id and m.ingredient_id = ingredient;
 if found then return done; end if;
 after := case kind when 'refill' then before + amount when 'set' then amount else 0 end;
 update public.bar_ingredients i set quantity = after, tracked = true,
  status = case when after = 0 then 'op' when before = 0 or i.status = 'op' then 'beschikbaar' else i.status end,
  confirmed = i.confirmed or after > 0
  where i.id = ingredient;
 insert into public.bar_stock_movements(request_id,ingredient_id,kind,change,remaining,user_id)
  values (bar_stock.request_id, ingredient, bar_stock.kind, after - before, after, auth.uid());
 return after;
end $$;

-- "Cocktail gemaakt": trekt alle regels samen af, of geen enkele.
create function public.bar_made(recipe text, uses jsonb, request_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare u record; left_over numeric;
begin
 perform midnight_private.bar_guard();
 if request_id is null or uses is null or jsonb_typeof(uses) <> 'array' or jsonb_array_length(uses) not between 1 and 30 then raise exception 'Ongeldige voorraadactie'; end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text, 20261231));
 if exists(select from public.bar_stock_movements m where m.request_id = bar_made.request_id) then return true; end if;
 -- Vaste volgorde voorkomt dat twee toestellen op elkaar blijven wachten.
 for u in select x->>'id' as id, sum((x->>'amount')::numeric) as amount from jsonb_array_elements(uses) x group by 1 order by 1 loop
  if u.amount is null or u.amount <= 0 then raise exception 'Ongeldige voorraadactie'; end if;
  update public.bar_ingredients i set quantity = i.quantity - u.amount
   where i.id = u.id and i.tracked and i.quantity >= u.amount returning i.quantity into left_over;
  if not found then raise exception 'Onvoldoende voorraad' using errcode = 'P0001', detail = u.id; end if;
  insert into public.bar_stock_movements(request_id,ingredient_id,kind,change,remaining,recipe_id,user_id)
   values (bar_made.request_id, u.id, 'made', -u.amount, left_over, recipe, auth.uid());
 end loop;
 return true;
end $$;

create function public.bar_reset() returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform midnight_private.bar_guard();
 update public.bar_ingredients set status = default_status, quantity = start_quantity, tracked = tracked and start_quantity is not null where true;
 return true;
end $$;

-- Supabase geeft nieuwe functies standaard aan anon. Eerst alles dicht.
revoke all on function public.bar_menu(), public.bar_admin_state(), public.bar_set_settings(jsonb), public.bar_set_order(text[]),
 public.bar_save_recipe(jsonb), public.bar_stock(text,text,numeric,uuid), public.bar_made(text,jsonb,uuid), public.bar_reset()
 from public, anon, authenticated;
grant execute on function public.bar_menu() to anon, authenticated;
grant execute on function public.bar_admin_state(), public.bar_set_settings(jsonb), public.bar_set_order(text[]),
 public.bar_save_recipe(jsonb), public.bar_stock(text,text,numeric,uuid), public.bar_made(text,jsonb,uuid), public.bar_reset()
 to authenticated;

do $$ begin
 if exists(select from pg_publication where pubname = 'supabase_realtime') then
  alter publication supabase_realtime add table public.bar_revision;
 end if;
end $$;
notify pgrst, 'reload schema';
commit;
