import {openEncounter} from '../../battle-ui-v1/live-encounter.mjs';
import {raidActors} from '../../battle-ui-v1/world-raid-v1.mjs';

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



const beasts=new Map(Object.entries(raidActors).filter(([,a])=>a.species).map(([k,a])=>[a.species+'/'+a.stage,k]));
function member(count,profile,units){
 const keys=units.map(u=>u.kind==='player'?'hero':String(u.uid??u.id));
 const formation=hexFormation(count,profile?.hexFormations,keys);
 return {spots:keys.map(key=>formation[key]),units:units.map(u=>{
   const art=u.kind==='player'?u.cls+'-'+(u.gender||profile?.gender||'male'):beasts.get(u.sp+'/'+(u.evo||0));
   return {id:u.id,art,level:u.lv,name:u.name,hp:u.hp,maxHp:u.st.hp,mp:u.mp,maxMp:u.st.mp,speed:u.st.spd,
     attack:Math.max(u.st.patk,u.st.matk),defense:(u.st.pdef+u.st.mdef)/2,crit:u.st.crit??5,
     deadly:u.pas?.includes('deadly'),noCritical:u.pas?.includes('nocrit')};
 })};
}
export function openArenaBoard(b,teams){
 const sides=[b.allies,b.enemies].map((units,side)=>teams[side].length?teams[side].map(p=>
   member(teams[side].length,p.character||p.bot?.loadout,units.filter(u=>b.roster[u.owner]===p.id))):[member(1,null,units)]);
 const input={seed:crypto.getRandomValues(new Uint32Array(1))[0],version:3,sides};
 const game=openEncounter(input),patches=[];
 const native=new Map([...b.allies,...b.enemies].map(u=>[u.id,u]));
 const base=new Map(game.state.units.map(u=>[u.nativeId,{hp:u.hp,mp:u.mp,strength:u.strength,defense:u.defense}]));
 function step(){
   const before=game.state.units.map(u=>[u.hp,u.mp]);
   const changes=[];
   for(const u of game.state.units){
     const old=base.get(u.nativeId),source=native.get(u.nativeId);
     if(!source||!old)continue;
     const patch={};
     if(source.hp!==old.hp)patch.hp=source.hp;
     if(source.mp!==old.mp)patch.mp=source.mp;
     const strength=Math.max(.2,Math.max(source.st.patk,source.st.matk)/48),defense=Math.max(.5,1+(source.st.pdef+source.st.mdef)/320);
     if(strength!==old.strength)patch.strength=strength;
     if(defense!==old.defense)patch.defense=defense;
     if(Object.keys(patch).length){Object.assign(u,patch);changes.push([u.id,patch]);}
   }
   if(changes.length)patches.push({turn:b.turns,changes});
   const turn=game.step();
   if(!turn)return null;
   const source=native.get(turn.actor.nativeId)||native.get(game.state.units.find(v=>v.id===turn.actor.owner)?.nativeId);
   for(const [i,u] of game.state.units.entries()){
     const real=native.get(u.nativeId);if(!real)continue;
     real.hp=u.hp;real.mp=u.mp;real.pendingOwnerLoss=u.pendingOwnerLoss;
     base.set(u.nativeId,{hp:u.hp,mp:u.mp,strength:u.strength,defense:u.defense});
     if(!real.hp&&before[i]?.[0]>0&&source&&source.side!==real.side)b.colosseumFalls.set(real.id,source.owner);
   }
   if(turn.action?.hits.length&&source)b.onContribution?.(b.roster[source.owner]);
   return turn;
 }
 return {input,game,patches,step,native};
}
