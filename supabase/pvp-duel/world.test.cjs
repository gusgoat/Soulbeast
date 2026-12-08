const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');
(async()=>{
 const {worldLabRules,applyFighterProfile,commonBeastScale}=await import('../functions/soulbeast-accounts/duel-lab.mjs');
 const {openWorldLab}=await import('../../battle-ui-v1/world-lab.mjs');
 const H=worldLabRules();
 // A ground-targeted blast can hit all three opponents only from an empty centre.
 const team=ids=>ids.map(id=>({id,level:60}));
 const board=H.create('custom',false,[team(['kappa']),team(['mandrake','mandrake','mandrake'])]);
 const [caster,...victims]=board.units;
 board.props=[];board.blocked=new Map();board.cursor=board.order.indexOf(caster.id);
 caster.kit=['water_aoe'];caster.mp=2000;
 [[1,2],[3,2],[5,2],[4,3]].forEach(([x,y],i)=>board.units[i].pos=H.cell(x,y));
 board.spent=H.movementBudget(board);
 const footprintHits=()=>{const pick=H.plan(board);return H.areaPreview(board,pick.id,pick.v,pick.rotation).targets.length;};
 board.legacyWorldBeastAuto=true;assert(footprintHits()<3);
 board.legacyWorldBeastAuto=false;assert.equal(footprintHits(),3);
 // Account-owned Eclipse rewards are legal companions even when they cannot be sealed.
 const eclipse=Object.entries(H.legacy.actors).filter(([,a])=>a.species&&H.beastTier(a.species,a.stage)===9&&a.noseal);
 assert.equal(eclipse.length,8);
 for(const [i,[art,pet]] of eclipse.entries()){
  const g=await fixture([{job:'necro',lv:60,gender:i%2?'female':'male',petSpecies:[pet.species,'mandrake','wisp']}],'world');
  const call=(op,data)=>g.send(0,'wb_'+op,data);
  const excess=call('create',{hexVersion:1,pets:[1,2,3]});
  assert.equal(excess.ok,false);
  const made=call('create',{hexVersion:1,pets:[1,2]});
  assert(made.ok,made.error);
  const room=made.room.id;
  assert(call('ready',{room}).ok);
  const result=call('start',{room});assert(result.ok,result.error);
  assert.equal(result.room.status,'finished');assert.equal(result.used,1);
  const input=result.room.hexReplay.input;
  assert.equal(input.members[0].units.length,3);assert.equal(input.members[0].units[1].art,art);
  const replay=openWorldLab(input,H,applyFighterProfile,commonBeastScale);
  assert.equal(replay.state.units.find(u=>u.partySlot?.slot===1).characterId,art);
  for(let n=0;n<result.room.hexReplay.turns;n++)replay.step();
  assert.equal(replay.state.raid.damage,result.room.battle.damageTotal);
  assert.deepEqual(call('start',{room}).room.reward,result.room.reward);
  assert.equal(g.book.tables.WorldEntries.length-1,1);assert.equal(g.book.tables.WorldRewards.length-1,1);
 }
 assert.equal(H.isCompanion('demonlord'),false);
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
  assert.equal(run.state.winner,r.battle.worldCleared?0:1);assert.equal(run.state.raid.damage,r.battle.damageTotal);
  assert.deepEqual(Object.fromEntries(run.seatDamage.entries()),{...r.battle.damageBy});
  assert.equal(run.state.raid.kills,r.battle.worldKills);
  assert.equal(r.sharedScore,Math.floor((run.state.raid.damage/25+100*r.battle.worldKills)/count));
  const boss=run.state.units.find(u=>u.worldForm);
  assert.equal(boss.worldForm,Math.min(3,1+r.battle.worldKills));
  const multiplier=[1,1.8,2.6][count-1];
  assert.equal(boss.worldBase.hp,Math.round(input.bossHp*multiplier));
  assert.equal(boss.worldBase.attack,Math.max(1,input.bossAttack/48)*multiplier);
  assert.equal(boss.worldBase.defense,Math.max(1,1+input.bossDefense/160)*multiplier);
  assert.equal(boss.max,Math.round(boss.worldBase.hp*1.2**(boss.worldForm-1)));
  assert.equal(r.reward.gold,[0,1,4,8][r.battle.worldKills]*10000);
  assert.equal(r.reward.tier,r.battle.worldKills);
  const gear=['test-loot'],party=Array.from({length:count},()=>({lv:45}));
  for(const formLimit of [3,8])for(let k=0;k<=formLimit;k++){
    const tier=formLimit===3?[0,1,4,8][k]:k;
    const reward=(members,roll)=>H.worldFormReward(k,members,9999,roll,0,0,gear,formLimit);
    const v=reward(party,0),chance=count===3?[0,.0025,.005,.0075,.01,.03,.05,.075,.1][tier]:0;
    assert.equal(v.chance,chance);assert.equal(v.loot['test-loot']||0,Number(chance>0));
    assert.equal(reward(party,chance).loot['test-loot'],undefined);
    assert.equal(reward([{lv:44},...party.slice(1)],0).chance,0);
    assert.equal(reward([{lv:60,forfeit:true},...party.slice(1)],0).chance,0);
    assert.equal(v.tier,k);assert.equal(v.xp,tier*12500);assert.equal(v.power,tier*50);assert.equal(v.gold,tier*10000);
    assert.equal(v.coupon,Number(k>0));assert.equal(v.loot.eth||0,Number(tier>0)+Number(tier>=4)+Number(tier===8));
    assert.equal(v.loot.revivePotion||0,Number(tier>=4));
  }
  for(const version of [1,2,3,4,5,6,7]){
    const old=openWorldLab({...input,version},H,applyFighterProfile,commonBeastScale);
    const b=old.state.units.find(u=>u.worldForm);
    assert.equal(old.state.legacyMerchantAuto,version<7);
    assert.equal(old.state.legacyWorldBeastAuto,true);
    const priorMultiplier=version>=6?[1,1.8,2.6][count-1]:version===5?[1,1.4,1.8][count-1]:version===4?[1,1.2,1.35][count-1]:version===3?[1,1.3,1.6][count-1]:1;
    assert.equal(b.worldBase.hp,Math.round(input.bossHp*priorMultiplier));
    assert.equal(b.worldBase.attack,Math.max(1,input.bossAttack/48)*priorMultiplier);
    assert.equal(b.worldBase.defense,Math.max(1,1+input.bossDefense/160)*priorMultiplier);
    assert.equal(b.worldFormLimit,version>=5?3:version>=3?8:0);
  }
  const strong=structuredClone(input);
  Object.assign(strong,{seed:42,bossHp:5,bossAttack:1,bossDefense:1});
  for(const m of strong.members)for(const u of m.units)Object.assign(u.stats,{hp:20000,patk:4500,matk:4500,acc:1500});
  const win=openWorldLab(strong,H,applyFighterProfile,commonBeastScale);
  let steps=0;while(win.state.winner===null&&steps++<3000)win.step();
  const defeated=win.state.units.find(u=>u.immortalWorld);
  assert.equal(win.state.winner,0);assert.equal(win.state.raid.kills,3);
  assert.equal(defeated.hp,0);assert.equal(defeated.worldForm,3);
  const total=win.state.raid.damage;assert.equal(win.step(),null);assert.equal(win.state.raid.damage,total);
  console.log('3-form victory',count,steps);
  assert.equal(input.version,8);
  assert.equal(run.state.legacyWorldBeastAuto,false);
  assert.deepEqual([...r.battle.enemies[0].types],H.worldPair(boss.worldForm));
  assert.equal(boss.hp,r.battle.enemies[0].hp);
  assert(boss.hp>=0&&boss.hp<=boss.max);
  if(count===1){
    for(const [art,def] of Object.entries(H.legacy.actors)){
      if(def.base!=='merchant')continue;
      assert(!H.book(art,39).includes('ms_merchant40'));
      assert(H.book(art,40).includes('ms_merchant40'));
      const match=structuredClone(input),leader=match.members[0].units[0];
      Object.assign(leader,{art,level:60});
      match.seed=204031;
      const {state}=openWorldLab(match,H,applyFighterProfile,commonBeastScale);
      assert.equal(state.legacyMerchantAuto,false);
      const merchant=state.units.find(u=>u.partySlot?.slot===0);
      state.cursor=state.order.indexOf(merchant.id);
      assert.equal(H.current(state),merchant);
      assert(H.available(state,merchant,'hire_merc'));
      assert.equal(H.plan(state).id,'hire_merc');
      merchant.coins=5;
      assert(!H.available(state,merchant,'hire_merc'));
      assert.notEqual(H.plan(state).id,'ms_merchant40');
    }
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
    assert.deepEqual(b.types,H.worldPair(b.worldForm));
    assert.deepEqual(b.stab,b.types);
    const neutral={types:[],mods:{}},ids=['wb_claw','wb_flame','wb_lance','wb_storm'];
    for(let form=1;form<=10;form++){
      const pair=H.worldPair(form),caster={...b,worldForm:form,types:pair,stab:pair};
      const next=H.worldPair(form+1);
      assert(!next.some(type=>pair.includes(type)));
      for(const id of ids){
        const el=H.worldSkillElement(caster,id);
        assert.notEqual(el,H.worldSkillElement(caster,id,form+1));
        const hit=H.elementResult(H.skills[id],caster,neutral);
        assert.deepEqual(hit.elements,[el]);
        assert.equal(hit.bonus,pair.includes(el)?1.25:1);
      }
      assert.equal(H.worldSkillElement(caster,'boss_legend_call'),undefined);
    }
    assert.deepEqual(H.worldPair(10),H.worldPair(1));
    const old=openWorldLab({...input,version:1,bossHp:1,seed:42},H,applyFighterProfile,commonBeastScale);
    while(!old.state.raid.kills&&old.state.winner===null)old.step();
    const prior=old.state.units.find(u=>u.worldForm);
    assert(prior.worldForm>1);
    assert.deepEqual(H.defenseElements(prior),['dark','fire']);
    assert.deepEqual(H.elementResult(H.skills.wb_flame,prior,neutral).elements,['fire']);
    assert.equal(H.worldScore(251,2,3),70);
  }
  for(const boss of run.state.units.filter(u=>u.immortalWorld)){assert.equal(boss.hp===0,r.battle.worldCleared);assert(boss.bossTurns>=1);}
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
