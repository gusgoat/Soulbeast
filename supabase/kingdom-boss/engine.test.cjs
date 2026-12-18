const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
(async()=>{
const {pathToFileURL}=require('node:url'),path=require('node:path');
const moduleUrl=name=>pathToFileURL(path.resolve(path.dirname(process.argv[2]),name)).href;
const {openEncounter}=await import(moduleUrl('live-encounter.mjs'));
const {raidActors}=await import(moduleUrl('world-raid-v1.mjs'));
// Seed the imported arena rulebook as well as the VM's event scheduler.
let arenaSeed=194327;
Math.random=()=>((arenaSeed=(Math.imul(arenaSeed,1664525)+1013904223)>>>0)/2**32);
const source=fs.readFileSync(process.argv[2],'utf8');
let now=Date.parse('2026-11-07T05:00:00Z');class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
const math=Object.create(Math);math.random=()=>0.3;
const ctx=vm.createContext({...await import(moduleUrl('guild-siege.mjs')),...await import(moduleUrl('guild-siege-service.mjs')),...await import(moduleUrl('duel-lab.mjs')),openEncounter,raidActors,Set,Math:math,console,TextEncoder,TextDecoder,Uint8Array,Date:Clock,structuredClone,crypto:crypto.webcrypto,btoa,atob,sha256:v=>crypto.createHash('sha256').update(v).digest()});
vm.runInContext(fs.readFileSync(path.resolve(path.dirname(process.argv[2]),'beast-names.js'),'utf8'),ctx);
vm.runInContext(source.split('const accountCors=')[0].replace(/^import .*\r?\n/gm,''),ctx);
const book=vm.runInContext('createWorkbook({})',ctx),utils=vm.runInContext('createUtilities(s=>sha256(new TextEncoder().encode(s)),()=>crypto.randomUUID())',ctx);
const send=packet=>ctx.createEngine(book,utils).dispatch(packet);
const starter=vm.runInContext("accountTemplates['swordsman|mandrake']",ctx);
const codes=['KBFIRST000000001','KBSECOND00000002'],pin='test123456';
for(let i=0;i<2;i++){
 const state=structuredClone(starter);Object.assign(state.P,{country:['blue','red'][i],code:codes[i],name:'KB QA '+i,lv:60});
 const r=send({action:'save',code:codes[i],pin,data:JSON.stringify(state)});assert(r.ok,JSON.stringify(r));
}
const tick=()=>send({action:'kingdom_boss_tick',_kbInternal:true,_kbTesting:true});
const first=tick();assert(first.ok&&first.event?.status==='active');assert.equal(first.event.start,now);
assert.deepEqual(tick().event,first.event);assert(!send({action:'kingdom_boss_tick'}).ok);
const round=first.event.id,{x,y}=first.event.position;
const act=(i,action,extra={})=>{
 const r=send({action:'kingdom_boss_'+action,code:codes[i],pin,round,_kbTesting:true,...extra});assert(r.ok,JSON.stringify(r));return r;
};
const a=act(0,'move',{map:first.event.country,x,y}),b=act(1,'move',{map:first.event.country,x,y});
assert.equal(a.fight.kind,'boss');assert.equal(b.fight.kind,'boss');assert.notEqual(a.fight.id,b.fight.id);
assert.equal(a.fight.battle.enemies[0].noseal,true);
assert.equal(a.fight.hex.rules,'lab-v1');
assert.equal(a.fight.hex.state.units.find(u=>u.kingdomBoss).size,3);
now+=550;
const after=act(0,'poll',{fight:a.fight.id,turn:0});assert.equal(after.fight.turn,1);assert(after.fight.battle.turns===1);
assert.equal(act(0,'poll',{fight:a.fight.id,turn:0}).fight.turn,1);
assert.equal(act(1,'poll',{fight:b.fight.id,turn:-1}).fight.battle.enemies[0].hp,after.event.hp);
// Defeat the second player with a real enemy turn, then walk back in the same round.
const stateRow=book.tables.GuildState.find(r=>r[0]==='kb:'+round);
// A late position packet may cross both the aggro and collision radii.
// It must return a contact without creating a fight until the saved revision is confirmed.
const contactCode='KBCONTACT0000001';
const contactSave=structuredClone(starter);
Object.assign(contactSave.P,{country:'blue',code:contactCode,name:'KB contact QA',lv:59});
assert(send({action:'save',code:contactCode,pin,data:JSON.stringify(contactSave)}).ok);
const position=JSON.parse(stateRow[1]).position;
const request=extra=>send({action:'kingdom_boss_move',code:contactCode,pin,round,_kbTesting:true,...extra});
const savedAt=()=>new Date(book.tables.Saves.find(r=>r[0]===contactCode)[5]).getTime();
const near=request({map:first.event.country,x:position.x,y:position.y,deferFight:true});
assert(near.ok,JSON.stringify(near));
assert.equal(near.event.contactProtocol,1);
assert.equal(near.fight,null);
assert.equal(near.contact.kind,'boss');
assert.equal(JSON.parse(stateRow[1]).players[contactCode].fight,null);
const confirm=near.contact.id,stale=savedAt();
now++;
contactSave.P.lv=60;
assert(send({action:'save',code:contactCode,pin,data:JSON.stringify(contactSave)}).ok);
assert.notEqual(savedAt(),stale);
assert.deepEqual({...request({confirmContact:confirm,expectedSaveAt:stale})},{ok:false,error:'save_conflict'});
assert.equal(JSON.parse(stateRow[1]).players[contactCode].fight,null);
const confirmed=request({confirmContact:confirm,expectedSaveAt:savedAt()});
assert(confirmed.ok,JSON.stringify(confirmed));
assert.equal(confirmed.fight.kind,'boss');
assert.equal(confirmed.fight.battle.allies[0].lv,60);
assert.equal(request({confirmContact:confirm,expectedSaveAt:savedAt()}).fight.id,confirmed.fight.id);
const lab=ctx.kingdomBossRules();
for(const job of ['thief','archer']){
 const jobNow=now,isolated=ctx.createWorkbook({}),run=packet=>ctx.createEngine(isolated,utils).dispatch(packet);
 const jobCode=job==='thief'?'KBTHIEF000000001':'KBARCHER00000001';
 const data=structuredClone(vm.runInContext('accountTemplates['+JSON.stringify(job+'|mandrake')+']',ctx));
 Object.assign(data.P,{code:jobCode,name:job,country:'red',lv:60});
 assert(run({action:'save',code:jobCode,pin,data:JSON.stringify(data)}).ok);
 const ev=run({action:'kingdom_boss_tick',_kbInternal:true,_kbTesting:true}).event;
 const jobAct=(action,args)=>{const res=run({action:'kingdom_boss_'+action,code:jobCode,pin,round:ev.id,_kbTesting:true,...args});assert(res.ok,res.error);return res.fight;};
 let jobFight=jobAct('move',{map:ev.country,...ev.position});
 const hero=jobFight.hex.state.units.find(u=>u.nativeId==='p0');
 const reference=lab.create('custom',false,[[{id:hero.characterId,level:60}],['redcap']]).units[0];
 assert.deepEqual([...hero.kit].sort(),[...reference.kit].sort());
 for(let i=0;i<16&&jobFight.hex.event?.actor!==hero.id;i++){
  now+=600;jobFight=jobAct('poll',{fight:jobFight.id,turn:jobFight.turn});
 }
 assert.equal(jobFight.hex.event?.action?.id,'shadow_clone',job);
 assert(jobFight.hex.state.units.some(u=>u.shadowOwner===hero.id));now=jobNow;
}
const growthKeys=['patk','matk','pdef','mdef'];
const startStats=b.fight.battle.enemies[0].st;
const forceBossTurn=(fightId)=>{
 const state=JSON.parse(stateRow[1]),battle=state.fights[fightId].battle;
 const board=state.fights[fightId].hex.state,boss=board.units.find(u=>u.team===1);
 board.round++;board.cursor=board.order.indexOf(boss.id);
 battle.queue=[battle.enemies[0].id];
 for(const ally of battle.allies)ally.hp=100000;
 stateRow[1]=JSON.stringify(state);now+=600;
};
let growing=b;
for(const bonus of [10,20]){
 forceBossTurn(b.fight.id);
 const previous=growing.fight.turn;
 growing=act(1,'poll',{fight:b.fight.id,turn:previous});
 assert.equal(growing.fight.turn,previous+1);
 for(const key of growthKeys)assert.equal(growing.fight.battle.enemies[0].st[key],Math.round(startStats[key]*(100+bonus)/100),key+' at +'+bonus+'%');
 assert.equal(act(1,'poll',{fight:b.fight.id,turn:previous}).fight.turn,previous+1);
}
const other=act(0,'poll',{fight:a.fight.id,turn:-1});
for(const key of growthKeys)assert.equal(other.fight.battle.enemies[0].st[key],after.fight.battle.enemies[0].st[key],'the other fight keeps its own boss power');
const setupLoss=JSON.parse(stateRow[1]),losingBattle=setupLoss.fights[b.fight.id].battle;
losingBattle.queue=[losingBattle.enemies[0].id];
for(const ally of losingBattle.allies){ally.hp=1;ally.st.pdef=0;ally.st.mdef=0;ally.st.spd=0;}
losingBattle.enemies[0].st.patk=50000;losingBattle.enemies[0].st.matk=50000;
for(const u of setupLoss.fights[b.fight.id].hex.state.units)if(!u.team){u.hp=1;u.defense=.5;}
 setupLoss.stats.patk=setupLoss.stats.matk=50000;
 stateRow[1]=JSON.stringify(setupLoss);
let loss=growing;
for(let tries=0;tries<15&&loss.fight.status==='active';tries++){
 now+=600;loss=act(1,'poll',{fight:b.fight.id,turn:loss.fight.turn});
}
assert.equal(loss.fight.status,'lost');assert.equal(loss.respawn,'red-capital');assert.equal(loss.hospital,true);
assert.equal(act(1,'poll',{fight:b.fight.id,turn:-1}).fight.status,'lost','refresh can still retrieve the loss before re-entering');
const approach=act(1,'move',{map:first.event.country,x:x+380,y});
assert.equal(approach.fight,null,'walking back does not reopen the old fight');
now+=4100;
const returned=act(1,'move',{map:first.event.country,...ctx.kingdomBossIdlePosition(approach.event.home,approach.event.idleSince,now)});
assert.equal(returned.fight.kind,'boss');assert.notEqual(returned.fight.id,b.fight.id);
for(const key of growthKeys)assert.equal(returned.fight.battle.enemies[0].st[key],setupLoss.stats[key],'new fight starts at base power');
assert.equal(returned.respawn,null);assert.equal(returned.fight.battle.enemies[0].hp,loss.event.hp);
assert.equal(act(1,'poll',{fight:b.fight.id,turn:-1}).fight,null,'a stale poll cannot advance or retrieve the new fight');
// Reduce the boss to 1 HP only in this isolated workbook; verify a real attack ends the round.
const row=book.tables.GuildState.find(r=>r[0]==='kb:'+round),weak=JSON.parse(row[1]);weak.hp=1;const replay=weak.fights[a.fight.id].battle;replay.queue=[];for(const ally of replay.allies){ally.hp=ally.st.hp;ally.st.spd=50000;ally.st.patk=50000;ally.status={};ally.dots=[];ally.buffs=[];}const winBoard=weak.fights[a.fight.id].hex.state;
const hitter=winBoard.units.find(u=>!u.team),target=winBoard.units.find(u=>u.kingdomBoss);
winBoard.cursor=winBoard.order.indexOf(hitter.id);
hitter.strength=2000;hitter.aimStats={acc:9999,eva:100};hitter.hp=hitter.max;
weak.stats.patk=weak.stats.matk=1;target.strength=.2;
row[1]=JSON.stringify(weak);
let result=after;for(let tries=0;tries<15&&result.event.status==='active';tries++){
 now+=600;result=act(0,'poll',{fight:a.fight.id,turn:result.fight.turn});
}
assert.equal(result.event.status,'defeated');assert.equal(result.event.winner,'KB QA 0');assert.equal(tick().event.status,'defeated');
const ended=act(1,'poll',{fight:returned.fight.id,turn:0});assert.notEqual(ended.fight.status,'active');
const load=()=>{const r=send({action:'load',code:codes[0],pin});assert(r.ok,JSON.stringify(r));return JSON.parse(r.data);};
const rewarded=load(),repeated=load();assert.equal(rewarded.P.gold,1150);assert.equal(rewarded.P.parts[first.event.species+'|0'],1);
assert.equal(rewarded.P.pets.at(-1).sp,first.event.species);assert.equal(rewarded.P.pets.at(-1).lv,10);
assert.equal(repeated.P.pets.length,rewarded.P.pets.length);assert.equal(repeated.P.gold,rewarded.P.gold);
const save=send({action:'save',code:codes[0],pin,data:JSON.stringify(rewarded)});assert(save.ok,JSON.stringify(save));assert.equal(load().P.parts[first.event.species+'|0'],1);
assert.equal(book.tables.CouponCredits.slice(1).filter(r=>r[3]==='kingdom-boss').length,1);
const messages=send({action:'mail_list',code:codes[0],pin});assert(messages.ok,JSON.stringify(messages));assert.equal(messages.messages.filter(m=>m.kind==='kingdomBoss').length,1);
now=first.event.start+7200000;const next=tick();assert.equal(next.event.start,now);assert.notEqual(next.event.id,round);
// Two countries collide away from the boss and observe one authoritative turn stream.
const spot={x:next.event.position.x+300,y:next.event.position.y,map:next.event.country};
const duel=(i,action,args)=>{const r=send({action:'kingdom_boss_'+action,code:codes[i],pin,round:next.event.id,_kbTesting:true,...args});assert(r.ok,JSON.stringify(r));return r;};
duel(0,'move',spot);
let game=duel(1,'move',{...spot,running:true}).fight;
assert.equal(game.kind,'pvp');assert.equal(game.seat,0);assert.equal(game.hex.state.economyMode,'pvp');
while(game.status==='active'&&game.turn<=120){
 now+=600;
 game=duel(1,'poll',{fight:game.id,turn:game.turn}).fight;
 const peer=duel(0,'poll',{fight:game.id,turn:game.turn-1}).fight;
 assert.equal(peer.seat,1);assert.equal(peer.turn,game.turn);assert.equal(peer.hex.revision,game.hex.revision);assert.deepEqual(peer.hex.state.order,game.hex.state.order);
 assert.equal(peer.hex.state.cursor,game.hex.state.cursor);
 for(const u of game.hex.state.units){
  const v=peer.hex.state.units.find(v=>v.id===u.id);assert.equal(v.team,1-u.team);assert.equal(v.hp,u.hp);
 }
}
assert.notEqual(game.status,'active');console.log('kingdom PvP finished',game.turn,game.result);
now=next.event.end;assert.equal(tick().event.status,'expired');
assert.equal(book.tables.CouponCredits.slice(1).filter(r=>r[3]==='kingdom-boss').length,1);
console.log('PASS: authoritative spawn, isolated concurrent fights, shared HP, turn replay, one winner, mail rewards and 12/14 Bangkok test rounds');

})().catch(e=>{console.error(e);process.exitCode=1});
