import {openArenaBoard,TURN_LIMIT,beatMs,MAX_PLAYBACK_SPEED} from './hex-combat.mjs?v=field-127-rows8';
import '../../content/beast-names.js';
import '../hemant-walk-demo/war-engine.generated.js?v=colosseum-lab-1';
import rareArt from './rare-art.mjs';
import {personalCombatBonus} from './arena.mjs';
const core=globalThis.SoulbeastColosseumEngine();
function nextBeat(b,now,previousTurn){
 const {offsets,duration}=b.board.pace;
 b.openAt=now;
 // Live effects or a late server tick can move us off the forecast. Give each played turn its full slot.
 const earliest=b.turns?now+Math.ceil(beatMs(previousTurn)/MAX_PLAYBACK_SPEED):now;
 b.deadline=Math.max(earliest,b.startedAt+(offsets[b.turns]??(duration-1800)));
}
function finishCombat(b,now){
 b.finished=true;b.cur=null;b.deadline=0;
 b.releasedAt=Math.max(now+1750,b.startedAt+b.board.pace.duration);
}
const BASE_AURA_STATS=['patk','matk','pdef','mdef'];
const units=b=>[...b.allies,...b.enemies];
const find=(b,id)=>units(b).find(u=>u.id===id);
const statIcons={
 patk:['⚔','พลังโจมตีกายภาพ'],matk:['⚚','พลังโจมตีเวท'],pdef:['⬟','ป้องกันกายภาพ'],mdef:['◇','ป้องกันเวท'],
 acc:['⊕','แม่นยำ'],crit:['✦','คริติคอล'],eva:['➶','หลบหลีก'],spd:['➟','ความเร็ว'],
};
const passiveIcons={thorns2:9,reflect50:9,counter50:9,omni:10,poisonTouch2:11,mpsave:12,regen:13,guardian:14,class10_parry:22};
const formIcons={wolf:15,bear:16,hawk:17,treant:18,saber:19,gdragon:20,moon:21};
const dotIcons={'พายุไฟ':6,'วังน้ำวน':7,'บีบรัด':8};
function battleBadges(u){
 const badges=[];
 const add=(icon,label)=>badges.push({icon,label});
 if(u.taunt>0)add(0,`ยั่วยุ · เหลือ ${u.taunt} เทิร์น`);
 if(u.charging){
  const name=core.skill(u.charging.id)?.n;
  add(1,name?'กำลังชาร์จ · '+name:'กำลังชาร์จ');
 }
 if(u.charge>1)add(2,'พลังโจมตีครั้งถัดไป ×'+u.charge);
 if(u.immune==='p')add(3,'ป้องกันกายภาพ 100%');
 if(u.immune==='m')add(4,'ป้องกันเวท 100%');
 if(u.enchant)add(5,'ประทับธาตุอาวุธ · '+(core.elementName(u.enchant)||u.enchant));
 if(u.class10Barrier>0)add(3,'บาเรียเวท · ป้องกันได้ 1 ท่า');
 if(u.elementalBarrierHits>0)add('🛡'+u.elementalBarrierHits,'บาเรียธาตุ · ลดดาเมจบอส 50% เหลือ '+u.elementalBarrierHits+' ฮิต');
 if(u.archerVeil>0)add(14,'ล่องหน · ลดดาเมจท่าเดี่ยวแรก 50%');
 if(u.form&&Object.hasOwn(formIcons,u.form))add(formIcons[u.form],core.formName(u.form));
 if(u.summonLife>0)add(23,`อสูรอัญเชิญชั่วคราว · เหลือ ${u.summonLife} เทิร์น`);
 for(const dot of u.dots||[])if(dot.turns>0)add(dotIcons[dot.n]??'☄',`${dot.n} · เหลือ ${dot.turns} เทิร์น`);
 const stats=new Map(),passives=new Map();
 for(const buff of u.buffs||[]){
  if(buff.tn<=0)continue;
  if(buff.pas)passives.set(buff.pas,Math.max(passives.get(buff.pas)||0,buff.tn));
  if(Object.hasOwn(statIcons,buff.st))stats.set(buff.st,(stats.get(buff.st)||0)+buff.amt);
 }
 for(const [id,turns] of passives)add(passiveIcons[id]??'✦',`${core.passiveName(id)||id} · เหลือ ${turns} เทิร์น`);
 for(const [id,amount] of stats){
  if(!amount)continue;
  const [icon,label]=statIcons[id],up=amount>0;
  badges.push({icon:icon+(up?'↑':'↓'),label:label+(up?'เพิ่มขึ้น':'ลดลง')+' '+Math.round(Math.abs(amount)*100)+'%',down:!up});
 }
 return badges;
}
export const rareSpecies=core.rareBeasts().filter(id=>Object.hasOwn(rareArt,id));
export const careerInfo=cls=>core.career(cls);
export function botCareer(cls,level,variant){
 const base=careerInfo(cls)?.base||'swordsman';
 if(level<=25)return base;
 const branches=core.childrenOf(base);
 if(!branches.length)return base;
 const branch=branches[variant%branches.length];
 if(level<=40)return branch;
 const final=core.childrenOf(branch);
 return final[variant%Math.max(1,final.length)]||branch;
}
const botClasses=core.baseCareers();
const botBeasts=core.botBeasts();
const sample=(list,random)=>list[Math.floor(random()*list.length)];
export function botLoadout(name,lv,others,random){
 const baseUsed=new Set(others.map(p=>p.baseCls));
 const unusedClasses=botClasses.filter(cls=>!baseUsed.has(cls));
 const base=sample(unusedClasses.length?unusedClasses:botClasses,random);
 const cls=botCareer(base,lv,Math.floor(random()*144)),gender=random()<.5?'male':'female';
 const usedBeasts=new Set(others.flatMap(p=>p.bot.loadout.pets.map(pet=>pet.sp)));
 const pool=botBeasts.filter(sp=>!usedBeasts.has(sp));
 const pets=[];
 for(let i=0;i<core.petLimit(cls);i++){
  const options=(pool.length?pool:botBeasts).filter(sp=>!pets.some(pet=>pet.sp===sp));
  const sp=sample(options.length?options:botBeasts.filter(id=>!pets.some(pet=>pet.sp===id)),random);
  pets.push({uid:i+1,sp,lv,pts:{hp:lv-1,spd:lv-1}});
 }
 const party=pets.map(pet=>pet.uid);
 const pts={hp:lv-1,patk:lv-1,matk:lv-1,spd:lv-1};
 return {name,lv,cls,gender,eq:core.botEquipment(cls,lv,random),pts,pets,party,carried:party.slice()};
}
export function bossUnit(p){
 const u=core.shadow(p.sp,p.lv,0);
 const boosts={hp:3,mp:3,pdef:2,mdef:2,patk:2,matk:2,spd:1.25};
 for(const [stat,multiplier] of Object.entries(boosts))u.st[stat]=Math.round(u.st[stat]*multiplier);
 u.hp=Math.max(0,Math.min(u.st.hp,p.hp??u.st.hp));
 u.mp=Math.max(0,Math.min(u.st.mp,p.mp??u.st.mp));
 u.skills=u.skills.filter(id=>!core.skill(id)?.summon);
 return u;
}
export function demoProfile(p,seat){
 const profile=p.character||p.bot?.loadout;
 if(profile){
  const {team}=core.profile(structuredClone(profile),seat);
  if(['male','female'].includes(profile.gender))team[0].gender=profile.gender;
  return team;
 }
 const sp=careerInfo(p.cls)?.base==='summoner'?['kappa','griffin']:['kappa'];
 return core.profile({name:p.name,lv:p.lv,cls:p.cls,eq:core.gear(p.cls,p.lv),pts:{},pets:sp.map((s,i)=>({uid:i+1,sp:s,lv:p.lv,pts:{}})),party:sp.map((_,i)=>i+1)},seat).team;
}
export function syncCombatBonuses(b){
 for(const u of units(b)){
  const id=b.roster[u.owner];
  const aura=b.baseAuraOwners.get(id)||0;
  const owner=b.scoreOwners.get(id);
  const points=b.colosseumOwnerSlots?owner?.earned:owner?.points;
  const personal=u.kind==='player'?personalCombatBonus(points):0;
  u.baseAura=aura||undefined;
  u.personalPoints=u.kind==='player'?points:undefined;
  const multiplier=(1+aura/100)*(1+personal/100);
  const previous=u.colosseumStatMultiplier??1;
  if(multiplier===previous)continue;
  const factor=multiplier/previous;
  for(const stat of BASE_AURA_STATS)u.st[stat]*=factor;
  u.colosseumStatMultiplier=multiplier;
 }
}
export function shadowUnit(shadow,teamSiege){
 const u=core.shadow(shadow.sp,shadow.lv,0);
 if(teamSiege){
  for(const stat of ['hp','pdef','mdef'])u.st[stat]=Math.round(u.st[stat]*1.5);
  u.hp=u.st.hp;
 }
 return u;
}
export const ARENA_BOARD_ROWS=8;
export function makeCombat(id,teams,shadow,now,auraOwners=new Map(),teamSiege=false,boardRows=ARENA_BOARD_ROWS){
 const roster=teams.flat();
 const b={id,kind:shadow?'hunt':'pvp',round:0,turns:0,turn:0,cur:null,queue:[],deadline:0,
  teams:teams.map(t=>t.map(p=>p.id)),roster:roster.map(p=>p.id),botOwners:roster.map(p=>Boolean(p.bot)),beastId:shadow?.id,
  allies:[],enemies:[],log:[],fx:[],effects:[],fallen:[],finished:false,releasedAt:0,autoOwners:new Set(roster.map(p=>p.id)),autoVersion:0,
  colosseumOwnerSlots:teamSiege,baseAuraOwners:auraOwners,colosseumFalls:new Map(),
  scoreOwners:new Map(roster.map(p=>[p.id,p])),
  colosseumHuntBonus:new Set(teamSiege&&shadow?roster.flatMap((p,index)=>p.baseCls==='swordsman'?[index]:[]):[]),
  colosseumPvpCareers:teamSiege&&!shadow?roster.map(p=>p.baseCls):null};
 for(const [side,team] of teams.entries()) for(const p of team){
  const list=side?b.enemies:b.allies;
  for(const u of demoProfile(p,roster.indexOf(p))){
   u.side=side?'enemy':'ally';
   u.sealer=p.id;
   if(u.kind==='player'){
    const learned=core.learnedSkills(u.cls,u.lv);
    u.equipmentSkills=u.skills.filter(id=>!learned.includes(id));
    if(Number.isFinite(p.hp))u.hp=Math.max(1,Math.min(u.hp,p.hp));
    if(Number.isFinite(p.mp))u.mp=Math.max(0,Math.min(u.mp,p.mp));
    Object.assign(u.status,p.ailments);
   }else if(u.kind==='pet'){
    const vitals=p.petVitals?.get(u.uid);
    if(vitals){u.hp=Math.min(u.st.hp,vitals.hp);u.mp=Math.min(u.st.mp,vitals.mp);}
   }
   list.push(u);
  }
 }
 if(shadow){
  const u=shadow.boss?bossUnit(shadow):shadowUnit(shadow,teamSiege);
  if(!shadow.boss&&Number.isFinite(shadow.hp))u.hp=Math.max(1,Math.min(u.st.hp,shadow.hp));
  u.owner=-1;u.name=shadow.label;b.enemies.push(u);b.boss=!!shadow.boss;
 }
 syncCombatBonuses(b);
 for(const p of roster)if(auraOwners.has(p.id))b.log.push(`◆ ${p.name} · ออร่าฐาน โจมตีและป้องกัน +${auraOwners.get(p.id)}%`);
 b.board=openArenaBoard(b,teams,boardRows);
 const actor=b.board.game.H.current(b.board.game.state);
 b.cur=actor.nativeId;b.round=1;b.turn=1;b.startedAt=now;nextBeat(b,now);
 return b;
}
function checkEnd(b,now){
 for(const hero of units(b).filter(u=>u.kind==='player'&&u.hp<=0&&!b.fallen.includes(u.sealer))){
  const pets=units(b).filter(u=>u.owner===hero.owner&&u!==hero&&u.hp>0);
  if(pets.length){for(const pet of pets)pet.pendingOwnerLoss=hero.id;continue;}
  b.fallen.push(hero.sealer);
 }
 for(const pet of units(b))if(pet.pendingOwnerLoss&&find(b,pet.pendingOwnerLoss)?.hp>0){delete pet.pendingOwnerLoss;delete pet.rescueStarted;}
 const alive=t=>t.some(u=>u.hp>0&&(u.pendingOwnerLoss||['player','beast'].includes(u.kind)));
 if(!alive(b.allies)||!alive(b.enemies)||b.turns>=TURN_LIMIT){
  finishCombat(b,now);
  b.winningSide=alive(b.allies)===alive(b.enemies)?null:alive(b.allies)?0:1;
  b.log.push(!alive(b.allies)&&!alive(b.enemies)?'ทั้งสองฝั่งล้มลง':!alive(b.allies)?'ฝั่งขวาชนะ':!alive(b.enemies)?'ฝั่งซ้ายชนะ':'ครบจำนวนเทิร์น การต่อสู้จบลง');
  return true;
 }
 return false;
}
export function settleCombat(b,now){
 if(!b.finished)checkEnd(b,now);
}
// Older clients can still submit this message. Arena combat always stays automatic.
export function setCombatAuto(){return false;}
export function combatAction(){return false;}
export function advanceCombat(b,now){
 if(b.finished||now<b.deadline)return;
 const board=b.board,{H,state}=board.game;
 const turn=board.step();b.turns++;b.turn++;
 const actor=turn?.actor,action=turn?.action;
 if(action){
   const skill=H.presentation(actor,action.id),native=board.native.get(actor.nativeId);
   const target=state.units.find(v=>v.id===action.target);
   b.last={actor:native?.id||actor.id,target:target?.nativeId,skill:skill.name,skillId:action.id,n:(b.last?.n||0)+1};
   b.log.push(actor.name+' ใช้ '+skill.name);b.log=b.log.slice(-18);
 }
 b.fx=[];b.effects=[];b.round=state.round;
 if(checkEnd(b,now))return;
 if(state.winner!==null){finishCombat(b,now);b.winningSide=state.winner;return;}
 b.cur=H.current(state).nativeId||H.current(state).id;nextBeat(b,now,turn);
}
export function combatView(b,player){
 core.bind(b);
 const auto=b.autoOwners.has(player);
 const commands=[];
 const show=u=>({id:u.id,owner:u.owner,name:u.name,kind:u.kind,cls:u.cls,baseCls:careerInfo(u.cls)?.base,sp:u.sp,lv:u.lv,hp:u.hp,mp:u.mp,maxHp:u.st.hp,maxMp:u.st.mp,
  pendingOwnerLoss:u.pendingOwnerLoss,gender:u.gender,evo:u.evo,form:u.form,types:u.types,statuses:Object.keys(u.status||{}),badges:battleBadges(u),baseAura:u.baseAura,personalPoints:u.personalPoints});
 return {id:b.id,hex:{rules:'colosseum-lab-v1',input:b.board.input,speed:b.board.pace.speed,winningSide:b.winningSide,turns:b.turns,patches:b.board.patches},teams:b.teams,roster:b.roster,allies:b.allies.map(show),enemies:b.enemies.map(show),commands,boss:b.boss,
  round:b.round,turn:b.turn,cur:b.cur,deadline:b.deadline,openAt:b.openAt,finished:b.finished,last:b.last,auto,
  fx:b.fx,effects:b.effects,log:b.log.slice(-5)};
}
