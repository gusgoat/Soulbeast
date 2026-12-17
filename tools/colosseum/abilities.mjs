import {BASE_ATTACK_HP,distance,FLAT,CELL,TEAM_ARENA,TEAM_SPEED,SPEED,canRaidBase,siegeProfile,BASE_ATTACK_MS} from './arena.mjs?v=team-bot-tactics-1';
import {insideFogSafe,walkInArena} from './survival-arena.mjs';
import {inSight} from './sight.mjs?v=walk-skills-3';

export const COOLDOWN=60000, IMPACT=650;
export const skills={swordsman:'thunder',gladiator:'aegis',mage:'meteor',archer:'veil',thief:'veil',druid:'flight',summoner:'blink',gunner:'ammo',merchant:'mine'};
export const skillOf=p=>skills[p.baseCls||p.cls];
const hostile=(room,p,q)=>p!==q&&(room.solo||p.side!==q.side);
const walking=(p,now)=>p.phase==='walk'&&p.connected&&p.hp>0&&now>=p.safeUntil;
export const THUNDER={reach:300,halfAngle:Math.PI/3,interval:500,hits:3};
const duration={meteor:IMPACT+300,thunder:THUNDER.interval*THUNDER.hits,aegis:8000,blink:6000,veil:15000,flight:15000,ammo:5000};
const point=p=>({x:p.x,y:p.y});
const permitted=(a,zone,p,x,y)=>a.fits(x,y)&&(!zone||!insideFogSafe(zone,p.x,p.y)||insideFogSafe(zone,x,y));
export function fieldWalk(a,zone,p,dx,dy,dt){
 if(!p.flying)return walkInArena(a,zone,p,dx,dy,p.hiddenWalk?dt*1.25:dt);
 const stride=dt*(a===TEAM_ARENA?TEAM_SPEED:SPEED)/Math.max(1,Math.hypot(dx,dy));
 const clamp=(x,max)=>Math.max(CELL,Math.min(max-CELL,x));
 const x=clamp(p.x+dx*stride,a.width),y=clamp(p.y+dy*stride/FLAT,a.height);
 if(!zone||!insideFogSafe(zone,p.x,p.y)||insideFogSafe(zone,x,y)){p.x=x;p.y=y;}
}
function land(room,p){
 const {arena:a,zone}=room;
 if(permitted(a,zone,p,p.x,p.y))return;
 // Test actual character clearance, including props. Prefer the nearest dry footprint.
 for(let r=4;r<500;r+=4)for(let i=0;i<48;i++){
  const angle=i*Math.PI/24,x=p.x+r*Math.cos(angle),y=p.y+r*Math.sin(angle)/FLAT;
  if(permitted(a,zone,p,x,y)){Object.assign(p,{x,y});return;}
 }
 Object.assign(p,p.takeoff);
}
function flash(room,kind,pos,now,ms,extra={}){
 room.fieldFx.push({kind,...point(pos),at:now,end:now+ms,...extra});
}
export function endSkill(room,p,now){
 if(p.flying){
  land(room,p);p.warp++;delete p.takeoff;
  flash(room,'flight',p,now,460);
 }
 p.flying=p.hiddenWalk=false;p.activeUntil=0;delete p.healTick;delete p.nextRoundAt;delete p.thunderAngle;delete p.thunderHit;
}
export function blink(room,p){
 const dx=p.faceX||0,dy=p.faceY||0,len=Math.hypot(dx,dy)||1;
 for(let r=800;r>=4;r-=4){
  const x=p.x+dx*r/len,y=p.y+(dx||dy?dy:1)*r/len/FLAT;
  if(permitted(room.arena,room.zone,p,x,y))return {x,y};
 }
}
export function cast(room,p,m,now){
 const kind=skillOf(p);
 if(!kind||!p.connected||p.phase!=='walk'||p.repair||p.recallEndsAt||p.hp<=0)return;
 if(p.flying){pulseHeals(room,p,now);endSkill(room,p,now);return;}
 if(now<p.skillReady)return;
 if(kind==='thunder'){
  // Lock the facing on cast. Re-evaluate enemy positions on each blade contact.
  p.thunderAngle=Math.atan2(p.faceY||0,p.faceX||0);
  if(!p.faceX&&!p.faceY)p.thunderAngle=Math.PI/2;
  p.thunderHit=0;
  delete p.siege;delete p.infantryStrike;
 }else if(kind==='meteor'){
  if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.x<0||m.x>room.arena.width||m.y<0||m.y>room.arena.height||!inSight(p,m))return;
  room.meteors.push({...point(m),owner:p,due:now+IMPACT});
  // The hex crater fades at 3.80 s, 2.38 s after contact. Damage is still a single hit.
  flash(room,kind,m,now,IMPACT+2380,{impactAt:now+IMPACT});
 }else if(kind==='blink'){
  const dest=blink(room,p);
  if(!dest)return;
  flash(room,'blink',p,now,440);Object.assign(p,dest);p.warp++;
  delete p.infantryStrike;delete p.siege;
  flash(room,'blink',p,now,520);
 }else if(kind==='mine'){
  const own=room.mines.filter(q=>q.owner===p);
  if(own.length>=2)room.mines.splice(room.mines.indexOf(own[0]),1);
  room.mines.push({...point(p),owner:p});
 }else{
  if(kind==='veil'){p.hiddenWalk=true;delete p.siege;delete p.infantryStrike;}
  if(kind==='flight'){p.takeoff=point(p);p.flying=true;delete p.siege;delete p.infantryStrike;}
  if(kind==='ammo')p.nextRoundAt=now;
  flash(room,kind,p,now,470,{owner:p.id});
 }
 if(kind==='flight'||kind==='blink')p.healTick=now+1000;
 p.activeUntil=duration[kind]?now+duration[kind]:0;p.skillReady=now+COOLDOWN;
}
// Applies only to field skills, turret bolts and traps. Existing passive
// reductions have already been applied by their respective damage sources.
export function guarded(p,raw,now){
 if(skillOf(p)!=='aegis'||p.activeUntil<=now||!p.activeUntil)return raw;
 p.guardAt=now;
 return raw*.5;
}
function thunder(room,p,now){
 const {interval,hits,reach,halfAngle}=THUNDER;
 const start=p.activeUntil-interval*hits;
 while(p.thunderHit<hits&&now>=start+interval*(p.thunderHit+.5)&&room.phase==='match'){
  const at=start+interval*(p.thunderHit+.5);
  const angle=p.thunderAngle,cos=Math.cos(angle),sin=Math.sin(angle);
  const within=q=>{
   const d=distance(p,q);
   return hostile(room,p,q)&&d<=reach&&
    (q.x-p.x)*cos+(q.y-p.y)*FLAT*sin>=Math.cos(halfAngle)*d-1e-7&&room.arena.clearPath(p,q);
  };
  flash(room,'thunder',p,at,320,{angle,hit:p.thunderHit++,owner:p.id});
  for(const q of room.players)if(walking(q,now)&&within(q)){
   hurt(room,p,q,q.maxHp*.12,now);
   flash(room,'shock',q,at,285);
  }
  for(const q of room.infantry)if(q.hp>0&&within(q)){
   hitSoldier(p,q,q.maxHp*.15);
   flash(room,'shock',q,at,285);
  }
  for(const beast of room.shadows||[]){
   if(beast.phase!=='walk'||beast.boss||!(beast.hp>0)||!within(beast))continue;
   beast.hp=Math.max(0,beast.hp-beast.maxHp*.15);
   flash(room,'shock',beast,at,285);
   if(!beast.hp)room.defeatFieldBeast(p,beast,now);
  }
  if(room.solo)room.checkScore(now);
 }
}
// The last hit earns the same infantry reward for basic attacks and skills.
const INFANTRY_KILL_POINTS=5;
export function hitSoldier(p,soldier,damage){
 if(soldier.hp<=0)return;
 soldier.hp=Math.max(0,soldier.hp-damage);
 if(!soldier.hp)p.earned+=INFANTRY_KILL_POINTS;
}
function hurt(room,p,q,amount,now){
 room.hitWalker(q,guarded(q,amount,now),now,null,p);
}
function blast(room,p,at,kind,now){
 const meteor=kind==='meteor',mine=kind==='mine',radius=meteor?175:100;
 const hit=q=>hostile(room,p,q)&&distance(at,q)<=radius;
 for(const q of room.players){
  if(walking(q,now)&&hit(q)&&(!mine||!q.flying))hurt(room,p,q,q.maxHp*(meteor?.25:mine?.4:.05),now);
 }
 for(const u of room.infantry){
  if(u.hp<=0||!hit(u))continue;
  hitSoldier(p,u,meteor?u.maxHp*.5:mine?u.maxHp*.75:3+Math.floor(p.earned/75));
 }
 if(room.solo)room.checkScore(now);
 if(!mine){
  const targets=room.bases.filter(b=>hit(b)&&canRaidBase(p.side,b,room.bases));
  for(const b of targets){
   const dmg=meteor?b.maxHp*.25:1.25*(BASE_ATTACK_HP+Math.floor(p.earned/75));
   b.lastSkillHit=now;
   room.hitBase(b,p,dmg,now,meteor);
   if(room.phase!=='match')break;
  }
 }
}
// Ticks use the match clock, including an exact final second before landing.
function heal(unit,rate,now){
 if(unit.hp<=0||unit.hp>=unit.maxHp)return;
 unit.hp=Math.min(unit.maxHp,unit.hp+unit.maxHp*rate);
 unit.healUntil=now+750;
}
function pulseHeals(room,p,now){
 if(!p.healTick||!p.connected||p.phase!=='walk'||p.hp<=0)return;
 while(p.healTick<=now&&p.healTick<=p.activeUntil){
  p.healTick+=1000;
  if(p.flying){heal(p,.02,now);continue;}
  heal(p,.10,now);
  if(room.solo)continue;
  const close=q=>q.side===p.side&&distance(p,q)<=100;
  for(const q of room.players)if(q!==p&&q.connected&&q.phase==='walk'&&close(q))heal(q,.10,now);
  for(const q of room.infantry)if(close(q))heal(q,.10,now);
 }
}
export function ambush(room,a,b,now){
 const attackers=[a,b].filter(p=>p.hiddenWalk&&p.activeUntil>now);
 for(const p of attackers){
  const target=p===a?b:a;
  endSkill(room,p,now);
  hurt(room,p,target,target.maxHp*.25,now);
  room.note(p.name+' ซุ่มโจมตี '+target.name,now);
 }
 if(attackers.length&&room.solo)room.checkScore(now);
}
export function updateSkills(room,now){
 room.fieldFx=room.fieldFx.filter(f=>f.end>now);
 for(const p of room.players){
  if(!p.activeUntil)continue;
  pulseHeals(room,p,now);
  if(p.connected&&p.phase==='walk'&&p.thunderHit!=null)thunder(room,p,now);
  if(now>=p.activeUntil||!p.connected||p.phase!=='walk')endSkill(room,p,now);
 }
 room.meteors=room.meteors.filter(m=>{
  if(now<m.due)return true;
  if(room.phase==='match')blast(room,m.owner,m,'meteor',now);
  return false;
 });
 if(room.phase!=='match')return;
 room.mines=room.mines.filter(m=>{
  if(room.phase!=='match')return true;
  if(m.owner.retired)return false;
  const steps=q=>hostile(room,m.owner,q)&&distance(m,q)<=32;
  if(!room.players.some(q=>walking(q,now)&&!q.flying&&steps(q))&&!room.infantry.some(q=>q.hp>0&&steps(q)))return true;
  flash(room,'detonate',m,now,400);blast(room,m.owner,m,'mine',now);return false;
 });
 for(const p of room.players){
  if(room.phase!=='match'||skillOf(p)!=='ammo'||!p.activeUntil||!walking(p,now)||p.repair||p.recallEndsAt||now<p.nextRoundAt)continue;
  const valid=q=>hostile(room,p,q)&&q.hp>0&&distance(p,q)<=siegeProfile(p).range+150&&room.arena.clearPath(p,q)&&room.arena.canSeeOpponent(p,q);
  const nearest=list=>list.filter(valid).sort((a,b)=>distance(p,a)-distance(p,b))[0];
  const aim=nearest(room.bases.filter(b=>canRaidBase(p.side,b,room.bases)))||nearest(room.infantry)||nearest(room.players.filter(q=>walking(q,now)&&!q.hiddenWalk));
  if(!aim)continue;
  if(room.bases.includes(aim)){
   room.earn(p,1);
   room.score[aim.side]=Math.max(0,room.score[aim.side]-1);
  }
  if(aim.infantry){
   p.infantryAttackTime=(p.infantryAttackTime??0)+BASE_ATTACK_MS;
   if(p.infantryAttackTime>=4000){p.earned++;p.infantryAttackTime-=4000;}
  }
  flash(room,'shell',aim,now,610,{sx:p.x,sy:p.y,owner:p.id});
  room.baseEffect('gunner',aim,p,now-235,500);
  Object.assign(room.baseEffects.at(-1),{explosive:true,targetInfantry:point(aim)});
  p.nextRoundAt=now+BASE_ATTACK_MS;
  blast(room,p,aim,'shell',now);
 }
}
export function skillView(room,viewer,now){
 const friendly=q=>!hostile(room,viewer,q);
 return {mines:room.mines.filter(m=>(friendly(m.owner)||viewer.flying)&&inSight(viewer,m)).map(m=>friendly(m.owner)?point(m):{...point(m),enemy:true}),
  fieldFx:room.fieldFx.filter(f=>f.end>now&&inSight(viewer,f)&&
   (f.kind!=='veil'||room.players.some(p=>p.id===f.owner&&friendly(p))))};
}
