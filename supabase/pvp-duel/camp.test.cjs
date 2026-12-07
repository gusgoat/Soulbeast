const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fixture=require('./fixture.cjs');
(async()=>{
 const {applyCampFrame}=await import('../../battle-ui-v1/camp-playback.mjs');
 for(const attackerStrong of [true,false]){
  const g=await fixture([{job:'thief',lv:attackerStrong?60:12},{job:'archer',gender:'female',lv:attackerStrong?12:60}],'camp');
  const H=g.campRules(),call=(i,op,data)=>{const res=g.send(i,op,data);assert(res.ok,res.error);return res;};
  for(const i of [0,1])call(i,'register',{pets:g.profiles[i].party});
  const list=call(0,'list'),request=randomUUID(),packet={target:list.camps[0].id,request,pets:g.profiles[0].party};
  const started=call(0,'begin',packet),r=started.room;
  assert.equal(r.status,'finished');assert.equal(r.hexReplay.rules,'camp-lab-v1');assert(!r.hex);
  const {initial,frames}=r.hexReplay;
  assert.equal(initial.economyMode,'camp');assert(frames.length&&frames.length<=100);
  const s=structuredClone(initial),pets=g.profiles.map(p=>p.party.length);
  for(const [i,P] of g.profiles.entries()){
   const team=s.units.filter(u=>u.team===i);assert.equal(team.length,pets[i]+1);
   assert.equal(team[0].characterId,P.cls+'-'+P.gender);
   const row=H.firstRow+P.hexFormations[1].hero.row;
   assert.equal(H.key(team[0].pos),H.key(H.cell(H.edgeColumn(P.hexFormations[1].hero.depth,row,i),row)));
   assert(team[0].kit.includes('shadow_clone'));assert.equal(team[1].owner,team[0].id);
  }
  assert(frames.some(f=>f.event.action?.id==='shadow_clone'));
  for(const f of frames){assert.equal(H.current(s).id,f.event.actor);applyCampFrame(s,f);}
  assert.equal(s.winner??-1,r.winner);
  for(const n of [...r.battle.allies,...r.battle.enemies]){
   const u=s.units.find(u=>u.nativeId===n.id);assert.equal(n.hp,u.hp);assert.equal(n.mp,u.mp);
  }
  const transfers=JSON.stringify(g.book.tables.CampTransfers),scores=g.profiles.map((_,i)=>call(i,'profile').account.scoreDelta);
  const again=call(0,'begin',packet),polled=call(0,'poll',{room:r.id,token:started.token});
  assert.equal(again.room.id,r.id);assert.equal(polled.room.winner,r.winner);assert.equal(call(0,'list').used,1);
  assert.equal(JSON.stringify(g.book.tables.CampTransfers),transfers);
  assert.deepEqual(g.profiles.map((_,i)=>call(i,'profile').account.scoreDelta),scores);
  if(r.winner>=0){
   assert.equal(g.book.tables.CampTransfers.length,2);
   const [key,from,to,amount,status]=g.book.tables.CampTransfers[1];
   assert.deepEqual([from,to,amount,status],[g.profiles[1-r.winner].code,g.profiles[r.winner].code,100,'done']);
  }
  console.log({attackerStrong,winner:r.winner,steps:frames.length,quota:1,replayBytes:Buffer.byteLength(JSON.stringify(r.hexReplay))});
  if(process.env.CAMP_BROWSER_FIXTURE&&attackerStrong)require('fs').writeFileSync(process.env.CAMP_BROWSER_FIXTURE,JSON.stringify({started,player:g.profiles[0],list}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
