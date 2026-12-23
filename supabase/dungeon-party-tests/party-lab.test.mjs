import assert from 'node:assert/strict';
import {partyLab} from '../functions/soulbeast-dungeon-party/party-lab.mjs';
import {startDungeonHex,dungeonStep,unpackDungeon} from '../functions/soulbeast-dungeon-party/dungeon-hex.mjs';
import {createEngine,createWorkbook,createUtilities} from '../functions/soulbeast-dungeon-party/engine.mjs';
import {partyCombatRuntime} from '../functions/soulbeast-dungeon-party/source/server/accounts/dungeon-party-combat-runtime.mjs';
import {makeRaidRules} from '../../battle-ui-v1/world-raid-v1.mjs';

const {H}=partyLab,engine=createEngine(createWorkbook(),createUtilities(()=>'',()=>''),()=>.4).partyCombat;
const jobs=Object.entries(H.legacy.actors).filter(([art,a])=>art.endsWith('-male')&&a.base);
function member(cls,code){
 const pets=[1,2].map(uid=>({uid,sp:'mandrake',lv:60,hp:500,mp:200,pts:{}}));
 const P={name:code,cls,gender:'male',lv:60,hp:1000,mp:400,gold:600,eq:{weapon:'wp_sword0'},pts:{},items:{},pets,party:[1],carried:[1,2],cleared:1};
 return {code,save:{P}};
}
const openers={};
for(const [art,def] of jobs){
 const party=[member(art.slice(0,-5),'A'),member('merchant','B')];
 const allies=party.flatMap((m,i)=>engine.team(m.save.P,m.code,i).team);
 const boss={...engine.beast('scarab',60,'boss'),boss:true};
 const room={members:party,autoPlayers:{A:true,B:true},dungeon:{enemies:{}}};
 const run={id:'party-rules-'+art,kind:'boss',wallets:{A:600,B:600},battle:{allies,enemies:[boss]}};
 startDungeonHex(run,party,null,engine,partyLab);
 const s=run.hex.state,hero=s.units.find(u=>u.nativeId===allies[0].id);
 assert.equal(run.hex.rules,'party-lab-v1');assert.equal(s.economyMode,'dungeonParty');
 const reference=H.create('custom',false,[[{id:art,level:60}],['redcap']]).units[0];
 for(const id of reference.kit)assert(hero.kit.includes(id),art+' missing '+id);
 assert.deepEqual(hero.pas,allies[0].pas.filter(p=>!['class10_range','class10_barrier'].includes(p)));
 assert.equal(hero.reserve.length,1);assert.equal(hero.reserve[0].uid,2);
 assert.equal(hero.coins,600);
 for(const u of s.units.filter(u=>u.ownerCode&&u.uid))assert.equal(s.units.find(t=>t.id===u.owner)?.ownerCode,u.ownerCode);
 // Auto fills vacancies first. Opening skills still work without a reserve.
 const autoRun=structuredClone(run),autoRoom=structuredClone(room);
 autoRun.hex.state.cursor=s.order.indexOf(hero.id);
 autoRun.hex.state.props=[];
 dungeonStep(autoRoom,autoRun,engine,null,partyLab);
 const after=autoRun.hex.state;
 assert.deepEqual(autoRoom.members[0].save.P.party,[1,2],art);
 assert.deepEqual(autoRoom.members[1].save.P.party,[1],art);
 assert.equal(after.units.filter(v=>v.owner===hero.id&&v.uid===2).length,1,art);
 assert.equal(after.units.find(u=>u.id===hero.id).reserve.length,0,art);
 assert.equal(after.order[after.cursor]===hero.id,def.base==='summoner',art);
 if(['thief','archer'].includes(def.base)){
  hero.reserve=[];
  s.cursor=s.order.indexOf(hero.id);dungeonStep(room,run,engine,null,partyLab);
  assert.equal(run.hex.event.action?.id,'shadow_clone',art);
  const shadow=run.hex.state.units.find(u=>u.shadowOwner===hero.id);
  assert.equal(shadow.ownerCode,'A');assert.equal(shadow.nativeId,undefined);
  openers[def.base]=(openers[def.base]||0)+1;
 }
}
console.log('Verified Lv.60 kits, live passives and ownership:',jobs.length,'jobs, shadow clone openers',openers);

// Exercise the same command as the field through validation, turn advancement and save sync.
for(const lab of [partyLab,null])for(const state of ['living','fallen','fallen-off-order']){
 const members=[member('swordsman','A'),member('merchant','B')];
 const allies=members.flatMap((m,i)=>engine.team(m.save.P,m.code,i).team);
 const room={members,dungeon:{enemies:{}}};
 const run={id:'swap',kind:'boss',status:'active',participants:['A','B'],wallets:{A:600,B:600},
  battle:{allies,enemies:[engine.beast('scarab',60,'boss')]}};
 startDungeonHex(run,members,null,engine,lab);
 const s=run.hex.state,rules=lab?.H||makeRaidRules(1,4);
 const hero=s.units.find(u=>u.nativeId===allies[0].id),fresh=hero.reserve[0];
 const old=s.units.find(u=>u.owner===hero.id),other=s.units.find(u=>u.ownerCode==='B'&&u.uid===1);
 // The outgoing pet may precede the hero in the queue, or have no pending turn.
 s.order=[hero.id,...s.order.filter(id=>id!==old.id&&id!==hero.id)];
 if(state!=='fallen-off-order')s.order.unshift(old.id);
 s.cursor=s.order.indexOf(hero.id);
 s.props=[];
 const [target,empty]=rules.deploymentCells(unpackDungeon(s));
 if(state!=='living'){
  old.hp=0;
  old.pos=target;
  allies.find(u=>u.id===old.nativeId).hp=0;
 }
 const combat=partyCombatRuntime({engine,partyLab:lab,now:()=>0});
 run.waiting={actor:hero.id,ownerCode:'A',turn:0,deadline:15000};
 const choose=(friend,cell=target)=>combat.choose(room,run,'A',{actor:hero.id,turn:0,skill:'hex:deploy/'+fresh.id,target:rules.key(cell),friend});
 const otherPos=other.pos;
 other.pos=target;
 await assert.rejects(choose(old.id),/invalid_hex_command/);
 other.pos=otherPos;
 const otherHp=other.hp;
 if(!old.hp)other.hp=0;
 await assert.rejects(choose(other.id,empty),/invalid_hex_command/);
 other.hp=otherHp;
 const hp=fresh.hp;
 fresh.hp=0;
 await assert.rejects(choose(old.id),/invalid_hex_command/);
 fresh.hp=hp;
 await choose(old.id);

 const next=run.hex.state,owner=next.units.find(u=>u.id===hero.id);
 assert.deepEqual(next.order,[...s.order.filter(id=>id!==old.id),fresh.id]);
 assert.equal(next.order[next.cursor],s.order[s.cursor+1]);
 assert(!next.units.some(u=>u.id===old.id));
 assert.deepEqual(owner.reserve.map(u=>[u.id,u.hp]),[[old.id,old.hp]]);
 const deployed=next.units.find(u=>u.id===fresh.id);
 assert.equal(deployed.owner,hero.id);
 assert.equal(deployed.hp,hp);
 assert.deepEqual(deployed.pos,target);
 assert.deepEqual(members[0].save.P.party,[2]);
 assert.deepEqual(members[1].save.P.party,[1]);
 assert.equal(members[0].save.P.pets.find(p=>p.uid===1).hp,state==='living'?500:0);
}
console.log('Verified living and fallen companion replacements in both dungeon rulesets');

// The two-hex minimum is for player sealers, not ordinary NPCs with the same class art.
for(const lab of [null,partyLab]){
 const rules=lab?.H||makeRaidRules(123,4);
 for(const [characterId,def] of Object.entries(rules.legacy.actors)){
  if(def.base)assert.equal(rules.openingSteps({characterId,speed:5,mods:{}}),2,characterId);
 }
 const members=[member('mage','A')],room={members,dungeon:{enemies:{}}};
 const allies=engine.team(members[0].save.P,'A',0).team.filter(u=>u.kind==='player');
 const run={id:'movement',kind:'solo',status:'active',participants:['A'],wallets:{A:0},battle:{allies,enemies:[engine.human('mage',1,'e0')]}};
 startDungeonHex(run,members,null,engine,lab);
 const s=run.hex.state,hero=s.units.find(u=>!u.team),npc=s.units.find(u=>u.team);
 hero.speed=npc.speed=5;
 assert.equal(rules.openingSteps(hero),2);
 assert.equal(rules.openingSteps(npc),1);
 assert.equal(rules.openingSteps({...hero,temporary:1}),1);
 assert.equal(rules.postSteps(hero),0);
 s.cursor=s.order.indexOf(hero.id);s.props=[];s.hills=[];s.spent=0;
 hero.pos={q:1,r:2};npc.pos={q:5,r:2};
 const move=target=>dungeonStep(room,run,engine,{ownerCode:'A',turn:0,actor:hero.id,skill:'hex:move',target},lab);
 assert.throws(()=>move('4,2'),/invalid_hex_command/);
 move('3,2');
 assert.deepEqual(run.hex.state.units.find(u=>u.id===hero.id).pos,{q:3,r:2});
}
console.log('Verified player movement floor and NPC speed in both dungeon rulesets');
