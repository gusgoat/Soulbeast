const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fixture=require('./fixture.cjs');
async function match(swap,size=2){
 const players=[{job:'archer',lv:60},{job:'summoner',lv:16,team:1},{job:'thief',lv:60,team:0},{job:'merchant',lv:16,team:1}];
 if(size===3)players.push({job:'mage',lv:60,team:0},{job:'swordsman',lv:16,team:1});
 const g=await fixture(players,size+'v'+size),H=g.duelLab;
 const call=(i,op,extra)=>{const out=g.send(i,op,extra);assert(out.ok,out.error);return out.room;};
 const seats=players.map((_,i)=>i);
 let r=call(0,'poll');
 if(swap){
  r=call(0,'team',{target:1});
  r=call(1,'team',{response:'accept',swapId:r.teamSwap.id});
 }
 for(const i of seats){
  assert.equal(r.status,'lobby');
  r=call(i,'ready',{teamRevision:r.teamRevision});
 }
 assert.equal(r.wagers,null);
 assert.equal(sidesCount(0),size);assert.equal(sidesCount(1),size);
 function sidesCount(side){return r.players.filter(p=>p.side===side).length;}
 assert.equal(r.status,'active');assert.equal(r.hex.rules,'lab-v1');assert.equal(r.turnSeconds,30);
 const sides=r.players.map(p=>p.side);
 function verify(){
  const views=seats.map(i=>call(i,'poll'));
  for(const [i,v] of views.entries()){
   const {state:s,owner,revision}=v.hex;
   assert.equal(revision,r.hex.revision);assert.equal(s.round,r.hex.state.round);
   assert.deepEqual(s.order,r.hex.state.order);assert.equal(s.cursor,r.hex.state.cursor);assert.equal(owner,r.hex.owner);
   assert.equal(owner,H.current(s).duelSeat);
   assert.equal(v.deadline,r.deadline);assert.equal(v.winner,r.winner);assert.equal(v.battle.cur,r.battle.cur);
   assert(s.units.every(u=>u.team===Number(sides[u.duelSeat]!==sides[i])));
   if(s.winner!==null)assert.equal(s.winner,Number(sides[i]!==v.winner));
  }
 }
 verify();
 for(const u of r.hex.state.units){
  const i=u.duelSeat,profile=g.profiles[i],nth=seats.filter(j=>sides[j]===sides[i]).indexOf(i);
  const raw=[...r.battle.allies,...r.battle.enemies].find(n=>n.id===u.nativeId);
  const spot=profile.hexFormations[size][raw.cls?'hero':String(raw.uid)];
  const row=H.firstRow+nth*(6/size)+spot.row;
  assert.equal(H.key(u.pos),H.key(H.cell(H.edgeColumn(spot.depth,row,sides[i]),row)));
  assert.equal(u.partySlot.first,H.firstRow+(6/size)*nth);
  if(!raw.cls)assert.equal(r.hex.state.units.find(v=>v.id===u.owner).nativeId,'p'+i);
 }
 const owner=r.hex.owner,pass={skill:'hex:pass',request:randomUUID(),rev:r.rev};
 for(const i of seats.filter(i=>i!==owner))assert.equal(g.send(i,'move',pass).error,'not your turn');
 r=call(owner,'move',pass);assert.equal(call(owner,'move',pass).hex.revision,1);
 for(const i of seats)r=call(i,'auto',{enabled:true});
 const seen=new Set(),clones=new Set();
 for(let n=0;n<175&&r.status==='active';n++){
  const prev=r.hex.state,u=H.current(prev);seen.add(r.hex.owner);
  g.tick(850);r=call(0,'poll');verify();
  for(const clone of r.hex.state.units.filter(v=>v.shadowOwner)){
   assert.equal(clone.duelSeat,r.hex.state.units.find(v=>v.id===clone.shadowOwner).duelSeat);
   clones.add(clone.duelSeat);
  }
 }
 assert.equal(r.status,'finished');if(!swap)assert.notEqual(r.winner,-1);
 assert.equal(call(3,'poll').rev,r.rev);
 console.log({swap,sides,winner:r.winner,turns:r.battle.turns,revisions:r.hex.revision,owners:[...seen],clones:[...clones]});
}
(async()=>{await match(false);await match(true);await match(false,3);await match(true,3);})().catch(e=>{console.error(e);process.exitCode=1;});
