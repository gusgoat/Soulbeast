begin;
create table if not exists public.sb_regional_hex_fights (
 id uuid primary key, room_id uuid not null references public.sb_dungeon_party_rooms(id) on delete cascade,
 floor integer not null, scene integer not null, contact jsonb not null, invited text[] not null,
 ready text[] not null default '{}', returned text[] not null default '{}',
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '5 minutes',
 game jsonb, finished boolean not null default false
);
create index if not exists sb_regional_hex_room on public.sb_regional_hex_fights(room_id);
alter table public.sb_regional_hex_fights enable row level security;
revoke all on public.sb_regional_hex_fights from public,anon,authenticated;
create or replace function public.sb_regional_hex_find(p_env text,p_code text,p_room uuid) returns uuid
language sql stable security definer set search_path=pg_catalog as $f$
 select f.id from public.sb_regional_hex_fights f join public.sb_dungeon_party_rooms r on r.id=f.room_id
 join public.sb_dungeon_party_members m on m.room_id=r.id and m.code=p_code
 join public.sb_player_characters c on c.code=m.code and c.game_env=r.game_env and c.account_id=auth.uid()
 where f.room_id=p_room and r.game_env=p_env and r.state='active' and c.status='active' and r.expires_at>now()
 and f.expires_at>now() and p_code=any(f.invited) and not p_code=any(f.returned)
 order by f.created_at desc limit 1;
$f$;
revoke all on function public.sb_regional_hex_find(text,text,uuid) from public,anon;
grant execute on function public.sb_regional_hex_find(text,text,uuid) to authenticated;
-- Regional walking/battle clients persist through the authenticated character-save path.
-- Only legacy party runs have a second (server combat) writer that requires this lock.
create or replace function public.sb_dungeon_party_guard_save() returns trigger language plpgsql security definer
set search_path to pg_catalog as $guard$
begin
 if new.name<>'Saves' or new.rows=old.rows then return new;end if;
 if exists(
  select 1 from public.sb_dungeon_party_members m join public.sb_dungeon_party_rooms r on r.id=m.room_id
  where r.game_env=new.environment and r.state='active' and r.expires_at>now()
   and (not exists(select 1 from public.sb_regional_dungeon_runs regional where regional.room_id=r.id)
    or exists(select 1 from public.sb_regional_hex_fights f where f.room_id=r.id and m.code=any(f.ready) and f.game is not null and not f.finished and f.expires_at>now()))
   and coalesce(current_setting('soulbeast.party_writer',true),'')<>r.id::text
   and (select v from jsonb_array_elements(old.rows)v where v->>0=m.code)
       is distinct from (select v from jsonb_array_elements(new.rows)v where v->>0=m.code)
 ) then raise exception 'character_in_dungeon_party';end if;
 return new;
end $guard$;
revoke all on function public.sb_dungeon_party_guard_save() from public,anon,authenticated;

notify pgrst,'reload schema';
commit;
