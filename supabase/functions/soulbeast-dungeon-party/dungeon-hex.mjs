import {openEncounter} from '../../../battle-ui-v1/live-encounter.mjs';
import {makeRaidRules,raidActors} from '../../../battle-ui-v1/world-raid-v1.mjs';

const artByForm=new Map(Object.entries(raidActors).filter(([,a])=>a.species).map(([id,a])=>[a.species+'/'+a.stage,id]));
export function dungeonFormation(count,saved,units){
 const rows=6/count,used=new Set(),spots=[];
 function take(i,p){
  if(!p||!Number.isInteger(p.row)||p.row<0||p.row>=rows||!Number.isInteger(p.depth)||p.depth<0||p.depth>2)return false;
  const k=p.row*3+p.depth;if(used.has(k))return false;
  used.add(k);spots[i]={row:p.row,depth:p.depth};return true;
 }
 units.forEach((u,i)=>take(i,saved?.[count]?.[u.kind==='player'?'hero':u.uid]));
 for(let i=0;i<units.length;i++){
  if(spots[i]||take(i,{row:(Math.floor((rows-1)/2)+i)%rows,depth:i?2:1}))continue;
  for(let n=0;n<rows*3;n++)if(take(i,{row:Math.floor(n/3),depth:n%3}))break;
  if(!spots[i])throw Error('formation_full');
 }
 return spots;
}
function model(u){
 const art=u.cls&&!u.sp?u.cls+'-'+(u.gender||'male'):artByForm.get(u.sp+'/'+(u.evo||0));
 if(!raidActors[art])throw Error('missing_dungeon_actor '+u.id+' '+(u.cls||u.sp));
 return {art,types:u.types,id:u.id,name:u.name,level:u.lv,hp:u.hp,maxHp:u.st.hp,mp:u.mp,maxMp:u.st.mp,speed:u.st.spd,
  attack:Math.max(u.st.patk,u.st.matk),defense:(u.st.pdef+u.st.mdef)/2,crit:u.st.crit??5,
  deadly:u.pas?.includes('deadly'),noCritical:u.pas?.includes('nocrit')};
}
const serialKeys=['units','order','round','cursor','scene','props','terrainRolled','terrainVersion','teamLimit','spent','afterSkill','bonusSteps','winner','justHid','tauntSequence','supplyResult'];
function pack(s){
 const out=Object.fromEntries(serialKeys.filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));
 return JSON.parse(JSON.stringify(out,(_,v)=>v instanceof Set?[...v]:v));
}
export function unpackDungeon(data){
 const s=structuredClone(data);
 const restore=u=>{for(const k of ['usedOnce','attackers','previousAttackers'])if(u[k])u[k]=new Set(u[k]);for(const v of u.reserve||[])restore(v);};
 s.units.forEach(restore);s.blocked=new Map();
 for(const prop of s.props)for(const p of prop.parts)s.blocked.set(p.q+','+p.r,prop);
 return s;
}
function seedFor(run,revision){
 let seed=2166136261;
 for(const ch of run.id+'/'+revision)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
 return seed>>>0;
}
export function startDungeonHex(run,members,formations,engine){
 const b=run.battle;
 const sides=[members.map(m=>{
  const us=b.allies.filter(u=>u.ownerCode===m.code);
  return {units:us.map(model),spots:dungeonFormation(members.length,formations?.[m.code]||m.save.P.hexFormations,us)};
 }),[{units:b.enemies.map(model),spots:b.enemies.every(u=>u.regionalStart)?b.enemies.map(u=>u.regionalStart):dungeonFormation(1,null,b.enemies)}]];
 const {state:s,H}=openEncounter({version:4,seed:seedFor(run,0),sides});
 const all=[...b.allies,...b.enemies];
 for(const u of s.units){
  const n=all.find(n=>n.id===u.nativeId);
  u.status={...n.status};u.ownerCode=n.ownerCode;
  if(n.boss||n.dungeonBoss){
   u.size=3;u.dungeonBoss=true;
   const spot=H.cells.filter(p=>H.footprint(u,p).every(q=>H.inside(q)&&!s.units.some(other=>other!==u&&H.key(other.pos)===H.key(q)))).sort((a,b)=>H.distance(a,u.pos)-H.distance(b,u.pos))[0];
   if(!spot)throw Error('boss_formation_full');u.pos=spot;
  }
  if(n.bossHelper)u.dungeonMinion=true;
  if(n.boss||n.bossHelper)for(const id of n.skills||[]){
   const key=id==='attack'?'slash':H.skills['original_'+id]?'original_'+id:id;
   if(H.skills[key]&&!u.kit.includes(key))u.kit.push(key);
  }
  if(n.kind==='player'){
   const raw=members.find(m=>m.code===n.ownerCode).save.P;
   u.bag=Object.fromEntries(Object.entries(raw.items||{}).filter(([id,n])=>H.legacy.supplies[id]&&n>0));
   const deployed=new Set(b.allies.filter(v=>v.ownerCode===n.ownerCode).map(v=>v.uid));
   for(const pet of raw.pets||[]){
    if(!raw.carried?.includes(pet.uid)||deployed.has(pet.uid)||!pet.hp)continue;
    const native=engine.team({...raw,party:[pet.uid]},n.ownerCode,0).team.find(v=>v.uid===pet.uid);
    if(!native)continue;
    const unit=model(native),fresh=H.create('custom',false,[[{id:unit.art,level:unit.level,start:[0,0]}],[{id:unit.art,level:unit.level,start:[0,0]}]]).units[0];
    Object.assign(fresh,{id:u.id+'-reserve-'+pet.uid,nativeId:n.id+'_reserve_'+pet.uid,uid:pet.uid,name:unit.name,ownerCode:n.ownerCode,owner:u.id,hp:unit.hp,max:unit.maxHp,mp:unit.mp,maxMp:unit.maxMp,speed:unit.speed,strength:Math.max(.2,unit.attack/48),defense:1+unit.defense/160,status:{...native.status}});
    u.reserve.push(fresh);(b.hexReserves??=[]).push({...native,id:fresh.nativeId});
   }
  }else if(n.uid!==undefined)u.uid=n.uid;
 }
 s.order.push(...s.units.filter(v=>!s.order.includes(v.id)).map(v=>v.id));
 H.placeObstacles(s);
 run.hex={version:1,revision:0,state:pack(s)};
}
function illegal(){throw Error('invalid_hex_command');}
export function dungeonAutoTurn(room,unit,owner){
 return !!room.autoPlayers?.[owner] || !!(room.autoPets?.[owner] && unit && raidActors[unit.characterId]?.species);
}
export function dungeonStep(room,run,engine,command){
 const x=run.hex,b=run.battle,H=makeRaidRules(seedFor(run,x.revision+1),4),s=unpackDungeon(x.state);
 const round=s.round,actor=H.current(s),owner=actor.ownerCode||s.units.find(v=>v.id===actor.owner)?.ownerCode;
 const manual=!actor.team&&owner&&!dungeonAutoTurn(room,actor,owner);
 const wait=()=>({actor:actor.id,ownerCode:owner,turn:x.revision,choices:[]});
 if(manual&&!command)return {waiting:wait()};
 if(command&&(!manual||command.ownerCode!==owner||command.actor!==actor.id||command.turn!==x.revision))throw Error('stale_turn');
 let id,target,point,rotation=0,path=[],impact,pathStart={...actor.pos},effect,escaped=false;
 const member=room.members.find(m=>m.code===owner),raw=member?.save.P;
 const pFrom=str=>{const p=H.cells.find(c=>H.key(c)===str);if(!p)illegal();return p;};
 if(command){
  if(!command.skill?.startsWith('hex:'))illegal();
  const op=command.skill.slice(4);
  if(op==='move'){path=H.move(s,pFrom(command.target));if(!path)illegal();}
  else if(op==='land'){if(!H.land(s,pFrom(command.target)))illegal();}
  else if(op==='pass'){if(H.taunter(s,actor)&&!s.afterSkill&&H.targets(s,'slash').length)illegal();H.next(s);}
  else if(op==='flee'){
   if(run.kind!=='solo'||!H.human(actor)||s.afterSkill||H.taunter(s,actor))illegal();
   const foes=s.units.filter(u=>u.team&&u.hp>0);escaped=H.roll()<Math.max(.2,Math.min(.92,.5+(actor.speed-foes.reduce((n,u)=>n+u.speed,0)/foes.length)*.03));
   if(!escaped)H.next(s);else s.winner=1;
  }else if(op.startsWith('supply/')){
   const item=op.slice(7),t=s.units.find(v=>v.id===command.target),supply=H.legacy.supplies[item];
   if(!supply||!raw?.items?.[item]||!t)illegal();
   const n=b.enemies.find(v=>v.id===t.nativeId);
   if(supply.seal&&(!n||!engine.canHexCapture(n,raw)||room.dungeon.enemies[run.enemyId]?.kind!=='shadow'))illegal();
   if(!H.useSupply(s,item,t,H.roll))illegal();
   raw.items[item]--;if(supply.seal&&t.sealed)engine.keepHexCapture(raw,n);
  }else if(op.startsWith('deploy/')){
   const old=command.friend?s.units.find(v=>v.id===command.friend):null;
   if(command.friend&&!old||!H.deployCompanion(s,op.slice(7),pFrom(command.target),old))illegal();
   raw.party=s.units.filter(v=>v.owner===actor.id&&v.uid!=null).map(v=>v.uid);
  }else{
   id=op;rotation=Number(command.friend??0);
   if(!Number.isInteger(rotation)||rotation<0||rotation>5)illegal();
   target=s.units.find(v=>v.id===command.target)||pFrom(command.target);
  }
 }else{
  const plan=H.plan(s);
  if(actor.away){if(!plan.landing||!H.land(s,plan.landing))H.next(s);}
  else{
   if(plan.at&&H.key(plan.at)!==H.key(actor.pos))path=H.move(s,plan.at)||[];
   if(H.current(s)===actor&&s.winner===null&&!s.afterSkill){id=plan.id;target=plan.v;rotation=plan.rotation||0;}
  }
 }
 if(id){
  if(!H.skills[id]||(!actor.strike&&!H.available(s,actor,id))||actor.strike&&actor.strike!==id||s.afterSkill||!target){if(command)illegal();id=null;}
  if(id){
   point={...(target.pos||target)};
   if(H.skills[id].shape)impact=H.areaPreview(s,id,target,rotation);
   if(!H.act(s,id,target,rotation)){if(command)illegal();id=null;}
  }
  if(id)effect={id,actor:actor.id,target:target.id,point,rotation,hits:(s.lastHits||[]).filter(h=>h.amount>0).map(h=>h.recipient.id),dodges:s.lastDodges||[],damageEvents:s.damageEvents||[],
   area:impact?{area:[...impact.area],targets:impact.targets.map(v=>v.id)}:null};
 }
 if(!command&&H.current(s)===actor&&s.winner===null&&H.skills[id]?.raw?.pas!=='class10_parry')H.next(s);
 x.revision++;
 x.event={revision:x.revision,actor:actor.id,from:pathStart,path,action:effect};
 x.state=pack(s);
 const all=[...b.allies,...b.enemies,...(b.hexReserves||[]),...(b.retiredUnits||[])];
 for(const u of s.units){
  const n=all.find(n=>n.id===u.nativeId);if(!n)continue;
  Object.assign(n,{hp:u.hp,mp:u.mp,status:{...u.status}});if(u.sealed)n.captured=true;
 }
 const active=new Set(s.units.filter(v=>!v.team).map(v=>v.nativeId));
 const pets=[...new Map(all.filter(v=>v.kind==='pet').map(v=>[v.id,v])).values()];
 b.allies=[...b.allies.filter(v=>v.kind!=='pet'),...pets.filter(v=>active.has(v.id))];
 b.retiredUnits=pets.filter(v=>!active.has(v.id)&&!b.hexReserves?.some(r=>r.id===v.id&&!(r.wasDeployed)));
 for(const n of b.hexReserves||[])if(active.has(n.id))n.wasDeployed=true;
 b.turns=x.revision;b.round=s.round;b.cur=H.current(s).id;b.queue=s.order;
 b.effects=effect||path.length?[{k:'hex',id:actor.id}]:[];
 const result=escaped?'abandoned':s.winner===0?'win':s.winner===1?'lose':x.revision>=1000?'draw':null;
 const next=H.current(s),nextOwner=next.ownerCode||s.units.find(v=>v.id===next.owner)?.ownerCode;
 return {actor:actor.id,skill:id||'hex',result,sameTurn:actor===next&&s.round===round&&s.winner===null,waiting:!result&&!next.team&&nextOwner&&!dungeonAutoTurn(room,next,nextOwner)?{actor:next.id,ownerCode:nextOwner,turn:x.revision,choices:[]}:undefined};
}
