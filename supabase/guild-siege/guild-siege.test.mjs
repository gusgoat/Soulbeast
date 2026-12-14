import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import * as core from './guild-siege.mjs';
import {makeGuildSiegeService} from './guild-siege-service.mjs';
import * as rules from './account-preview/duel-lab.mjs';
import {openWorldLab} from './account-preview/world-lab.mjs';
import {openEncounter} from './account-preview/live-encounter.mjs';
import {raidActors,makeRaidRules,openRaid} from './account-preview/world-raid-v1.mjs';
const H=rules.duelLab;
const week=core.siegeSchedule(Date.parse('2026-12-14T00:00:00+07:00'));
assert.equal(week.week,'2026-12-14');
assert.deepEqual(week.opens.map(n=>new Date(n).toISOString()),[
 '2026-12-19T05:00:00.000Z','2026-12-19T10:00:00.000Z','2026-12-19T13:00:00.000Z','2026-12-19T15:00:00.000Z',
 '2026-12-20T05:00:00.000Z','2026-12-20T10:00:00.000Z','2026-12-20T13:00:00.000Z','2026-12-20T15:00:00.000Z',
]);
const guilds=[{id:'A',score:200},{id:'B',score:196},{id:'C',score:104},{id:'D',score:98}];
const pair=core.pairGuilds(guilds,()=>.5).pairs;
assert.deepEqual(pair.map(x=>x.map(g=>g.id)),[['A','B'],['C','D']]);
const m=core.makeSiege(pair[0]);
assert.equal(Object.keys(m.castles).length,14);
for(let i=0;i<4;i++){
 core.registerSiege(m,'a'+i,0,'0-small'+i,{});
 if(i!==2)core.registerSiege(m,'b'+i,1,'1-small'+i,{});
}
core.registerSiege(m,'aextra1',0,'0-small0',{});
core.registerSiege(m,'aextra2',0,'0-small0',{});
assert.throws(()=>core.registerSiege(m,'aextra3',0,'0-small0',{}),/full/);
core.startSiegeRound(m,1);
assert.equal(m.fronts.length,4);
assert.deepEqual(m.fronts[0].players.map(x=>x.length),[3,1]);
const a0=m.fronts[0];
core.finishSiegeFront(m,a0,0,{a0:{hero:{hp:40}},b0:{hero:{hp:0}}});
assert.equal(m.registrations.a0.castle,'1-small0');
assert.equal(m.registrations.a0.vitals.hero.hp,40);
assert(m.registrations.b0.eliminated);
const empty=m.fronts.find(f=>!f.players[1].length);
core.finishSiegeFront(m,empty,0);
for(const front of m.fronts)if(front.winner===null)core.finishSiegeFront(m,front,-1);
core.startSiegeRound(m,2);
assert(m.fronts.some(f=>f.castles.includes('1-medium0')&&f.castles.includes('1-small0')));
m.round=8;m.fronts=[];m.castles['1-medium0'].owner=0;
assert(core.settleSiegeRound(m));
assert.deepEqual(m.result,{winner:0,points:[4,0],reason:'points'});

let now=week.start;
class Clock extends Date { constructor(...args){super(...(args.length?args:[now]));}static now(){return now;} }
const digest=v=>crypto.createHash('sha256').update(v).digest();
const scope=vm.createContext({...rules,...core,makeGuildSiegeService,openWorldLab,openEncounter,openRaid,raidActors,makeRaidRules,Set,Map,Math,console,TextEncoder,TextDecoder,Uint8Array,Date:Clock,structuredClone,crypto:crypto.webcrypto,btoa,atob});
vm.runInContext(fs.readFileSync(new URL('./account-preview/beast-names.js',import.meta.url),'utf8'),scope);
vm.runInContext(fs.readFileSync(new URL('./account-preview/index.ts',import.meta.url),'utf8').split('const accountCors=')[0].replace(/^import .*\r?\n/gm,''),scope);
const book=scope.createWorkbook({}),engine=scope.createEngine(book,scope.createUtilities(digest,()=>crypto.randomUUID()));
const pin='siege-test';
const codes=['TESTSIEGE00001','TESTSIEGE00002'];
const call=(i,action,extra={})=>engine.dispatch({code:codes[i],pin,action,...extra});
for(let i=0;i<2;i++){
 const p=structuredClone(vm.runInContext("accountTemplates['swordsman|mandrake']",scope));
 Object.assign(p.P,{name:'Siege '+i,code:codes[i],lv:40,carried:[1]});
 assert(call(i,'save',{data:JSON.stringify(p)}).ok);
 assert(call(i,'guild_sync').ok);
 const row=book.tables.Coupons.find(r=>r[0]===codes[i]);
 if(row)row[2]=10;else book.tables.Coupons.push([codes[i],p.P.name,10]);
 const guild=call(i,'guild_create',{name:i?'Moon Keep':'Oak Keep',flag:'mandrake'});
 assert(guild.ok,JSON.stringify(guild));
}
const first=call(0,'guild_siege_status');
assert(first.ok,JSON.stringify(first));
for(let i=0;i<2;i++){
 const status=call(i,'guild_siege_status');
 const result=call(i,'guild_siege_register',{castle:status.side+'-small0'});
 assert(result.ok,JSON.stringify(result));
}
now=week.opens[0];
const status=call(0,'guild_siege_status');
assert(status.ok,JSON.stringify(status));
assert.equal(status.match.round,1);
const front=status.match.fronts[0].id;
const activeReassign=call(0,'guild_siege_relocate',{castle:status.side+'-small1'});
assert.equal(activeReassign.error,'siege_relocation_closed');
const view=call(0,'guild_siege_poll',{front});
assert(view.ok,JSON.stringify(view));
assert.equal(view.battle.endsAt,now+15000);
assert.equal(view.battle.hex.state.props[0].parts.length,4);
assert(view.battle.hex.state.props[0].parts.every(p=>H.inside(p)));
assert.deepEqual(Array.from(view.battle.hex.state.units.filter(u=>u.siegeCastle),u=>u.hp),[4000,4000]);
if(process.env.SIEGE_PREVIEW_FIXTURE)fs.writeFileSync(process.env.SIEGE_PREVIEW_FIXTURE,JSON.stringify(view.battle));
const whoever=call(0,'guild_siege_poll',{front}).battle.canChoose?0:1;
const initial=call(whoever,'guild_siege_poll',{front}).battle;
assert(initial.canChoose);
const pass=call(whoever,'guild_siege_move',{front,revision:initial.revision,skill:'hex:pass',target:''});
assert(pass.ok,JSON.stringify(pass));
assert(pass.battle.revision>initial.revision);
now+=16000;
const automatic=call(0,'guild_siege_poll',{front});
assert(automatic.ok,JSON.stringify(automatic));
assert(automatic.battle.revision>pass.battle.revision);
const row=book.tables.GuildState.find(r=>String(r[0]).endsWith(':'+front));
const room=JSON.parse(row[1]),state=room.hex.state;
const attacker=state.units.find(u=>u.siegeHero&&u.team===0);
const keep=state.units.find(u=>u.siegeCastle&&u.team===1);
keep.hp=1;
for(const u of state.units)if(u!==attacker&&u!==keep&&H.distance(u.pos,keep.pos)===1&&!u.siegeCastle)u.pos=H.cell(3,H.firstRow+4);
const attackTile=H.cells.find(p=>H.distance(p,keep.pos)===1&&!state.props.some(w=>w.parts.some(c=>H.key(c)===H.key(p)))&&!state.units.some(u=>u!==attacker&&H.key(u.pos)===H.key(p)));
attacker.pos=attackTile;
attacker.hp=attacker.max-13;
state.cursor=state.order.indexOf(attacker.id);state.afterSkill=false;state.spent=0;
state.winner=null;room.deadline=now+15000;
row[1]=JSON.stringify(room);
const attackSide=room.players[attacker.duelSeat].code===codes[0]?0:1;
// Random misses are legal. Retry from the same reset state until an attack lands.
let captured;
for(let i=0;i<30;i++){
 row[1]=JSON.stringify(room);
 const hit=call(attackSide,'guild_siege_move',{front,revision:room.rev,skill:'hex:slash',target:keep.id});
 assert(hit.ok,JSON.stringify(hit));
 if(hit.battle.over){captured=hit;break;}
}
assert(captured?.battle.over,'A legal hex attack can destroy and capture the castle');
assert.equal(call(0,'guild_siege_status').match.fronts[0].winner,0);
const matchRow=book.tables.GuildState.find(r=>r[0]==='siege:'+week.week+':0');
const savedAfterCapture=JSON.parse(matchRow[1]);
const guard=savedAfterCapture.registrations[codes[attackSide]];
const health=guard.vitals.hero.hp;
const savedProfile=book.tables.GuildState.find(r=>r[0]===matchRow[0]+':profile:'+codes[attackSide])[1];
assert.equal(health,attacker.max-13);
assert.equal(call(attackSide,'guild_siege_status').match.assignment,'relocate');
assert.equal(call(attackSide,'guild_siege_relocate',{castle:'1-medium0'}).error,'siege_bad_castle');
const back=call(attackSide,'guild_siege_relocate',{castle:'0-small0'});
assert(back.ok,JSON.stringify(back));
const move=call(attackSide,'guild_siege_relocate',{castle:'1-small0'});
assert(move.ok,JSON.stringify(move));
assert.equal(move.match.registration,'1-small0');
assert.equal(JSON.parse(matchRow[1]).registrations[codes[attackSide]].vitals.hero.hp,health);
assert.equal(book.tables.GuildState.find(r=>r[0]===matchRow[0]+':profile:'+codes[attackSide])[1],savedProfile);
const blocked=JSON.parse(matchRow[1]);
blocked.registrations[codes[attackSide]].eliminated=true;
matchRow[1]=JSON.stringify(blocked);
assert.equal(call(attackSide,'guild_siege_relocate',{castle:'0-small0'}).error,'siege_relocation_closed');
for(let i=0;i<3;i++)blocked.registrations['mock'+i]={castle:'0-small0',side:0};
blocked.registrations[codes[attackSide]].eliminated=false;
matchRow[1]=JSON.stringify(blocked);
assert.equal(call(attackSide,'guild_siege_relocate',{castle:'0-small0'}).error,'siege_castle_full');
now=week.opens[1];
const next=call(attackSide,'guild_siege_status');
assert.equal(next.match.round,2);
assert.equal(next.match.assignment,null);
assert.equal(call(attackSide,'guild_siege_relocate',{castle:'0-small1'}).error,'siege_relocation_closed');
const secondFront=next.match.fronts.find(f=>f.joined);
assert(secondFront);
const secondView=call(attackSide,'guild_siege_poll',{front:secondFront.id});
assert.equal(secondView.battle.hex.state.units.find(u=>u.siegeHero&&u.team===0).hp,health);
console.log('PASS: inter-round guard reassignment only to owned castles, capacity and elimination checks, HP carried to the next live board.');

const scoringMatch=JSON.parse(matchRow[1]);
const guildRows=scoringMatch.teams.map(g=>book.tables.GuildState.find(r=>r[0]==='g:'+g.id));
function setScore(side,score){
 const guild=JSON.parse(guildRows[side][1]);guild.score=score;guildRows[side][1]=JSON.stringify(guild);
}
const scores=()=>guildRows.map(row=>JSON.parse(row[1]).score);
for(const castle of Object.values(scoringMatch.castles))castle.owner=castle.side;
scoringMatch.castles['1-small0'].owner=0;
scoringMatch.castles['1-small1'].owner=0;
scoringMatch.castles['1-medium0'].owner=0;
scoringMatch.castles['0-small0'].owner=1;
scoringMatch.round=8;
scoringMatch.fronts=[];
setScore(0,200);setScore(1,200);
matchRow[1]=JSON.stringify(scoringMatch);
const scored=call(0,'guild_siege_status');
assert.deepEqual(Array.from(scored.match.result.points),[4,1]);
assert.deepEqual(Array.from(scored.match.result.scoreChanges),[30,-15]);
assert.deepEqual(scores(),[230,185]);
assert(call(1,'guild_siege_status').ok);
assert(engine.dispatch({action:'guild_siege_job',_internalGuildSiegeJob:true}).ok);
assert.deepEqual(scores(),[230,185]);
setScore(0,200);setScore(1,7);
matchRow[1]=JSON.stringify(scoringMatch);
assert.deepEqual(Array.from(call(0,'guild_siege_status').match.result.scoreChanges),[30,-7]);
assert.deepEqual(scores(),[230,0]);
for(const castle of Object.values(scoringMatch.castles))castle.owner=castle.side;
scoringMatch.castles['1-small0'].owner=0;
scoringMatch.castles['0-small0'].owner=1;
matchRow[1]=JSON.stringify(scoringMatch);
assert.deepEqual(Array.from(call(0,'guild_siege_status').match.result.scoreChanges),[0,0]);
assert.deepEqual(scores(),[230,0]);
console.log('PASS: 4–1 awards +30/−15 once, floors the loss at zero, and leaves drawn scores unchanged.');
console.log('PASS: 8 Bangkok slots, matched guilds, 4 concurrent fronts, reduced rosters, capture, retreat, health carry, scoring and real hex commands/timeout.');
