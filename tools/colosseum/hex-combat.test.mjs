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
  const {input,game}=b.board;
  assert.equal(input.boardRows,8);
  assert.equal(input.hillCover,true);
  assert.equal(input.shotCover,true);
  assert.equal(game.H.rows,8);
  assert.equal(game.H.startRows,6);
  assert.ok(game.state.units.filter(u=>!u.dungeonBoss).every(u=>u.pos.r>=0&&u.pos.r<6));
  const viewers=['a','d'].map(id=>replay(combatView(b,id).hex.input));
  for(const view of viewers)assert.deepEqual(view.state.hills,game.state.hills);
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

function startDuel(mode,legacy=false){
  const room=new Match('ROWS',0,Math.random,mode);
  if(legacy)delete room.boardRows;
  const pair=['archer','mage'].map((cls,i)=>room.join({...player(String(i),cls),boardRows:6},null,i));
  for(const p of pair)room.command(p,{type:'ready',ready:true},0);
  room.start(0);
  room.encounter(...pair,3000);
  return {room,pair,b:room.battles.get(pair[0].battle)};
}

Deno.test('room rules survive concurrent six- and eight-row turns and replay catch-up',()=>{
  const duels=[startDuel('team',true),startDuel('survival'),startDuel('team')];
  for(let i=0;i<3;i++)for(const {b} of duels)advanceCombat(b,b.deadline);
  for(const [i,{room,pair,b}] of duels.entries()){
    const hex=JSON.parse(JSON.stringify(room.battleSnapshot(pair[1]).hex));
    const expected=i===0?6:8;
    assert.equal(hex.input.boardRows??6,expected);
    assert.equal(hex.input.hillCover,i===0?undefined:true);
    assert.equal(hex.input.shotCover,i===0?undefined:true);
    assert.equal(hex.turns,3);
    const view=replay(hex.input);
    assert.equal(view.H.rows,expected);
    assert.deepEqual(view.state.hills,b.board.game.state.hills);
    for(let t=0;t<hex.turns;t++){
      for(const e of hex.patches.filter(e=>e.turn===t))for(const [id,patch] of e.changes)
        Object.assign(view.state.units.find(u=>u.id===id),patch);
      view.step();
    }
    assert.deepEqual(stateOf(view),stateOf(b.board.game));
  }
});

Deno.test('seeded online terrain uses connected ramp edges and reserves their approaches',()=>{
  const {input}=startDuel('team').b.board;
  const counts=new Set();
  for(let i=0;i<48;i++){
    const {state:s,H}=replay({...input,seed:i*19843+401});
    const tiles=s.hills.flatMap(h=>h.cells);
    assert.ok(tiles.length<=9);
    assert.equal(new Set(tiles.map(H.key)).size,tiles.length);
    counts.add(s.hills.length);
    for(const hill of s.hills){
      assert.ok(hill.cells.length>=3&&hill.cells.length<=7);
      assert.ok(hill.ramps.length>=1&&hill.ramps.length<=2);
      for(const {top,bottom} of hill.ramps){
        assert.equal(H.distance(top,bottom),1);
        assert.ok(H.hillGate(s,top)&&H.hillGate(s,bottom));
        assert.ok(!s.blocked.has(H.key(bottom))&&!s.blocked.has(H.key(top)));
      }
      for(const p of hill.cells)for(const q of H.cells){
        if(H.distance(p,q)!==1||H.hillAt(s,q))continue;
        const pass=hill.ramps.some(r=>H.key(r.top)===H.key(p)&&H.key(r.bottom)===H.key(q));
        assert.equal(H.hillStep(s,p,q),pass);
        assert.equal(H.hillStep(s,q,p),pass);
      }
    }
  }
  assert.deepEqual(counts,new Set([0,1,2]));
});

Deno.test('a ridge intercepts low shots only for new recordings',()=>{
  const {input}=startDuel('survival').b.board;
  const c=(q,r=2)=>({q,r});
  const hill=(q)=>({cells:[c(q),c(q,1),c(q+1,1)],ramps:[{top:c(q),bottom:c(q-1)}]});
  for(const legacy of [false,true]){
    const record=structuredClone(input);
    if(legacy)delete record.hillCover;
    const {state,H}=replay(record);
    const s=H.create('custom',false,[['archer-female'],['redcap']]);
    s.hillCover=state.hillCover;
    const [u,v]=s.units;
    s.order=[u.id,v.id];s.cursor=0;
    u.pos=c(0);v.pos=c(3);
    s.hills=[hill(2)];
    assert.equal(H.targets(s,'ar_fire').includes(v),legacy);
    assert.equal(H.rangePreview(s,'ar_fire').area.has(H.key(v.pos)),legacy);
    if(!legacy)assert.equal(H.act(s,'ar_fire',v),false);
    s.hills=[hill(3)];
    assert.ok(H.targets(s,'ar_fire').includes(v));
    assert.equal(H.hillAccuracy(s,u,v,H.skills.ar_fire),.75);
    s.hills=[hill(0),hill(3)];
    assert.ok(H.targets(s,'ar_fire').includes(v));
    assert.equal(H.hillAccuracy(s,u,v,H.skills.ar_fire),1);
  }
});

Deno.test('new shots respect parapets without changing pre-update recordings',()=>{
  const {input}=startDuel('team').b.board;
  for(const old of [true,false,true,false]){
    const record=structuredClone(input);
    if(old)delete record.shotCover;
    const {H}=replay(record);
    assert.equal(H.openingSteps({characterId:'mage-male',speed:5,mods:{}}),old?1:2);
    assert.equal(H.openingSteps({characterId:'mandrake',speed:5,mods:{}}),1);
    for(const id of ['slash','gn_rapid','grass_m1','ne_soul']){
      const shooter=id==='grass_m1'?'mandrake':id==='ne_soul'?'necro-female':'gunner-female';
      const s=H.create('custom',false,[['merchant-male'],[shooter]]);
      const [owner,actor]=s.units;
      owner.pos={q:1,r:2}; actor.pos={q:4,r:2};
      s.cursor=s.order.indexOf(owner.id);
      assert.ok(H.act(s,'raise_wall',{q:2,r:2}));
      s.cursor=s.order.indexOf(actor.id);s.afterSkill=false;
      const legal=old&&id!=='gn_rapid';
      assert.equal(H.targets(s,id).includes(owner),legal,id);
      assert.equal(H.rangePreview(s,id).area.has(H.key(owner.pos)),legal,id);
      assert.equal(H.act(s,id,owner),legal,id);
    }
  }
});
