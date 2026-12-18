-- Apply after regional-dungeon-party.sql and regional-dungeon-hex.sql.
begin;
alter table public.sb_regional_dungeon_runs add column if not exists forest_routes jsonb not null default '{}';
alter table public.sb_regional_dungeon_runs drop constraint if exists sb_regional_dungeon_runs_dungeon_check;
alter table public.sb_regional_dungeon_runs add constraint sb_regional_dungeon_runs_dungeon_check
 check(dungeon in ('hemant','pana') or dungeon ~ '^forest[1-8]$');
-- Cover both the regional RPC and the shared lobby command. The room is
-- locked by the lobby for joins and starts. Level gains during play are free.
create or replace function public.sb_check_forest_levels() returns trigger
language plpgsql security definer set search_path=pg_catalog as $levels$
declare room_key uuid; entrant text; env text;
begin
 if tg_table_name='sb_dungeon_party_members' then
  room_key:=new.room_id; entrant:=new.code;
 else
  room_key:=new.id;
 end if;
 env:=new.game_env;
 if exists(select 1 from public.sb_regional_dungeon_runs where room_id=room_key and dungeon like 'forest%')
 and (select max(c.level)-min(c.level) from public.sb_player_characters c
   where c.game_env=env and c.code in (
    select code from public.sb_dungeon_party_members where room_id=room_key union all select entrant
   ))>10 then
  raise exception 'forest_level_gap';
 end if;
 return new;
end $levels$;
revoke all on function public.sb_check_forest_levels() from public,anon,authenticated;
drop trigger if exists sb_forest_join_levels on public.sb_dungeon_party_members;
create trigger sb_forest_join_levels before insert on public.sb_dungeon_party_members
 for each row execute function public.sb_check_forest_levels();
drop trigger if exists sb_forest_start_levels on public.sb_dungeon_party_rooms;
create trigger sb_forest_start_levels before update of state on public.sb_dungeon_party_rooms
 for each row when (old.state='waiting' and new.state='active') execute function public.sb_check_forest_levels();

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
    group by x.id,entrant.account_id,entrant.class_id,entrant.level
    having count(*) between 1 and 2 and bool_and(m.last_seen>=now()-interval '30 seconds')
     and bool_and(c.account_id<>entrant.account_id and public.sb_dungeon_party_class_family(c.class_id)<>public.sb_dungeon_party_class_family(entrant.class_id))
     and (p_dungeon not like 'forest%' or greatest(max(c.level),entrant.level)-least(min(c.level),entrant.level)<=10)
    order by count(*) desc,x.created_at,x.id limit 1;
   if not found then raise exception 'public_room_unavailable'; end if;
   p_action:='join';
  end if;
 end if;
 if p_action in ('create','createPublic') then
  if p_dungeon is null or (p_dungeon not in ('pana','hemant') and p_dungeon !~ '^forest[1-8]$') then raise exception 'bad_dungeon'; end if;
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
 if run.dungeon like 'forest%' then
  if p_action in ('bossDoor','bossWin','campWin') then raise exception 'bad_party_action'; end if;
  if p_action='leave' and exists(select 1 from public.sb_regional_hex_fights f where f.room_id=r.id and p_code=any(f.invited)
    and not p_code=any(f.returned) and not f.finished and f.expires_at>now()) then raise exception 'battle_active'; end if;
  -- The edge function settles a surrender and removes the path in the same transaction.
  if p_action='leave' and r.state='active' and run.forest_routes ? p_code
     and not (run.cleared ? '22') and run.forest_routes->p_code->'defeat' is null then
   raise exception 'forest_exit_required';
  end if;
 end if;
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
notify pgrst,'reload schema';
commit;
