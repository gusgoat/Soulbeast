begin;
create table if not exists public.sb_regional_dungeon_runs (
 room_id uuid primary key references public.sb_dungeon_party_rooms(id) on delete cascade,
 dungeon text not null check (dungeon in ('hemant','pana')),
 cleared jsonb not null default '{}',
 unlocked integer not null default 1
);
alter table public.sb_regional_dungeon_runs add column if not exists public_lobby boolean not null default false;
alter table public.sb_regional_dungeon_runs add column if not exists beast_wins jsonb not null default '{}';
create or replace function public.sb_regional_beasts_left(wins jsonb) returns jsonb language sql immutable set search_path=pg_catalog as $count$
 select coalesce(jsonb_object_agg(key,40-jsonb_array_length(value)),'{}'::jsonb) from jsonb_each(wins);
$count$;
revoke all on function public.sb_regional_beasts_left(jsonb) from public,anon,authenticated;
alter table public.sb_regional_dungeon_runs enable row level security;
revoke all on public.sb_regional_dungeon_runs from public,anon,authenticated;

create or replace function public.sb_regional_dungeon_party(p_env text,p_code text,p_action text,p_dungeon text default null,
 p_room uuid default null,p_join text default null,p_ready boolean default null,p_floor integer default null,p_camp integer default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $room$
declare
 r public.sb_dungeon_party_rooms%rowtype;
 run public.sb_regional_dungeon_runs%rowtype;
 snapshot jsonb; roster jsonb; wins jsonb; target_key text; next_host text; last_floor integer;
begin
 if not exists(select 1 from public.sb_player_characters where game_env=p_env and code=p_code and status='active' and account_id=auth.uid()) then
  raise exception 'character_not_owned' using errcode='42501';
 end if;
 if p_action in ('createPublic','joinPublic') then
  perform pg_advisory_xact_lock(hashtextextended('sb-party-room:'||p_env,0));
  if p_action='joinPublic' then
   select x.id into p_room from public.sb_regional_dungeon_runs g join public.sb_dungeon_party_rooms x on x.id=g.room_id
    join public.sb_player_characters entrant on entrant.game_env=x.game_env and entrant.code=p_code
    join public.sb_dungeon_party_members m on m.room_id=x.id
    join public.sb_player_characters c on c.game_env=m.game_env and c.code=m.code
    where g.public_lobby and g.dungeon=p_dungeon and x.game_env=p_env and x.state='waiting' and x.expires_at>now()
    group by x.id,entrant.account_id,entrant.class_id
    having count(*) between 1 and 2 and bool_and(m.last_seen>=now()-interval '30 seconds')
     and bool_and(c.account_id<>entrant.account_id and public.sb_dungeon_party_class_family(c.class_id)<>public.sb_dungeon_party_class_family(entrant.class_id))
    order by count(*) desc,x.created_at,x.id limit 1;
   if not found then raise exception 'public_room_unavailable'; end if;
   p_action:='join';
  end if;
 end if;
 if p_action in ('create','createPublic') then
  if p_dungeon is null or p_dungeon not in ('pana','hemant') then raise exception 'bad_dungeon'; end if;
  snapshot:=public.sb_dungeon_party_command(p_env,p_code,'create',null,null);
  p_room:=(snapshot->>'id')::uuid;
  insert into public.sb_regional_dungeon_runs(room_id,dungeon,public_lobby) values(p_room,p_dungeon,p_action='createPublic');
  p_action:='create';
 elsif p_action='join' and p_join is not null then
  select id into p_room from public.sb_dungeon_party_rooms where join_code=upper(p_join) and game_env=p_env and state='waiting' and expires_at>now();
 elsif p_room is null and p_action='status' then
  select m.room_id into p_room from public.sb_dungeon_party_members m join public.sb_dungeon_party_rooms x on x.id=m.room_id
   where m.code=p_code and m.game_env=p_env and x.state<>'closed' and x.expires_at>now();
  if p_room is null then return jsonb_build_object('left',true); end if;
 end if;
 -- Match the legacy lobby lock order before a membership mutation.
 if p_action in ('start','ready','join','leave') then perform pg_advisory_xact_lock(hashtextextended('sb-party-room:'||p_env,0)); end if;
 select * into r from public.sb_dungeon_party_rooms where id=p_room and game_env=p_env and state<>'closed' and expires_at>now() for update;
 if not found then raise exception 'party_unavailable'; end if;
 if p_action<>'join' and not exists(select from public.sb_dungeon_party_members where room_id=r.id and game_env=p_env and code=p_code) then
  raise exception 'party_not_member' using errcode='42501';
 end if;
 select * into run from public.sb_regional_dungeon_runs where room_id=r.id;
 if p_action='describe' then return jsonb_build_object('dungeon',run.dungeon); end if;
 if run.dungeon is null or run.dungeon is distinct from p_dungeon then raise exception 'wrong_regional_dungeon'; end if;
 if p_action='leave' and r.state='active' then
  delete from public.sb_dungeon_party_members where room_id=r.id and code=p_code;
  select code into next_host from public.sb_dungeon_party_members where room_id=r.id order by joined_at,code limit 1;
  update public.sb_dungeon_party_rooms set state=case when next_host is null then 'closed' else state end,
   host=case when next_host is not null and host=p_code then next_host else host end,revision=revision+1 where id=r.id;
  return jsonb_build_object('left',true);
 elsif p_action in ('start','join','ready','leave') or (p_action='status' and r.state='waiting') then
  snapshot:=public.sb_dungeon_party_command(p_env,p_code,p_action,r.id,p_ready);
  return snapshot||jsonb_build_object('isPublic',run.public_lobby,'beastsLeft',public.sb_regional_beasts_left(run.beast_wins),'dungeon',run.dungeon,'cleared',run.cleared,'unlocked',run.unlocked);
 elsif p_action not in ('create','status','campWin','bossWin','bossDoor') or p_action is null then raise exception 'bad_party_action';
 end if;
 select jsonb_agg(jsonb_build_object('code',m.code,'name',c.name,'cls',c.class_id,'gender',c.walk_gender,'level',c.level,'ready',m.ready,'online',m.last_seen>=now()-interval '30 seconds') order by m.joined_at,m.code)
 into roster from public.sb_dungeon_party_members m join public.sb_player_characters c on c.code=m.code and c.game_env=m.game_env where m.room_id=r.id;
 if p_action in ('campWin','bossWin','bossDoor') then
  last_floor:=case run.dungeon when 'hemant' then 4 else 3 end;
  if r.state<>'active' or p_floor is null or p_floor not between 1 and run.unlocked then raise exception 'floor_locked'; end if;
  wins:=coalesce(run.cleared->p_floor::text,'{}'::jsonb);
  if p_action='campWin' then
   if p_camp is null or p_camp not between 1 and 4 then raise exception 'bad_camp'; end if;
   target_key:=p_camp::text;
  else
   if (select count(*) from jsonb_object_keys(wins) as k where k in ('1','2','3','4'))<jsonb_array_length(roster) then raise exception 'boss_locked'; end if;
   if p_action='bossWin' then target_key:='boss'; end if;
  end if;
  if target_key is not null and not wins ? target_key then
   update public.sb_regional_dungeon_runs set cleared=jsonb_set(cleared,array[p_floor::text],wins||jsonb_build_object(target_key,true)),
    unlocked=case when target_key='boss' then greatest(unlocked,least(last_floor,p_floor+1)) else unlocked end where room_id=r.id returning * into run;
   update public.sb_dungeon_party_rooms set revision=revision+1 where id=r.id returning * into r;
  end if;
 end if;
 return jsonb_build_object('isPublic',run.public_lobby,'id',r.id,'joinCode',r.join_code,'state',r.state,'host',r.host,'startedSize',r.started_size,'revision',r.revision,'members',roster,
  'dungeon',run.dungeon,'beastsLeft',public.sb_regional_beasts_left(run.beast_wins),'unlocked',run.unlocked,'cleared',run.cleared);
end $room$;
revoke all on function public.sb_regional_dungeon_party(text,text,text,text,uuid,text,boolean,integer,integer) from public,anon;
grant execute on function public.sb_regional_dungeon_party(text,text,text,text,uuid,text,boolean,integer,integer) to authenticated;
create or replace function public.sb_regional_beast_victory(p_env text,p_code text,p_dungeon text,p_room uuid,p_floor integer,p_battle uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $win$
declare snapshot jsonb; wins jsonb;
begin
 -- The room command validates ownership and membership and locks this room before settling a result.
 snapshot:=public.sb_regional_dungeon_party(p_env,p_code,'status',p_dungeon,p_room);
 if snapshot->>'state'<>'active' or p_floor is null or p_floor not between 1 and (snapshot->>'unlocked')::integer or p_battle is null then raise exception 'floor_locked'; end if;
 select coalesce(beast_wins->p_floor::text,'[]'::jsonb) into wins from public.sb_regional_dungeon_runs where room_id=p_room;
 if jsonb_array_length(wins)<40 and not wins ? p_battle::text then
  update public.sb_regional_dungeon_runs set beast_wins=jsonb_set(beast_wins,array[p_floor::text],wins||to_jsonb(p_battle::text)) where room_id=p_room;
  update public.sb_dungeon_party_rooms set revision=revision+1 where id=p_room;
  snapshot:=public.sb_regional_dungeon_party(p_env,p_code,'status',p_dungeon,p_room);
 end if;
 return snapshot;
end $win$;
revoke all on function public.sb_regional_beast_victory(text,text,text,uuid,integer,uuid) from public,anon;
grant execute on function public.sb_regional_beast_victory(text,text,text,uuid,integer,uuid) to authenticated;
-- Regional walking/battle clients persist through the authenticated character-save path.
-- Only legacy party runs have a second (server combat) writer that requires this lock.
create or replace function public.sb_dungeon_party_guard_save() returns trigger language plpgsql security definer
set search_path to pg_catalog as $guard$
begin
 if new.name<>'Saves' or new.rows=old.rows then return new;end if;
 if exists(
  select 1 from public.sb_dungeon_party_members m join public.sb_dungeon_party_rooms r on r.id=m.room_id
  where r.game_env=new.environment and r.state='active' and r.expires_at>now()
   and not exists(select 1 from public.sb_regional_dungeon_runs regional where regional.room_id=r.id)
   and coalesce(current_setting('soulbeast.party_writer',true),'')<>r.id::text
   and (select v from jsonb_array_elements(old.rows)v where v->>0=m.code)
       is distinct from (select v from jsonb_array_elements(new.rows)v where v->>0=m.code)
 ) then raise exception 'character_in_dungeon_party';end if;
 return new;
end $guard$;

revoke all on function public.sb_dungeon_party_guard_save() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
