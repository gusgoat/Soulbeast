import {access,forestLoss,describe,forestEnemies,forestNumber,nextScene,recordBossClear} from './forest.mjs';
import {partyLab} from '../soulbeast-dungeon-party/party-lab.mjs';
import {Pool} from 'npm:pg@8.16.3';
import {createHash,randomUUID} from 'node:crypto';
import {createEngine,createWorkbook,createUtilities} from '../soulbeast-dungeon-party/engine.mjs';
import {partyCombatRuntime} from '../soulbeast-dungeon-party/source/server/accounts/dungeon-party-combat-runtime.mjs';
import {partyBattleSnapshot} from '../soulbeast-dungeon-party/source/server/accounts/dungeon-party-snapshot.mjs';
import {partySaveRepository} from '../soulbeast-dungeon-party/source/server/accounts/dungeon-party-saves.mjs';
import {partyRewardAdapter} from '../soulbeast-dungeon-party/source/server/accounts/dungeon-party-rewards.mjs';
import {encounterEnemies,floors} from './enemies.mjs';

const pool=new Pool({connectionString:Deno.env.get('SUPABASE_DB_URL'),max:2,statement_timeout:10000});
const engine=createEngine(createWorkbook(),createUtilities(v=>createHash('sha256').update(v).digest(),randomUUID)).partyCombat;
const catalog=engine.catalog();
const saves=partySaveRepository({engine,spawnPoint:()=>({x:0,y:0})});
const combat=partyCombatRuntime({partyLab,engine,soloEnemies:(_,enemy)=>enemy.units}),rewards=partyRewardAdapter({engine});
const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_ANON_KEY');
const origins=new Set(['https://soulbeast.online','https://www.soulbeast.online','https://gusgoat.github.io']);
const sessions=new Map<string,{id:string,until:number}>();
async function identity(token:string){
 const cached=sessions.get(token);if(cached&&cached.until>Date.now())return cached.id;
 const res=await fetch(url+'/auth/v1/user',{headers:{Authorization:token,apikey:key!},signal:AbortSignal.timeout(6000)});
 if(!res.ok)throw Error('login_required');const user=await res.json();if(!user.id||!user.email_confirmed_at)throw Error('login_required');
 if(sessions.size>256)sessions.clear();sessions.set(token,{id:user.id,until:Date.now()+15000});return user.id;
}
async function dispatch(tx,user,input){
 const {room,code,environment,action,data={}}=input;
 if(!['live','test'].includes(environment)||typeof code!=='string')throw Error('bad_request');
 const one=async(sql,args)=>(await tx.query(sql,args)).rows[0];
 if(action==='forestExit')await tx.query("select pg_advisory_xact_lock(hashtextextended('sb-party-room:'||$1::text,0))",[environment]);
 const membership=await one(`select r.id,g.dungeon,g.unlocked,g.forest_routes,g.cleared from public.sb_dungeon_party_rooms r
 join public.sb_regional_dungeon_runs g on g.room_id=r.id join public.sb_dungeon_party_members m on m.room_id=r.id
 join public.sb_player_characters c on c.game_env=r.game_env and c.code=m.code
 where r.id=$1 and r.game_env=$2 and r.state='active' and r.expires_at>now() and m.code=$3 and c.account_id=$4 and c.status='active' for update of r,g`,[room,environment,code,user]);
 if(!membership)throw Error('party_not_member');
 await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
 let f=await one(`select * from public.sb_regional_hex_fights where room_id=$1 and $2=any(invited) and not $2=any(returned)
  and expires_at>now() order by created_at desc limit 1 for update`,[room,code]);
 const zone=forestNumber(membership.dungeon);
 const routes=membership.forest_routes||{},cleared=membership.cleared||{};
 const position=routes[code];
 if(zone&&action==='forestExit'){
  if(f&&!f.finished)throw Error('battle_active');
  let loss=position?.defeat;
  if(position&&!loss&&!cleared[22]){
   const team=await saves.initialize(tx,{environment,codes:[code],floor:1});
   loss=forestLoss(engine,team.members[0]);
   await saves.persist(tx,{environment,roomId:room,serverNow:Date.now()},team,team.members);
  }
  // Commit the save and the membership change together. Retries cannot pay twice.
  await tx.query('update public.sb_regional_dungeon_runs set forest_routes=forest_routes-$2::text where room_id=$1',[room,code]);
  await tx.query("select public.sb_regional_dungeon_party($1,$2,'leave',$3,$4)",[environment,code,membership.dungeon,room]);
  return {left:true,loss};
 }
 if(zone&&position?.defeat&&['forestPath','start'].includes(action))return {zone,defeated:true};
 if(zone&&action==='forestPath'){
  // The membership query locks the run until commit. All positions share one
  // branch. Reunite legacy split parties at the furthest reached junction.
  const positions=Object.values(routes).filter(p=>!p.defeat);
  let scene=positions.reduce((best,p)=>Math.floor(p.scene/2)>Math.floor(best/2)?p.scene:best,0);
  let advanced=false;
  if(!position){
   const {members}=await saves.initialize(tx,{environment,codes:[code],floor:1});
   access(members[0].save.P,zone);
  }
  // First committed exit wins. An exit from the previous junction is a read,
  // even if the group has already cleared the next one.
  if(data.side!==undefined&&data.from===scene){
   if(f||!position||position.scene!==scene||cleared[22])throw Error('forest_path_locked');
   scene=nextScene(scene,data.side,cleared);
   advanced=true;
  }
  for(const p of positions){
   if(p.scene!==scene)Object.assign(p,{scene,x:0,y:-43.05,at:0});
  }
  const same=data.from===scene;
  const x=same&&Number.isFinite(data.x)&&Math.abs(data.x)<=50?data.x:0;
  const y=same&&Number.isFinite(data.y)&&Math.abs(data.y)<=55?data.y:-43.05;
  // Display-only fallback for a missed realtime update. Combat always loads the saved character.
  const v=data.vitals;
  const vitals=v&&[v.hp,v.mp,v.maxHp,v.maxMp].every(n=>Number.isFinite(n)&&n>=0&&n<=1e9)
    ?{hp:v.hp,mp:v.mp,maxHp:v.maxHp,maxMp:v.maxMp}:null;
  routes[code]={scene,x,y,at:Date.now(),vitals};
  await tx.query('update public.sb_regional_dungeon_runs set forest_routes=$2 where room_id=$1',[room,routes]);
  // Loss details stay private. Defeated characters cannot be invited again.
  for(const [id,p] of Object.entries(routes))if(p.defeat)delete routes[id];
  return {zone,advanced,plan:describe(room,zone,scene,catalog),cleared:!!cleared[scene],complete:!!cleared[22],routes};
 }
 if(zone&&action==='start'&&!f){
  if(!position||data.scene!==position.scene||!data.scene||cleared[data.scene]||cleared[22]||
     !Number.isFinite(data.x)||!Number.isFinite(data.y)||Math.abs(data.x)>50||Math.abs(data.y)>55)throw Error('bad_contact');
  const plan=describe(room,zone,data.scene,catalog);
  const taken=await one('select 1 from public.sb_regional_hex_fights where room_id=$1 and scene=$2 and not finished and expires_at>now()',[room,data.scene]);
  if(taken)throw Error('guard_unavailable');
  const contacts=Object.keys(routes).filter(other=>other!==code&&!routes[other].defeat&&routes[other].scene===data.scene&&
    Date.now()-routes[other].at<6500&&Math.hypot(routes[other].x-data.x,routes[other].y-data.y)<=32);
  const available=await tx.query(`select code from public.sb_dungeon_party_members m where room_id=$1 and code=any($2::text[])
   and not exists(select from public.sb_regional_hex_fights f where f.room_id=m.room_id and m.code=any(f.invited)
    and not m.code=any(f.returned) and f.expires_at>now())`,[room,contacts]);
  const contact={kind:plan.kind,x:data.x,y:data.y,owner:code,zone};
  await tx.query('delete from public.sb_regional_hex_fights where room_id=$1 and expires_at<=now()',[room]);
  f=await one(`insert into public.sb_regional_hex_fights(id,room_id,floor,scene,contact,invited) values($1,$2,1,$3,$4,$5) returning *`,
   [randomUUID(),room,data.scene,contact,[code,...available.rows.map(m=>m.code)]]);
 }
 if(action==='armTrap'||action==='trapStatus'){
  const {floor,id}=data;
  if(!Number.isInteger(floor)||floor<1||floor>membership.unlocked||!floors[membership.dungeon]?.[floor-1]||
   !Number.isInteger(id)||id<0||id>=20)throw Error('bad_contact');
  const row=await one("select cleared->$2::text->'blasts'->>$3::text as deadline from public.sb_regional_dungeon_runs where room_id=$1",[room,String(floor),String(id)]);
  const serverTime=Date.now();
  let explodeAt=Number(row.deadline)||null;
  if(action==='armTrap'&&!explodeAt){
   if(f)throw Error('battle_active');
   explodeAt=serverTime+2000;
   await tx.query(`update public.sb_regional_dungeon_runs set cleared=jsonb_set(cleared,array[$2::text],
    coalesce(cleared->$2::text,'{}'::jsonb)||jsonb_build_object('blasts',
    coalesce(cleared->$2::text->'blasts','{}'::jsonb)||jsonb_build_object($3::text,$4::bigint))) where room_id=$1`,
    [room,String(floor),String(id),explodeAt]);
   await tx.query('update public.sb_dungeon_party_rooms set revision=revision+1 where id=$1',[room]);
  }
  return {explodeAt,serverTime};
 }
 if(!zone&&action==='start'&&!f){
  const {floor,scene,kind,camp,species,level,x,y,layer,patrol}=data;
  const plan=floors[membership.dungeon]?.[floor-1];
  const slot=kind==='shadow'?0:kind==='boss'?5:kind==='secret'?6:camp;
  if(!Number.isInteger(floor)||!plan||floor>membership.unlocked||!['shadow','camp','boss','secret'].includes(kind)||
   !Number.isFinite(x)||!Number.isFinite(y)||!Number.isInteger(slot)||scene!==floor*10+slot||
   kind==='camp'&&(camp<1||camp>4)||kind==='shadow'&&(!Object.hasOwn(plan.fauna,species)||!Number.isInteger(level)||level<plan.min||level>plan.level))throw Error('bad_contact');
  if(kind==='secret'&&globalThis.partySecretOutcome(membership.id,plan.source)!=='sentry')throw Error('guard_unavailable');
  if(kind==='shadow'&&patrol!==undefined){
   if(!Number.isInteger(patrol)||patrol<0||patrol>=40)throw Error('bad_contact');
   const defeated=await one(`select 1 from public.sb_regional_dungeon_runs where room_id=$1 and (
    cleared->$2::text->'patrols' @> jsonb_build_array($3::int) or jsonb_array_length(beast_wins->$2::text)>=40)`,[room,String(floor),patrol]);
   if(defeated)throw Error('patrol_unavailable');
   const taken=await one(`select 1 from public.sb_regional_hex_fights where room_id=$1 and floor=$2
    and contact->>'patrol'=$3 and not finished and expires_at>now() limit 1`,[room,floor,String(patrol)]);
   if(taken)throw Error('patrol_unavailable');
  }
  if(kind==='boss')await tx.query("select public.sb_regional_dungeon_party($1,$2,'bossDoor',$3,$4,null,null,$5)",[environment,code,membership.dungeon,room,floor]);
  if(kind!=='shadow'){
   const taken=await one(`select 1 from public.sb_regional_dungeon_runs where room_id=$1 and (cleared->$2::text) ? $3
    union all select 1 from public.sb_regional_hex_fights where room_id=$1 and floor=$2::integer and scene=$4 and not finished and expires_at>now()`,[room,String(floor),kind==='camp'?String(camp):kind,scene]);
   if(taken)throw Error('guard_unavailable');
  }
  const others=Array.isArray(data.near)?data.near.slice(0,2).filter(c=>typeof c==='string'&&c!==code):[];
  const available=await tx.query(`select code from public.sb_dungeon_party_members m where room_id=$1 and code=any($2::text[])
   and not exists(select from public.sb_regional_hex_fights f where f.room_id=m.room_id and m.code=any(f.invited)
    and not m.code=any(f.returned) and f.expires_at>now())`,[room,others]);
  const contact={kind,camp,species,level,x,y,layer,patrol:kind==='shadow'?patrol:undefined,owner:code};
  await tx.query('delete from public.sb_regional_hex_fights where room_id=$1 and expires_at<=now()',[room]);
  f=await one(`insert into public.sb_regional_hex_fights(id,room_id,floor,scene,contact,invited) values($1,$2,$3,$4,$5,$6) returning *`,
   [randomUUID(),room,floor,scene,contact,[code,...available.rows.map(x=>x.code)]]);
 }
 if(!f)return {absent:true};
 if(action!=='start'&&data.id!==f.id)throw Error('stale_fight');
 if(action==='decline'&&!f.game){
  await tx.query('update public.sb_regional_hex_fights set invited=array_remove(invited,$2),ready=array_remove(ready,$2) where id=$1',[f.id,code]);return {absent:true};
 }
 if(action==='return'&&f.finished){
  await tx.query(`update public.sb_regional_hex_fights set returned=array_append(returned,$2) where id=$1`,[f.id,code]);
  return {done:true};
 }
 const descriptor={id:f.id,floor:f.floor,scene:f.scene,contact:f.contact,ready:f.ready.includes(code)};
 if(!f.game){
  if(action==='join'&&!f.ready.includes(code)){f.ready.push(code);await tx.query('update public.sb_regional_hex_fights set ready=$2 where id=$1',[f.id,f.ready]);}
  if(!f.ready.includes(code)||f.ready.length!==f.invited.length&&Date.now()-Number(f.created_at)<12000)return {...descriptor,ready:f.ready.includes(code)};
  const {members}=await saves.initialize(tx,{environment,codes:f.ready,floor:f.floor});
  if(zone)for(const member of members)access(member.save.P,zone);
  const units=zone?forestEnemies(engine,catalog,zone,describe(room,zone,f.scene,catalog),members.length)
   :encounterEnemies(engine,floors[membership.dungeon][f.floor-1],f.contact);
  const enemy={kind:f.contact.kind==='shadow'?'shadow':'bandit',units};
  const team={members,forest:!!zone,proximityHex:true,autoPlayers:{},dungeon:{enemies:{target:enemy}}};
  const run=['boss','secret'].includes(f.contact.kind)?await combat.createBoss(team,units,f.id,members):await combat.createSolo(team,members[0],enemy,f.id,members);
  delete enemy.units;f.game={team,run};await tx.query('update public.sb_regional_hex_fights set invited=ready,game=$2 where id=$1',[f.id,f.game]);
 }
 const {team,run}=f.game;
 const before=JSON.stringify(f.game);
 if(!f.finished){
  if(action==='visible'||action==='presented')await combat.ready(team,run,code,{presentationVersion:2,turn:data.turn,sequence:data.sequence});
  if(action==='auto')await combat.setAuto(team,run,code,data.enabled,data.scope==='pet'?'pet':'team');
  if(action==='command')await combat.choose(team,run,code,{...data.command,ownerCode:code,presentationVersion:2});
  await combat.advance(team,run);
  if(run.status==='finished'&&!run.presentation){
   await rewards.settle(team,run);
   if(zone){
    recordBossClear(team,run,zone);
    let changed=false;
    for(const member of team.members){
     if(!run.participants.includes(member.code))continue;
     if(run.result!=='lose'&&!(run.result==='win'&&member.hp<=0))continue;
     const defeat=forestLoss(engine,member,run,f.contact.kind);
     routes[member.code]={defeat};
     changed=true;
    }
    if(changed)await tx.query('update public.sb_regional_dungeon_runs set forest_routes=$2 where room_id=$1',[room,routes]);
   }
   await saves.persist(tx,{environment,roomId:room,serverNow:Date.now()},team,team.members);
   if(zone&&run.result==='win'){
    await tx.query('update public.sb_regional_dungeon_runs set cleared=jsonb_set(cleared,array[$2::text],to_jsonb(true)) where room_id=$1',[room,String(f.scene)]);
    await tx.query('update public.sb_dungeon_party_rooms set revision=revision+1 where id=$1',[room]);
   }else if(run.result==='win'){
    const kind=f.contact.kind;
    if(kind==='shadow'){
     await tx.query('select public.sb_regional_beast_victory($1,$2,$3,$4,$5,$6)',[environment,code,membership.dungeon,room,f.floor,f.id]);
     if(Number.isInteger(f.contact.patrol)){
      await tx.query(`update public.sb_regional_dungeon_runs set cleared=jsonb_set(cleared,array[$2::text],
       coalesce(cleared->$2::text,'{}'::jsonb) || jsonb_build_object('patrols',
        coalesce(cleared->$2::text->'patrols','[]'::jsonb) || jsonb_build_array($3::int)))
       where room_id=$1 and not (coalesce(cleared->$2::text->'patrols','[]'::jsonb) @> jsonb_build_array($3::int))`,
       [room,String(f.floor),f.contact.patrol]);
     }
    }
    else if(kind==='secret'){
     await tx.query(`update public.sb_regional_dungeon_runs set cleared=jsonb_set(cleared,array[$2::text],
      coalesce(cleared->$2::text,'{}'::jsonb)||'{"secret":true}'::jsonb) where room_id=$1`,[room,String(f.floor)]);
     await tx.query('update public.sb_dungeon_party_rooms set revision=revision+1 where id=$1',[room]);
    }else await tx.query('select public.sb_regional_dungeon_party($1,$2,$3,$4,$5,null,null,$6,$7)',[environment,code,kind==='boss'?'bossWin':'campWin',membership.dungeon,room,f.floor,f.contact.camp??null]);
   }
   f.finished=true;for(const m of team.members)delete m.save;
  }
  if(f.finished||before!==JSON.stringify(f.game))await tx.query("update public.sb_regional_hex_fights set game=$2,finished=$3,expires_at=now()+interval '15 minutes' where id=$1",[f.id,f.game,f.finished]);
 }
 const partNames=Object.fromEntries(Object.keys(run.rewards?.[code]?.parts||{}).map(key=>[key,engine.partLabel(key)]));
 return {...descriptor,ready:true,run:partyBattleSnapshot(run),finished:f.finished,auto:!!team.autoPlayers?.[code],autoPet:!!team.autoPets?.[code],partNames,serverTime:Date.now()};
}
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'';if(origin&&!origins.has(origin))return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Vary':'Origin','Content-Type':'application/json'};
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 let tx;try{
  if(req.method!=='POST')throw Error('bad_request');const body=await req.text();if(body.length>8192)throw Error('bad_request');
  const user=await identity(req.headers.get('Authorization')||'');
  tx=await pool.connect();await tx.query('begin');const result=await dispatch(tx,user,JSON.parse(body));await tx.query('commit');
  return Response.json(result,{headers});
 }catch(e){
  if(tx)await tx.query('rollback').catch(()=>{});
  console.error('regional hex',e.code||e.message);
  const known=/^[a-z_]{3,50}$/.test(e.message)?e.message:'party_request_failed';
  return Response.json({error:known},{headers,status:known==='login_required'?401:known==='party_not_member'?403:409});
 }finally{tx?.release()}
});
