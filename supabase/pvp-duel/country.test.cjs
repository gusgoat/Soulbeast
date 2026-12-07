const assert=require('node:assert/strict');
const fixture=require('./fixture.cjs');
(async()=>{
 const {applyCampFrame}=await import('../../battle-ui-v1/camp-playback.mjs');
 const H=(await import('../functions/soulbeast-accounts/duel-lab.mjs')).kingdomWarRules();
 for(const [attackers,defenders,strong] of [[1,1,true],[2,1,false],[1,2,true],[2,2,true],[1,0,true]]){
  const options=Array.from({length:4},(_,i)=>({job:i<attackers?'thief':'archer',lv:(i<attackers)===strong?60:8}));
  const g=await fixture(options,'country'),call=(i,act,data)=>{const v=g.send(i,act,data);assert(v.ok,act+' '+v.error);return v;};
  let target,origin,startPet;
  for(let i=0;i<attackers+defenders;i++){
   const p=g.profiles[i],country=i<attackers?'blue':'green';
   const v=call(i,'country_choose',{country});
   call(i,'country_team',{petIds:p.party});
   if(!target){
    const node=v.map.locations.find(n=>n.owner==='green'&&n.type==='village'&&n.attack.allowed);
    target=node.id;origin=node.attack.frontier[0];
   }
   const row=g.book.tables.GuildState.find(r=>r[0]==='cw:m:'+p.code),m=JSON.parse(row[1]);
   m.location=i<attackers?origin:target;
   if(i===0){
    m.team[0].mp=0;
    const pet=m.team[1];pet.hp=Math.max(1,Math.floor(pet.st.hp/3));
    startPet=pet.hp/pet.st.hp;
   }else if(i===1&&attackers===2)m.team[1].hp=0;
   row[1]=JSON.stringify(m);
  }
  const attack={kind:'attack',target,at:target,source:'country-approach'};
  assert(!g.send(0,'country_action',{...attack,at:origin}).ok);
  const before=call(0,'country_status'),v=call(0,'country_action',attack),r=v.last;
  assert(v.me.used);assert.equal(r.status,'finished');assert.equal(r.winner,strong?0:1);
  assert.equal(r.captured,strong);assert.equal(v.map.locations.find(n=>n.id===target).owner,strong?'blue':'green');
  assert.equal(call(0,'country_status').last.id,r.id);assert(!g.send(0,'country_action',attack).ok);
  if(!defenders){assert.equal(r.battle,null);continue;}
  const initial=r.hexReplay.initial,s=structuredClone(initial);
  assert.equal(initial.economyMode,'kingdom');assert.equal(r.hexReplay.rules,'kingdom-lab-v1');
  for(let i=0;i<attackers+defenders;i++){
   const p=g.profiles[i],side=Number(i>=attackers),count=side?defenders:attackers;
   const seat=r.players.findIndex(p=>p.name===g.profiles[i].name);
   const team=s.units.filter(u=>u.duelSeat===seat),hero=team[0],pet=team[1];
   assert.equal(hero.team,side);assert.equal(hero.characterId,p.cls+'-'+p.gender);
   const saved=p.hexFormations[count].hero,row=H.firstRow+(side?seat-attackers:seat)*H.rows/count+saved.row;
   assert.equal(H.key(hero.pos),H.key(H.cell(H.edgeColumn(saved.depth,row,side),row)));
   if(i===0){assert.equal(hero.mp,0);assert.equal(pet.hp,Math.max(1,Math.round(pet.max*startPet)));}
   if(i===1&&attackers===2){assert.equal(pet.hp,0);assert(!s.order.includes(pet.id));}
   const receipt=call(i,'country_status').last;
   assert.equal(receipt.me,side);assert.deepEqual(receipt.hexReplay,r.hexReplay);
   assert(receipt.players.every(p=>!p.code));
  }
  for(const f of r.hexReplay.frames){assert.equal(H.current(s).id,f.event.actor);applyCampFrame(s,f);}
  for(const n of [...r.battle.allies,...r.battle.enemies]){
   const initialUnit=initial.units.find(u=>u.nativeId===n.id),finalUnit=s.units.find(u=>u.nativeId===n.id);
   if(initialUnit.hp!==finalUnit.hp)assert.equal(n.hp,finalUnit.hp===0?0:Math.max(1,Math.round(finalUnit.hp*n.st.hp/finalUnit.max)));
   if(initialUnit.mp!==finalUnit.mp)assert.equal(n.mp,Math.round(finalUnit.mp*n.st.mp/finalUnit.maxMp));
  }
  const account=call(0,'country_status');
  assert.equal(account.account.gold,before.account.gold);
  assert.equal(account.me.location,strong?target:'blue-capital');
  assert.equal(Boolean(account.me.deadUntil),!strong);
  assert.equal(s.winner,r.winner);assert(r.hexReplay.frames.every(f=>f.event.revision>0));
  console.log(attackers+' vs '+defenders,'winner',r.winner,'frames',r.battle.turns,'capture',r.captured);
  if(attackers===1&&defenders===1&&process.env.COUNTRY_BROWSER_FIXTURE){
   require('node:fs').writeFileSync(process.env.COUNTRY_BROWSER_FIXTURE,JSON.stringify({started:v,defense:call(1,'country_status'),player:g.profiles[0],defender:g.profiles[1],list:before,attack}));
  }
 }
 console.log('Empty base and daily use passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
