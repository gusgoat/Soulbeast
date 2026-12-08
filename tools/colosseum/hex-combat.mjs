import {openColosseumLab,vital} from '../../battle-ui-v1/colosseum-lab.mjs';
import {createColosseumRules} from '../../supabase/functions/soulbeast-dungeon-party/party-lab.mjs';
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
  return {id:u.id,art,hero,boss,level:u.lv,name:u.name,hp:u.hp,mp:u.mp,stats:{...u.st},status:{...u.status},
   passives:u.pas||[],skills:u.equipmentSkills||[],types:u.types||[],stab:u.stab||[],atkType:u.atkType};
 })};
}
const attack=st=>Math.max(.2,Math.max(st.patk,st.matk)/48);
const defense=st=>Math.max(.5,1+(st.pdef+st.mdef)/320);
export function openArenaBoard(b,teams){
 const sides=[b.allies,b.enemies].map((units,side)=>teams[side].length?teams[side].map(p=>
  member(teams[side].length,p.character||p.bot?.loadout,units.filter(u=>b.roster[u.owner]===p.id),false)):[member(1,null,units,!!b.boss)]);
 const input={seed:crypto.getRandomValues(new Uint32Array(1))[0],version:1,sides};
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
 return {input,game,patches,step,native};
}
