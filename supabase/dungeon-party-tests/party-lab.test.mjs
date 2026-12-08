import assert from 'node:assert/strict';
import {partyLab} from '../functions/soulbeast-dungeon-party/party-lab.mjs';
import {startDungeonHex,dungeonStep} from '../functions/soulbeast-dungeon-party/dungeon-hex.mjs';
import {createEngine,createWorkbook,createUtilities} from '../functions/soulbeast-dungeon-party/engine.mjs';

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
 if(['thief','archer'].includes(def.base)){
  s.cursor=s.order.indexOf(hero.id);dungeonStep(room,run,engine,null,partyLab);
  assert.equal(run.hex.event.action?.id,'shadow_clone',art);
  const shadow=run.hex.state.units.find(u=>u.shadowOwner===hero.id);
  assert.equal(shadow.ownerCode,'A');assert.equal(shadow.nativeId,undefined);
  openers[def.base]=(openers[def.base]||0)+1;
 }
}
console.log('Verified Lv.60 kits, live passives and ownership:',jobs.length,'jobs, shadow clone openers',openers);
