begin;
create schema if not exists midnight_private;
revoke all on schema midnight_private from public, anon, authenticated;
create table midnight_private.organizers (user_id uuid primary key references auth.users(id) on delete cascade);
create table midnight_private.invites (hash bytea primary key, used boolean not null default false);
create table midnight_private.questions (id text primary key, spec jsonb not null);
create table public.registrations (
 id uuid primary key default gen_random_uuid(),
 invite_hash bytea unique not null references midnight_private.invites(hash),
 request_id uuid not null,
 created_at timestamptz not null default now(),
 answers jsonb not null,
 allergy_consent boolean not null
);
alter table public.registrations enable row level security;
revoke all on public.registrations from public,anon,authenticated;
grant select(id,created_at,answers,allergy_consent),delete on public.registrations to authenticated;
create function public.is_midnight_organizer() returns boolean language sql stable security definer
set search_path = '' as $$
 select exists(select 1 from midnight_private.organizers where user_id=(select auth.uid()))
$$;
revoke all on function public.is_midnight_organizer() from public,anon;
grant execute on function public.is_midnight_organizer() to authenticated;
create policy organizer_reads on public.registrations for select to authenticated using ((select public.is_midnight_organizer()));
create policy organizer_deletes on public.registrations for delete to authenticated using ((select public.is_midnight_organizer()));

create function public.submit_registration(invite text, request_id uuid, reply jsonb, permitted boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 h bytea; spent boolean; q jsonb; k text; v jsonb; extra jsonb; active boolean; opt jsonb;
 health boolean := coalesce(reply->>'13' in ('Ja','Ik ben niet zeker'),false);
begin
 if request_id is null or permitted is null or invite is null or length(invite) <> 32 or
    reply is null or jsonb_typeof(reply)<>'object' or octet_length(reply::text)>55000 or
    now() >= timestamptz '2027-01-01 00:00:00 Europe/Brussels' then
   raise exception 'Ongeldige registratie';
 end if;
 h:=sha256(convert_to(lower(trim(invite)),'UTF8'));
 select used into spent from midnight_private.invites where hash=h for update;
 if not found then raise exception 'Ongeldige registratie'; end if;
 if spent then
   if exists(select from public.registrations r where r.invite_hash=h and r.request_id=submit_registration.request_id and r.answers=reply and r.allergy_consent=permitted) then return true; end if;
   raise exception 'Ongeldige registratie';
 end if;
 if permitted<>health or not exists(select from midnight_private.questions where id='13') then raise exception 'Ongeldige registratie'; end if;
 for k in select jsonb_object_keys(reply) loop
   if not exists(select from midnight_private.questions s where k=s.id or (k=s.id||'_extra' and s.spec?'custom')) then raise exception 'Ongeldige registratie'; end if;
 end loop;
 for q in select spec from midnight_private.questions loop
   k:=q->>'id'; v:=reply->k; extra:=reply->(k||'_extra');
   active:=case when q?'when' then coalesce((q->'when'->'values') ? (reply->>(q->'when'->>'id')),false) else true end;
   if not active then
     if v is not null or extra is not null then raise exception 'Ongeldige registratie'; end if;
     continue;
   end if;
   if extra is not null then
     if not coalesce(v ? (q->>'custom'),false) or jsonb_typeof(extra)<>'string' or length(extra#>>'{}')>500 or
       (q->>'type'='color' and (extra#>>'{}') !~ '^#[0-9a-fA-F]{6}$') then raise exception 'Ongeldige registratie'; end if;
   end if;
   if (q->>'required')::boolean and (v is null or coalesce(trim(v#>>'{}'),'')='') then raise exception 'Ongeldige registratie'; end if;
   if v is null then continue; end if;
   case q->>'type'
    when 'text','long' then
      if jsonb_typeof(v)<>'string' or length(v#>>'{}')>1500 then raise exception 'Ongeldige registratie'; end if;
    when 'multi' then
      if jsonb_typeof(v)<>'array' then raise exception 'Ongeldige registratie'; end if;
      if jsonb_array_length(v)<>(select count(distinct value) from jsonb_array_elements(v)) or
        (v ? (q->>'exclusive') and jsonb_array_length(v)>1) then raise exception 'Ongeldige registratie'; end if;
      for opt in select value from jsonb_array_elements(v) loop
        if jsonb_typeof(opt)<>'string' or not ((q->'options') ? (opt#>>'{}')) then raise exception 'Ongeldige registratie'; end if;
      end loop;
    when 'range' then
      if jsonb_typeof(v)<>'number' or v::text !~ '^[0-5]$' then raise exception 'Ongeldige registratie'; end if;
    else
      if jsonb_typeof(v)<>'string' or not ((q->'options') ? (v#>>'{}')) then raise exception 'Ongeldige registratie'; end if;
   end case;
 end loop;
 insert into public.registrations(invite_hash,request_id,answers,allergy_consent) values(h,request_id,reply,permitted);
 update midnight_private.invites set used=true where hash=h;
 return true;
end $$;
revoke all on function public.submit_registration(text,uuid,jsonb,boolean) from public;
grant execute on function public.submit_registration(text,uuid,jsonb,boolean) to anon,authenticated;
commit;
