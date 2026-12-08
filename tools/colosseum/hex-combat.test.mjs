import assert from 'node:assert/strict';
import { Match } from './match.mjs';
import { makeCombat, advanceCombat, combatView, rareSpecies } from './combat.mjs';
import { openColosseumLab } from '../../battle-ui-v1/colosseum-lab.mjs';
import { createColosseumRules } from '../../supabase/functions/soulbeast-dungeon-party/party-lab.mjs';

function replay(input) {
  const {H, applyFighterProfile, commonBeastScale} = createColosseumRules();
  return openColosseumLab(structuredClone(input), H, applyFighterProfile, commonBeastScale);
}
function stateOf(game) {
  const s=game.state;
  return [s.round,s.winner,game.H.current(s)?.id,s.units.map(u=>[u.id,u.hp,u.mp,u.pos,u.status,u.kit])];
}
const player=(id,cls)=>({id,name:id,cls,lv:60});
const sides=[[player('a','thief'),player('b','archer'),player('c','summoner')],
             [player('d','merchant'),player('e','mage'),player('f','swordsman')]];
for(const [name,teams,enemy] of [
  ['three per side',sides,null],
  ['wild beast',[sides[0].slice(0,1),[]],{id:'wild',sp:'kappa',lv:45,label:'Kappa'}],
  ['rare boss',[sides[0],[]],{id:'boss',boss:true,sp:rareSpecies[0],lv:60,label:'Boss'}]
]) Deno.test('arena rules and two independent views agree to completion: '+name,()=>{
  const b=makeCombat(name,teams,enemy,0);
  const viewers=['a','d'].map(id=>replay(combatView(b,id).hex.input));
  const openers=new Map();
  assert.equal(b.board.game.state.economyMode,'colosseum');
  if(enemy?.boss)assert.equal(b.board.game.state.units.filter(u=>u.dungeonBoss&&u.size===3).length,1);
  while(!b.finished){
    const index=b.turns,now=b.deadline;
    if(index===1)b.allies[0].hp=Math.max(1,b.allies[0].hp-7);
    advanceCombat(b,b.deadline);
    for(const view of viewers){
      for(const event of b.board.patches.filter(e=>e.turn===index))for(const [id,patch] of event.changes)
        Object.assign(view.state.units.find(u=>u.id===id),structuredClone(patch));
      const step=view.step();
      if(step?.action&&!openers.has(step.actor.nativeId))openers.set(step.actor.nativeId,step.action.id);
      assert.deepEqual(stateOf(view),stateOf(b.board.game));
    }
    assert.ok(b.turns<=100);
    if(!b.finished)assert.ok(b.deadline>=now+130);
  }
  assert.ok(b.turns>1);
  assert.ok(b.releasedAt>=15000 && b.releasedAt>=b.board.pace.duration);
  assert.ok(b.board.pace.speed>=1 && b.board.pace.speed<=5);
  assert.deepEqual(combatView(b,'a').hex,combatView(b,'d').hex);

});
Deno.test('survival duel settles once and both players see the same match winner',()=>{
  const room=new Match('FINISH',0,Math.random,'survival');
  const [a,b]=['thief','archer'].map(cls=>room.join({name:cls,lv:60,cls}));
  for(const p of [a,b])room.command(p,{type:'ready',ready:true},0);
  room.command(a,{type:'start'},0);
  room.encounter(a,b,3000);
  const fight=room.battles.get(a.battle);
  let now=3000;
  while(!fight.finished&&room.phase==='match'){
    now=fight.deadline;
    room.tick(now,0);
  }
  if(fight.finished){
    assert.equal(room.phase,'match');
    for(const p of [a,b])assert.equal(room.battleSnapshot(p).finished,true);
    assert.ok(fight.releasedAt-3000>=15000&&fight.releasedAt-3000>=fight.board.pace.duration);
    now=fight.releasedAt;
    room.tick(now,0);
  }
  const results=[a,b].map(p=>room.snapshot(p,now));
  assert.ok([a.name,b.name].includes(results[0].winnerName));
  assert.equal(results[0].winnerName,results[1].winnerName);
  const points=[a.points,b.points];
  room.recordFalls(fight,now+1);
  assert.deepEqual([a.points,b.points],points);
  assert.equal(Math.max(...points),20);
});

Deno.test('victorious hunter returns to the same map position and earns points once',()=>{
  const room=new Match('RETURN',0,Math.random,'survival');
  const a=room.join({name:'Hunter',lv:60,cls:'thief'});
  const b=room.join({name:'Other',lv:60,cls:'merchant'});
  for(const p of [a,b])room.command(p,{type:'ready',ready:true},0);
  room.command(a,{type:'start'},0);
  const origin=[a.x,a.y],shadow=room.shadows[0];
  shadow.sp='kappa';shadow.lv=1;
  room.encounter(a,shadow,3000,true);
  const fight=room.battles.get(a.battle);
  while(!fight.finished){const now=fight.deadline;advanceCombat(fight,now);room.recordFalls(fight,now);}
  assert.equal(a.points,10);
  room.tick(fight.releasedAt,0);
  assert.equal(a.phase,'walk');
  assert.deepEqual([a.x,a.y],origin);
  assert.ok(!room.battles.has(fight.id));
  room.recordFalls(fight,fight.releasedAt+1);
  assert.equal(a.points,10);
});

Deno.test('five sealers per side can split into simultaneous three-on-three and two-on-two encounters',()=>{
  const room=new Match('SPLIT',0,Math.random,'team');
  const teams=[0,1].map(side=>Array.from({length:5},(_,i)=>room.join(player(side+'-'+i,'swordsman'),null,side)));
  assert.throws(()=>room.join(player('overflow','mage'),null,1));
  for(const p of teams.flat())room.command(p,{type:'ready',ready:true},0);
  room.start(0);
  const origin=teams[0][0].spawn;
  for(const side of teams)side.forEach((p,i)=>Object.assign(p,{x:origin.x+i*5,y:origin.y,safeUntil:0}));
  room.encounter(teams[0][0],teams[1][0],10000);
  const first=room.battles.get(teams[0][0].battle);
  assert.deepEqual(first.teams,teams.map(side=>side.slice(0,3).map(p=>p.id)));
  for(const p of teams.flatMap(side=>side.slice(3)))assert.equal(p.phase,'walk');
  room.encounter(teams[0][3],teams[1][3],10001);
  const next=room.battles.get(teams[0][3].battle);
  assert.deepEqual(next.teams,teams.map(side=>side.slice(3).map(p=>p.id)));
  assert.equal(new Set([...first.roster,...next.roster]).size,10);
});
