const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');
(async()=>{
 const {worldLabRules,applyFighterProfile,commonBeastScale}=await import('../functions/soulbeast-accounts/duel-lab.mjs');
 const {openWorldLab}=await import('../../battle-ui-v1/world-lab.mjs');
 const H=worldLabRules();
 for(const count of [1,2,3]){
  const jobs=['thief','archer','mage'];
  const g=await fixture(jobs.map((job,i)=>({job,lv:count===1?8:60})),'world');
  const call=(i,op,data={})=>{const res=g.send(i,'wb_'+op,data);assert(res.ok,op+' '+res.error);return res;};
  const create=call(0,'create',{hexVersion:1,pets:g.profiles[0].party});
  const room=create.room.id;
  for(let i=1;i<count;i++)call(i,'join',{room,pets:g.profiles[i].party});
  for(let i=0;i<count;i++)call(i,'ready',{room});
  const res=call(0,'start',{room}),r=res.room;
  assert.equal(r.status,'finished');assert.equal(r.hexReplay.rules,'world-lab-v1');
  const {input,turns}=r.hexReplay,run=openWorldLab(input,H,applyFighterProfile,commonBeastScale);
  assert.equal(run.state.economyMode,'worldBoss');assert.equal(run.state.raid.players.length,count);
  for(const u of run.state.units.filter(u=>u.partySlot)){
   const {seat,slot}=u.partySlot,spot=input.members[seat].spots[slot];
   assert.equal(u.level,input.members[seat].units[slot].level);
   assert.equal(H.key(u.pos),H.key(H.cell(H.edgeColumn(spot.depth,u.partySlot.first+spot.row,0),u.partySlot.first+spot.row)));
  }
  const first=new Map(),skills=new Set();
  for(let i=0;i<turns;i++){
   assert.equal(run.state.winner,null);
   const actor=H.current(run.state),action=run.step();
   if(action?.id){skills.add(action.id);if(actor.partySlot?.slot===0&&!first.has(actor.id))first.set(actor.id,action.id);}
  }
  assert.equal(run.state.winner,1);assert.equal(run.state.raid.damage,r.battle.damageTotal);
  assert.deepEqual(Object.fromEntries(run.seatDamage.entries()),{...r.battle.damageBy});
  assert.equal(run.state.raid.kills,r.battle.worldKills);
  assert.equal(r.sharedScore,Math.floor((run.state.raid.damage/25+100*r.battle.worldKills)/count));
  const boss=run.state.units.find(u=>u.worldForm);
  assert.equal(boss.worldForm,1+r.battle.worldKills);
  assert.equal(boss.max,Math.round(input.bossHp*1.2**r.battle.worldKills));
  assert.equal(boss.hp,r.battle.enemies[0].hp);
  assert(boss.hp>0&&boss.hp<=boss.max);
  if(count===1){
    // Force the first three health bars to break in a short match, including overkill.
    const replay=openWorldLab({...input,bossHp:1,seed:42},H,applyFighterProfile,commonBeastScale);
    const b=replay.state.units.find(u=>u.worldForm);
    const base={...b.worldBase};
    for(let n=0;n<600&&replay.state.raid.kills<3&&replay.state.winner===null;n++){
      replay.step();
    }
    assert(replay.state.raid.kills>=2,'expected successive boss forms');
    assert.equal(b.max,Math.round(base.hp*1.2**(b.worldForm-1)));
    assert.equal(b.strength,base.attack*1.2**(b.worldForm-1));
    assert.equal(b.defense,base.defense*1.2**(b.worldForm-1));
    assert.equal(H.worldScore(251,2,3),70);
  }
  for(const boss of run.state.units.filter(u=>u.immortalWorld)){assert(boss.hp>0);assert(boss.bossTurns>=1);}
  if(count>=2){assert.equal(first.get('slot-0-0'),'shadow_clone');assert.equal(first.get('slot-0-2'),'shadow_clone');}
  for(let i=0;i<count;i++){
   const poll=call(i,'poll',{room});
   assert.equal(poll.used,1);assert.equal(poll.room.sharedScore,r.sharedScore);
   assert.deepEqual(call(i,'poll',{room}).worldAccount,poll.worldAccount);
   if(i===0)assert.deepEqual(call(i,'start',{room}).room.reward,poll.room.reward);
  }
  assert.equal(g.book.tables.WorldRewards.length-1,count);assert.equal(g.book.tables.WorldEntries.length-1,count);
  console.log({count,turns,damage:r.battle.damageTotal,score:r.sharedScore,baseHP:input.bossHp,kills:r.battle.worldKills,bossTurns:r.battle.bossTurns,actions:[...skills].slice(0,10)});
  if(count===1&&process.env.WORLD_FIXTURE)require('node:fs').writeFileSync(process.env.WORLD_FIXTURE,JSON.stringify({started:res,player:g.profiles[0]}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
