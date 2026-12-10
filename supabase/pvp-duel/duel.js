// The authenticated room dispatcher owns turns, receipts, stakes and rewards.
const DUEL_TURN_MS=30000;
function duelTeamSize(mode){return mode==='3v3'?3:mode==='2v2'?2:1;}
function duelTeamSetup(P,units,size){
 const keys=units.map(u=>u.cls?'hero':String(u.uid));
 return {gender:P.gender,hexFormations:{[size]:hexFormation(size,P.hexFormations,keys)}};
}
function duelApplyLiveProfile(H,u,raw,factor=commonBeastScale(u.tier,u.level)){
  const extra=raw.cls?raw.skills.filter(k=>!humanSkills(raw.cls,raw.lv,{}).includes(k)):[];
  const stats=Object.fromEntries(Object.entries(raw.st).map(([key,n])=>[key,Math.round(n*factor)]));
  applyFighterProfile(u,H.skills,{stats,eq:raw.cls?{}:null,passives:raw.pas,types:raw.types||[],
   skills:extra.map(id=>H.skills[id]?id:'original_'+id).filter(id=>H.skills[id])});
}
function duelRosterArt(H,u,gender){
  return u.cls?u.cls+'-'+(gender==='female'?'female':'male'):
   Object.keys(H.legacy.actors).find(id=>H.legacy.actors[id].species===u.sp&&(H.legacy.actors[id].stage||0)===(u.evo||0));
}
function duelStart(r,profiles=r.players.map(p=>p.duelSetup||campRaw_(p.code).P),H=duelLab){
 const rosters=[r.battle.allies,r.battle.enemies];
 const war=r.battle.countryWar;
 const sideOf=seat=>war?r.players[seat].side:pvpSide_(r,seat);
 const layouts=r.players.map((player,seat)=>{
  const side=sideOf(seat),members=r.players.map((_,i)=>i).filter(i=>sideOf(i)===side);
  const units=rosters[side].filter(u=>u.owner===seat);
  const first=H.firstRow+members.indexOf(seat)*H.rows/members.length;
  return {spots:hexFormation(members.length,profiles[seat].hexFormations,units.map(u=>u.cls?'hero':String(u.uid))),
   units,first,last:first+H.rows/members.length-1,member:members.indexOf(seat)};
 });
 const teams=rosters.map(team=>team.map(u=>{
  const seat=u.owner,layout=layouts[seat],spot=layout.spots[u.cls?'hero':String(u.uid)];
  const art=duelRosterArt(H,u,profiles[seat].gender);
  return {id:art,level:u.lv,start:[spot.depth,layout.first+spot.row],
   owner:u.cls?-1:team.findIndex(hero=>hero.owner===seat&&hero.kind==='player'),reserve:[]};
 }));
 const s=H.create('custom',false,teams,u=>{
  const raw=rosters[u.team][Number(u.id.split('-').at(-1))];
  duelApplyLiveProfile(H,u,raw);
  const layout=layouts[raw.owner];
  Object.assign(u,{duelSeat:raw.owner,nativeId:raw.id,name:raw.name,stab:raw.stab||[],atkType:raw.atkType,
   types:raw.types||[],reserve:[],bag:{},partySlot:{seat:layout.member,slot:layout.units.indexOf(raw),first:layout.first,last:layout.last}});
 });
 if(war){
  for(const u of s.units){
   const n=rosters[u.team].find(n=>n.id===u.nativeId);
   u.hp=warVital(n.hp,n.st.hp,u.max,true);
   u.mp=warVital(n.mp,n.st.mp,u.maxMp,false);
  }
  s.order=s.order.filter(id=>s.units.some(u=>u.id===id&&u.hp>0));
  s.cursor=0;
 }else for(const u of s.units)u.coins=r.players[u.duelSeat].gold;
 if(war||duelTeamSize(r.mode)>1)s.teamLimit=H.rows*3;
 H.placeObstacles(s);
 r.hex={rules:'lab-v1',revision:0,state:duelSnapshot(s)};
 r.battle.cur=s.units.find(u=>u.id===s.order[s.cursor]).nativeId;
 r.battle.round=s.round;r.turnTimerVersion=1;r.deadline=Math.min(r.expires,Date.now()+DUEL_TURN_MS);
}
function duelSnapshot(s){
 // Rebuild tile occupancy from props. Hit records contain references to fighters and
 // are already carried by the presentation event; only combat state crosses turns.
 const {blocked,lastHits,lastDodges,damageEvents,blockedHits,multiHits,pushed,scattered,detected,bumped,statusNotices,...state}=s;
 return JSON.parse(JSON.stringify(state,(_,v)=>v instanceof Set?[...v]:v));
}
function duelOwner(r){
 const s=r.hex.state,actor=s.units.find(u=>u.id===s.order[s.cursor]);
 return actor.duelSeat??actor.team;
}
function duelView(r,seat){
 return duelSideView(r,pvpSide_(r,seat));
}
function duelSideView(r,side){
 const x=r.hex,s=structuredClone(x.state);
 const hidden=new Set();
 // Project private terrain before rewriting team identifiers for the caller.
 const ownTrap=x.event?.action?.id==='me_trap'&&s.units.some(u=>u.id===x.event.actor&&u.team===side);
 if(s.chests)s.chests=s.chests.filter(ch=>ch.team===side).map(ch=>({...ch,team:0}));
 delete s.chestHits;
 for(const u of s.units){
  if(u.team!==side&&u.hiddenTurns){hidden.add(u.id);u.pos={q:-99,r:-99};delete u.displayPos;}
  u.team=u.team===side?0:1;
 }
 if(s.winner===0||s.winner===1)s.winner=s.winner===side?0:1;
 const event=hidden.has(x.event?.actor)?null:x.event?.action?.id==='me_trap'&&!ownTrap?{...x.event,action:null}:x.event;
 return {rules:x.rules,revision:x.revision,state:s,event,owner:duelOwner(r)};
}
function duelStep(r,cmd,replayRules=null){
 const x=r.hex,s=x.state,isLab=x.rules==='lab-v1',H=isLab?(replayRules||duelLab):makeRaidRules((x.seed+Math.imul(x.revision+1,2654435761))>>>0,3);
 for(const u of s.units)for(const k of ['usedOnce','attackers','previousAttackers'])if(u[k])u[k]=new Set(u[k]);
 s.blocked=new Map();for(const prop of s.props)for(const p of prop.parts)s.blocked.set(H.key(p),prop);
 const actor=H.current(s),round=s.round,from={...actor.pos};
 const seat=actor.duelSeat??actor.team;
 const invalid=()=>pvpFail_('illegal skill');
 const point=k=>H.cells.find(p=>H.key(p)===k);
 let path=[],action=null;
 function cast(id,v,rotation){
  if(!v||!H.skills[id]||!H.available(s,actor,id)||s.afterSkill)return false;
  const gold=(H.skills[id].raw?.gc||0)*actor.level;
  if(!isLab&&gold>r.players[actor.team].gold)return false;
  const area=H.skills[id].shape?H.areaPreview(s,id,v,rotation):null,at={...(v.pos||v)};
  const originalCount=s.units.length;
  if(!H.act(s,id,v,rotation))return false;
  for(const unit of s.units.slice(originalCount))unit.duelSeat=seat;
  if(isLab)for(const unit of s.units)if(unit.shadowOwner)delete unit.nativeId;
  if(isLab){
   if(!r.battle.countryWar&&r.battle.kind!=='kingdomBoss'){const hero=s.units.find(u=>u.nativeId==='p'+seat);r.players[seat].gold=hero.coins;}
  }
  else r.players[actor.team].gold-=gold;
  action={id,charging:actor.pendingCast?.id===id,actor:actor.id,target:v.id,point:at,rotation,hits:(s.lastHits||[]).filter(h=>h.amount>0).map(h=>h.recipient.id),dodges:s.lastDodges||[],damageEvents:s.damageEvents||[],area:area?{area:[...area.area],targets:area.targets.map(t=>t.id)}:null};
  return true;
 }
 if(cmd){
  if(!cmd.skill?.startsWith('hex:'))invalid();
  const id=cmd.skill.slice(4),p=point(cmd.target),v=s.units.find(u=>u.id===cmd.target);
  if(id==='move'){if(!p||!(path=H.move(s,p)))invalid();}
  else if(id==='land'){if(!p||!H.land(s,p))invalid();}
  else if(id==='pass'){
   if(H.taunter(s,actor)&&!s.afterSkill&&H.targets(s,'slash').length)invalid();
   H.next(s);
  }else{
   const rotation=Number(cmd.friend||0);
   if(!Number.isInteger(rotation)||rotation<0||rotation>5||!cast(id,v||p,rotation))invalid();
  }
 }else{
  let plan=H.plan(s);
  if(actor.away){if(!plan.landing||!H.land(s,plan.landing))H.next(s);}
  else{
   if(plan.at&&H.key(plan.at)!==H.key(actor.pos))path=H.move(s,plan.at)||[];
   if(H.current(s)===actor&&s.winner===null&&round===s.round){
    if(isLab&&H.taunter(s,actor))plan=H.plan(s);
    if(!s.afterSkill&&plan.id)cast(plan.id,plan.v,plan.rotation||0);
    if(H.current(s)===actor&&s.winner===null&&round===s.round&&
       (isLab?!action:!(action&&H.skills[action.id]?.raw?.pas==='class10_parry'))){
     if(isLab)delete actor.pendingCast;
     H.next(s);
    }
   }
  }
 }
 const next=H.current(s),turnEnded=next!==actor||round!==s.round||s.winner!==null,b=r.battle;
 x.revision++;x.event={revision:x.revision,actor:actor.id,from,path,action};x.state=isLab?duelSnapshot(s):kbHexSnapshot(s);
 if(b.kind==='kingdomBoss')return;
 if(!b.countryWar)for(const n of [...b.allies,...b.enemies]){
  const u=s.units.find(v=>v.nativeId===n.id);if(u){n.hp=u.hp;n.mp=u.mp;n.status={...u.status};}
 }
 b.cur=next.nativeId||'p'+(next.duelSeat??next.team);b.round=s.round;
 r.rev++;r.last={seat,actor:actor.nativeId,skill:action?.id||cmd?.skill||'hex',automatic:!cmd};r.hexNextAt=Date.now()+650;
 if(turnEnded){b.turns++;r.deadline=Math.min(r.expires,Date.now()+DUEL_TURN_MS);}
 if(replayRules)return;
 if(s.winner!==null)pvpFinish_(r,s.winner,'การประลองจบลง');
 else if(b.turns>=PVP_MAX_TURNS)pvpFinish_(r,-1,'เสมอ: ครบ 60 เทิร์นแล้วยังไม่มีผู้ชนะ');
}
