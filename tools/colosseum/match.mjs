import {hitSoldier,ambush,guarded,cast,fieldWalk,updateSkills,endSkill,skillView} from './abilities.mjs?v=tower-repair-1';
import {ENCOUNTER_SIDE_SIZE, ROOM_SIZE, TEAM_SIZE} from './team-limits.mjs';
import {ASSIST, BASES, BASE_CONTROL_MS, BASE_ATTACK_HP, BASE_ATTACK_MS, BASE_ATTACK_SCORE_MS, BASE_BOLT_MS, BASE_FIRE_MS, BASE_FIRE_RANGE, BASE_AURA_RANGE, BASE_RECALL_MS, BASE_REPAIR_MS, BASE_REPAIR_SCORE_MS, BASE_REPAIR_RANGE, BEAST_POINTS, BEAST_SPEED_SCALE, BOSS_INTERVAL, BOSS_POINTS, CELL, CHEST_COUNT, CLASSES, COLS, CONTACT, FLAT, HEAL_TARGET, INFANTRY_HEAL_RANGE, MATCH_MS, RADIUS, RAID_TARGET, SPEED, TEAM_SPEED, TEAM_START_SCORE, TEAMS, REPAIR_TARGET, canRaidBase, hasInfantrySupport, siegeProfile, WARP_ACCESS, WARP_TARGET, WOUNDED_INFANTRY,
 TEAM_ARENA, bushAt, capitalSpawn, cellCenter, distance, maze, spawns, warpArrival} from './arena.mjs?v=tower-repair-1';
import {teamResults, teamStats} from './ranking.mjs';
import {inSight} from './sight.mjs?v=walk-skills-3';
import {ARENA_BOARD_ROWS, advanceCombat, shadowUnit, bossUnit, botLoadout, careerInfo, combatAction, combatView, demoProfile, makeCombat, rareSpecies, setCombatAuto, settleCombat, syncCombatBonuses} from './combat.mjs?v=field-ambush-1hit';
import rareArt from './rare-art.mjs';
import {dispatchTeamDefense, resetBotRoute, stepBot} from './practice.mjs?v=tower-repair-1';
import {applyTrap,createArenaTraps,trapTypes} from './arena-traps.mjs?v=blast-vfx-20261121';
import {matchAnnouncer} from './match-announcer.mjs?v=team-warp-1';
import {SURVIVAL_ARENA, SURVIVAL_CHEST_COUNT, SURVIVAL_SITES, SURVIVAL_SPAWNS, fogZone, insideFogSafe, walkInArena} from './survival-arena.mjs';
import {INFANTRY_WAVE_MS, spawnInfantry, stepInfantry} from './infantry.mjs?v=tower-repair-1';

const fresh=(p,now)=>!p.flying&&!p.hiddenWalk&&p.connected&&p.phase==='walk'&&now>=p.safeUntil;
const PLAYER_DEATH_POINTS=30;
const INFANTRY_HIT_SCORE_INTERVAL=4000;
const INFANTRY_DAMAGE={archer:4,swordsman:5,thief:5,mage:3,gunner:3,druid:3,summoner:2,merchant:4,gladiator:4};
const INFANTRY_HEAL_HP=2, INFANTRY_HEAL_MS=1000;
const siegeScoreBonus=p=>Math.floor(p.earned/75);
const BOSS_SCORE_LOSS=60;
const hunterBonus=player=>['swordsman','summoner'].includes(player.baseCls);
function cancelRecall(p){delete p.recallEndsAt;delete p.recallBaseId;}
const BASE_CAPTURE_LOSS={small:40,medium:60,large:100};
const BASE_CAPTURE_TEAM_PERSONAL={small:10,medium:20,large:0};
const nearest=(p,list)=>list.slice().sort((a,b)=>distance(a,p)-distance(b,p)||(a.id??'').localeCompare(b.id??''))[0];
const partyPets=(battle,p)=>[...battle.allies,...battle.enemies,...(battle.retiredUnits||[])].filter(u=>u.kind==='pet'&&u.sealer===p.id&&p.petVitals?.has(u.uid));
const TEAM_SHADOW_RANGE=300;
const SURVIVAL_SHADOW_AGGRO=1000, SURVIVAL_SHADOW_LEASH=2000, SURVIVAL_SHADOW_CHASE_MS=5000;
const SURVIVAL_CUT_INTERVAL=120_000;
const SURVIVAL_CHEST_WAVE=5;
const SURVIVAL_POINTS={chest:5,player:20,beast:10};
const count=(r,side)=>r.players.filter(p=>p.side===side).length;
const safeName=name=>String(name??'').trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,20)||'ผู้ผนึก';
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const BOT_ROLES=['guard','raider','scout','hunter','escort'];
const SHADOW_SPAWNS=[
 // The small in-cell offsets keep the marked spawn points clear of turret range.
 [7,7,'qilin',32],[5,17,'fenrir'],[11,27,'tempest_lynx',-32],[5,39,'pegasus',32],[9,1,'unicorn'],
];
const OBJECT_SITES=maze.flatMap((row,y)=>row.flatMap((walk,x)=>{
 const p=cellCenter(x,y);
 return walk&&bushAt(p)===null&&BASES.every(b=>distance(p,b)>470)?[p]:[];
}));
const BOSS_SITES=OBJECT_SITES.filter(p=>Math.floor(p.x/CELL)===Math.floor(COLS/2));
// Environmental elimination is final even if a companion has a rescue turn.
function endEliminatedDuel(b,now){
 const alive=side=>side.some(u=>u.kind==='player'&&u.hp>0);
 const left=alive(b.allies),right=b.beastId?b.enemies.some(u=>u.hp>0):alive(b.enemies);
 Object.assign(b,{finished:true,cur:null,deadline:0,releasedAt:now,winningSide:left===right?null:left?0:1});
}

export class Match {
 constructor(code,now,random=Math.random,mode='team'){
  // Pin the rules at room creation. A pre-upgrade room has no boardRows.
  this.boardRows=ARENA_BOARD_ROWS;
  this.code=code;this.id=crypto.randomUUID();this.created=now;this.players=[];this.score=[TEAM_START_SCORE,TEAM_START_SCORE];this.phase='lobby';this.events=[];
  this.battles=new Map();this.shadows=[];this.chests=[];this.bosses=[];this.battleSerial=0;this.eventSerial=0;this.botSerial=0;this.random=random;
  this.fieldFx=[];this.mines=[];this.meteors=[];this.baseBolts=[];this.baseEffects=[];this.baseEffectSerial=0;
  this.infantry=[];
  this.announcer=matchAnnouncer();
  this.solo=mode==='survival';
  this.arena=this.solo?SURVIVAL_ARENA:TEAM_ARENA;
  this.sites=this.solo?SURVIVAL_SITES:OBJECT_SITES;
  this.bases=this.solo?[]:BASES.map(base=>({...base,hp:base.maxHp}));
  this.traps=createArenaTraps();
 }
 spawnSurvivalChests(now){
  if(!this.zone.remaining)return;
  const occupied=new Set([...this.chests.filter(c=>!c.opened),...this.shadows,...this.traps.controller.list].map(p=>this.arena.indexAt(p)));
  const sites=this.sites.filter(p=>insideFogSafe(this.zone,p.x,p.y)&&!occupied.has(this.arena.indexAt(p)));
  const count=Math.min(SURVIVAL_CHEST_WAVE,sites.length);
  for(let i=0;i<count;i++){
   const [spot]=sites.splice(Math.floor(this.random()*sites.length),1);
   this.chests.push({id:`chest-${this.chests.length}`,...spot,points:SURVIVAL_POINTS.chest,opened:false});
  }
  if(count)this.note(`หีบสมบัติเกิดเพิ่ม ${count} หีบ`,now);
 }
 join(profile,character=null,assignedSide=null){
  assert(this.phase==='lobby'&&this.players.length<ROOM_SIZE,'ห้องเต็มหรือเริ่มแล้ว');
  assert(!character||!this.players.some(p=>p.character?.code===character.code),'ตัวละครนี้อยู่ในห้องแล้ว');
  const side=this.solo?0:assignedSide??(count(this,0)<=count(this,1)?0:1);
  assert(this.solo||((side===0||side===1)&&count(this,side)<TEAM_SIZE),'ทีมนี้เต็มแล้ว');
  const cls=character?.cls||(Object.hasOwn(CLASSES,profile.cls)||profile.botCareer&&careerInfo(profile.cls)?profile.cls:'swordsman');
  const career=careerInfo(cls);
  assert(career,'อาชีพของตัวละครไม่ถูกต้อง');
  const p={id:crypto.randomUUID(),token:crypto.randomUUID(),name:safeName(character?.name??profile.name),cls,baseCls:career.base,className:career.name,gender:character?.gender,
   lv:character?Number(character.lv):Math.max(1,Math.min(60,Math.trunc(Number(profile.lv))||20)),side,ready:false,connected:true,phase:'lobby',seq:-1,dx:0,dy:0,safeUntil:0};
  if(character){
   p.character={...structuredClone(character),name:p.name};
   try{demoProfile(p,0);}catch{throw Error('ตรวจชุดอุปกรณ์หรืออสูรของตัวละครไม่ได้');}
  }
  this.players.push(p);return p;
 }
 get host(){return this.ranked?null:this.players.find(p=>!p.bot)?.id;}
 addBot(side,level){
  assert(this.phase==='lobby'&&this.players.length<ROOM_SIZE,'ห้องเต็มหรือเริ่มแล้ว');
  assert(this.solo||((side===0||side===1)&&count(this,side)<TEAM_SIZE),'ทีมนี้เต็มแล้ว');
  const others=this.players.filter(p=>p.bot),teammates=others.filter(p=>p.side===side);
  const role=BOT_ROLES.find(role=>!teammates.some(p=>p.bot.role===role))||BOT_ROLES[others.length%BOT_ROLES.length];
  const loadout=botLoadout('บอท '+(this.botSerial+1),level,others,this.random);
  const bot=this.join({...loadout,botCareer:true},null,side);
  this.botSerial++;
  bot.gender=loadout.gender;
  bot.ready=true;
  bot.bot={loadout,role,patrol:0,lane:Math.floor(this.random()*2),routeSeed:Math.floor(this.random()*4096)};
  return bot;
 }
 canStart(){
  return !this.premade&&this.phase==='lobby'&&Boolean(this.host)&&(this.solo?this.players.length>=2:count(this,0)>0&&count(this,0)===count(this,1))&&this.players.every(p=>p.ready&&p.connected);
 }
 canSearchRankTeam(){
  return this.premade&&this.phase==='lobby'&&Boolean(this.host)&&this.players.length===TEAM_SIZE&&this.players.every(p=>p.side===0&&p.ready&&p.connected);
 }
 note(text,now,type='activity'){
  this.events.push({id:++this.eventSerial,text,at:now,type});if(this.events.length>6)this.events.shift();
  if(type==='boss')this.bossEvent=this.events.at(-1);
 }
 start(now){
  this.phase='match';this.started=now;
  this.announcer.start(this.players.length);
  if(this.solo){
   this.zone=fogZone(now,now);
   this.nextEliminationAt=now+SURVIVAL_CUT_INTERVAL;
  }
  else{
   this.ends=now+MATCH_MS;
   this.nextBossAt=now+BOSS_INTERVAL;
   this.nextBaseControlAt=now+BASE_CONTROL_MS;
   this.nextInfantryAt=now+INFANTRY_WAVE_MS;
  }
  const lv=this.averageLevel=Math.round(this.players.reduce((sum,p)=>sum+p.lv,0)/this.players.length);
  const edgeSpawns=SURVIVAL_SPAWNS.slice(), assigned=[];
  for(const side of [0,1]){
   this.players.filter(p=>p.side===side).forEach((p,i)=>{
    const party=demoProfile(p,0);
    const hero=party.find(u=>u.kind==='player');
    p.petVitals=new Map(party.filter(u=>u.kind==='pet').map(({uid,name,sp,evo,lv,hp,mp,st})=>
     [uid,{name,sp,evo,lv,hp,mp,maxHp:st.hp,maxMp:st.mp}]));
    let spawn=spawns(side)[i];
    if(this.solo){
     const separation=point=>Math.min(...assigned.map(other=>distance(point,other)));
     if(assigned.length)edgeSpawns.sort((a,b)=>separation(b)-separation(a));
     const index=assigned.length?0:Math.floor(this.random()*edgeSpawns.length);
     [spawn]=edgeSpawns.splice(index,1);assigned.push(spawn);
     Object.assign(p,{points:0,scoreAt:now});
    }
    Object.assign(p,{earned:0,kills:0,beastKills:0,bossKills:0,deaths:0,spawn,spawnSlot:i,maxHp:hero.st.hp,maxMp:hero.st.mp});
    this.respawn(p,now);
   });
   SHADOW_SPAWNS.forEach(([x,y,sp,offsetY=0],i)=>{
    const center=cellCenter(side?COLS-1-x:x,y);
    const home=this.solo?this.site(this.shadows,350):{x:center.x,y:center.y+offsetY};
    const hp=shadowUnit({sp,lv},!this.solo).st.hp;
    this.shadows.push({sp,hp,maxHp:hp,label:`${rareArt[sp].name}เงา`,rare:true,...home,home,id:`s${side}${i}`,lv,phase:'walk'});
   });
  }
  this.spawnChests(this.solo?SURVIVAL_CHEST_COUNT:CHEST_COUNT);
  this.placeTraps();
  this.note('ประตูสนามเปิดแล้ว!',now);
 }
 spawnChests(count){
  for(let i=0;i<count;i++){
   const occupied=[...this.chests.filter(c=>!c.opened),...this.shadows,...this.bosses,...this.traps.controller.list];
   const spot=this.site(occupied,220);
   this.chests.push({id:`chest-${this.chests.length}`,...spot,points:this.solo?SURVIVAL_POINTS.chest:5+Math.floor(this.random()*16),opened:false});
  }
 }
 placeTraps(){
  const {controller}=this.traps;
  const types=Object.keys(trapTypes);
  for(const side of [0,1]){
   const candidates=this.sites.filter(p=>(p.x>this.arena.width/2?1:0)===side&&
    this.arena.fits(p.x,p.y)&&[...this.chests,...this.shadows].every(q=>distance(p,q)>=140));
   for(let i=0;i<10;i++){
    const pick=Math.floor(this.random()*candidates.length);
    const [point]=candidates.splice(pick,1);
    controller.test(types[i%types.length],point);
    controller.list.at(-1).side=side;
   }
  }
 }
 updateTraps(now,dt){
  const people=this.players.filter(p=>fresh(p,now)||p.hiddenWalk&&p.connected&&p.phase==='walk'&&now>=p.safeUntil).map(p=>({id:p.id,position:p}));
  for(const event of this.traps.controller.update(dt,people)){
   if(event.kind!=='explode')continue;
   for(const id of event.hit){
    const player=this.players.find(p=>p.id===id);
    // Get the raw blast before HP clamping so the barrier can prevent a lethal hit.
    const trapType=event.trap.type;
    let damage;
    if(trapType==='blast'){
     const raw=applyTrap(trapType,{hp:player.maxHp},player.maxHp);
     damage=Math.min(player.hp,guarded(player,raw,now));
     player.hp-=damage;
    }else damage=applyTrap(trapType,player,player.maxHp);
    if(damage)cancelRecall(player);
    const label=trapTypes[event.trap.type].name;
    this.note(`${player.name} โดนกับดัก${label}${damage?` · −${damage} HP`:''}`,now);
    if(player.hp<=0)this.fall(player,now);
   }
  }
  if(this.solo)this.checkScore(now);
 }
 site(existing,minimum,sites=this.sites){
  const spaced=sites.filter(p=>existing.every(q=>distance(p,q)>=minimum));
  const clear=spaced.length?spaced:sites.filter(p=>existing.every(q=>distance(p,q)>0));
  const choices=clear.length?clear:sites;
  return choices[Math.floor(this.random()*choices.length)];
 }
 spawnBoss(now){
  const old=this.bosses[0];
  const candidates=rareSpecies.filter(sp=>sp!==old?.sp);
  const sp=candidates[Math.floor(this.random()*candidates.length)];
  if(old&&!old.claimed){
   const battle=this.battles.get(old.battle);
   if(battle&&!battle.finished){
    Object.assign(battle,{finished:true,cur:null,deadline:0,releasedAt:now+1500});
    battle.log.push('บอสตัวเดิมหายไปเมื่อครบเวลา');
   }
  }
  const home=this.site([...this.chests,...this.shadows,...this.bosses,...this.players.filter(p=>p.phase==='walk')],270,BOSS_SITES);
  const boss={...home,home,id:`boss-${this.nextBossAt}`,boss:true,sp,label:rareArt[sp].name,lv:this.averageLevel,phase:'walk'};
  const u=bossUnit(boss);Object.assign(boss,{hp:u.hp,maxHp:u.st.hp,mp:u.mp});
  this.bosses=[boss];
  this.announcer.add('boss-appeared',now);
  this.note(old&&!old.claimed?'บอสตัวเดิมหายไปแล้ว · บอสตัวใหม่ปรากฏในสนาม':'บอสโคลอสเซียมปรากฏตัวแล้ว · ออกค้นหาในสนาม',now,'boss');
 }
 rotateBosses(now){
  while(now>=this.nextBossAt&&this.nextBossAt<this.ends){
   this.spawnBoss(now);this.spawnChests(5);this.nextBossAt+=BOSS_INTERVAL;
  }
 }
 teleport(p,now){
  Object.assign(p,p.spawn,{faceX:0,faceY:1,phase:'walk',safeUntil:now+2500,dx:0,dy:0,warp:(p.warp||0)+1});
  delete p.battle;delete p.respawnAt;delete p.repair;delete p.siege;delete p.baseRecovery;cancelRecall(p);
  resetBotRoute(p);
 }
 respawn(p,now){
  const returning=p.phase==='dead';
  Object.assign(p,{hp:p.maxHp,mp:p.maxMp,ailments:{}});
  this.teleport(p,now);
  if(returning){
   for(const pet of p.petVitals.values())pet.hp=pet.maxHp;
   const base=this.bases.find(b=>b.main&&b.side===p.side);
   if(base)this.baseEffect('respawn',base,p,now,750);
  }
 }
 finish(winner,reason,now){
  if(this.phase==='finished')return;
  this.phase='finished';this.winner=winner;this.reason=reason;this.finishedAt=now;
  if(this.solo){
   const survivor=this.players.find(p=>p.id===winner);
   if(survivor)survivor.placement=1;
  }else if(reason!=='error'){
   this.results=teamResults(this.players);
  }
  this.battles.clear();
 }
 checkScore(now){
  if(!this.solo)return;
  const living=this.players.filter(p=>p.phase!=='dead');
  const rank=Math.max(2,living.length+1);
  for(const player of this.players)if(player.eliminatedAt===now)player.placement=rank;
  if(living.length<=1)this.finish(living[0]?.id??-1,'survival',now);
 }
 command(p,m,now){
  if(this.phase==='lobby'){
   if(m.type==='leave'){this.players=this.players.filter(x=>x!==p);return;}
   if(m.type==='ready'){p.ready=Boolean(m.ready);return;}
   if(m.type==='addBot'||m.type==='removeBot'){
    assert(p.id===this.host,'หัวหน้าห้องเท่านั้นที่จัดบอทได้');
    if(m.type==='addBot'){
     assert(this.solo||m.side===0||m.side===1,'เลือกทีมของบอทก่อน');
     this.addBot(this.solo?0:m.side,p.lv);
    }else{
     const bot=this.players.find(q=>q.bot&&q.id===m.id);
     assert(bot,'ไม่พบบอทในห้อง');
     this.players=this.players.filter(q=>q!==bot);
    }
    return;
   }
   if(m.type==='team'){
    assert(!this.solo,'โหมดเอาตัวรอดไม่มีทีม');
    assert(m.side===0||m.side===1,'เลือกทีมไม่ถูกต้อง');
    if(m.side===p.side)return;
    assert(count(this,m.side)<TEAM_SIZE,'ทีมนี้เต็มแล้ว');
    p.side=m.side;p.ready=false;return;
   }
   if(m.type==='start'){
    assert(p.id===this.host&&this.canStart(),this.solo?'ต้องมีผู้เล่น 2–10 คนและพร้อมทุกคน':'ทั้งสองทีมต้องมีจำนวนเท่ากันและพร้อมทุกคน');
    this.start(now);return;
   }
   return;
  }
  if(this.phase!=='match')return;
  if(m.type==='spectate'){
   if(this.spectatorTargets(p).some(q=>q.id===m.target))p.spectating=m.target;
   return;
  }
  if(this.solo&&now>=this.nextEliminationAt){
   this.updateFog(now);
   this.eliminateByScore(now);
   if(this.phase!=='match'||p.phase==='dead')return;
  }
  if(!this.solo){
   this.awardBaseControl(now);
   if(this.phase!=='match')return;
   if(now>=this.ends){this.expire(now);return;}
  }
  if(m.type==='fieldSkill'){
   const before=this.meteors.length;
   cast(this,p,m,now);
   if(this.meteors.length>before){
    const target=this.meteors.at(-1);
    this.baseEffect('magic',target,p,now,750);
    Object.assign(this.baseEffects.at(-1),{explosive:true,targetInfantry:{x:target.x,y:target.y}});
   }
   return;
  }
  if(p.flying&&['repairBase','chest','warpSmallBase','recallBase'].includes(m.type))return;
  if(m.type==='move'){
   if(!Number.isSafeInteger(m.seq)||m.seq<=p.seq||!Number.isFinite(m.x)||!Number.isFinite(m.y))return;
   p.seq=m.seq;
   if(p.phase==='walk'&&!p.repair&&!p.recallEndsAt){
    p.dx=Math.max(-1,Math.min(1,m.x));p.dy=Math.max(-1,Math.min(1,m.y));p.inputAt=now;
    if(p.dx||p.dy){p.faceX=p.dx;p.faceY=p.dy;}
   }
  }else if(m.type==='recallBase'){
   const base=this.bases.find(base=>base.main&&base.side===p.side);
   assert(!this.solo&&p.connected&&p.phase==='walk'&&base,'วาร์ปกลับฐานใหญ่ได้เฉพาะขณะเดินในโหมดทีม');
   p.recallEndsAt??=now+BASE_RECALL_MS;
   p.dx=p.dy=0;
   delete p.repair;delete p.siege;
  }else if(m.type==='warpSmallBase'){
   const base=this.bases.find(b=>b.id===m.id&&WARP_TARGET(p,b));
   assert(!this.solo&&p.connected&&p.phase==='walk'&&!p.recallEndsAt&&base&&WARP_ACCESS(p,this.bases),
    'ต้องอยู่ที่แท่นวาร์ปและเลือกฐานเล็กฝ่ายตัวเองหรือธงฝ่ายตัวเอง');
   p.recallBaseId=base.id;
   p.recallEndsAt=now+BASE_RECALL_MS;
   p.dx=p.dy=0;
   delete p.repair;delete p.siege;
  }else if(m.type==='cancelRecall'){
   cancelRecall(p);
  }else if(m.type==='repairBase'){
   const base=this.bases.find(b=>b.id===m.id);
   assert(p.connected&&p.phase==='walk'&&!p.recallEndsAt&&base&&REPAIR_TARGET(p,base),'สายพ่อค้าต้องอยู่ใกล้ฐานฝ่ายตัวเองที่ HP ยังไม่เต็ม');
   if(p.repair?.baseId!==base.id)p.repair={baseId:base.id,nextAt:now+BASE_REPAIR_MS,nextScoreAt:now+BASE_REPAIR_SCORE_MS};
   p.dx=p.dy=0;
  }else if(m.type==='stopRepair'){
   delete p.repair;
  }else if(m.type==='chest'){
   const c=this.chests.find(x=>x.id===m.id);
   assert(!p.recallEndsAt&&fresh(p,now)&&c&&this.arena.chestInReach(p,c),'เข้าใกล้หีบก่อนเปิด');
   assert(!c.opened,'มีคนเปิดหีบนี้แล้ว');
   c.opened=true;
   if(this.solo){
    this.addSurvivalPoints(p,c.points,now);
    this.recover(p,p,.15,now,`หีบสมบัติ · +${c.points} คะแนน`);
    this.note(`${p.name} เปิดหีบ · +${c.points} คะแนน`,now);
   }else{
    const points=c.points*(['thief','merchant'].includes(p.baseCls)?1.5:1);
    this.earn(p,points);
    this.note(`${p.name} เปิดหีบ · ${TEAMS[p.side]} +${points}`,now);
   }
  }else if((m.type==='combat'||m.type==='combatAuto')&&p.phase==='battle'){
   const b=this.battles.get(p.battle);
   if(b?.boss)this.rotateBosses(now);
   if(!b)return;
   if(m.type==='combatAuto')setCombatAuto(b,p.id,m.enabled);
   else if(combatAction(b,p.id,m,now))this.recordFalls(b,now);
  }
 }
 expire(now){
  this.finish(this.score[0]===this.score[1]?-1:this.score[0]>this.score[1]?0:1,'time',now);
 }
 defeatFieldBeast(p,beast,now){
  beast.phase='rest';beast.reviveAt=now+25000;
  if(this.solo){
   this.addSurvivalPoints(p,SURVIVAL_POINTS.beast,now);
   this.recover(p,p,.2,now,'ชนะอสูร',false);
  }else{
   p.beastKills++;this.earn(p,hunterBonus(p)?8:BEAST_POINTS);
  }
  if(this.announcer.beast(p,now))this.note(p.name+' ล่าอสูรครบ 5 ตัวในชีวิตเดียว',now);
  this.note(p.name+' ชนะ '+beast.label,now);
 }
 encounter(a,b,now,neutral=false){
  if(!neutral&&(a.hiddenWalk||b.hiddenWalk)){
   ambush(this,a,b,now);
   if(a.hp<=0||b.hp<=0||this.phase!=='match')return;
  }
  const group=p=>[p,...this.players.filter(q=>q!==p&&q.side===p.side&&fresh(q,now)&&distance(p,q)<=ASSIST&&this.arena.clearPath(p,q)).sort((a,b)=>distance(p,a)-distance(p,b)).slice(0,ENCOUNTER_SIDE_SIZE-1)];
  const teams=this.solo?(neutral?[[a],[]]:[[a],[b]]):
   neutral?[b.boss?group(a):[a],[]]:[a,b].sort((x,y)=>x.side-y.side).map(group);
  const contact={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const auraOwners=new Map();
  if(!this.solo)for(const p of teams.flat()){
   const aura=this.bases.reduce((max,base)=>base.side===p.side&&base.hp>0&&distance(contact,base)<=BASE_AURA_RANGE?
    Math.max(max,base.aura):max,0);
   if(aura)auraOwners.set(p.id,aura);
  }
  const id=String(++this.battleSerial), battle=makeCombat(id,teams,neutral?b:null,now,auraOwners,!this.solo,this.boardRows??6);
  if(this.ranked)battle.onContribution=id=>{
   const player=this.players.find(p=>p.id===id);
   if(player?.connected&&!player.retired)player.helpedFight=true;
  };
  if(b.boss)battle.bossSide=a.side;
  if(neutral)battle.huntSide=a.side;
  this.battles.set(id,battle);
  if(this.solo&&!neutral&&!this.finalDuelAnnounced&&this.players.filter(p=>p.phase!=='dead').length===2){
   this.finalDuelAnnounced=true;
   this.announcer.add('final-duel',now);
  }
  for(const p of [...teams.flat(),...(neutral?[b]:[])]){
   if(p.activeUntil)endSkill(this,p,now);
   p.phase='battle';p.battle=id;p.dx=p.dy=0;
   delete p.siege;cancelRecall(p);
   if(p.repair)p.repair.pausedAt=now;
  }
  this.baseBolts=this.baseBolts.filter(bolt=>bolt.target.phase!=='battle');
  this.baseEffects=this.baseEffects.filter(effect=>effect.kind==='collapse'||
   !teams.some(team=>team.some(p=>p.id===effect.playerId)));
 }
 earn(player,points){
  player.earned+=points;
  this.score[player.side]+=points;
 }
 combatCredit(battle,unit){
  if(!unit)return null;
  const owner=battle.colosseumFalls?.get(unit.id);
  return this.players.find(p=>p.id===battle.roster[owner])??null;
 }
 fall(p,now,cause='',killer=null,bonuses=this.announcer.bonuses(p,killer,this.solo)){
  if(p.phase==='dead')return;
  const {shutdown,revenge}=bonuses;
  this.announcer.fall(p,killer,now,this.solo,bonuses);
  if(p.activeUntil)endSkill(this,p,now);
  p.phase='dead';
  delete p.repair;cancelRecall(p);
  if(this.solo){p.eliminationCause=cause;p.eliminatedAt=now;this.note(`${p.name} ตกรอบ${cause?' · '+cause:''}`,now);return;}
  const elapsedMinutes=Math.floor((now-this.started)/60_000);
  p.respawnAt=now+10_000+elapsedMinutes*5_000;
  p.deaths++;
  const loss=20+shutdown+(revenge?5:0);
  p.earned=Math.floor(p.earned*(100-loss)/100);
  const points=killer?.baseCls==='thief'?30:20;
  this.score[p.side]=Math.max(0,this.score[p.side]-PLAYER_DEATH_POINTS);
  const award=killer?`${killer.name} สังหาร ${p.name} · ${TEAMS[killer.side]} +${points}`:`${p.name} ล้มลง`;
  this.note(`${award} · ${TEAMS[p.side]} −${PLAYER_DEATH_POINTS}`,now);
 }
 creditKill(killer,victimPoints,revenge,now){
   killer.kills++;
   if(this.solo)return;
   const thief=killer.baseCls==='thief',minimum=thief?30:20;
   const award=Math.max(minimum,Math.floor(victimPoints*(thief?25:20)/100));
   killer.earned+=revenge?award+Math.floor(award*5/100):award;
   this.score[killer.side]+=minimum;
 }
 recordFalls(b,now){
  let changed=false;
  const rewards=[];
  const knockouts=b.fallen.flatMap(id=>{
   const p=this.players.find(x=>x.id===id);
   if(!p||p.battle!==b.id||p.phase==='dead')return [];
   const hero=[...b.allies,...b.enemies].find(u=>u.kind==='player'&&u.sealer===id);
   const credit=this.combatCredit(b,hero);
   const killer=!b.beastId&&credit&&credit!==p&&(this.solo||credit.side!==p.side)?credit:null;
   return [{p,killer,bonuses:this.announcer.bonuses(p,killer,this.solo)}];
  });
  for(const {p,killer,bonuses} of knockouts){
   this.savePetVitals(p,b);
   const victimPoints=p.earned;
   this.fall(p,now,'',killer,bonuses);
   if(killer)rewards.push({killer,victimPoints,revenge:bonuses.revenge});
   changed=true;
   if(this.solo&&!b.beastId){
    const units=[...b.allies,...b.enemies];
    const winner=units.find(u=>u.kind==='player'&&u.sealer!==p.id&&
     (u.hp>0||units.some(pet=>pet.hp>0&&pet.pendingOwnerLoss===u.id)));
    const survivor=winner&&this.players.find(player=>player.id===winner.sealer);
    if(survivor){
     this.addSurvivalPoints(survivor,SURVIVAL_POINTS.player,now);
     this.recover(survivor,winner,.3,now,`ชนะคู่ต่อสู้ · +${SURVIVAL_POINTS.player} คะแนน`,true,b);
     this.note(`${survivor.name} ชนะ ${p.name} · +${SURVIVAL_POINTS.player} คะแนน`,now);
    }
   }
  }
  if(knockouts.length>1)for(const {p} of knockouts)this.announcer.resetStreak(p);
  for(const {killer,victimPoints,revenge} of rewards)this.creditKill(killer,victimPoints,revenge,now);
  if(this.solo){

   const beast=b.beastId&&b.enemies[0];
   if(beast&&beast.hp<=0&&!b.beastScored){
    b.beastScored=true;
    const winner=b.allies.find(u=>u.kind==='player'&&u.hp>0);
    const survivor=winner&&this.players.find(p=>p.id===winner.sealer&&p.phase==='battle'&&p.battle===b.id);
    if(survivor){
     this.addSurvivalPoints(survivor,SURVIVAL_POINTS.beast,now);
     if(this.announcer.beast(survivor,now))this.note(`${survivor.name} ล่าอสูรครบ 5 ตัวในชีวิตเดียว`,now);
     this.recover(survivor,winner,.2,now,`ชนะอสูร · +${SURVIVAL_POINTS.beast} คะแนน`,false,b);
     this.note(`${survivor.name} ชนะ${beast.name} · +${SURVIVAL_POINTS.beast} คะแนน`,now);
    }
   }
   syncCombatBonuses(b);
   if(changed)this.checkScore(now);
   return;
  }
  if(!b.boss&&b.beastId&&b.enemies[0]?.hp<=0&&!b.beastScored){
   b.beastScored=true;
   const credit=this.combatCredit(b,b.enemies[0])??this.players.find(p=>p.id===b.teams[0][0]);
   const points=hunterBonus(credit)?8:BEAST_POINTS;
   credit.beastKills++;
   this.earn(credit,points);
   if(this.announcer.beast(credit,now))this.note(`${credit.name} ล่าอสูรครบ 5 ตัวในชีวิตเดียว`,now);
   this.note(`${TEAMS[b.huntSide]} ล่า${b.enemies[0].name}สำเร็จ · +${points}`,now);
  }
  if(b.boss){
   const beast=this.bosses.find(x=>x.id===b.beastId),unit=b.enemies[0];
   if(beast){
    beast.hp=unit.hp;beast.mp=unit.mp;
    if(unit.hp<=0&&!beast.claimed){
     beast.claimed=true;beast.phase='defeated';const side=b.bossSide;
     this.announcer.add('boss-defeated',now);
     const credit=this.combatCredit(b,unit)??this.players.find(p=>p.id===b.teams[0][0]);
     const points=hunterBonus(credit)?60:BOSS_POINTS;
     credit.bossKills++;
     this.earn(credit,points);this.score[1-side]=Math.max(0,this.score[1-side]-BOSS_SCORE_LOSS);
     const minutes=Math.round((this.nextBossAt-(this.ends-MATCH_MS))/60_000);
     const next=this.nextBossAt<this.ends?`เกิดอีกครั้งเมื่อนาทีที่ ${minutes}`:'ไม่มีบอสเกิดเพิ่มในรอบนี้';
     this.note(`${TEAMS[side]} สังหาร${beast.label} · ${TEAMS[side]} +${points} / ${TEAMS[1-side]} −${BOSS_SCORE_LOSS} · คะแนน ${this.score[0]} : ${this.score[1]} · ${next}`,now,'boss');
    }
   }
  }
  syncCombatBonuses(b);
 }
 addSurvivalPoints(p,points,now){
  p.points+=points;
  p.scoreAt=now;
 }
 eliminateByScore(now){
  while(this.phase==='match'&&now>=this.nextEliminationAt){
   this.nextEliminationAt+=SURVIVAL_CUT_INTERVAL;
   const living=this.players.filter(p=>p.phase!=='dead').sort((a,b)=>a.points-b.points||b.scoreAt-a.scoreAt);
   if(living.length<=1){this.checkScore(now);return;}
   const [lowest]=living;
   const tied=living.filter(p=>p.points===lowest.points&&p.scoreAt===lowest.scoreAt);
   const eliminated=tied[Math.floor(this.random()*tied.length)];
   const hero=this.battleHero(eliminated),battle=this.battles.get(eliminated.battle);
   if(hero)hero.hp=0;
   this.fall(eliminated,now,`คัดคะแนนต่ำสุด (${eliminated.points} คะแนน)`);
   if(battle)endEliminatedDuel(battle,now);
   this.checkScore(now);
   if(this.phase==='match')this.spawnSurvivalChests(now);
  }
 }
 savePetVitals(p,battle){
  for(const pet of partyPets(battle,p)){
   const vitals=p.petVitals.get(pet.uid);
   vitals.hp=Math.max(0,Math.min(vitals.maxHp,pet.hp));
   vitals.mp=Math.max(0,Math.min(vitals.maxMp,pet.mp));
  }
 }
 recoverPets(p,fraction,cleanse,battle,exact=false){
  if(battle)this.savePetVitals(p,battle);
  let petsRecovered=0,petsRevived=0;
  for(const vitals of p.petVitals?.values()??[]){
   const {hp,mp,maxHp,maxMp}=vitals;
   vitals.hp=Math.min(maxHp,hp+(exact?maxHp*fraction:Math.max(1,Math.round(maxHp*fraction))));
   vitals.mp=Math.min(maxMp,mp+(exact?maxMp*fraction:Math.round(maxMp*fraction)));
   if(vitals.hp!==hp||vitals.mp!==mp)petsRecovered++;
   if(hp===0&&vitals.hp>0)petsRevived++;
  }
  if(battle)for(const pet of partyPets(battle,p)){
   const {hp,mp}=p.petVitals.get(pet.uid);
   Object.assign(pet,{hp,mp});
   if(cleanse){pet.status={};pet.dots=[];}
  }
  return petsRecovered?{petsRecovered,petsRevived}:{};
 }
 recover(p,unit,fraction,now,source,cleanse=true,battle){
  const hp=unit.hp,mp=unit.mp;
  unit.hp=Math.min(p.maxHp,hp+Math.round(p.maxHp*fraction));
  unit.mp=Math.min(p.maxMp,mp+Math.round(p.maxMp*fraction));
  const cleansed=cleanse&&(Object.keys(unit.status??p.ailments).length>0||Boolean(unit.dots?.length));
  if(cleanse){
   p.ailments={};
   if(unit!==p){unit.status={};unit.dots=[];}
  }
  if(unit!==p){p.hp=unit.hp;p.mp=unit.mp;}
  const pets=this.recoverPets(p,fraction,cleanse,battle);
  p.baseHeal={hp:unit.hp-hp,mp:unit.mp-mp,cleansed,at:now,source,...pets};
 }
 updateFog(now){
  const zone=fogZone(this.started,now);
  if(zone.step!==this.zone.step)this.note(zone.remaining?`หมอกพิษรุกเข้า · พื้นที่ปลอดภัย ${Math.round(zone.remaining*100)}%`:'หมอกพิษปกคลุมทั้งสนาม',now,'fog');
  this.zone=zone;
  const fights=new Set();
  for(const p of this.players){
   if(p.phase==='dead')continue;
   if(insideFogSafe(zone,p.x,p.y)){delete p.fogAt;continue;}
   p.fogAt??=now+1000;
   if(now<p.fogAt)continue;
   const seconds=1+Math.floor((now-p.fogAt)/1000);
   p.fogAt+=seconds*1000;
   const previousTicks=p.fogTicks??0;
   p.fogTicks=previousTicks+seconds;
   const damage=Math.round(p.maxHp*p.fogTicks/50)-Math.round(p.maxHp*previousTicks/50);
   const battle=this.battles.get(p.battle),unit=this.battleHero(p)??p;
   unit.hp=Math.max(0,unit.hp-damage);
   if(battle){battle.fogVersion=(battle.fogVersion??0)+1;fights.add(battle);}
   if(unit.hp===0)this.fall(p,now,'หมอกพิษ');
  }
  for(const battle of fights){
   if(battle.roster.some(id=>this.players.some(p=>p.id===id&&p.phase==='dead')))endEliminatedDuel(battle,now);
   else settleCombat(battle,now);
  }
  this.checkScore(now);
 }
 battleHero(p){
  const fight=p.phase==='battle'&&this.battles.get(p.battle);
  return fight&&[...fight.allies,...fight.enemies].find(unit=>unit.kind==='player'&&unit.sealer===p.id)||null;
 }
 shadowTarget(beast,players,now){
  const pursued=beast.pursuedId&&players.find(p=>p.id===beast.pursuedId);
  const lost=pursued&&(this.solo?
   distance(beast,pursued)>SURVIVAL_SHADOW_LEASH||now-beast.chaseStartedAt>=SURVIVAL_SHADOW_CHASE_MS:
   distance(beast.home,pursued)>TEAM_SHADOW_RANGE);
  if(beast.pursuedId&&(!pursued||lost)){
   beast.returning=true;beast.nav=null;
  }
  if(beast.returning||now<(beast.chaseAgainAt??0))return null;
  const target=pursued||nearest(beast,players.filter(p=>this.solo?
   distance(beast,p)<=SURVIVAL_SHADOW_AGGRO:
   distance(beast,p)<TEAM_SHADOW_RANGE&&distance(beast.home,p)<TEAM_SHADOW_RANGE));
  if(target&&!pursued)beast.chaseStartedAt=now;
  return target;
 }
 bossTarget(boss,players){
  const closest=nearest(boss,players);
  const current=players.find(p=>p.id===boss.pursuedId);
  return current&&distance(boss,current)===distance(boss,closest)?current:closest;
 }
 bossPatrol(boss){
  if(!boss.patrolTo||distance(boss,boss.patrolTo)<=10){
   const {indexAt,nextCell,clearPath}=this.arena,from=indexAt(boss);
   const canCross=(x,y,nx,ny)=>this.beastPathAllowed(cellCenter(x,y),cellCenter(nx,ny));
   const options=OBJECT_SITES.filter(point=>{
    const range=distance(boss,point);
    return range>=300&&range<=1000&&!this.inBaseFireRange(point);
   });
   const start=Math.floor(this.random()*options.length);
   boss.patrolTo=null;
   for(let i=0;i<options.length;i++){
    const point=options[(start+i)%options.length];
    if((clearPath(boss,point,RADIUS)&&this.beastPathAllowed(boss,point))||nextCell(from,indexAt(point),canCross)!==from){
     boss.patrolTo=point;break;
    }
   }
  }
  return boss.patrolTo??boss.home;
 }
 inBaseFireRange(point){
  return this.bases.some(base=>base.hp>0&&distance(base,point)<=BASE_FIRE_RANGE);
 }
 beastPathAllowed(a,b){
  if(this.solo)return true;
  // Distance to the closest point on the segment, in the same projected units as turret range.
  const dx=b.x-a.x,dy=(b.y-a.y)*FLAT,length=dx*dx+dy*dy;
  return this.bases.every(base=>{
   const x=base.x-a.x,y=(base.y-a.y)*FLAT;
   const t=length?Math.max(0,Math.min(1,(x*dx+y*dy)/length)):0;
   return base.hp<=0||Math.hypot(x-t*dx,y-t*dy)>BASE_FIRE_RANGE;
  });
 }
 moveBeast(beast,dest,dt,speed){
  const {clearPath,indexAt,cols,nextCell,move}=this.arena;
  if(distance(beast,dest)<=10)return;
  const useLeash=!this.solo&&!beast.boss;
  const allowed=(from,to)=>(!useLeash||distance(beast.home,to)<=TEAM_SHADOW_RANGE)&&this.beastPathAllowed(from,to);
  let aim=dest;
  if(!clearPath(beast,dest,RADIUS)||!allowed(beast,dest)){
   const from=indexAt(beast),to=indexAt(dest);
   if(!beast.nav||beast.nav.to!==to||beast.nav.aim&&distance(beast,beast.nav.aim)<16){
    const center=cellCenter(from%cols,Math.floor(from/cols));
    const needsCenter=distance(beast,center)>16&&allowed(beast,center);
    const next=needsCenter?from:nextCell(from,to,(x,y,nx,ny)=>
     allowed(cellCenter(x,y),cellCenter(nx,ny)));
    beast.nav={to,aim:next!==from||needsCenter?cellCenter(next%cols,Math.floor(next/cols)):null};
   }
   aim=beast.nav.aim;
   if(!aim)return;
  }else beast.nav=null;
  const dx=aim.x-beast.x,dy=(aim.y-beast.y)*FLAT;
  const length=Math.hypot(dx,dy);
  if(!this.solo&&this.arena.bushAt(beast)!==null)speed/=2;
  if(length>0)move(beast,dx/length,dy/length,Math.min(dt,length/speed),speed,(x,y)=>allowed(beast,{x,y}));
 }
 clearBaseRepairs(id){
  for(const p of this.players)if(p.repair?.baseId===id)delete p.repair;
 }
 baseEffect(kind,base,p,now,duration){
  const effect={id:++this.baseEffectSerial,kind,side:base.side,baseId:base.id,playerId:p.id,
   x:p.x,y:p.y,at:now,until:now+duration,
   ...(p.infantry?{role:p.role}:{}),
   ...(base.infantry?{targetInfantry:{x:base.x,y:base.y}}:{})};
  if(!p.infantry&&(kind==='magic'&&p.baseCls==='summoner'||kind==='melee'&&p.baseCls==='swordsman')){
   p.faceX=base.x-p.x;p.faceY=(base.y-p.y)*FLAT;
  }
  this.baseEffects.push(effect);
 }
 hitWalker(target,damage,now,onFall=null,killer=null){
  // A later hit in the same update must not award the same defeat again.
  if(target.phase==='dead'||target.hp<=0)return;
  target.hp=Math.max(0,target.hp-damage);
  cancelRecall(target);
  if(!target.hp){
   onFall?.();
   if(killer){
    const victimPoints=target.earned,bonuses=this.announcer.bonuses(target,killer,this.solo);
    this.fall(target,now,'สกิลสนาม',killer,bonuses);
    this.creditKill(killer,victimPoints,bonuses.revenge,now);
    if(this.solo)this.addSurvivalPoints(killer,SURVIVAL_POINTS.player,now);
   }else this.fall(target,now);
  }
 }
 siegeBases(now){
  this.baseEffects=this.baseEffects.filter(e=>e.until>now);
  const pending=[];
  for(const bolt of this.baseBolts){
   if(bolt.at>now){pending.push(bolt);continue;}
   const {base,side,target,warp,damage}=bolt;
   if(base.hp<=0||base.side!==side||target.hp<=0)continue;
   if(target.infantry)target.hp=Math.max(0,target.hp-damage);
   else if(target.connected&&!target.hiddenWalk&&target.phase==='walk'&&target.warp===warp){
    this.hitWalker(target,guarded(target,damage,now),now,()=>this.baseEffect('tower-fall',base,target,now,750));
   }
   if(this.phase!=='match')return;
  }
  this.baseBolts=pending;
  for(const base of this.bases)base.underAttack=base.lastSkillHit===now;
  const attacks=new Map();
  for(const p of this.players){
   const walking=p.connected&&p.phase==='walk';
   if(p.repair){
    const base=this.bases.find(b=>b.id===p.repair.baseId);
    if(!base||!p.connected||!REPAIR_TARGET(p,base))delete p.repair;
    else if(walking){
     const repair=p.repair;
     if(repair.pausedAt!=null){
      const paused=now-repair.pausedAt;
      repair.nextAt+=paused;repair.nextScoreAt+=paused;
      delete repair.pausedAt;
     }
     while(p.repair&&now>=Math.min(repair.nextAt,repair.nextScoreAt)){
      if(repair.nextScoreAt<=repair.nextAt){
       p.earned++;
       repair.nextScoreAt+=BASE_REPAIR_SCORE_MS;
      }else{
       base.hp=Math.min(base.maxHp,base.hp+1);
       repair.nextAt+=BASE_REPAIR_MS;
       if(base.hp===base.maxHp)this.clearBaseRepairs(base.id);
      }
     }
    }
   }
   if(!walking){delete p.siege;delete p.infantryStrike;delete p.nextInfantryHealAt;delete p.baseRecovery;continue;}
   const home=this.bases.find(b=>HEAL_TARGET(p,b));
   if(!home)delete p.baseRecovery;
   else{
    if(p.baseRecovery?.id!==home.id)p.baseRecovery={id:home.id,nextAt:now+1000};
    const seconds=Math.floor((now-p.baseRecovery.nextAt)/1000)+1;
    if(seconds>0){
     p.baseRecovery.nextAt+=seconds*1000;
     const ratio=home.points*seconds*.03;
     const {hp,mp}=p;
     p.hp=Math.min(p.maxHp,p.hp+p.maxHp*ratio);
     p.mp=Math.min(p.maxMp,p.mp+p.maxMp*ratio);
     const {petsRecovered}=this.recoverPets(p,ratio,false,undefined,true);
     if(p.hp>hp||p.mp>mp||petsRecovered)p.healUntil=now+850;
    }
   }
   if(p.activeUntil&&(p.baseCls==='gunner'||p.thunderHit!=null)){delete p.infantryStrike;delete p.siege;continue;}
   const canAttack=p.hp>0&&!p.repair&&!p.recallEndsAt&&fresh(p,now);
   const soldier=canAttack&&nearest(p,this.infantry.filter(unit=>unit.hp>0&&RAID_TARGET(p,unit)&&this.arena.canSeeOpponent(p,unit)));
   const base=canAttack&&!(p.bot&&soldier)&&nearest(p,this.bases.filter(b=>RAID_TARGET(p,b)&&canRaidBase(p.side,b,this.bases)&&
    (!p.bot||hasInfantrySupport(b,p.side,this.infantry,BASE_FIRE_RANGE))));
   if(!base){
    delete p.siege;
    if(soldier){
     delete p.nextInfantryHealAt;
     this.attackInfantry(p,soldier,now);
    }else{
     delete p.infantryStrike;
     this.healInfantry(p,now,canAttack);
    }
    continue;
   }
   delete p.infantryStrike;
   delete p.nextInfantryHealAt;
   const defender=nearest(p,this.players.filter(q=>fresh(q,now)&&q.repair?.baseId===base.id&&
    REPAIR_TARGET(q,base)&&this.arena.canSeeOpponent(p,q)&&this.arena.canSeeOpponent(q,p)&&this.arena.clearPath(p,q)));
   if(defender){
    this.encounter(p,defender,now);
    continue;
   }
   if(!attacks.has(base))attacks.set(base,[]);
   attacks.get(base).push(p);
  }
  for(const [base,attackers] of attacks){
   if(this.phase!=='match')return;
   const active=attackers.filter(p=>fresh(p,now)&&p.side!==base.side);
   if(!active.length||!canRaidBase(active[0].side,base,this.bases))continue;
   base.underAttack=true;
   for(const p of active){
    if(base.side===p.side)break;
    this.damageBase(base,p,now);
    if(this.phase!=='match')return;
   }
  }
  for(const base of this.bases){
   if(base.hp<=0||now<(base.fireAt??0))continue;
   const inRange=p=>p.side!==base.side&&distance(base,p)<=BASE_FIRE_RANGE;
   const target=nearest(base,this.infantry.filter(unit=>unit.hp>0&&inRange(unit)))||
    nearest(base,this.players.filter(p=>fresh(p,now)&&inRange(p)));
   if(!target)continue;
   base.fireAt=now+BASE_FIRE_MS;
   const fraction=(base.points+1)*.04*(target.baseCls==='gladiator'?.5:1);
   this.baseBolts.push({base,side:base.side,target,warp:target.warp,damage:target.maxHp*fraction,at:now+BASE_BOLT_MS});
   this.baseEffect('tower',base,target,now,BASE_BOLT_MS);
  }
 }
 healInfantry(player,now,canAct){
  const soldier=canAct&&(player.baseCls||player.cls)==='summoner'&&this.infantry.filter(unit=>
   WOUNDED_INFANTRY(player,unit)&&distance(player,unit)<=INFANTRY_HEAL_RANGE)
   .sort((a,b)=>a.hp-b.hp||distance(player,a)-distance(player,b))[0];
  if(!soldier){delete player.nextInfantryHealAt;return;}
  player.nextInfantryHealAt??=now+INFANTRY_HEAL_MS;
  if(now<player.nextInfantryHealAt)return;
  player.nextInfantryHealAt=now+INFANTRY_HEAL_MS;
  soldier.hp=Math.min(soldier.maxHp,soldier.hp+INFANTRY_HEAL_HP);
  soldier.healUntil=now+850;
 }
 attackInfantry(player,soldier,now){
  if(soldier.hp<=0)return;
  if(player.infantryStrike?.id!==soldier.id)player.infantryStrike={id:soldier.id,nextAt:now+BASE_ATTACK_MS};
  const strike=player.infantryStrike;
  if(strike.nextAt>now)return;
  strike.nextAt+=BASE_ATTACK_MS;
  const {effect}=siegeProfile(player);
  const damage=(INFANTRY_DAMAGE[player.baseCls||player.cls]??4)+siegeScoreBonus(player);
  hitSoldier(player,soldier,damage);
  player.infantryAttackTime=(player.infantryAttackTime??0)+BASE_ATTACK_MS;
  if(player.infantryAttackTime>=INFANTRY_HIT_SCORE_INTERVAL){
   player.infantryAttackTime-=INFANTRY_HIT_SCORE_INTERVAL;
   player.earned++;
  }
  this.baseEffect(effect,soldier,player,now,BASE_ATTACK_MS);
 }
 damageBase(base,p,now){
  const {effect}=siegeProfile(p);
  const career=p.baseCls||p.cls;
  const hitDamage=['archer','druid','summoner'].includes(career)?3:effect==='magic'?5:career==='gladiator'||career==='thief'?BASE_ATTACK_HP/2:BASE_ATTACK_HP;
  if(p.siege?.id!==base.id)p.siege={id:base.id,nextHitAt:now+BASE_ATTACK_MS,nextScoreAt:now+BASE_ATTACK_SCORE_MS};
  const siege=p.siege;
  while(Math.min(siege.nextScoreAt,siege.nextHitAt)<=now){
   if(siege.nextScoreAt<=siege.nextHitAt){
    this.earn(p,1);
    this.score[base.side]=Math.max(0,this.score[base.side]-1);
    siege.nextScoreAt+=BASE_ATTACK_SCORE_MS;
    continue;
   }
   siege.nextHitAt+=BASE_ATTACK_MS;
   this.baseEffect(effect,base,p,now,BASE_ATTACK_MS);
   if(this.hitBase(base,p,hitDamage+siegeScoreBonus(p),now))return;
  }
 }
 hitBase(base,p,damage,now,fixed=false){
  if(!fixed&&!p.infantry&&!hasInfantrySupport(base,p.side,this.infantry))damage/=2;
  base.underAttack=true;
  if(now-(base.lastAnnouncedHit??-Infinity)>2500){
   this.announcer.add(base.main?'base-under-attack':'tower-under-attack',now,{side:base.side});
  }
  base.lastAnnouncedHit=now;
  base.hp=Math.max(0,base.hp-damage);
  if(base.hp===0){
    if(base.tier==='small')base.flagSide=p.side;
    this.announcer.capture(base,p,now);
    this.baseEffect('collapse',base,{x:base.x,y:base.y},now,1050);
    const defender=base.side,loss=BASE_CAPTURE_LOSS[base.tier],bonus=loss/2;
    this.score[defender]=Math.max(0,this.score[defender]-loss);
    if(p.infantry)this.score[p.side]+=bonus;
    else this.earn(p,bonus);
    const teamPersonal=BASE_CAPTURE_TEAM_PERSONAL[base.tier];
    if(teamPersonal)for(const teammate of this.players){
     if(teammate.side===p.side&&!teammate.retired)teammate.earned+=teamPersonal;
    }
    base.underAttack=false;
    delete p.siege;
    this.clearBaseRepairs(base.id);
    for(const player of this.players)if(player.recallBaseId===base.id)cancelRecall(player);
    const personalNotice=teamPersonal?` · ทุกคนในทีม +${teamPersonal} แต้มส่วนตัว`:'';
    this.note(`${p.infantry?'พลทหาร'+TEAMS[p.side]:p.name} ทำ${base.label}แตก · ${TEAMS[p.side]} +${bonus} / ${TEAMS[defender]} −${loss}${personalNotice}`,now);
    if(base.main)this.finish(p.side,'base-captured',now);
    return true;
  }
  return false;
 }
 awardBaseControl(now){
  while(this.phase==='match'&&this.nextBaseControlAt<=Math.min(now,this.ends)){
   const at=this.nextBaseControlAt;
   this.nextBaseControlAt+=BASE_CONTROL_MS;
   const owned=[0,0];
   for(const base of this.bases){
    if(base.hp>0&&!base.main)owned[base.side]+=base.points*5;
   }
   const net=owned[0]-owned[1];
   if(!net)continue;
   // Apply both teams' income and losses together so equal ownership cancels out.
   this.score=[Math.max(0,this.score[0]+net),Math.max(0,this.score[1]-net)];
   const winner=net>0?0:1,points=Math.abs(net);
   this.note(`คะแนนครองป้อม · ${TEAMS[winner]} +${points} / ${TEAMS[1-winner]} −${points}`,at);
  }
 }
 tick(now,dt){
  if(this.phase!=='match')return;
  // Score a completed duel before a map-wide elimination can select its winner as the lowest scorer.
  if(this.solo&&now>=this.nextEliminationAt){
   for(const b of this.battles.values())if(b.finished)this.recordFalls(b,now);
   if(this.phase!=='match')return;
  }
  if(this.solo){this.updateFog(now);this.eliminateByScore(now);}
  else{
   this.awardBaseControl(now);
   if(this.phase!=='match')return;
   if(now>=this.ends){this.expire(now);return;}
   this.rotateBosses(now);
  }
  if(this.phase!=='match')return;
  for(const b of this.battles.values()){
   do{
    advanceCombat(b,now);
    if(!b.finished)this.recordFalls(b,now);
    if(this.phase!=='match')return;
   }while(!b.finished&&now>=b.deadline);
   // Send the decisive turn to both screens before removing their battlefield.
   if(b.finished&&now<b.releasedAt)continue;
   if(b.finished)this.recordFalls(b,now);
   if(this.phase!=='match')return;
   if(b.finished&&now>=b.releasedAt){
    for(const hero of [...b.allies,...b.enemies].filter(u=>u.kind==='player')){
     const p=this.players.find(player=>player.id===hero.sealer);
     if(p?.battle!==b.id||p.phase!=='battle')continue;
     this.savePetVitals(p,b);
     Object.assign(p,{phase:'walk',safeUntil:now+3500,hp:Math.max(1,hero.hp),mp:hero.mp,ailments:{...hero.status}});
     delete p.battle;
    }
    const beast=(b.boss?this.bosses:this.shadows).find(x=>x.id===b.beastId);
    if(beast){
     if(beast.boss){if(!beast.claimed){beast.phase='walk';beast.safeUntil=now+2200;}}
     else{beast.phase='rest';beast.reviveAt=now+25_000;}
     delete beast.battle;
    }
    this.battles.delete(b.id);
   }
  }
  if(!this.solo&&this.players.some(p=>p.bot))dispatchTeamDefense(this,now);
  for(const p of this.players){
   if(!this.solo&&!p.retired&&p.phase==='dead'&&now>=p.respawnAt)this.respawn(p,now);
   if(!p.connected)cancelRecall(p);
   if(p.phase!=='walk'||!p.connected)continue;
   if(!p.healTick&&p.thunderHit==null&&p.activeUntil&&p.activeUntil<=now)endSkill(this,p,now);
   if(p.recallEndsAt){p.appliedSeq=p.seq;continue;}
   if(p.bot)stepBot(this,p,now,dt);
   else{
    if(!p.repair&&now-p.inputAt<900)fieldWalk(this.arena,this.zone,p,p.dx,p.dy,dt);
    p.appliedSeq=p.seq;
   }
   if(this.phase!=='match')return;
  }
  updateSkills(this,now);
  if(this.phase!=='match')return;
  this.updateTraps(now,dt);
  if(this.phase!=='match')return;
  const {canSeeOpponent,clearPath,bushAt}=this.arena;
  // A concealed player can initiate contact, but cannot be pulled into a
  // nearby fight as an assist or be targeted by ordinary attacks.
  const contactReady=p=>!p.flying&&p.connected&&p.phase==='walk'&&now>=p.safeUntil;
  for(const a of this.players){
   if(!contactReady(a))continue;
   const b=nearest(a,this.players.filter(p=>p!==a&&(this.solo||p.side!==a.side)&&contactReady(p)&&distance(p,a)<=CONTACT&&canSeeOpponent(a,p)&&canSeeOpponent(p,a)&&clearPath(p,a)));
   if(b)this.encounter(a,b,now);
   if(this.phase!=='match')return;
  }
  for(const b of [...this.shadows,...this.bosses]){
   if(b.phase==='rest'&&now>=b.reviveAt){
    Object.assign(b,b.home,{phase:'walk',hp:b.maxHp,pursuedId:undefined,nav:null});
   }
   if(b.phase!=='walk'||now<(b.safeUntil??0))continue;
   const players=this.players.filter(p=>fresh(p,now)&&bushAt(p)===null&&!this.inBaseFireRange(p));
   const target=b.boss?this.bossTarget(b,players):this.shadowTarget(b,players,now);
   if(b.pursuedId!==target?.id)b.nav=null;
   b.pursuedId=target?.id;
   if(target){
    this.moveBeast(b,target,dt,this.solo?SPEED*BEAST_SPEED_SCALE:TEAM_SPEED);
    if(distance(b,target)<=CONTACT&&clearPath(b,target))this.encounter(target,b,now,true);
   }else if(b.boss){
    this.moveBeast(b,this.bossPatrol(b),dt,this.solo?SPEED*BEAST_SPEED_SCALE:TEAM_SPEED);
   }else if(b.returning){
    this.moveBeast(b,b.home,dt,this.solo?SPEED*BEAST_SPEED_SCALE:TEAM_SPEED);
    if(distance(b,b.home)<=10)Object.assign(b,b.home,{returning:false,chaseAgainAt:now+1000});
   }else if(this.solo&&now>=(b.chaseAgainAt??0)){
    const patrol={x:b.home.x+(b.patrolLeft?-44:44),y:b.home.y};
    this.moveBeast(b,patrol,dt,this.solo?64*BEAST_SPEED_SCALE:TEAM_SPEED);
    if(distance(b,patrol)<=10)b.patrolLeft=!b.patrolLeft;
   }
  }
  if(!this.solo){
   while(now>=this.nextInfantryAt){
    spawnInfantry(this,(this.nextInfantryAt-this.started)/INFANTRY_WAVE_MS);
    this.nextInfantryAt+=INFANTRY_WAVE_MS;
   }
   this.siegeBases(now);
   if(this.phase!=='match')return;
   stepInfantry(this,now,dt);
   if(this.phase!=='match')return;
   this.infantry=this.infantry.filter(unit=>unit.hp>0);
   for(const p of this.players){
    if(p.phase!=='walk'||!p.recallEndsAt||now<p.recallEndsAt)continue;
    const destination=p.recallBaseId;
    cancelRecall(p);
    const base=this.bases.find(b=>destination?b.id===destination&&WARP_TARGET(p,b):b.main&&b.side===p.side);
    if(!base)continue;
    Object.assign(p,warpArrival(p,base),{warp:(p.warp||0)+1,dx:0,dy:0});
    delete p.baseRecovery;
    resetBotRoute(p);
   }
  }
 }
 spectatorTargets(p){
  if(this.phase!=='match'||p.phase!=='dead')return [];
  return this.players.filter(q=>q.connected&&['walk','battle'].includes(q.phase)&&(this.solo||q.side===p.side));
 }
 spectatorTarget(p){
  const survivors=this.spectatorTargets(p);
  return survivors.find(q=>q.id===p.spectating)||survivors[0]||null;
 }
 viewedBattle(p){
  const viewer=this.spectatorTarget(p)||p;
  return viewer.phase==='battle'?this.battles.get(viewer.battle):null;
 }
 teamMapUnits(side,viewer){
  const sealers=this.players.filter(p=>p.connected&&p.phase==='walk');
  const infantry=this.infantry.filter(unit=>unit.hp>0);
  const scouts=[...sealers,...infantry,...this.bases.filter(b=>b.hp>0)].filter(unit=>unit.side===side);
  const visible=(unit,concealed)=>scouts.some(scout=>inSight(scout,unit)&&
   (!concealed||this.arena.canSeeOpponent(scout,unit)));
  const visibleTeams=units=>units.filter(unit=>unit.side===side||(unit.hiddenWalk?viewer?.flying&&inSight(viewer,unit):visible(unit,true)));
  const marker=kind=>({id,x,y,side})=>({kind,id,x,y,side});
  return [
   ...visibleTeams(sealers).map(marker('sealer')),
   ...visibleTeams(infantry).map(marker('infantry')),
   ...this.shadows.filter(beast=>beast.phase==='walk'&&visible(beast,false)).map(marker('shadow')),
   ...this.bosses.filter(boss=>!boss.claimed&&visible(boss,false)).map(marker('boss')),
  ];
 }
 snapshot(p,now){
  const {bushAt,canSeeOpponent}=this.arena,hero=this.battleHero(p);
  const spectating=this.spectatorTarget(p),viewer=spectating||p;
  const repairing=q=>this.phase==='match'&&q.phase==='walk'&&q.connected&&q.repair&&q.repair.pausedAt==null&&
   this.bases.some(b=>b.id===q.repair.baseId&&REPAIR_TARGET(q,b));
  const players=this.players.map(q=>{
   const {id,side,cls,baseCls,className,gender,name,lv,phase,ready,connected,x,y,warp,safeUntil}=q;
   const ally=this.solo?q===p:side===p.side;
   const visible=q===p||q===spectating||((this.solo||phase==='walk')&&inSight(viewer,q)&&(ally||(q.hiddenWalk?viewer.flying:canSeeOpponent(viewer,q))));
   const vitals=ally||visible&&phase==='walk'?{hp:phase==='dead'?0:(q===p?hero:this.battleHero(q))?.hp??q.hp,maxHp:q.maxHp}:{};
   return {id,side,cls,baseCls,className,gender,name,lv,phase,ready,connected,bot:Boolean(q.bot),rating:q.rating,...vitals,
    ...(this.solo?{points:q.points,scoreAt:q.scoreAt}:{...teamStats(q),streakTitle:this.announcer.title(q)}),...(visible?{x,y,warp,safeUntil,flying:!!q.flying,hiddenWalk:!!q.hiddenWalk,activeUntil:q.activeUntil||0,thunderAngle:q.thunderAngle??null,guardAt:q.guardAt||0,inBush:bushAt(q)!==null}:{}),
    ...(!this.solo&&ally&&visible?{repairingBase:repairing(q)?q.repair.baseId:null}:{}),
    ...(visible&&phase==='walk'&&q.healUntil>now?{healUntil:q.healUntil}:{}),
    ...(visible?{recallEndsAt:this.phase==='match'&&phase==='walk'&&connected?q.recallEndsAt??null:null}:{}),
    ...(!this.solo&&ally&&!visible&&phase==='walk'&&Number.isFinite(x)&&Number.isFinite(y)?{mapX:x,mapY:y}:{})};
  });
  return {type:'state',me:p.id,code:this.code,phase:this.phase,ranked:Boolean(this.ranked),practice:Boolean(this.practice),isPublic:Boolean(this.isPublic),host:this.host,canStart:this.canStart(),
   ...(this.phase==='lobby'?{canManageBots:this.host===p.id&&this.rankSearch==null}:{}),
   ...(this.premade&&this.phase==='lobby'?{premade:true,rankSearching:this.rankSearch!=null,canSearchRankTeam:this.canSearchRankTeam()}:{}),
   score:this.score,now,ends:this.ends,winner:this.winner,reason:this.reason,spectating:spectating?.id,
   ...(!this.solo&&this.phase==='match'?{mapUnits:this.teamMapUnits(p.side,viewer)}:{}),
   ...(this.phase==='finished'?{results:this.results,rankDelta:p.rankDelta,rankSaved:p.rankSaved,rankingAvailable:this.rankingAvailable,rankPending:this.ranked&&!this.rankEvaluated}:{}),
   ...(this.solo?{mode:'survival',zone:this.zone,survivors:this.players.filter(player=>player.phase!=='dead').length,
    nextEliminationAt:this.phase==='match'?this.nextEliminationAt:null,placement:p.placement,eliminationCause:p.eliminationCause,
    winnerName:this.players.find(player=>player.id===this.winner)?.name}:{}),
   bases:this.bases.map(({fireAt,underAttack,lastSkillHit,lastAnnouncedHit,...base})=>({...base,underAttack:base.side===p.side&&Boolean(underAttack)})),
   skillReady:p.skillReady||0,...skillView(this,viewer,now),
   announcements:this.announcer.forPlayer(p,now),
   warpArrivals:this.phase==='match'&&!this.solo?this.bases.flatMap(base=>{
    const location=base.main?capitalSpawn(base.side):{x:base.x,y:base.y};
    if(!inSight(viewer,location))return [];
    const endsAt=Math.min(...this.players.filter(q=>q.connected&&q.phase==='walk'&&q.recallEndsAt>now&&
     (q.recallBaseId?q.recallBaseId===base.id&&WARP_TARGET(q,base):base.main&&base.side===q.side)).map(q=>q.recallEndsAt));
    return Number.isFinite(endsAt)?[{...location,recallEndsAt:endsAt}]:[];
   }):[],
   baseEffects:this.baseEffects.filter(e=>e.until>now&&
    (inSight(viewer,e)||e.kind==='tower-fall'&&e.playerId===p.id)),

   traps:this.traps.controller.list.flatMap(({id,x,y,type})=>{
    const state=this.traps.state.revealed[id];
    if(!inSight(viewer,{x,y}))return [];
    if(!state)return viewer.flying&&type==='blast'?[{id,x,y,type,detected:true}]:[];
    if(state.done&&!state.burst)return [];
    return [{id,x,y,type,endsAt:now+state.remaining*1000,burstUntil:state.done?now+state.burst*1000:0}];
   }),
   players,vitals:{mp:hero?.mp??p.mp,maxMp:p.maxMp,ailments:Object.keys(hero?.status??p.ailments??{}),
    ...(this.phase==='match'&&p.phase==='walk'?{companions:Array.from(p.petVitals?.values()??[],pet=>({...pet}))}:{})},baseHeal:p.baseHeal,
   ...(repairing(p)?{baseRepair:{id:p.repair.baseId,nextAt:p.repair.nextAt}}:{}),
   siegeBaseId:p.phase==='walk'?p.siege?.id:null,
   respawnAt:p.respawnAt,finishedAt:this.finishedAt,ack:p.appliedSeq??-1,input:[p.dx,p.dy],battleId:p.phase==='battle'?p.battle:null,
   shadows:this.shadows.filter(b=>b.phase==='walk'&&inSight(viewer,b)).map(({id,x,y,sp,rare,lv,label,hp,maxHp})=>({id,x,y,sp,rare,lv,label,hp,maxHp})),
   infantry:this.infantry.filter(unit=>unit.hp>0&&inSight(viewer,unit)&&
    (unit.side===p.side||canSeeOpponent(viewer,unit))).map(({id,x,y,side,hp,maxHp,dir,pose,frame,role,stride,nextHitAt,target,healUntil})=>
    ({id,x,y,side,hp,maxHp,dir,pose,frame,role,infantry:true,
     ...(pose==='slash'?{nextHitAt,aimId:target?.id}:{stride:Math.round(stride)}),...(healUntil>now?{healUntil}:{})})),
   bosses:this.bosses.filter(b=>!b.claimed&&inSight(viewer,b)).map(({id,x,y,sp,boss,lv,label,hp,maxHp,phase})=>({id,x,y,sp,boss,lv,label,hp,maxHp,phase})),
   chests:this.chests.filter(c=>!c.opened&&inSight(viewer,c)).map(({id,x,y})=>({id,x,y})),
   chestsLeft:this.chests.filter(c=>!c.opened).length,chestsTotal:this.chests.length,
   nextBossAt:this.nextBossAt<this.ends?this.nextBossAt:null,bossEvent:this.bossEvent,events:this.events};
 }
 battleSnapshot(p){
  const b=this.viewedBattle(p);
  return b?combatView(b,p.phase==='dead'?null:p.id):null;
 }
}
