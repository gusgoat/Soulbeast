const assert=require('node:assert/strict'),fs=require('node:fs');
const fixture=require('./fixture.cjs');
const arena=fs.readFileSync(process.argv[2]||'battle-ui-v1/training-forest/arena.html','utf8');
const source=arena.match(/<script>(const hexBalanceData=[\s\S]*?)<\/script>/)[1];
const H=Function('module','lab',source+';return HexBattle')(undefined,{id:'pvp',damageScale:2});
const jobs=Object.keys(H.legacy.actors).filter(k=>k.endsWith('-male')&&H.legacy.actors[k].base).map(k=>k.slice(0,-5));
const group=Number(process.argv[3]||0),groups=Number(process.argv[4]||1);
const counts={matches:0,kits:0,steps:0,thief:0,archer:0};
function roomState(g){
 const chunks=g.book.tables.PVPRooms[1].slice(4).map(x=>x.slice(4)).join('');
 return JSON.parse(Buffer.from(chunks,'base64').toString()).hex;
}
function board(g){
 const s=roomState(g).state;
 H.setBoardRows(s.boardRows===8?8:6);
 for(const u of s.units)for(const k of ['usedOnce','previousAttackers','attackers'])if(u[k])u[k]=new Set(u[k]);
 s.blocked=new Map(s.props.flatMap(prop=>prop.parts.map(p=>[H.key(p),prop])));
 return s;
}
function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};}
(async()=>{
 for(let i=group;i<jobs.length;i+=groups){
 const sides=[{job:jobs[i],gender:'male',lv:60},{job:jobs[(i+29)%jobs.length],gender:'female',lv:60}];
 const g=await fixture(sides),call=(op,seat,data)=>{const res=g.send(seat,op,data);assert(res.ok,[sides[seat].job,res.error].join(' '));return res.room;};
 call('ready',0);let r=call('ready',1);assert.equal(r.hex.rules,'lab-v1');
 for(const [seat,p] of sides.entries()){
  const id=p.job+'-'+p.gender,expected=H.create('custom',false,[[{id,level:60}],['redcap']]).units[0].kit;
  const received=r.hex.state.units.find(u=>u.characterId===id).kit;
  assert.deepEqual(new Set(received),new Set(expected),id);counts.kits++;
 }
 call('auto',0,{enabled:true});call('auto',1,{enabled:true});
 const seen=new Set();
 for(let step=0;r.status==='active'&&step<180;step++){
  const s=board(g),u=H.current(s),round=s.round,seed=1337+i*200+step;
  const random=Math.random;
  let id;
  try{
   Math.random=rng(seed);let plan=H.plan(s);
   if(!u.away){
    if(plan.at&&H.key(plan.at)!==H.key(u.pos))H.move(s,plan.at);
    if(H.current(s)===u&&s.winner===null&&round===s.round){
     if(H.taunter(s,u))plan=H.plan(s);
     if(!s.afterSkill&&plan.id&&H.available(s,u,plan.id)&&H.act(s,plan.id,plan.v,plan.rotation||0))id=plan.id;
    }
   }
   Math.random=rng(seed);g.tick(850);r=call('poll',0);
  }finally{Math.random=random;}
  const action=roomState(g).event?.action;
  assert.equal(action?.id,id,`match ${i} step ${step} ${u.characterId}`);counts.steps++;
  if(!u.temporary&&u.id.startsWith('slot-')&&u.nativeId&&!seen.has(u.id)&&H.human(u)){
   seen.add(u.id);
   const base=H.legacy.actors[u.characterId].base;
   if(['thief','archer'].includes(base)){assert.equal(id,'shadow_clone',u.characterId);counts[base]++;
    assert(r.hex.state.units.some(v=>v.shadowOwner===u.id));}
  }
 }
 assert.equal(r.status,'finished');assert.equal(call('poll',1).winner,r.winner);counts.matches++;
 }
 console.log(JSON.stringify(counts));
})().catch(e=>{console.error(e);process.exitCode=1;});
