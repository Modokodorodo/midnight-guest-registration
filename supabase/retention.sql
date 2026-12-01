-- Voer na het activeren van Supabase Cron eenmaal uit. Cron gebruikt UTC.
select cron.schedule('midnight-cleanup','0 0 * * *',
  $job$do $$begin
    if now() >= timestamptz '2027-01-08 00:00:00+00' then
      delete from public.registrations;
      delete from midnight_private.invites;
      perform cron.unschedule('midnight-cleanup');
    end if;
  end$$;$job$);
