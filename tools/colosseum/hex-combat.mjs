import {openColosseumLab,vital} from '../../battle-ui-v1/colosseum-lab.mjs?v=area-volley-1';
import {createColosseumRules} from '../../supabase/functions/soulbeast-dungeon-party/party-lab.mjs?v=area-volley-1';
const {H,applyFighterProfile,commonBeastScale}=createColosseumRules();
// The formation normalizer below is shared with saved game profiles at build time.
function hexFormation(count, saved, keys) {
  if (![1, 2, 3].includes(count)) throw Error('invalid party size');
  const rows = 6 / count, cells = [];
  for (let row = 0; row < rows; row++)
    for (let depth = 0; depth < 3; depth++) cells.push({row, depth});
  const seen = new Set(), result = {};
  function take(key, cell) {
    if (!cell || !Number.isInteger(cell.row) || !Number.isInteger(cell.depth) ||
        cell.row < 0 || cell.row >= rows || cell.depth < 0 || cell.depth >= 3) return false;
    const id = cell.row * 3 + cell.depth;
    if (seen.has(id)) return false;
    seen.add(id);
    result[key] = {row:cell.row, depth:cell.depth};
    return true;
  }
  for (const key of keys) take(key, saved?.[count]?.[key]);
  for (const [i,key] of keys.entries()) {
    if (result[key]) continue;
    const middle = Math.floor((rows - 1) / 2);
    if (!take(key, {row:(middle+i)%rows, depth:i?2:1}))
      cells.some(cell=>take(key,cell));
  }
  return result;
}



const beasts=new Map(Object.entries(H.legacy.actors).filter(([,a])=>a.species).map(([k,a])=>[a.species+'/'+(a.stage||0),k]));
function member(count,profile,units,boss){
 const keys=units.map(u=>u.kind==='player'?'hero':String(u.uid??u.id));
 const formation=hexFormation(count,profile?.hexFormations,keys);
 return {spots:keys.map(key=>formation[key]),units:units.map(u=>{
  const hero=u.kind==='player';
  const art=hero?u.cls+'-'+(u.gender||profile?.gender||'male'):beasts.get(u.sp+'/'+(u.evo||0));
  return {id:u.id,art,hero,boss,baseAura:u.baseAura||0,level:u.lv,name:u.name,hp:u.hp,mp:u.mp,stats:{...u.st},status:{...u.status},
   autoSkills:u.autoSkills,passives:u.pas||[],skills:u.equipmentSkills||[],types:u.types||[],stab:u.stab||[],atkType:u.atkType};
 })};
}
const attack=st=>Math.max(.2,Math.max(st.patk,st.matk)/48);
const defense=st=>Math.max(.5,1+(st.pdef+st.mdef)/320);
export const TURN_LIMIT=100;
export const MAX_PLAYBACK_SPEED=5;
export function beatMs(turn){
 return (turn?.action?(turn.action.areaImpact?3200:2900):650)+125*(turn?.path?.length||0);
}
const OPENING_MS=1500, CLOSING_MS=1800;

// Use an independent seeded board. Forecasting must never award points or consume a live turn.
function forecast(input){
 const preview=openColosseumLab(input,H,applyFighterProfile,commonBeastScale);
 const leaders=new Set(input.sides.flat().flatMap(m=>m.units.filter(raw=>raw.hero||!m.units[0].hero).map(raw=>raw.id)));
 const beats=[];
 while(preview.state.winner===null&&beats.length<TURN_LIMIT){
  const turn=preview.step();
  if(!turn)break;
  beats.push(beatMs(turn));
  const alive=[0,1].map(side=>preview.state.units.some(u=>u.team===side&&u.nativeId&&u.hp>0&&
   (u.pendingOwnerLoss||leaders.has(u.nativeId))));
  if(alive.includes(false))break;
 }
 const total=beats.reduce((sum,ms)=>sum+ms,0)||650;
 const targetDuration=Math.min(28500,Math.max(17000,Math.round(OPENING_MS+total/2+CLOSING_MS)));
 const rate=Math.min(MAX_PLAYBACK_SPEED,total/(targetDuration-OPENING_MS-CLOSING_MS));
 const duration=Math.ceil(OPENING_MS+total/rate+CLOSING_MS);
 let elapsed=OPENING_MS;
 const offsets=beats.map(ms=>{const start=Math.round(elapsed);elapsed+=ms/rate;return start;});
 if(offsets.length>1)offsets[offsets.length-1]=Math.max(15000,offsets.at(-1));
 return {offsets,speed:Math.max(1,Math.ceil(rate*10)/10),duration};
}
export function openArenaBoard(b,teams,boardRows){
 const sides=[b.allies,b.enemies].map((units,side)=>teams[side].length?teams[side].map(p=>
  member(teams[side].length,p.character||p.bot?.loadout,units.filter(u=>b.roster[u.owner]===p.id),false)):[member(1,null,units,!!b.boss)]);
 // Version 1 recordings without boardRows retain their original six-row layout.
 const input={seed:crypto.getRandomValues(new Uint32Array(1))[0],version:1,companionTactics:true,ambushV2:true,ambushV3:true,areaVolleys:true,sides};
 if(boardRows===8)Object.assign(input,{boardRows:8,hillCover:true,shotCover:true});
 const game=openColosseumLab(input,H,applyFighterProfile,commonBeastScale),patches=[];
 const native=new Map([...b.allies,...b.enemies].map(u=>[u.id,u]));
 const baseline=new Map([...native].map(([id,n])=>[id,{hp:n.hp,mp:n.mp,status:JSON.stringify(n.status||{}),atk:attack(n.st),def:defense(n.st)}]));
 function step(){
  const changes=[],before=new Map();
  for(const u of game.state.units){
   const n=native.get(u.nativeId),old=baseline.get(u.nativeId);
   if(!n||!old)continue;
   const atk=attack(n.st),def=defense(n.st),patch={};
   if(JSON.stringify(n.status||{})!==old.status)patch.status={...n.status};
   if(n.hp!==old.hp)patch.hp=vital(n.hp,n.st.hp,u.max);
   if(n.mp!==old.mp)patch.mp=vital(n.mp,n.st.mp,u.maxMp);
   if(atk!==old.atk)patch.strength=u.strength*atk/old.atk;
   if(def!==old.def)patch.defense=u.defense*def/old.def;
   if(Object.keys(patch).length){Object.assign(u,patch);changes.push([u.id,patch]);}
   Object.assign(old,{atk,def});
   before.set(n.id,[u.hp,u.mp]);
  }
  if(changes.length)patches.push({turn:b.turns,changes});
  const turn=game.step();if(!turn)return null;
  const source=native.get(turn.actor.nativeId||turn.actor.arenaOwner);
  for(const u of game.state.units){
   const n=native.get(u.nativeId);if(!n)continue;
   const [hp,mp]=before.get(n.id);
   n.status={...u.status};
   if(u.hp!==hp)n.hp=vital(u.hp,u.max,n.st.hp);
   if(u.mp!==mp)n.mp=vital(u.mp,u.maxMp,n.st.mp);
   n.pendingOwnerLoss=game.state.units.find(v=>v.id===u.pendingOwnerLoss)?.nativeId;
   Object.assign(baseline.get(n.id),{hp:n.hp,mp:n.mp,status:JSON.stringify(n.status)});
   if(!n.hp&&hp>0&&source&&source.side!==n.side)b.colosseumFalls.set(n.id,source.owner);
  }
  if(turn.action?.hits.length&&source)b.onContribution?.(b.roster[source.owner]);
  return turn;
 }
 return {input,game,patches,step,native,pace:forecast(input)};
}
