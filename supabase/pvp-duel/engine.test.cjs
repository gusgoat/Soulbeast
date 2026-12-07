const fixture=require('./fixture.cjs'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
(async()=>{const g=await fixture(),call=(i,op,extra)=>{const r=g.send(i,op,extra);assert(r.ok,r.error);return r.room;};
for(let i=0;i<2;i++)call(i,'wager',{type:'gold',qty:25,wagerRev:i,request:randomUUID()});
call(0,'ready',{wagerRev:2});let r=call(1,'ready',{wagerRev:2});assert.equal(r.hex.revision,0);assert.equal(r.turnSeconds,15);
let i=r.hex.owner;r=call(i,'poll');const s=r.hex.state,H=g.makeRaidRules(19,3);s.blocked=new Map();for(const p of s.props)for(const c of p.parts)s.blocked.set(H.key(c),p);
const actor=H.current(s),step=[...H.routes(s).values()].find(path=>path.length===1)[0],move={skill:'hex:move',target:H.key(step),request:randomUUID(),rev:r.rev};const deadline=r.deadline;
assert(!g.send(1-i,'move',move).ok);r=call(i,'move',move);assert.equal(r.deadline,deadline);assert.equal(r.hex.revision,1);
assert.equal(call(i,'move',move).rev,r.rev);assert.equal(call(1-i,'poll').hex.revision,1);
r=call(i,'move',{skill:'hex:pass',rev:r.rev,request:randomUUID()});
g.tick(15001);const timed=r.hex.owner;r=call(timed,'poll');assert(r.players[timed].auto);console.log('manual move and pass; timer, ownership, duplicate move OK');
call(1-timed,'auto',{enabled:true});let last=-1;
for(let n=0;n<135&&r.status==='active';n++){g.tick(850);r=call(0,'poll');const peer=call(1,'poll');assert.equal(peer.hex.revision,r.hex.revision);assert.equal(peer.battle.cur,r.battle.cur);assert.equal(peer.winner,r.winner);if(r.hex.event?.action)last=r.hex.revision;}
assert.equal(r.status,'finished');assert(last>0);console.log('finished winner',r.winner,'turns',r.battle.turns,'revisions',r.hex.revision);const rev=r.rev;assert.equal(call(0,'poll').rev,rev);
assert(r.wagers.settled);const ledger=()=>JSON.parse(g.book.tables.PvpWagers[1][1]),entries=ledger().events;
assert.equal(entries.filter(e=>e.sign===1).length,2);assert.equal(entries.filter(e=>e.sign===1).reduce((n,e)=>n+e.asset.qty,0),50);
call(1,'poll');call(0,'poll');assert.deepEqual(ledger().events,entries);console.log('stake paid once for both 25-coin offers');
})().catch(e=>{console.error(e);process.exitCode=1;});
