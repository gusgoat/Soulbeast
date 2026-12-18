import assert from 'node:assert/strict';
import {kingdomBossWindow,kingdomBossNextStart,kingdomBossSpawn,kingdomBossMove,kingdomBossResolve,kingdomBossView,kingdomBossClaim,kingdomBossPatrol} from './rules.mjs';
const start=Date.parse('2026-11-03T03:00:00Z');
assert.equal(kingdomBossWindow(start-1),null);assert.equal(kingdomBossWindow(start+3600000),null);
assert.equal(kingdomBossWindow(start+12*3600000).start,start+12*3600000);
for(let hour=0;hour<24;hour++){
 const at=start+(hour-10)*3600000;
 assert.equal(!!kingdomBossWindow(at,true),[10,12,14,16,18,20,22].includes(hour));
 assert.equal(!!kingdomBossWindow(at,false),[10,22].includes(hour));
}
assert.equal(kingdomBossNextStart(start,true),start+2*3600000);
assert.equal(kingdomBossNextStart(start,false),start+12*3600000);
assert.equal(kingdomBossNextStart(start+12*3600000,true),start+24*3600000);
const base={hp:100,mp:20,pdef:40,mdef:40,patk:60,matk:60,spd:80};
const options={species:[{id:'legend',rare:true,legendary:true},{id:'solar',rare:true,solar:true},{id:'baihu',rare:true}],points:{blue:[{x:1000,y:1000}],green:[{x:1,y:1}],red:[{x:1,y:1}]},baseStats:()=>base,random:()=>0};
// Exhaust an evenly spaced set of rolls, including the exact cutoffs.
const counts={baihu:0,legend:0,solar:0};
for(let i=0;i<10000;i++){
 const {species}=kingdomBossSpawn(start,{...options,random:()=>i/10000});
 assert.equal(species,i<9000?'baihu':i<9900?'legend':'solar');
 counts[species]++;
}
assert.deepEqual(counts,{baihu:9000,legend:900,solar:100});
for(const [roll,expected] of [[0,'rare2'],[.9,'legend2'],[.99,'solar2']]){
 const species=[...options.species,{id:'rare2',rare:true},{id:'legend2',legendary:true},
  {id:'solar2',rare:true,legendary:true,solar:true},{id:'ordinary'}];
 const rolls=[roll,.5,.999,0,0];
 const boss=kingdomBossSpawn(start,{...options,species,random:()=>rolls.shift()});
 assert.equal(boss.species,expected);
 assert.equal(boss.country,'green');
}
const spawn=()=>kingdomBossSpawn(start,options),A={id:'a',country:'blue'},B={id:'b',country:'red'},C={id:'c',country:'blue'},D={id:'d',country:'green'};
const move=(s,p,x,t=1,running=true)=>kingdomBossMove(s,p,{country:'blue',x,y:1000,running},start+t);
let s=spawn();assert.equal(s.species,'baihu');assert.deepEqual(s.stats,{hp:2000,mp:400,pdef:80,mdef:80,patk:90,matk:90,spd:100});
move(s,B,850,1,false);move(s,A,700);const duel=move(s,A,1020,2);assert.equal(duel.kind,'pvp');assert.deepEqual(duel.members,['a','b']);assert.equal(kingdomBossView(s,'x',start+3).players.length,0);
assert(kingdomBossResolve(s,duel.id,0,{loser:'b'},start+3));assert.equal(kingdomBossView(s,'b',start+3).respawn,'red-capital');
move(s,C,900,4);const fight=move(s,C,1000,5);assert.equal(fight.kind,'boss');
move(s,D,910,6);assert.equal(move(s,D,1000,7).kind,'boss','fighter is absent from PvP collision');assert(kingdomBossResolve(s,fight.id,0,{damage:400,defeated:true},start+8));assert.equal(s.hp,1600);assert.equal(kingdomBossView(s,'c',start+8).hospital,true);
assert.equal(kingdomBossResolve(s,fight.id,0,{damage:400},start+9),false);
const killer=s.players.d.fight;assert(kingdomBossResolve(s,killer,0,{damage:1600},start+10,{dropPart:'claw'}));
assert.deepEqual(Object.keys(s.letters),['d']);assert.deepEqual(s.letters.d.pet,{species:'baihu',level:10});let paid=0;assert(kingdomBossClaim(s,'d',l=>paid+=l.gold));assert(!kingdomBossClaim(s,'d',()=>assert.fail('double claim')));assert.equal(paid,1000);
s=spawn();move(s,C,900,1);let f=move(s,C,1000,2);kingdomBossResolve(s,f.id,0,{damage:20,defeated:true},start+3);
move(s,A,900,4);f=move(s,A,1000,5);assert(kingdomBossResolve(s,f.id,0,{damage:1980},start+6,{dropPart:'claw'}));assert.equal(s.letters.c.gold,1000);assert.equal(s.letters.c.coupons,1);assert.equal(s.letters.c.pet,null);
s=spawn();move(s,B,1100,1,false);move(s,A,900,2);f=move(s,A,1150,3);assert.equal(f.kind,'boss','boss lies before opponent');
assert(!kingdomBossResolve(s,f.id,0,{damage:3000},start+3600000));assert.equal(s.status,'expired');assert.deepEqual(s.letters,{});
s=spawn();
kingdomBossPatrol(s,start+1000);assert.notDeepEqual(s.position,{...s.home,dir:0},'boss patrols without a target');
s=spawn();move(s,A,1180,1,false);assert.equal(s.chase.until,start+5001);
for(let t=401;t<5001;t+=400)assert.equal(move(s,A,1180+t*.35,t,false),null);
assert.equal(s.chase.id,A.id);
move(s,A,3000,5001,false);assert.equal(s.chase.returning,true,'chase ends at five seconds');
kingdomBossPatrol(s,start+11000);assert.equal(s.chase,null);
assert.deepEqual({x:s.position.x,y:s.position.y},s.home,'return ends at the original spawn');
s=spawn();move(s,A,1180,1,false);assert.equal(move(s,A,1180,801,false).kind,'boss','boss initiates the fight if it reaches a stationary player');
s=spawn();
move(s,A,1230,1,false);assert.equal(s.chase.id,A.id,'aggro starts beyond the former 190-unit range');
const before=s.position.x;
move(s,A,1476,1001,false);
assert(Math.abs(s.position.x-before-288)<1,'a one-second network gap still moves the boss a full second at running speed');
s=spawn();
kingdomBossMove(s,A,{country:'blue',x:750,y:1310},start+1);
assert.equal(s.chase,null);
kingdomBossMove(s,A,{country:'blue',x:1300,y:1310},start+1100);
assert.equal(s.chase.id,A.id,'a player crossing the detection radius between samples triggers pursuit');
console.log('PASS Bangkok windows, tier rolls 9000/900/100, aura, first collision, hidden fighters, chase limit, shared damage, expiry, last hit and single claim');
