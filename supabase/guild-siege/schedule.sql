-- Before scheduling in a Supabase project, set the Edge Function environment
-- variable SB_GUILD_SIEGE_JOB_SECRET and store the same value under that name in Vault.
-- Store the full deployed soulbeast-accounts function URL as SB_GUILD_SIEGE_JOB_URL.
-- The job endpoint authenticates its own server secret and never accepts player credentials.
select cron.schedule(
  'soulbeast-guild-siege-live',
  '* * * * *',
  $job$
  with local_clock as (
    select now() at time zone 'Asia/Bangkok' as local_now
  ), configuration as (
    select
      max(decrypted_secret) filter (where name='SB_GUILD_SIEGE_JOB_URL') as url,
      max(decrypted_secret) filter (where name='SB_GUILD_SIEGE_JOB_SECRET') as secret
    from vault.decrypted_secrets
    where name in ('SB_GUILD_SIEGE_JOB_URL','SB_GUILD_SIEGE_JOB_SECRET')
  )
  select net.http_post(
    url:=configuration.url,
    headers:=jsonb_build_object('content-type','application/json','x-guild-siege-job',configuration.secret),
    body:='{"environment":"live"}'::jsonb,
    timeout_milliseconds:=20000
  )
  from local_clock cross join configuration
  where url is not null and secret is not null and (
    (extract(isodow from local_now) in (6,7) and extract(hour from local_now)>=12)
    or (extract(isodow from local_now)=1 and extract(hour from local_now)=0 and extract(minute from local_now)<5)
  );
  $job$
);
