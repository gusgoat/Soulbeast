begin;

create or replace function public.sb_walk_territory_owners(p_env text,p_code text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
 if auth.uid() is null or p_env not in ('live','test') or not exists (
  select 1 from public.sb_player_characters c where c.account_id=auth.uid()
   and c.game_env=p_env and c.code=p_code and c.status='active'
 ) then raise exception 'character_not_owned'; end if;

 -- Absent location overrides belong to the location's original country.
 return (select coalesce(jsonb_object_agg(substr(r->>0,6),(r->>1)::jsonb->>'owner'),'{}'::jsonb)
  from public.sb_engine_tables t cross join lateral jsonb_array_elements(t.rows) r
  where t.environment=p_env and t.name='GuildState' and starts_with(r->>0,'cw:l:'));
end
$$;
revoke all on function public.sb_walk_territory_owners(text,text) from public,anon;
grant execute on function public.sb_walk_territory_owners(text,text) to authenticated;
commit;
