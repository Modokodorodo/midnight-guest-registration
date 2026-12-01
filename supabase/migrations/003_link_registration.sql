-- Activeer registratie via de gedeelde gastensitelink.
-- Uitvoeren na 001 en 002. Bestaande registraties blijven behouden.
begin;
alter table public.registrations alter column invite_hash drop not null;
create unique index if not exists registrations_link_request_id
 on public.registrations(request_id) where invite_hash is null;

create or replace function public.submit_registration(request_id uuid, reply jsonb, permitted boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 q jsonb; k text; v jsonb; extra jsonb; active boolean; opt jsonb;
 health boolean := coalesce(reply->>'13' in ('Ja','Ik ben niet zeker'),false);
 previous public.registrations;
begin
 if request_id is null or permitted is null or reply is null or jsonb_typeof(reply)<>'object'
    or octet_length(reply::text)>55000 then
   raise exception 'Ongeldige registratie';
 end if;

 -- Serialiseer de korte schrijfacties voor dit buffet. Ook gelijktijdige
 -- verzendingen delen zo dezelfde controle op herhalingen en piekbelasting.
 perform pg_advisory_xact_lock(20261231, 1);
 select r.* into previous from public.registrations r
 where r.invite_hash is null and r.request_id=submit_registration.request_id;
 if found then
   if previous.answers=reply and previous.allergy_consent=permitted then return true; end if;
   raise exception 'Ongeldige registratie';
 end if;
 if now() >= timestamptz '2027-01-01 00:00:00 Europe/Brussels' then
   raise exception 'Registratie gesloten';
 end if;
 if (select count(*) from public.registrations r where r.invite_hash is null
     and r.created_at >= now() - interval '1 minute') >= 10 then
   raise sqlstate 'PT429' using message='Probeer over een minuut opnieuw';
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
 insert into public.registrations(request_id,answers,allergy_consent) values(request_id,reply,permitted);
 return true;
end $$;
revoke all on function public.submit_registration(uuid,jsonb,boolean) from public;
grant execute on function public.submit_registration(uuid,jsonb,boolean) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
