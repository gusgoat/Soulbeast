import {castleTypes, finishSiegeFront, makeSiege, pairGuilds, registerSiege, canRelocateSiegeGuard, relocateSiegeGuard, settleSiegeRound, siegeSchedule, startSiegeRound} from './guild-siege.mjs';

const second=1000;
const turnTime=15*second;
const presenceWindow=35*second;

export function makeGuildSiegeService(deps) {
 const {read,write,rank,member,savePlayer,publicId,buildBattle,stepBattle,viewBattle,adjustGuildScore}=deps;
 const clock=deps.clock||Date.now;

 function state(code,schedule,initialize=true){
  const key='siege-pairs:'+schedule.week;
  let bulletin=read(key);
  if(!bulletin&&initialize){bulletin=pairGuilds(rank());write(key,bulletin);}
  if(!bulletin)return {};
  const sideGuild=member(code).guildId;
  const pair=bulletin.pairs.findIndex(p=>p.some(g=>g.id===sideGuild));
  if(pair<0)return {bulletin,side:null};
  const matchKey='siege:'+schedule.week+':'+pair;
  const match=read(matchKey)||(initialize?makeSiege(bulletin.pairs[pair]):null);
  return {bulletin,match,matchKey,side:match?.teams.findIndex(g=>g.id===sideGuild)};
 }

 function battleKey(key,front){return key+':'+front.id;}
 function presenceKey(key,code){return key+':online:'+code;}
 function markOnline(key,code,now){
  const id=presenceKey(key,code);
  if(now-(read(id)?.at??-Infinity)>=8*second)write(id,{at:now});
 }

 function vitals(room) {
  const values={};
  for(const u of room.hex.state.units){
   const player=room.players[u.duelSeat];
   if(!player || u.siegeCastle || u.temporary || !u.nativeId)continue;
   const value=values[player.code]||={pets:{}};
   const uid=u.siegePet;
   const life={hp:u.hp,max:u.max,mp:u.mp,maxMp:u.maxMp};
   if(uid==null)value.hero=life;
   else value.pets[uid]=life;
  }
  return values;
 }

 function complete(match,front,room,winner){
  room.status='finished';
  room.winner=winner;
  finishSiegeFront(match,front,winner,vitals(room));
 }

 function checkResult(match,front,room) {
  const s=room.hex.state;
  const castles=s.units.filter(u=>u.siegeCastle).sort((a,b)=>a.team-b.team);
  if(castles.every(u=>u.hp<=0)){complete(match,front,room,-1);return;}
  if(castles.some(u=>u.hp<=0)){complete(match,front,room,Number(castles[0].hp<=0));return;}
  for(const hero of s.units.filter(u=>u.siegeHero&&u.hp<=0)){
   hero.sealed=true;
   for(const pet of s.units.filter(u=>u.duelSeat===hero.duelSeat&&u!==hero)){
    pet.hp=0;pet.sealed=true;
   }
  }
  if(!s.units.some(u=>u.siegeHero&&u.hp>0))complete(match,front,room,-1);
 }

 function activate(match,matchKey,schedule,round){
  startSiegeRound(match,round);
  const opens=schedule.opens[round-1];
  const closes=schedule.opens[round]||schedule.ends;
  for(const front of match.fronts){
   if(front.players.some(team=>!team.length)){
    finishSiegeFront(match,front,front.players[0].length?0:1);
    continue;
   }
   const profiles=Object.fromEntries(front.players.flat().map(code=>[code,read(matchKey+':profile:'+code)||savePlayer(code)]));
   const room=buildBattle(match,front,opens,closes,profiles);
   write(battleKey(matchKey,front),room);
  }
 }

 function step(match,front,room,cmd,at){
  const revision=room.hex.revision;
  const beforeTurn=room.battle.turns;
  stepBattle(room,cmd);
  if(room.hex.revision===revision)return;
  checkResult(match,front,room);
  if(room.battle.turns!==beforeTurn)room.deadline=Math.min(room.expires,at+turnTime);
  room.nextAt=at+450;
 }

 function settleScores(match){
  const result=match.result;
  if(!result||result.scoreChanges)return false;
  const [a,b]=result.points;
  const difference=Math.abs(a-b);
  // The score changes and the marker are written in the same account transaction.
  result.scoreChanges=match.teams.map((guild,side)=>{
   const delta=result.winner<0?0:side===result.winner?difference*10:-difference*5;
   return delta?adjustGuildScore(guild.id,delta):0;
  });
  return true;
 }

 function catchUp(match,matchKey,schedule,now){
  let changed=false;
  while(!match.result){
   for(const front of match.fronts){
    if(front.winner!==null)continue;
    const id=battleKey(matchKey,front),room=read(id);
    if(!room)throw Error('siege_battle_missing');
    const oldRevision=room.hex.revision;
    for(let tick=0;tick<120&&room.status==='active';tick++){
     const active=room.hex.state.units.find(u=>u.id===room.hex.state.order[room.hex.state.cursor]);
     const player=room.players[active?.duelSeat];
     const lastSeen=player?read(presenceKey(matchKey,player.code))?.at:null;
     const onlineUntil=lastSeen==null?room.nextAt:lastSeen+presenceWindow;
     const autoAt=player?.auto||active?.pendingCast?room.nextAt:Math.max(room.nextAt,onlineUntil);
     const next=Math.min(room.deadline,autoAt);
     if(next>now||next>=room.expires)break;
     step(match,front,room,null,next);
    }
    if(room.status==='active'&&now>=room.expires)complete(match,front,room,-1);
    if(room.hex.revision!==oldRevision||room.status==='finished'){write(id,room);changed=true;}
   }
   if(match.round>0&&!settleSiegeRound(match))break;
   if(match.result){changed=true;break;}
   if(!schedule.opens[match.round]||now<schedule.opens[match.round])break;
   activate(match,matchKey,schedule,match.round+1);
   changed=true;
  }
  if(settleScores(match))changed=true;
  if(changed)write(matchKey,match);
 }

 function canRelocate(match,side,code,schedule,now){
  return canRelocateSiegeGuard(match,code,side)&&now<schedule.opens[match.round];
 }

 function publicState(match,side,code,schedule,bulletin,now){
  return {ok:true,serverTime:now,schedule,bulletin,side,match:match?{
   teams:match.teams,castles:match.castles,edges:match.edges,round:match.round,result:match.result,
   assignment:now<schedule.closes?'register':canRelocate(match,side,code,schedule,now)?'relocate':null,
   registration:match.registrations[code]?.castle||null,eliminated:!!match.registrations[code]?.eliminated,
   occupancy:Object.fromEntries(Object.keys(match.castles).map(id=>[id,Object.values(match.registrations).filter(p=>p.castle===id&&!p.eliminated).length])),
   fronts:match.fronts.map(({id,castles,players,winner})=>({id,castles,winner,counts:players.map(team=>team.length),joined:players[side].includes(code)})),
  }:null};
 }

 function notice(match,code,schedule,now){
  const guard=match?.registrations[code];
  if(!guard||guard.eliminated||match.result)return {ok:true,invite:null,retryAfter:60000};
  const front=match.fronts.find(f=>f.winner===null&&f.players[guard.side].includes(code));
  const next=schedule.opens[match.round];
  const retryAfter=front?10000:next?Math.max(1000,Math.min(10000,next-now)):10000;
  return {ok:true,retryAfter,invite:front?{
   key:schedule.week+':'+front.id,front:front.id,round:match.round,
   opponent:match.teams[1-guard.side].name,
   castle:match.castles[front.castles[guard.side]].type,
  }:null};
 }

 function dispatch(code, packet) {
  if(!['guild_siege_notice','guild_siege_status','guild_siege_register','guild_siege_relocate','guild_siege_poll','guild_siege_auto','guild_siege_move'].includes(packet.action))throw Error('bad action');
  const now=clock(),schedule=siegeSchedule(now);
  if(packet.action==='guild_siege_notice'){
   const {match,matchKey}=state(code,schedule,false);
   if(match?.registrations[code]&&!match.registrations[code].eliminated&&!match.result){
    markOnline(matchKey,code,now);
    catchUp(match,matchKey,schedule,now);
   }
   return notice(match,code,schedule,now);
  }
  // The previous week's final round must settle on Monday even if the last client disconnected.
  const previous=siegeSchedule(schedule.start-1),previousState=state(code,previous,false);
  if(previousState.match)
   catchUp(previousState.match,previousState.matchKey,previous,now);
  const {bulletin,match,matchKey,side}=state(code,schedule);
  if(match?.registrations[code]&&!match.registrations[code].eliminated&&!match.result)
   markOnline(matchKey,code,now);
  if(packet.action==='guild_siege_status'){
   if(match)catchUp(match,matchKey,schedule,now);
   return publicState(match,side,code,schedule,bulletin,now);
  }
  if(!match)throw Error('siege_no_pair');
  if(packet.action==='guild_siege_register'){
   if(now>=schedule.closes)throw Error('siege_registration_closed');
   const profile=savePlayer(code);
   registerSiege(match,code,side,packet.castle,{name:profile.name});
   write(matchKey+':profile:'+code,profile);
   write(matchKey,match);
   return publicState(match,side,code,schedule,bulletin,now);
  }
  catchUp(match,matchKey,schedule,now);
  if(packet.action==='guild_siege_relocate'){
   if(!canRelocate(match,side,code,schedule,now))throw Error('siege_relocation_closed');
   relocateSiegeGuard(match,code,side,packet.castle);
   write(matchKey,match);
   return publicState(match,side,code,schedule,bulletin,now);
  }
  const front=match.fronts.find(f=>f.id===packet.front);
  if(!front||!front.players[side].includes(code))throw Error('siege_front_unavailable');
  const id=battleKey(matchKey,front),room=read(id);
  if(!room)throw Error('siege_front_unavailable');
  const seat=room.players.findIndex(p=>p.code===code);
  if(room.status==='active'&&packet.revision===room.rev){
   if(packet.action==='guild_siege_auto'&&typeof packet.enabled==='boolean'){
    room.players[seat].auto=packet.enabled;
    room.rev++;
    write(id,room);
   } else if(packet.action==='guild_siege_move'){
    const s=room.hex.state,active=s.units.find(u=>u.id===s.order[s.cursor]);
    if(active?.duelSeat!==seat||room.players[seat].auto||active.pendingCast)throw Error('siege_wait_turn');
    const {skill,target,friend}=packet;
    if(typeof skill!=='string'||!/^hex:[A-Za-z0-9_]{1,70}$/.test(skill)||typeof target!=='string'||target.length>50)throw Error('siege_bad_move');
    step(match,front,room,{skill,target,friend},now);
    if(room.status==='finished'){
     settleSiegeRound(match);
     settleScores(match);
    }
    write(id,room);
    write(matchKey,match);
   }
  }
  return {ok:true,serverTime:now,battle:viewBattle(room,seat,publicId)};
  }

 function tick(now=clock()){
  const schedule=siegeSchedule(now),last=siegeSchedule(schedule.start-1);
  for(const calendar of [last,schedule]){
   const key='siege-pairs:'+calendar.week;
   let bulletin=read(key);
   if(!bulletin&&calendar===schedule){
    bulletin=pairGuilds(rank());
    write(key,bulletin);
   }
   if(!bulletin||now<calendar.opens[0])continue;
   bulletin.pairs.forEach((teams,index)=>{
    const id='siege:'+calendar.week+':'+index;
    const match=read(id);
    if(match&&!match.result?.scoreChanges)catchUp(match,id,calendar,now);
   });
  }
  return {ok:true};
 }
 return Object.assign(dispatch,{tick});
}
