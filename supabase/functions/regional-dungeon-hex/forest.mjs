import {partyLab} from '../soulbeast-dungeon-party/party-lab.mjs';
import {bossFor} from './forest-bosses.mjs';
const artByForm=new Map(Object.entries(partyLab.H.legacy.actors).filter(([,a])=>a.species).map(([id,a])=>[a.species+'/'+a.stage,id]));
import {zones} from './forest-species.mjs';
import {encounter,stream} from './forest-forks.mjs';

const order=[7,1,2,3,4,5,6,8];
const bands=[['thief','gunner','swordsman','gladiator','archer'],['rogue','assassin','marksman','berserker','ranger'],['masterthief','ninja','ronin','gunsaint','warlord']];
const binding=[['gargoyle','golem','cerberus','obsidian_scarab'],['wisp','jiangshi','jorogumo','frost_lich','vampire_queen'],['dragon','nue','wendigo','fallen_seraph','abyss_emperor']];
const attributes=['hp','patk','matk','pdef','mdef'];
export function forestNumber(key){return /^forest[1-8]$/.test(key)?Number(key.at(-1)):0}
export function access(player,zone){
 if(!zones[zone]||!order.slice(0,order.indexOf(zone)).every(id=>player.forestClears?.[id]>0))throw Error('forest_locked');
}
export function nextScene(scene,side,cleared){
 if(![0,1].includes(side)||scene===22||scene!==0&&!cleared[scene])throw Error('forest_path_locked');
 const depth=Math.floor(scene/2)+1;
 return depth>10?22:depth*2+side;
}
// All clients in a branch get the same encounter. Neither stats nor species come from the client.
export function describe(room,zone,scene,catalog,sites=true,run=null){
 const z=zones[zone];
 if(!scene)return {scene,kind:'entrance',depth:0};
 const depth=Math.floor(scene/2);

 let state=17;
 for(const ch of room+'/'+zone+'/'+scene)state=(Math.imul(state,31)+ch.charCodeAt(0))>>>0;
 const roll=sites?stream(room+'/'+zone+'/foes/'+scene):()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 if(depth===11)return {scene,kind:'boss',depth,seed:state};
 const pick=a=>a[Math.floor(roll()*a.length)];
 const [min,max]=z.levels;
 // Rooms already in progress keep their original encounters, including pending invitations.
 const site=sites?encounter(room,zone,scene,run):{};
 const kind=sites?site.kind:depth===1?'shadow':pick(['shadow','shadow','shadow','camp','stranger']);
 if(kind==='site'&&site.place!=='stranger')return {scene,depth,kind,...site};
 const lv=min+Math.floor(roll()*(max-min+1));
 if(kind!=='shadow'){
  const tier=lv>=40?2:lv>=25?1:0;
  const pool=kind==='camp'?bands[tier]:catalog.classes.filter(c=>c.tier===tier).map(c=>c.id);
  return {scene,depth,kind,...site,lv,humans:Array.from({length:3},()=>({cls:pick(pool),gender:roll()<.5?'male':'female'})),
   pets:Array.from({length:3},()=>pick(z.normal))};
 }
 const r=roll()*100,stage=depth<=3?0:depth<=6?1:2;
 const thresholds=zone===8?[[10,100],[0,0,100],[0,0,50,95,100]][stage]:zone===7?[65,93,97,99,100]:[45,78,92,97,100];
 const count=site.count||thresholds.findIndex(x=>x>r)+1;
 const pack=Array.from({length:count},()=>{
  const sp=site.rare?pick([...z.rare,...catalog.forest.mistRare.filter(([,id])=>id===zone).map(([id])=>id)]):
   site.guard?pick(z.normal):zone===8?pick(binding[stage]):pick(z.rare.length&&roll()<.05?z.rare:z.normal);
  const lv=Math.min(60,site.rare&&zone===8?55+Math.floor(roll()*6):site.rare?max+Math.floor(roll()*3):site.guard?max+1:min+Math.floor(roll()*Math.max(1,max-min+1-Math.min(2,count-1))));
  return {sp,lv,evo:(catalog.species[sp].ev||[]).filter(([level])=>lv>=level).length};
 });
 if(site.legend)site.legendary={sp:pick(catalog.forest.mistLegend),lv:40+Math.floor(roll()*21)};
 return {scene,depth,kind,...site,pack};
}
function boost(unit,factor,keys=attributes){
 for(const key of keys)unit.st[key]=Math.round(unit.st[key]*factor);
 unit.hp=unit.st.hp;unit.mp=unit.st.mp;
 return unit;
}
export function forestEnemies(engine,catalog,zone,plan,size){
 if(!Number.isInteger(size)||size<1||size>3)throw Error('party_size');
 const multiplier=[0,1,1.8,2.5][size],z=zones[zone],units=[];
 const beast=(sp,level)=>engine.beast(sp,level,'wild'+units.length);
 if(plan.kind==='camp'||plan.kind==='stranger'){
  const traveler=plan.kind==='stranger';
  for(const human of plan.humans.slice(0,size)){
   const u=engine.human(human.cls,plan.lv,'human'+units.length);
   u.gender=human.gender;u.name=traveler?'นักผจญภัยปริศนา':'โจรป่า';
   units.push(traveler?boost(u,1.1,[...attributes,'spd']):u);
  }
  const cap=catalog.classes.find(c=>c.id===plan.humans[0].cls).capacity;
  for(const sp of plan.pets.slice(0,cap)){
   const unit=beast(sp,plan.lv);
   units.push(Object.assign(unit,{kind:'npcpet',owner:units[0].id,noseal:true}));
  }
 }else if(plan.kind==='shadow'){
  for(const {sp,lv} of plan.pack){
   const unit=beast(sp,lv);
   if(plan.rare)unit.rare=true;
   if(plan.guard)unit.name='ผู้เฝ้า'+unit.name;
   units.push(unit);
  }
 }else if(plan.kind==='boss'){
  let seed=plan.seed??1;
  const boss=bossFor(zone,()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
  const leaders=boss.partner?[boss,{...boss,...boss.partner}]:boss.pair?[boss,boss]:[boss];
  function add(spec,chief){
   const art=partyLab.H.legacy.actors[spec.id];
   if(spec.commander){
    units.push(Object.assign(engine.human(spec.id.replace(/-male$/,''),spec.level,'general'+units.length),{name:'แม่ทัพปีศาจ',gender:'male'}));
    return;
   }
   const unit=engine.beast(art.species,spec.level,'wild'+units.length,art.stage);
   if(chief)Object.assign(unit,{boss:true,dungeonBoss:true,name:spec.name,forestProfile:spec});
   else unit.bossHelper=true;
   unit.noseal=true;
   units.push(unit);
  }
  for(const leader of leaders)add(leader,true);
  for(const helper of boss.helpers)add(helper,false);
  if(boss.equalLevelHelper)add(boss.equalLevelHelper,false);
 }else throw Error('bad_contact');
 for(const unit of units)if(unit.sp){
  const art=artByForm.get(unit.sp+'/'+unit.evo);
  Object.assign(unit.st,partyLab.forestStats(art,unit.lv,unit.forestProfile));
  unit.forestStats=true;
  delete unit.forestProfile;
  boost(unit,multiplier);
 }
 return units;
}
// Solo surrender uses the active party. A defeat uses each owner's deployed
// pets (including those switched out), even if the other players survived.
export function forestLoss(engine,member,run,kind,random=Math.random){
 const p=member.save.P,bandit=!!run&&(kind==='camp'||kind==='stranger');
 const used=new Set(run?[...run.battle.allies,...(run.battle.retiredUnits||[])]
  .filter(u=>u.kind==='pet'&&u.ownerCode===member.code&&!u.temporary).map(u=>u.uid):p.party||[]);
 function loseExp(unit){
  const need=Math.floor(18*Math.pow(unit.lv,1.6)*(1+Math.max(0,unit.lv-20)*.03));
  const lost=Math.min(unit.exp||0,Math.floor(need*(bandit?.15:.08)));
  unit.exp=(unit.exp||0)-lost;
  return lost;
 }
 const gold=Math.max(0,Math.floor((p.gold||0)*(bandit?.25:.1)));
 p.gold=(p.gold||0)-gold;
 const receipt={defeat:!!run,gold,exp:loseExp(p)};
 for(const pet of p.pets||[])if(used.has(pet.uid))loseExp(pet);
 if(bandit){
  const pick=list=>list[Math.floor(random()*list.length)];
  const reserve=(p.pets||[]).filter(pet=>p.carried?.includes(pet.uid)&&!used.has(pet.uid)&&!p.party?.includes(pet.uid));
  if(reserve.length&&random()<.4){
   const v=pick(reserve),sp=engine.catalog().species[v.sp];
   p.pets=p.pets.filter(pet=>pet.uid!==v.uid);
   p.carried=p.carried.filter(id=>id!==v.uid);
   receipt.pet={name:sp?.ev?.[v.form-1]?.[1]||sp?.n||v.sp,level:v.lv};
  }
  const keys=Object.keys(p.items||{}).filter(k=>p.items[k]>0);
  if(keys.length){
   const id=pick(keys),count=Math.ceil(p.items[id]/2);
   p.items[id]-=count;
   receipt.item={name:engine.lootCatalog().items.find(item=>item.id===id)?.name||id,count};
  }
 }
 Object.assign(member,engine.recover(p));
 return receipt;
}
export function recordBossClear(team,run,zone){
 if(run.result!=='win'||run.kind!=='boss')return;
 for(const m of team.members)if(m.hp>0&&run.participants.includes(m.code)){
  const p=m.save.P;
  p.forestClears??={};p.forestClears[zone]=(p.forestClears[zone]||0)+1;
 }
}
