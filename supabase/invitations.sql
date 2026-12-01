-- Historisch script voor de vroegere registratie met persoonlijke codes.
-- De huidige gastensite gebruikt één gedeelde link. De migratietest gebruikt dit script voor oude gegevens.
-- De tabelvergrendeling voorkomt twee overlappende uitgiftes.
begin;
lock table midnight_private.invites in exclusive mode;
with codes as materialized (
 select replace(gen_random_uuid()::text,'-','') as code from generate_series(1,10)
 where not exists(select from midnight_private.invites)
), issued as (
 insert into midnight_private.invites(hash) select sha256(convert_to(code,'UTF8')) from codes returning hash
)
select code from codes join issued on hash=sha256(convert_to(code,'UTF8'));
commit;
